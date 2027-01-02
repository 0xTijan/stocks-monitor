//! Calculates an expression for one item: one value for every candle
use crate::check::{Plan, calculate};
use crate::indicators::*;
use crate::market::{Formula, Info as Facts, Item, Market, Position, Reported, year_on};
use crate::timeframe::Day;
use crate::words::{self, Function, Plain, Source};
use parser_core::ast::*;
use std::cell::RefCell;
use std::collections::{BTreeMap, HashMap};
use std::rc::Rc;

#[derive(Debug, Clone)]
pub enum Value {
    /// The same for every candle
    Number(f64),
    /// One value for every candle of the item. Conditions are 1 and 0. NaN is missing.
    Series(Rc<Vec<f64>>),
    Text(Option<String>),
}

impl Value {
    fn series(values: Vec<f64>) -> Self {
        Value::Series(Rc::new(values))
    }

    /// Value of the newest candle
    pub fn last(&self) -> f64 {
        match self {
            Value::Number(n) => *n,
            Value::Series(values) => values.last().copied().unwrap_or(f64::NAN),
            Value::Text(_) => f64::NAN,
        }
    }

    pub fn list(&self, len: usize) -> Rc<Vec<f64>> {
        match self {
            Value::Number(n) => Rc::new(vec![*n; len]),
            Value::Series(values) => values.clone(),
            Value::Text(_) => Rc::new(vec![f64::NAN; len]),
        }
    }
}

/// Part of a candle. A formula such as KRKG / SBITOP is calculated once for each of them.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Part {
    Open,
    High,
    Low,
    Close,
}

impl Part {
    fn of(self, item: &Item) -> &Vec<f64> {
        match self {
            Part::Open => &item.open,
            Part::High => &item.high,
            Part::Low => &item.low,
            Part::Close => &item.close,
        }
    }
}

type Key = (String, String, Part);

pub struct Calculator<'a> {
    pub plan: &'a Plan,
    pub market: &'a Market,
    /// Values of names, so that a name that is used often is calculated once
    known: RefCell<HashMap<Key, Value>>,
    /// In a strategy test, the words of the portfolio are about the shares of the test
    test: Option<Option<Position>>,
}

impl<'a> Calculator<'a> {
    pub fn new(plan: &'a Plan, market: &'a Market) -> Self {
        Self { plan, market, known: RefCell::default(), test: None }
    }

    /// `position` is what the test owns. Its `days_held` is the day when it was bought.
    pub fn for_test(plan: &'a Plan, market: &'a Market, position: Option<Position>) -> Self {
        Self { test: Some(position), ..Self::new(plan, market) }
    }

    /// One value for every candle
    pub fn list(&self, expr: &Expr, item: &Item) -> Rc<Vec<f64>> {
        self.value(expr, item, Part::Close).list(item.dates.len())
    }

    /// Makes an item out of a calculation with symbols. It has the days that all of them have.
    pub fn formula(&self, expr: &Expr, symbols: &BTreeMap<String, Span>) -> Item {
        let id = self.plan.label(expr, true);
        let mut item = Item::empty(&id, Facts::Derived(Formula { id: id.clone() }));
        let mut parts = symbols.keys().filter_map(|s| self.market.items.get(s));
        if let Some(first) = parts.next() {
            let others: Vec<_> = parts.collect();
            let days = first.dates.iter().copied().zip(first.ends.iter().copied());
            (item.dates, item.ends) = days.filter(|(d, _)| others.iter().all(|o| o.dates.binary_search(d).is_ok())).unzip();
        }
        let len = item.dates.len();
        let [open, high, low, close] = [Part::Open, Part::High, Part::Low, Part::Close].map(|part| self.value(expr, &item, part).list(len));
        // the indicators in it need a while before they have a value
        let places: Vec<usize> = (0..len).filter(|i| close[*i].is_finite()).collect();
        let pick = |values: &[f64]| places.iter().map(|i| values[*i]).collect::<Vec<_>>();
        (item.dates, item.ends) = places.iter().map(|i| (item.dates[*i], item.ends[*i])).unzip();
        (item.open, item.close) = (pick(&open), pick(&close));
        // in a ratio, the high of one can end up below the close
        item.high = combine(&combine(&pick(&high), &pick(&low), f64::max), &combine(&item.open, &item.close, f64::max), f64::max);
        item.low = combine(&combine(&pick(&high), &pick(&low), f64::min), &combine(&item.open, &item.close, f64::min), f64::min);
        item.volume = vec![f64::NAN; places.len()];
        item.turnover = item.volume.clone();
        item.change = change(&item.close, 1);
        item
    }

