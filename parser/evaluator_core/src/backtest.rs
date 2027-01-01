//! Tests a strategy on the past: what would have happened to the money.
//! Every morning it decides with the candles that were finished before that day, and trades at the opening price.
//! A share that isn't traded that day is bought or sold on the next day that it is.
use crate::calc::Calculator;
use crate::check::{Plan, Target, Test};
use crate::market::{Fees, Info, Item, Market, Position};
use crate::response::{Backtest, Comparison, Jump, Owned, Trade};
use crate::timeframe::{Day, date_of};
use parser_core::ast::{Expr, ScriptError, Span};
use std::rc::Rc;

/// A company without a trade for this many days is not bought
const TOO_OLD: Day = 30;

/// One company during the test
struct Company<'a> {
    symbol: String,
    /// Days, for trading and for the value
    daily: &'a Item,
    /// Candles, for the decisions
    candles: &'a Item,
    allowed: Rc<Vec<f64>>,
    rank: Rc<Vec<f64>>,
    buy: Rc<Vec<f64>>,
    sell: Rc<Vec<f64>>,
    /// The newest finished candle, and the one that the signals were last read from
    candle: Option<usize>,
    read: Option<usize>,
    /// The newest day until now
    day: Option<usize>,
    shares: f64,
    /// What the shares cost, with fees
    cost: f64,
    since: Day,
    selling: bool,
}

impl Company<'_> {
    fn now(&self, values: &[f64]) -> f64 {
        self.candle.map_or(f64::NAN, |i| values[i])
    }

    fn price(&self) -> f64 {
        self.day.map_or(0.0, |i| self.daily.close[i])
    }

    fn worth(&self) -> f64 {
        self.shares * self.price()
    }

    fn is_fresh(&self, today: Day) -> bool {
        self.candle.is_some_and(|i| today - self.candles.ends[i] <= TOO_OLD)
    }

    fn can_be_bought(&self, today: Day) -> bool {
        self.is_fresh(today) && self.now(&self.allowed) == 1.0 && self.now(&self.sell) != 1.0
    }

    /// The day `today` in the prices, if it was traded
    fn traded(&self, today: Day) -> Option<usize> {
        self.day.filter(|i| self.daily.dates[*i] == today)
    }
}

/// An order that waits for the next day with a trade
struct Order {
    company: usize,
    /// A signal counts once. An order of a rotation waits for a free place.
    once: bool,
}

fn all_true(calc: &Calculator, conditions: &[Expr], item: &Item) -> Rc<Vec<f64>> {
    let len = item.dates.len();
    let lists: Vec<_> = conditions.iter().map(|c| calc.list(c, item)).collect();
    Rc::new((0..len).map(|i| f64::from(u8::from(lists.iter().all(|l| l[i] == 1.0)))).collect())
}

/// How many whole shares the money is enough for, with the fee
fn affordable(money: f64, price: f64, fees: &Fees) -> f64 {
    let most = ((money - fees.minimum) / price).min(money / (price * (1.0 + fees.percent / 100.0)));
    (most + 1e-9).floor().max(0.0)
}

fn fee(amount: f64, fees: &Fees) -> f64 {
    (amount * fees.percent / 100.0).max(fees.minimum)
}