    pub fn value(&self, expr: &Expr, item: &Item, part: Part) -> Value {
        let len = item.dates.len();
        match &expr.kind {
            ExprKind::Number(n) => Value::Number(*n),
            ExprKind::Text(text) => Value::Text(Some(text.clone())),
            ExprKind::Word(word) => self.word(word, item, part),
            ExprKind::Call(name, args) => self.call(name, args, item, part),
            ExprKind::Past(value, back) => {
                let back = self.value(back, item, part).last() as usize;
                Value::series(past(&self.value(value, item, part).list(len), back))
            }
            ExprKind::Not(value) => each(&self.value(value, item, part), |v| 1.0 - v),
            ExprKind::Negative(value) => each(&self.value(value, item, part), |v| -v),
            ExprKind::Binary(a, op, b) => both(&self.value(a, item, part), &self.value(b, item, part), len, *op),
            ExprKind::Date(_) | ExprKind::Duration(_) | ExprKind::List(_) => Value::Number(f64::NAN), // refused by the check
        }
    }

    fn word(&self, word: &str, item: &Item, part: Part) -> Value {
        if let Some((expr, _)) = self.plan.names.get(word) {
            let key = (item.id.clone(), word.to_string(), part);
            if let Some(value) = self.known.borrow().get(&key) {
                return value.clone();
            }
            let value = self.value(expr, item, part);
            self.known.borrow_mut().insert(key, value.clone());
            return value;
        }
        if words::field(word).is_some() {
            return self.field(word, item);
        }
        if let Some(country) = words::country(word) {
            return Value::Text(Some(country.to_string()));
        }
        match self.market.items.get(&word.to_uppercase()) {
            Some(other) => Value::series(align(other, part.of(other), item)),
            None => Value::Number(f64::NAN),
        }
    }

    fn field(&self, word: &str, item: &Item) -> Value {
        // the latest known number, for an item without prices in this period
        let or_latest = |values: &Vec<f64>, latest: Option<f64>| match latest {
            Some(latest) if values.is_empty() && self.plan.to >= self.plan.today => Value::Number(latest),
            _ => Value::series(values.clone()),
        };
        let (price, day_change) = match &item.info {
            Facts::Stock(s) => (s.last_price, s.change_prev_close_percentage),
            Facts::Index(i) => (i.last_value, i.change_prev_close_percentage),
            Facts::Derived(_) => (None, None),
        };
        let stock = if let Facts::Stock(stock) = &item.info { Some(stock) } else { None };
        let quantity = Value::Number(stock.and_then(|s| s.quantity).map_or(f64::NAN, |q| q as f64));
        let text = |get: fn(&words::Texts) -> Option<String>| Value::Text(get(&words::Texts::of(&item.info)));
        match word {
            "open" => Value::series(item.open.clone()),
            "high" => Value::series(item.high.clone()),
            "low" => Value::series(item.low.clone()),
            "close" | "price" => or_latest(&item.close, price),
            "change" => or_latest(&item.change, day_change),
            "volume" => Value::series(item.volume.clone()),
            "turnover" => Value::series(item.turnover.clone()),
            "quantity" => quantity,
            "market_cap" => both(&quantity, &or_latest(&item.close, price), item.dates.len(), Op::Mul),
            "pe" => Value::series(combine(&item.close, &self.reported(item, Reported::earnings_on), |price, eps| if eps > 0.0 { price / eps } else { f64::NAN })),
            "eps" => Value::series(self.reported(item, Reported::earnings_on)),
            "dividend_yield" => Value::series(combine(&item.close, &self.reported(item, Reported::dividends_on), |price, paid| paid / price * 100.0)),
            "payout" => Value::series(combine(&self.reported(item, Reported::dividends_on), &self.reported(item, Reported::earnings_on), |paid, eps| if eps > 0.0 { paid / eps * 100.0 } else { f64::NAN })),
            _ if words::YEARLY.contains(&word) => Value::series(self.yearly(word, item)),
            "country" => text(|t| t.country.clone()),
            "symbol" => text(|t| t.symbol.clone()),
            "name" => text(|t| t.name.clone()),
            "isin" => text(|t| t.isin.clone()),
            "mic" => text(|t| t.mic.clone()),
            "sector" => text(|t| t.sector.clone()),
            "sector_id" => text(|t| t.sector_id.clone()),
            _ => match &self.test {
                None => Value::Number(self.position(word, item)),
                Some(None) => Value::Number(if word == "owned" { 0.0 } else { f64::NAN }),
                Some(Some(p)) => {
                    let (price, since) = (p.average_price.unwrap_or(f64::NAN), p.days_held.unwrap_or(f64::NAN));
                    match word {
                        "gain" => Value::series(item.close.iter().map(|c| (c / price - 1.0) * 100.0).collect()),
                        "days_held" => Value::series(item.ends.iter().map(|d| f64::from(*d) - since).collect()),
                        "average_price" => Value::Number(price),
                        _ => Value::Number(p.owned),
                    }
                }
            },
        }
    }

    /// A number of the company for every candle, as it was known on the last day of the candle
    fn reported(&self, item: &Item, number: fn(&Reported, Day) -> f64) -> Vec<f64> {
        let company = if let Facts::Stock(stock) = &item.info { self.market.reported.get(&stock.isin) } else { None };
        item.ends.iter().map(|day| company.map_or(f64::NAN, |c| number(c, *day))).collect()
    }

    /// The same for the numbers of the yearly reports
    fn yearly(&self, word: &str, item: &Item) -> Vec<f64> {
        let years = if let Facts::Stock(stock) = &item.info { self.market.yearly.get(&stock.isin) } else { None };
        let Some(years) = years else { return vec![f64::NAN; item.ends.len()] };
        item.ends.iter().zip(&item.close).map(|(day, price)| {
            let year = year_on(years, *day)?;
            year.number(word, *price, years.iter().find(|y| y.year == year.year - 1))
        }).map(|v| v.unwrap_or(f64::NAN)).collect()
    }

    fn position(&self, word: &str, item: &Item) -> f64 {
        let Some(portfolio) = &self.market.portfolio else { return f64::NAN };
        let position: Option<&Position> = portfolio.iter().find(|p| p.symbol == item.id);
        let number = match word {
            "owned" => Some(position.map_or(0.0, |p| p.owned)),
            "average_price" => position.and_then(|p| p.average_price),
            "gain" => position.and_then(|p| p.gain),
            "share" => position.and_then(|p| p.share),
            _ => position.and_then(|p| p.days_held),
        };
        number.unwrap_or(f64::NAN)
    }

    fn call(&self, name: &str, args: &[Expr], item: &Item, part: Part) -> Value {
        let len = item.dates.len();
        if let Some((_, function, _)) = words::plain(name) {
            let values: Vec<Value> = args.iter().map(|arg| self.value(arg, item, part)).collect();
            let crosses = |from: Op, to: Op| {
                let (a, b) = (values[0].list(len), values[1].list(len));
                let now = combine(&a, &b, |a, b| calculate(to, a, b));
                let before = past(&combine(&a, &b, |a, b| calculate(from, a, b)), 1);
                Value::series(combine(&now, &before, |a, b| calculate(Op::And, a, b)))
            };
            let pick = |choose: fn(f64, f64) -> f64| {
                let lists: Vec<_> = values.iter().map(|v| v.list(len)).collect();
                // f64::min would skip a missing value
                let choose = |a: f64, b: f64| if a.is_nan() || b.is_nan() { f64::NAN } else { choose(a, b) };
                Value::series(lists[1..].iter().fold(lists[0].to_vec(), |all, next| combine(&all, next, choose)))
            };
            return match function {
                Plain::CrossesAbove => crosses(Op::Lte, Op::Gt),
                Plain::CrossesBelow => crosses(Op::Gte, Op::Lt),
                Plain::Abs => each(&values[0], f64::abs),
                Plain::Min => pick(f64::min),
                Plain::Max => pick(f64::max),
            };
        }

        let function = words::function(name).expect("checked");
        let mut numbers = vec![];
        let mut source = None;
        for arg in args {
            match self.plan.info(arg) {
                Ok(info) if info.number.is_some() => numbers.extend(info.number),
                Ok(info) => source = Some((arg, info.symbol)),
                Err(_) => {}
            }
        }
        for default in function.numbers.iter().skip(numbers.len()) {
            numbers.extend(default);
        }
        match source {
            // on the candles of that symbol, then brought to the candles of this item
            Some((_, Some(symbol))) => match self.market.items.get(&symbol) {
                Some(other) => Value::series(align(other, &indicator(function, &numbers, other, &other.close), item)),
                None => Value::Number(f64::NAN),
            },
            Some((expr, None)) => Value::series(indicator(function, &numbers, item, &self.value(expr, item, part).list(len))),
            None => {
                let field = match function.source {
                    Source::Field(field) => self.field(field, item).list(len),
                    _ => Rc::new(vec![]),
                };
                Value::series(indicator(function, &numbers, item, &field))
            }
        }
    }
}