pub fn run(plan: &Plan, test: &Test, market: &Market, fees: &Fees) -> Result<Backtest, ScriptError> {
    let symbols = symbols(plan, test, market)?;
    let calc = Calculator::for_test(plan, market, None);
    let mut companies = vec![];
    for symbol in &symbols {
        let (daily, candles) = (&*market.daily[symbol], &*market.items[symbol]);
        let none = Rc::new(vec![0.0; candles.dates.len()]);
        companies.push(Company {
            symbol: symbol.clone(), daily, candles,
            allowed: all_true(&calc, &test.conditions, candles),
            rank: test.rank.as_ref().map_or(none.clone(), |rank| calc.list(rank, candles)),
            buy: if test.buy.is_empty() { none.clone() } else { all_true(&calc, &test.buy, candles) },
            sell: if test.sell.is_empty() { none } else { all_true(&calc, &test.sell, candles) },
            candle: None, read: None, day: None, shares: 0.0, cost: 0.0, since: 0, selling: false,
        });
    }

    let start = plan.from.unwrap_or_else(|| first_useful_day(&calc, test, &companies));
    let mut days: Vec<Day> = companies.iter().flat_map(|c| &c.daily.dates).copied().filter(|d| (start..=plan.to).contains(d)).collect();
    days.sort_unstable();
    days.dedup();
    if days.is_empty() {
        return Err(ScriptError::at(test.span, "There are no prices in this time"));
    }

    let places = test.hold.unwrap_or(5).min(companies.len());
    let signals = !test.buy.is_empty();
    let collects = !signals && test.hold.is_none() && test.add > 0.0;
    // which companies go first
    let sort = |companies: &[Company], order: &mut Vec<usize>| if test.rank.is_some() {
        order.retain(|i| companies[*i].now(&companies[*i].rank).is_finite());
        order.sort_by(|a, b| {
            let [a, b] = [a, b].map(|i| companies[*i].now(&companies[*i].rank));
            if test.down { b.total_cmp(&a) } else { a.total_cmp(&b) }
        });
    };
    let least = |companies: &[Company], from: Vec<usize>| from.into_iter().min_by(|a, b| companies[*a].worth().total_cmp(&companies[*b].worth()));

    let mut result = Backtest { from_fees: 0.0, monthly_fees: 0.0, ..Backtest::default() };
    let mut comparison = Rival::new(test, market, &companies);
    let mut cash = 0.0;
    let mut orders: Vec<Order> = vec![];
    // all the money goes into this one
    let mut more: Option<usize> = None;
    let mut before: Option<Day> = None;
    for &today in &days {
        for c in &mut companies {
            let finished = c.candles.dates.partition_point(|d| plan.timeframe.bucket(*d) < plan.timeframe.bucket(today));
            c.candle = finished.checked_sub(1);
        }

        // money
        let starts = before.is_none_or(|b| test.every.bucket(b) != test.every.bucket(today));
        let paid = if before.is_none() { test.cash } else { 0.0 } + if starts { test.add } else { 0.0 };
        cash += paid;
        if before.is_some_and(|b| date_of(b).format("%Y-%m").to_string() != date_of(today).format("%Y-%m").to_string()) {
            cash -= fees.monthly;
            result.monthly_fees += fees.monthly;
        }

        // signals
        let mut found = vec![];
        for (i, c) in companies.iter_mut().enumerate() {
            if c.candle.is_none() || c.candle == c.read {
                continue;
            }
            c.read = c.candle;
            if c.now(&c.sell) == 1.0 {
                c.selling = c.shares > 0.0;
                orders.retain(|o| o.company != i);
            } else if signals && c.shares == 0.0 && c.now(&c.buy) == 1.0 && c.can_be_bought(today) && !orders.iter().any(|o| o.company == i) {
                found.push(i);
            }
        }
        sort(&companies, &mut found);
        orders.extend(found.into_iter().map(|company| Order { company, once: true }));

        // the choice of each period
        if starts && !signals {
            let mut best: Vec<usize> = (0..companies.len()).filter(|i| companies[*i].can_be_bought(today)).collect();
            sort(&companies, &mut best);
            orders.clear();
            more = None;
            if collects {
                more = if test.rank.is_some() { best.first().copied() } else { least(&companies, best) };
            } else {
                best.truncate(places);
                for (i, c) in companies.iter_mut().enumerate() {
                    c.selling = c.shares > 0.0 && !best.contains(&i);
                }
                orders = best.iter().filter(|i| companies[**i].shares == 0.0).map(|i| Order { company: *i, once: false }).collect();
                if test.add > 0.0 && orders.is_empty() && best.len() == places {
                    more = least(&companies, best);
                }
            }
        }

        // trading, first everything that is sold
        for c in &mut companies {
            while c.daily.dates.get(c.day.map_or(0, |i| i + 1)).is_some_and(|d| *d <= today) {
                c.day = Some(c.day.map_or(0, |i| i + 1));
            }
            if let Some(day) = c.traded(today).filter(|d| *d > 0 && c.shares > 0.0) {
                let times = c.daily.close[day] / c.daily.close[day - 1];
                if !(0.4..=2.5).contains(&times) {
                    result.jumps.push(Jump { symbol: c.symbol.clone(), date: date_of(today).to_string(), times });
                }
            }
            let Some(day) = c.traded(today).filter(|_| c.selling) else { continue };
            let (price, shares) = (c.daily.open[day], c.shares);
            let cost = fee(price * shares, fees);
            cash += price * shares - cost;
            result.from_fees += cost;
            result.trades.push(trade(c, today, day, -shares, cost, Some(price * shares - cost - c.cost)));
            (c.shares, c.cost, c.selling) = (0.0, 0.0, false);
            if test.uses_position {
                c.sell = all_true(&calc, &test.sell, c.candles);
            }
        }
        let mut left = vec![];
        for order in std::mem::take(&mut orders) {
            let held = companies.iter().filter(|c| c.shares > 0.0).count();
            let c = &mut companies[order.company];
            let Some(day) = c.traded(today) else { left.push(order); continue };
            if held >= places {
                if !order.once { left.push(order) }
                continue;
            }
            buy(c, today, day, cash / (places - held) as f64, &mut cash, fees, &mut result);
            read_position(plan, test, market, c);
        }
        orders = left;
        if let Some(day) = more.and_then(|i| companies[i].traded(today)) {
            let c = &mut companies[more.take().unwrap()];
            if !c.selling {
                let money = cash;
                buy(c, today, day, money, &mut cash, fees, &mut result);
                read_position(plan, test, market, c);
            }
        }

        result.dates.push(date_of(today).to_string());
        result.flows.push(paid);
        result.cash.push(cash);
        result.values.push(cash + companies.iter().map(Company::worth).sum::<f64>());
        comparison.step(today, paid);
        before = Some(today);
    }

    result.owned = companies.iter().filter(|c| c.shares > 0.0).map(|c| Owned { symbol: c.symbol.clone(), shares: c.shares, value: c.worth(), cost: c.cost }).collect();
    result.against = Comparison { symbol: test.against.clone(), values: comparison.values };
    result.companies = companies.len();
    Ok(result)
}

fn trade(c: &Company, today: Day, day: usize, shares: f64, fee: f64, gain: Option<f64>) -> Trade {
    let volume = c.daily.volume[day];
    Trade {
        date: date_of(today).to_string(), symbol: c.symbol.clone(), shares, price: c.daily.open[day], fee, gain,
        gain_percent: gain.filter(|_| c.cost > 0.0).map(|g| g / c.cost * 100.0),
        part: Some(shares.abs() / volume).filter(|_| volume > 0.0),
    }
}

fn buy(c: &mut Company, today: Day, day: usize, money: f64, cash: &mut f64, fees: &Fees, result: &mut Backtest) {
    let price = c.daily.open[day];
    let shares = affordable(money, price, fees);
    if shares < 1.0 || price <= 0.0 {
        result.too_expensive += 1;
        return;
    }
    let cost = fee(price * shares, fees);
    *cash -= price * shares + cost;
    result.from_fees += cost;
    if c.shares == 0.0 {
        c.since = today;
    }
    c.shares += shares;
    c.cost += price * shares + cost;
    result.trades.push(trade(c, today, day, shares, cost, None));
}

/// `gain` and the like in sell=[...] are about these shares, so they change with every purchase
fn read_position(plan: &Plan, test: &Test, market: &Market, c: &mut Company) {
    if test.uses_position && c.shares > 0.0 {
        let position = Position { symbol: c.symbol.clone(), owned: c.shares, average_price: Some(c.cost / c.shares), gain: None, share: None, days_held: Some(f64::from(c.since)) };
        c.sell = all_true(&Calculator::for_test(plan, market, Some(position)), &test.sell, c.candles);
    }
}