fn indicator(function: &Function, numbers: &[f64], item: &Item, values: &[f64]) -> Vec<f64> {
    let len = |i: usize| numbers[i] as usize;
    let of = |calculate: &dyn Fn(&[f64]) -> Vec<f64>| skip_missing(values, calculate);
    let average = |values: &[f64], len: usize| skip_missing(values, |v| sma(v, len));
    let stochastic = || stochastic(&item.close, &item.high, &item.low, len(0), len(1));
    match function.name {
        "MA" | "AVG" | "BBMID" => of(&|v| sma(v, len(0))),
        "EMA" => of(&|v| ema(v, len(0))),
        "WMA" => of(&|v| wma(v, len(0))),
        "BBUP" => of(&|v| bollinger_band(v, len(0), numbers[1])),
        "BBLOW" => of(&|v| bollinger_band(v, len(0), -numbers[1])),
        "RSI" => of(&|v| rsi(v, len(0))),
        "RSIMA" => average(&of(&|v| rsi(v, len(0))), len(1)),
        "BBWP" => of(&|v| bbwp(v, len(0), len(1))),
        "BBWPMA" => average(&of(&|v| bbwp(v, len(0), len(1))), len(2)),
        "MACD" => of(&|v| macd(v, len(0), len(1))),
        "MACDSIGNAL" => of(&|v| macd_signal(v, len(0), len(1), len(2))),
        "MACDHIST" => of(&|v| combine(&macd(v, len(0), len(1)), &macd_signal(v, len(0), len(1), len(2)), |a, b| a - b)),
        "STOCHK" => stochastic(),
        "STOCHD" => average(&stochastic(), len(2)),
        "ATR" => atr(&item.close, &item.high, &item.low, len(0)),
        "SUM" | "COUNT" => of(&|v| window(v, len(0), |w| w.iter().sum())),
        "HIGHEST" => of(&|v| highest(v, len(0))),
        "LOWEST" => of(&|v| lowest(v, len(0))),
        "CHANGE" => of(&|v| change(v, len(0))),
        "SINCE" => of(&since),
        name => unreachable!("{name} is in the list of functions, but is not calculated"),
    }
}

/// Change over `n` candles, in %
fn change(values: &[f64], n: usize) -> Vec<f64> {
    combine(values, &past(values, n), |now, before| calculate(Op::Div, now - before, before) * 100.0)
}

fn each(value: &Value, calculate: impl Fn(f64) -> f64) -> Value {
    match value {
        Value::Number(n) => Value::Number(calculate(*n)),
        Value::Series(values) => Value::series(values.iter().map(|v| calculate(*v)).collect()),
        Value::Text(_) => Value::Number(f64::NAN),
    }
}

fn both(a: &Value, b: &Value, len: usize, op: Op) -> Value {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => Value::Number(calculate(op, *a, *b)),
        (Value::Text(Some(a)), Value::Text(Some(b))) => Value::Number(f64::from(u8::from((a.to_lowercase() == b.to_lowercase()) == (op == Op::Eq)))),
        (Value::Text(_), _) | (_, Value::Text(_)) => Value::Number(f64::NAN),
        _ => Value::series(combine(&a.list(len), &b.list(len), |a, b| calculate(op, a, b))),
    }
}

/// Values of one item on the candles of another: the newest one that was known at that time
fn align(from: &Item, values: &[f64], to: &Item) -> Vec<f64> {
    if from.id == to.id {
        return values.to_vec();
    }
    let mut next = 0;
    to.dates.iter().map(|date| {
        while next < from.dates.len() && from.dates[next] <= *date {
            next += 1;
        }
        if next == 0 { f64::NAN } else { values[next - 1] }
    }).collect()
}