/// The companies of the test. Only what can be bought.
fn symbols(plan: &Plan, test: &Test, market: &Market) -> Result<Vec<String>, ScriptError> {
    let mut symbols: Vec<String> = vec![];
    for target in &test.items {
        match target {
            Target::Stocks => symbols.extend(market.stocks.iter().cloned()),
            Target::Portfolio => symbols.extend(market.portfolio.iter().flatten().map(|p| p.symbol.clone())),
            Target::Symbol(symbol) => {
                if let Some(Info::Index(_)) = market.items.get(symbol).map(|i| &i.info) {
                    let span: Span = plan.symbols.get(symbol).copied().unwrap_or(test.span);
                    return Err(ScriptError::at(span, format!("{symbol} is an index, which can't be bought. Compare with it: against={symbol}")));
                }
                symbols.push(symbol.clone());
            }
            _ => {} // refused by the check
        }
    }
    let mut seen = std::collections::HashSet::new();
    symbols.retain(|s| seen.insert(s.clone()) && market.items.contains_key(s));
    Ok(symbols)
}

/// Without `from`, the test starts when the first company can be judged, and not with months of waiting
fn first_useful_day(calc: &Calculator, test: &Test, companies: &[Company]) -> Day {
    let parts: Vec<&Expr> = test.rank.iter().chain(&test.conditions).chain(&test.buy).collect();
    companies.iter().filter_map(|c| {
        let lists: Vec<_> = parts.iter().map(|e| calc.list(e, c.candles)).collect();
        let first = (0..c.candles.dates.len()).find(|i| lists.iter().all(|l| l[*i].is_finite()))?;
        Some(c.candles.ends[first] + 1)
    }).min().unwrap_or(Day::MAX)
}

/// The same money on the same days, in an index or in equal parts in all companies of the test. Without fees.
struct Rival<'a> {
    items: Vec<(&'a Item, f64)>,
    cash: f64,
    values: Vec<f64>,
}

impl<'a> Rival<'a> {
    fn new(test: &Test, market: &'a Market, companies: &[Company<'a>]) -> Self {
        let items = match &test.against {
            Some(symbol) => vec![(&*market.daily[symbol], 0.0)],
            None => companies.iter().map(|c| (c.daily, 0.0)).collect(),
        };
        Self { items, cash: 0.0, values: vec![] }
    }

    fn step(&mut self, today: Day, paid: f64) {
        self.cash += paid;
        // the last price before the money came
        let price = |item: &Item| item.dates.partition_point(|d| *d < today).checked_sub(1).filter(|i| today - item.dates[*i] <= TOO_OLD).map(|i| item.close[i]).filter(|p| *p > 0.0);
        let count = self.items.iter().filter(|(item, _)| price(item).is_some()).count();
        if self.cash > 0.0 && count > 0 {
            let part = self.cash / count as f64;
            for (item, shares) in &mut self.items {
                if let Some(price) = price(item) {
                    *shares += part / price;
                }
            }
            self.cash = 0.0;
        }
        let worth = |(item, shares): &(&Item, f64)| item.dates.partition_point(|d| *d <= today).checked_sub(1).map_or(0.0, |i| item.close[i] * shares);
        self.values.push(self.cash + self.items.iter().map(worth).sum::<f64>());
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::check::check;
    use crate::market::{Index, Row, Stock};
    use crate::timeframe::parse_day;

    const NONE: Fees = Fees { percent: 0.0, minimum: 0.0, monthly: 0.0 };

    /// Opening and closing prices for the days from a date. 0 is a day without trades.
    fn test_with(script: &str, prices: &[(&str, &str, &[(f64, f64)])], fees: &Fees) -> Result<Backtest, ScriptError> {
        let plan = check(parser_core::parse_script(script)?, parse_day("2025-12-31").unwrap())?;
        let mut market = Market { portfolio: Some(vec![]), ..Market::default() };
        for (symbol, from, days) in prices {
            let first = parse_day(from).unwrap();
            let dates: Vec<String> = (0..days.len() as i32).map(|i| date_of(first + i).to_string()).collect();
            let rows: Vec<Row> = dates.iter().zip(*days).filter(|(_, d)| d.1 > 0.0)
                .map(|(date, (open, close))| Row { date, open: *open, high: open.max(*close), low: open.min(*close), close: *close, volume: 50.0, turnover: f64::NAN, change: f64::NAN }).collect();
            if *symbol == "INDEX" {
                market.add(&plan, symbol, Info::Index(Index { symbol: symbol.to_string(), ..Index::default() }), &rows);
            } else {
                market.stocks.push(symbol.to_string());
                market.add(&plan, symbol, Info::Stock(Stock { symbol: symbol.to_string(), ..Stock::default() }), &rows);
            }
        }
        run(&plan, plan.test.as_ref().unwrap(), &market, fees)
    }

    fn trades(result: &Backtest) -> Vec<(String, f64, f64)> {
        result.trades.iter().map(|t| (format!("{} {}", &t.date[5..], t.symbol), t.shares, t.price)).collect()
    }

    fn is(result: &Backtest, expected: &[(&str, f64, f64)]) {
        assert_eq!(trades(result), expected.iter().map(|(a, b, c)| (a.to_string(), *b, *c)).collect::<Vec<_>>());
    }

    #[test]
    fn signals_trade_at_the_next_opening_price() {
        // the close of the 3rd is the signal, the 4th has no trades, the 5th opens at 13
        let a: &[_] = &[(10.0, 10.0), (10.0, 10.0), (10.0, 12.0), (0.0, 0.0), (13.0, 14.0), (14.0, 9.0), (8.0, 7.0), (7.0, 7.0)];
        let script = "BACKTEST(items=[stocks], buy=[close > 11], sell=[close < 10], cash=100, from=2025-01-01)";
        let result = test_with(script, &[("A", "2025-01-01", a)], &NONE).unwrap();
        is(&result, &[("01-05 A", 7.0, 13.0), ("01-07 A", -7.0, 8.0)]);
        // 9 left, 7 shares; no value for the day without trades
        assert_eq!(result.values, [100.0, 100.0, 100.0, 9.0 + 98.0, 9.0 + 63.0, 65.0, 65.0]);
        assert_eq!((result.trades[1].gain, result.trades[0].part), (Some(-35.0), Some(0.14)));
    }

    #[test]
    fn fees_are_paid_from_the_same_money() {
        let a: &[_] = &[(10.0, 10.0), (10.0, 10.0), (20.0, 20.0)];
        let script = "BACKTEST(items=[A], buy=[close = 10], sell=[close = 20], cash=100, from=2025-01-30)";
        // the 30th has nothing before it; ten shares would cost 102
        let result = test_with(script, &[("A", "2025-01-30", a)], &Fees { percent: 1.0, minimum: 2.0, monthly: 3.0 }).unwrap();
        is(&result, &[("01-31 A", 9.0, 10.0)]);
        assert_eq!(result.values, [100.0, 98.0, 8.0 + 180.0 - 3.0]);
        assert_eq!((result.from_fees, result.monthly_fees, result.owned[0].cost), (2.0, 3.0, 92.0));
        assert_eq!(affordable(1010.0, 10.0, &Fees { percent: 1.0, minimum: 2.0, monthly: 0.0 }), 100.0);
        assert_eq!(affordable(1.0, 10.0, &Fees { percent: 1.0, minimum: 2.0, monthly: 0.0 }), 0.0);
    }

    #[test]
    fn rotation_holds_the_best_and_waits_for_a_free_place() {
        let (a, b): (Vec<_>, Vec<_>) = (1..=20).map(|i| {
            // A is best at first. It has no trades on the 8th and 9th, when it has to be sold.
            let a = if i == 8 || i == 9 { 0.0 } else if i < 5 { 30.0 } else { 10.0 };
            ((a, a), (20.0, 20.0))
        }).unzip();
        let script = "BACKTEST(items=[stocks], rank=close, hold=1, every=7d, cash=100, from=2025-01-02)";
        // day 7n starts a period
        let result = test_with(script, &[("A", "2025-01-01", &a), ("B", "2025-01-01", &b)], &NONE).unwrap();
        let first = (result.trades[0].date.clone(), result.trades[0].symbol.clone(), result.trades[0].shares);
        assert_eq!(first, ("2025-01-02".to_string(), "A".to_string(), 3.0));
        let (sold, bought) = (&result.trades[1], &result.trades[2]);
        assert_eq!((&sold.symbol[..], sold.shares, &bought.symbol[..], bought.shares), ("A", -3.0, "B", 2.0));
        assert_eq!(sold.date, bought.date);
        assert_eq!(result.trades.len(), 3);
    }

    #[test]
    fn regular_investing_saves_until_there_is_enough() {
        let month = |price: f64| vec![(price, price); 90];
        let prices = [("A", "2025-01-01", &month(40.0)[..]), ("INDEX", "2025-01-01", &month(10.0)[..])];
        let result = test_with("BACKTEST(items=[A], add=30, against=INDEX, from=2025-01-02)", &prices, &NONE).unwrap();
        is(&result, &[("02-01 A", 1.0, 40.0), ("03-01 A", 1.0, 40.0)]);
        assert_eq!((result.flows.iter().sum::<f64>(), *result.cash.last().unwrap(), *result.against.values.last().unwrap()), (90.0, 10.0, 90.0));
        // without `rank`, the one with the least goes first
        let two = [("A", "2025-01-01", &month(10.0)[..]), ("B", "2025-01-01", &month(10.0)[..])];
        let result = test_with("BACKTEST(items=[stocks], add=30, from=2025-01-02)", &two, &NONE).unwrap();
        is(&result, &[("01-02 A", 3.0, 10.0), ("02-01 B", 3.0, 10.0), ("03-01 A", 3.0, 10.0)]);
    }

    #[test]
    fn sells_by_the_gain_of_its_own_shares() {
        let a: &[_] = &[(10.0, 10.0), (20.0, 20.0), (19.0, 19.0), (17.0, 17.0), (16.0, 16.0), (16.0, 16.0)];
        let result = test_with("BACKTEST(items=[A], buy=[close = 10], sell=[gain < -10], cash=100, from=2025-01-02)", &[("A", "2025-01-01", a)], &NONE).unwrap();
        is(&result, &[("01-02 A", 5.0, 20.0), ("01-05 A", -5.0, 16.0)]);
        let result = test_with("BACKTEST(items=[A], buy=[close = 10], sell=[days_held >= 2], cash=100, from=2025-01-02)", &[("A", "2025-01-01", a)], &NONE).unwrap();
        is(&result, &[("01-02 A", 5.0, 20.0), ("01-05 A", -5.0, 16.0)]);
    }

    #[test]
    fn a_week_is_known_when_it_is_over() {
        // Monday the 6th to Sunday the 12th closes at 20 on Friday
        let a: Vec<_> = (0..14).map(|i| if i % 7 > 4 { (0.0, 0.0) } else if i < 4 { (10.0, 10.0) } else { (20.0, 20.0) }).collect();
        let result = test_with("BACKTEST(items=[A], buy=[close > 15], cash=100, timeframe=1w, from=2025-01-06)", &[("A", "2025-01-06", &a)], &NONE).unwrap();
        is(&result, &[("01-13 A", 5.0, 20.0)]);
    }

    #[test]
    fn the_future_changes_nothing_before_it() {
        let wave = |i: i32| 20.0 + 8.0 * (f64::from(i) / 9.0).sin() + f64::from(i % 5);
        let prices = |shift: f64, after: i32| (0..300).map(|i| { let p = wave(i) * if i > after { shift } else { 1.0 }; (p, p + 0.5) }).collect::<Vec<_>>();
        let other = prices(1.1, -1);
        for script in [
            "BACKTEST(items=[stocks], rank=CHANGE(close, 10), hold=1, every=2w)",
            "BACKTEST(items=[stocks], buy=[CROSSES_ABOVE(close, MA(10))], sell=[CROSSES_BELOW(close, MA(10)) OR gain > 20], hold=2)",
            "BACKTEST(items=[stocks], rank=RSI(5), dir=asc, add=300, timeframe=1w, every=1w)",
        ] {
            let all = |p: &[(f64, f64)]| test_with(script, &[("A", "2025-01-01", p), ("B", "2025-01-01", &other)], &NONE).unwrap();
            let (one, two) = (all(&prices(1.0, 200)), all(&prices(3.0, 200)));
            let same = one.dates.iter().position(|d| *d == date_of(parse_day("2025-01-01").unwrap() + 200).to_string()).unwrap();
            assert_eq!(one.values[..=same], two.values[..=same], "{script}");
            assert!(one.trades.len() > 3 && one.values[same + 1..] != two.values[same + 1..], "{script}");
        }
    }

    #[test]
    fn explains_mistakes() {
        let prices: [(&str, &str, &[(f64, f64)]); 2] = [("A", "2025-01-01", &[(1.0, 1.0); 5]), ("INDEX", "2025-01-01", &[(1.0, 1.0); 5])];
        for (script, message, place) in [
            ("BACKTEST(items=[A])", "BACKTEST has to know what to buy. Use rank=..., buy=[...] or add=..., for example rank=CHANGE(close, 120)", "BACKTEST"),
            ("FILTER(items=[A], conditions=[price > 1]) & BACKTEST(add=5)", "BACKTEST has to be the only command. Choose companies inside it with conditions=[...]", "BACKTEST"),
            ("BACKTEST(items=[indexes], add=5)", "A strategy can only buy companies, gold and silver, for example items=[stocks] or items=[KRKG, PETG]", "[indexes]"),
            ("BACKTEST(items=[INDEX], add=5)", "INDEX is an index, which can't be bought. Compare with it: against=INDEX", "INDEX"),
            ("BACKTEST(items=[A], buy=[gain > 5])", "In a strategy test, gain is about the shares of the test, so it can only be used in sell=[...]", "gain > 5"),
            ("x = quantity * 2 BACKTEST(items=[A], rank=x)", "Only today's quantity is known, so a strategy test can't use it", "x"),
            ("BACKTEST(items=[A], add=5, against=A / INDEX)", "`against` needs one symbol, for example against=SBITOP", "A / INDEX"),
            ("BACKTEST(items=[A], rank=close, hold=0)", "`hold` says how many companies to own at once, for example hold=5", "0"),
            ("BACKTEST(items=[A], add=5, every=5)", "`every` needs a time such as 1w, 1m or 3m", "5"),
            ("BACKTEST(items=[A], rank=close, cash=0)", "There is no money to invest. Use cash=10000 or add=300", "BACKTEST"),
            ("BACKTEST(items=[A], rank=close, cash=much)", "`cash` needs a number, for example cash=10000", "much"),
            ("BACKTEST(items=[A], add=5, from=2025-06-01)", "There are no prices in this time", "BACKTEST"),
        ] {
            let error = test_with(script, &prices, &NONE).expect_err(script);
            let span = error.span.unwrap();
            assert_eq!((error.message.as_str(), &script[span.start..span.end]), (message, place), "{script}");
        }
    }
}
