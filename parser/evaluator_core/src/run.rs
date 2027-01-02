//! Runs the commands of a checked script, one after another
use crate::calc::{Calculator, Part, Value};
use crate::check::{Action, Kind, Plan, Scale, Target};
use crate::market::{Info as Facts, Item, Market};
use crate::response::*;
use crate::timeframe::date_of;
use crate::words;
use parser_core::ast::*;
use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};
use std::rc::Rc;

/// Panels for calculations without a fixed place start here
const FIRST_FREE_PANEL: i32 = 8;

/// A line for a chart: a calculation, and the items it is drawn with
struct Line {
    expr: Expr,
    items: HashSet<String>,
}

struct Run<'a> {
    calc: Calculator<'a>,
    /// Items that are left so far, in order
    items: Vec<Rc<Item>>,
    groups: HashMap<String, Vec<Rc<Item>>>,
    columns: HashMap<String, HashMap<String, ExtraValue>>,
    lines: Vec<Line>,
}

pub fn run(plan: &Plan, market: &Market) -> Result<Response, ScriptError> {
    let mut run = Run { calc: Calculator::new(plan, market), items: vec![], groups: HashMap::new(), columns: HashMap::new(), lines: vec![] };
    let mut charts = None;
    for step in &plan.steps {
        if let Some(targets) = &step.items {
            run.choose(targets)?;
        }
        match &step.action {
            Action::Filter(conditions) => {
                let mut left = vec![];
                for item in std::mem::take(&mut run.items) {
                    if run.matches(conditions, &item) {
                        left.push(item);
                    }
                }
                run.items = left;
                run.add_lines_of(conditions);
            }
            Action::Group { conditions, name } => {
                let mut group = vec![];
                for item in run.items.clone() {
                    if run.matches(conditions, &item) {
                        run.columns.entry(item.id.clone()).or_default().insert("group".to_string(), ExtraValue::Text(name.clone()));
                        group.push(item);
                    }
                }
                run.groups.insert(name.clone(), group);
                run.add_lines_of(conditions);
            }
            Action::Sort { by, down, limit } => {
                run.sort(by, *down);
                run.items.truncate(limit.unwrap_or(usize::MAX));
                run.add_lines_of(std::slice::from_ref(by));
            }
            Action::Chart { rebase } => charts = Some(run.charts(*rebase)),
        }
    }

    let matching_items = run.items.iter().map(|item| MatchingItem {
        item: item.info.clone(),
        extra_data: run.columns.remove(&item.id).unwrap_or_default(),
    }).collect();
    Ok(Response { charts: charts.filter(|c| !c.is_empty()), matching_items, ..Response::default() })
}

impl Run<'_> {
    fn add(&mut self, item: Rc<Item>) {
        if !self.items.iter().any(|i| i.id == item.id) {
            self.items.push(item);
        }
    }

    fn choose(&mut self, targets: &[Target]) -> Result<(), ScriptError> {
        let (plan, market) = (self.calc.plan, self.calc.market);
        if !targets.iter().any(|t| matches!(t, Target::Previous)) {
            self.items.clear();
        }
        let all = |symbols: &[String]| symbols.iter().filter_map(|s| market.items.get(s).cloned()).collect::<Vec<_>>();
        for target in targets {
            let found = match target {
                Target::Previous => vec![],
                Target::Stocks => all(&market.stocks),
                Target::Indexes => all(&market.indexes),
                Target::Portfolio => all(&market.portfolio.iter().flatten().map(|p| p.symbol.clone()).collect::<Vec<_>>()),
                Target::Symbol(symbol) => all(std::slice::from_ref(symbol)),
                Target::Group(name, span) => match self.groups.get(name) {
                    Some(group) => group.clone(),
                    None => return Err(ScriptError::at(*span, format!("There is no group with the name \"{name}\""))),
                },
                Target::Formula(expr) => {
                    let symbols = plan.info(expr)?.symbols;
                    vec![Rc::new(self.calc.formula(expr, &symbols))]
                }
                Target::Line(expr, owner) => {
                    let owners = owner.iter().filter_map(|s| market.items.get(s).cloned()).collect::<Vec<_>>();
                    let items = if owner.is_some() { &owners } else { &self.items };
                    let items = items.iter().map(|i| i.id.clone()).collect();
                    self.lines.push(Line { expr: expr.clone(), items });
                    owners
                }
            };
            for item in found {
                self.add(item);
            }
        }
        Ok(())
    }

    fn value(&self, expr: &Expr, item: &Item) -> Value {
        self.calc.value(expr, item, Part::Close)
    }

    /// Whether all conditions are true now. An unknown answer is not a yes.
    fn matches(&mut self, conditions: &[Expr], item: &Item) -> bool {
        for condition in conditions {
            self.save_columns(condition, item);
        }
        conditions.iter().all(|c| self.value(c, item).last() == 1.0)
    }

    /// The results show every value that a condition compared
    fn save_columns(&mut self, condition: &Expr, item: &Item) {
        let plan = self.calc.plan;
        match &condition.kind {
            ExprKind::Binary(a, op, b) if op.compares() => {
                self.save_column(a, item);
                self.save_column(b, item);
            }
            ExprKind::Binary(a, _, b) => {
                self.save_columns(a, item);
                self.save_columns(b, item);
            }
            ExprKind::Not(value) | ExprKind::Past(value, _) => self.save_columns(value, item),
            ExprKind::Call(name, args) if words::plain(name).is_some() => args.iter().for_each(|arg| self.save_column(arg, item)),
            ExprKind::Word(word) => if let Some((value, info)) = plan.names.get(word)
                && info.kind == Kind::Condition
            {
                self.save_columns(value, item);
            },
            _ => {}
        }
    }

    fn save_column(&mut self, expr: &Expr, item: &Item) {
        // the results always have these
        let shown = |word: &str| ["price", "change", "symbol", "name"].contains(&word);
        let Ok(info) = self.calc.plan.info(expr) else { return };
        if info.per_item && !matches!(&expr.kind, ExprKind::Word(word) if shown(word)) {
            let value = self.value(expr, item);
            self.save(expr, item, &value);
        }
    }

    /// Nothing is saved for a missing value
    fn save(&mut self, expr: &Expr, item: &Item, value: &Value) {
        let value = match value {
            Value::Text(Some(text)) => ExtraValue::Text(text.clone()),
            value if value.last().is_finite() => ExtraValue::Number(value.last()),
            _ => return,
        };
        self.columns.entry(item.id.clone()).or_default().insert(self.calc.plan.label(expr, false), value);
    }

    /// Items without a value go last in both directions
    fn sort(&mut self, by: &Expr, down: bool) {
        let mut items: Vec<(Value, Rc<Item>)> = self.items.iter().map(|item| (self.value(by, item), item.clone())).collect();
        for (value, item) in &items {
            self.save(by, item, value);
        }
        items.sort_by(|(a, _), (b, _)| {
            let order = match (a, b) {
                (Value::Text(Some(a)), Value::Text(Some(b))) => a.cmp(b),
                (Value::Text(a), Value::Text(b)) => return b.is_some().cmp(&a.is_some()),
                _ => match a.last().partial_cmp(&b.last()) {
                    Some(order) => order,
                    None => return a.last().is_nan().cmp(&b.last().is_nan()),
                },
            };
            if down { order.reverse() } else { order }
        });
        self.items = items.into_iter().map(|(_, item)| item).collect();
    }

    /// Indicators that a command used are drawn too, when a chart follows
    fn add_lines_of(&mut self, used: &[Expr]) {
        let mut found = vec![];
        for expr in used {
            self.find_lines(expr, &mut HashSet::new(), &mut found);
        }
        for expr in found {
            self.lines.push(Line { expr, items: self.items.iter().map(|i| i.id.clone()).collect() });
        }
    }

    fn find_lines(&self, expr: &Expr, seen: &mut HashSet<String>, found: &mut Vec<Expr>) {
        let plan = self.calc.plan;
        match &expr.kind {
            ExprKind::Call(name, args) if words::plain(name).is_some() => args.iter().for_each(|arg| self.find_lines(arg, seen, found)),
            ExprKind::Call(..) => if plan.info(expr).is_ok_and(|i| i.per_item && matches!(i.scale, Scale::Price | Scale::Panel(1..=5))) {
                found.push(expr.clone());
            },
            ExprKind::Not(value) | ExprKind::Negative(value) | ExprKind::Past(value, _) => self.find_lines(value, seen, found),
            ExprKind::Binary(a, _, b) => {
                self.find_lines(a, seen, found);
                self.find_lines(b, seen, found);
            }
            ExprKind::Word(word) => if let Some((value, _)) = plan.names.get(word)
                && seen.insert(word.clone())
            {
                self.find_lines(value, seen, found);
            },
            _ => {}
        }
    }

    fn charts(&self, rebase: Option<f64>) -> Vec<Chart> {
        let plan = self.calc.plan;
        let mut free: Vec<String> = vec![];
        let mut charts = vec![];
        for item in &self.items {
            let start = plan.from.map_or(0, |from| item.ends.partition_point(|d| *d < from));
            let dates: Vec<String> = item.dates[start..].iter().map(|d| date_of(*d).to_string()).collect();
            let scale = |v: f64| match (rebase, item.close.get(start)) {
                (Some(rebase), Some(base)) if *base != 0.0 => v / base * rebase,
                _ => v,
            };
            let candles = (start..item.dates.len()).map(|i| (scale(item.close[i]), scale(item.open[i]), scale(item.high[i]), scale(item.low[i])));
            let data = dates.iter().cloned().zip(candles).map(|(date, value)| ChartData { date, value }).collect();
            let chart_type = if rebase.is_some() { ChartType::Rebase } else { ChartType::Price };
            charts.push(Chart { id: item.id.clone(), item: item.id.clone(), data, chart_type, panel_id: 0 });

            let mut lines: Vec<Chart> = vec![];
            for line in self.lines.iter().filter(|l| l.items.contains(&item.id)) {
                let Ok(info) = plan.info(&line.expr) else { continue };
                let label = plan.label(&line.expr, false);
                // RSI(14, SBITOP) has its item in the label already
                let end = format!("_{}", item.id);
                let id = if info.per_item { label.clone() + &end } else { label.clone() };
                if lines.iter().any(|c| c.id == id) {
                    continue;
                }
                let panel_id = match info.scale {
                    Scale::Price | Scale::Any => 0,
                    Scale::Panel(n) => n,
                    Scale::Own => {
                        let name = label.strip_suffix(&end).unwrap_or(&label);
                        let place = free.iter().position(|f| f == name).unwrap_or_else(|| {
                            free.push(name.to_string());
                            free.len() - 1
                        });
                        FIRST_FREE_PANEL + place as i32
                    }
                };
                let on_price = info.scale == Scale::Price;
                let values = self.value(&line.expr, item).list(item.dates.len());
                let data = dates.iter().zip(&values[start..]).filter(|(_, v)| v.is_finite())
                    .map(|(date, v)| ChartData { date: date.clone(), value: (if on_price { scale(*v) } else { *v }, 0.0, 0.0, 0.0) })
                    .collect();
                let chart_type = if rebase.is_some() && on_price { ChartType::Rebase } else { ChartType::Indicator };
                lines.push(Chart { id, item: item.id.clone(), data, chart_type, panel_id });
            }
            lines.sort_by(|a, b| a.id.cmp(&b.id));
            charts.extend(lines);

            if rebase.is_none() && matches!(item.info, Facts::Stock(_)) {
                let data = (start..item.dates.len()).zip(&dates).map(|(i, date)| {
                    let before = if i > 0 { item.close[i - 1] } else { item.open[i] };
                    let rose = item.close[i].partial_cmp(&before) != Some(Ordering::Less);
                    let volume = Some(item.volume[i]).filter(|v| v.is_finite()).unwrap_or(0.0);
                    ChartData { date: date.clone(), value: (volume, f64::from(u8::from(rose)), 0.0, 0.0) }
                }).collect();
                charts.push(Chart { id: format!("{}_volume", item.id), item: item.id.clone(), data, chart_type: ChartType::Volume, panel_id: 0 });
            }
        }
        charts
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::check::check;
    use crate::market::{Formula, Index, Position, Reported, Row, Stock, Year};
    use crate::timeframe::parse_day;

    /// Prices for the days from 1 January 2025, one a day
    fn item(info: Facts, id: &str, closes: &[f64], plan: &Plan) -> (String, Rc<Item>) {
        let dates: Vec<String> = (0..closes.len() as i32).map(|i| date_of(parse_day("2025-01-01").unwrap() + i).to_string()).collect();
        let rows: Vec<Row> = dates.iter().zip(closes).enumerate().map(|(i, (date, close))| {
            Row { date, open: close - 0.5, high: close + 1.0, low: close - 1.0, close: *close, volume: 100.0 * (i + 1) as f64, turnover: f64::NAN, change: f64::NAN }
        }).collect();
        (id.to_string(), Rc::new(Item::new(id, info, &rows, plan.timeframe)))
    }

    fn market(plan: &Plan) -> Market {
        let day = |date: &str| parse_day(date).unwrap();
        let reported = Reported { yield_from: Some(day("2025-01-02")), dividends: vec![(day("2025-01-04"), 0.3)], results: vec![(day("2025-01-03"), 2.0), (day("2025-01-06"), 3.0)] };
        let stock = |symbol: &str, mic: &str, quantity| Facts::Stock(Stock { isin: symbol.into(), symbol: symbol.into(), mic: mic.into(), quantity, ..Stock::default() });
        Market {
            daily: HashMap::new(),
            reported: HashMap::from([("UP".to_string(), reported)]),
            yearly: HashMap::from([("UP".to_string(), vec![Year { year: 2024, published: Some(day("2025-01-05")), kind: "company".into(), shares: Some(10.0), revenue: Some(50.0), owners_equity: Some(30.0), ..Year::default() }])]),
            items: HashMap::from([
                item(stock("UP", "XLJU", Some(10)), "UP", &[10.0, 11.0, 12.0, 13.0, 14.0, 15.0], plan),
                item(stock("DOWN", "XZAG", Some(20)), "DOWN", &[20.0, 19.0, 18.0, 17.0, 16.0, 15.0], plan),
                item(stock("TURN", "XLJU", None), "TURN", &[10.0, 9.0, 8.0, 7.0, 8.0, 11.0], plan),
                // listed two days ago
                item(stock("NEW", "XLJU", Some(1)), "NEW", &[5.0, 6.0], plan),
                item(Facts::Index(Index { symbol: "INDEX".into(), mic: "XLJU".into(), ..Index::default() }), "INDEX", &[100.0, 100.0, 100.0, 100.0, 100.0, 200.0], plan),
            ]),
            stocks: ["UP", "DOWN", "TURN", "NEW"].map(String::from).to_vec(),
            indexes: vec!["INDEX".into()],
            portfolio: Some(vec![Position { symbol: "UP".into(), owned: 3.0, average_price: Some(12.0), gain: Some(25.0), share: Some(100.0), days_held: Some(4.0) }]),
        }
    }

    fn try_run(script: &str) -> Result<Response, ScriptError> {
        let plan = check(parser_core::parse_script(script)?, parse_day("2025-01-06").unwrap())?;
        let market = market(&plan);
        run(&plan, &market)
    }

    fn result(script: &str) -> Response {
        try_run(script).unwrap_or_else(|e| panic!("{script}: {}", e.message))
    }

    fn id(item: &MatchingItem) -> String {
        match &item.item {
            Facts::Stock(s) => s.symbol.clone(),
            Facts::Index(i) => i.symbol.clone(),
            Facts::Derived(Formula { id }) => id.clone(),
        }
    }

    fn ids(script: &str) -> String {
        result(script).matching_items.iter().map(id).collect::<Vec<_>>().join(" ")
    }

    /// Stocks that meet a condition
    fn screen(condition: &str) -> String {
        ids(&format!("FILTER(items=[stocks], conditions=[{condition}])"))
    }

    /// Latest value of a calculation for UP
    fn up(expression: &str) -> f64 {
        let response = result(&format!("x = {expression}\nSORT(items=[UP], property=x)"));
        match response.matching_items[0].extra_data.get("x") {
            Some(ExtraValue::Number(n)) => *n,
            _ => f64::NAN,
        }
    }

    #[test]
    fn calculates_with_everything() {
        for (expression, value) in [
            ("close", 15.0), ("open", 14.5), ("high - low", 2.0), ("price * 2 + 1", 31.0), ("volume", 600.0), ("close[2]", 13.0),
            ("AVG(volume, 3)", 500.0), ("SUM(volume, 2)", 1100.0), ("HIGHEST(high, 3)", 16.0), ("HIGHEST(high, 3)[1]", 15.0), ("LOWEST(4)", 11.0),
            ("MA(3)", 14.0), ("MA(close, 3)", 14.0), ("MA(high - low, 3)", 2.0), ("MA(3, DOWN)", 16.0), ("DOWN / 5", 3.0), ("close / DOWN[1]", 15.0 / 16.0),
            ("CHANGE(5)", 50.0), ("CHANGE(volume, 1)", 20.0), ("change", 100.0 / 14.0), ("ABS(DOWN - 20)", 5.0), ("MAX(open, close, 3)", 15.0), ("MIN(open, close)", 14.5),
            ("COUNT(close > 12, 4)", 3.0), ("SINCE(close = 12)", 3.0), ("market_cap", 150.0), ("-close", -15.0), ("pe", 5.0), ("pe[1]", 7.0), ("pe[4]", f64::NAN), ("eps", 3.0),
            ("payout", 10.0), ("revenue", 50.0), ("revenue[1]", 50.0), ("revenue[2]", f64::NAN), ("pb", 5.0), ("pb > 4 AND roe > 1", f64::NAN), ("dividend_yield", 2.0), ("dividend_yield[3]", 0.0), ("dividend_yield[5]", f64::NAN), ("10 / (5 - 5)", f64::NAN),
            ("owned * close", 45.0), ("average_price", 12.0), ("MA(20)", f64::NAN), ("MA(20 / 10)", 14.5),
        ] {
            let found = up(expression);
            assert!((found - value).abs() < 1e-9 || (found.is_nan() && value.is_nan()), "{expression} is {found}, not {value}");
        }
    }

    #[test]
    fn names_of_a_script_go_before_the_words_of_reports() {
        assert_eq!(ids("equity = close * 2\nSORT(items=[stocks], property=equity, dir=desc, limit=1)"), "UP");
        assert_eq!(ids("f(debt) = close > debt\nFILTER(items=[stocks], conditions=[f(12)])"), "UP DOWN");
        assert_eq!(screen("revenue > 40"), "UP");
        assert_eq!(screen("revenue > 40 OR roe > 0"), "UP");
    }

    #[test]
    fn screens() {
        assert_eq!(screen("price > 12"), "UP DOWN");
        assert_eq!(screen("close > close[1], country = si"), "UP TURN NEW");
        assert_eq!(screen("CROSSES_ABOVE(close, MA(3))[1]"), "TURN");
        assert_eq!(screen("CROSSES_ABOVE(close, 10)"), "TURN");
        assert_eq!(screen("CROSSES_BELOW(close, 15.5)"), "DOWN");
        assert_eq!(screen("SINCE(CROSSES_BELOW(close, 9.5)) < 10"), "TURN");
        assert_eq!(screen("close < 7 OR close > 12 AND country = hr"), "DOWN NEW");
        assert_eq!(screen("NOT country = si"), "DOWN");
        assert_eq!(screen("owned = 0 AND price > 10"), "DOWN TURN");
        assert_eq!(screen("gain > 20"), "UP");
        assert_eq!(screen("symbol = \"up\""), "UP");
    }

    #[test]
    fn a_missing_value_never_matches() {
        // NEW has two prices, so no MA(3)
        assert_eq!(screen("MA(3) < 1000"), "UP DOWN TURN");
        assert_eq!(screen("MA(3) > 1000"), "");
        assert_eq!(screen("NOT MA(3) > 1000"), "UP DOWN TURN");
        assert_eq!(screen("MA(3) != 5"), "UP DOWN TURN");
        // but one answer can be enough
        assert_eq!(screen("MA(3) > 1000 OR price = 6"), "NEW");
        assert_eq!(screen("market_cap < 1000"), "UP DOWN NEW");
        // and it is last, however it is sorted
        assert_eq!(ids("SORT(items=[stocks], property=MA(3), dir=asc)"), "TURN UP DOWN NEW");
        assert_eq!(ids("SORT(items=[stocks], property=MA(3), dir=desc)"), "DOWN UP TURN NEW");
    }

    #[test]
    fn names() {
        let script = "n = 3\nmine = [UP, DOWN]\nstrength = close / MA(n)\nstrong = strength > 1\nFILTER(items=[mine, TURN], conditions=[strong]) & SORT(property=strength, dir=desc, limit=n)";
        let response = result(script);
        assert_eq!(response.matching_items.iter().map(id).collect::<Vec<_>>(), ["TURN", "UP"]);
        assert_eq!(response.matching_items[1].extra_data, HashMap::from([("strength".to_string(), ExtraValue::Number(15.0 / 14.0))]));
    }

    #[test]
    fn definitions_with_settings() {
        let above = "above(n=2, of=close) = of > MA(of, n)\n";
        assert_eq!(ids(&format!("{above}FILTER(items=[stocks], conditions=[above(3) AND above])")), "UP TURN");
        assert_eq!(ids(&format!("{above}FILTER(items=[stocks], conditions=[above(1 + 1, volume)])")), "UP DOWN TURN NEW");
        // a definition in another, and a setting with the name of something else
        let script = "n = 99\nhalf(n) = n / 2\nquarter(x) = half(half(x))\nback(n) = close[n]\nSORT(items=[UP], property=quarter(close) + back(2) + n)";
        assert_eq!(result(script).matching_items[0].extra_data["quarter(close)+back(2)+n"], ExtraValue::Number(15.0 / 4.0 + 13.0 + 99.0));
        // its lines have names that the website can find
        assert_eq!(charts(&format!("{above}strength = close / MA(2)\nCHART(items=[UP, above(3), above, strength])")).iter().map(|c| (c.0.as_str(), c.1)).collect::<Vec<_>>(),
            [("UP", 0), ("above(2, close)_UP", 9), ("above(3, close)_UP", 8), ("strength_UP", 10), ("UP_volume", 0)]);
        assert_eq!(ids("ratio(a, b) = a / b\nFILTER(items=[ratio(UP, DOWN)], conditions=[price > 0])"), "UP/DOWN");
    }

    #[test]
    fn many_definitions_stay_fast() {
        let chain = |body: &str| (1..30).fold("f0(x) = x\n".to_string(), |all, i| all + &format!("f{i}(x) = {}\n", body.replace('f', &format!("f{}", i - 1)))) + "FILTER(items=[stocks], conditions=[f29(close) > 0])";
        assert_eq!(ids(&chain("f(x) + f(x)")), "UP DOWN TURN NEW");
        assert!(try_run(&chain("f(x * 2) + f(x * 3)")).is_err_and(|e| e.message.ends_with("is too long to calculate")));
    }

    #[test]
    fn columns_keep_their_names() {
        let columns = |script: &str| {
            let mut keys: Vec<String> = result(script).matching_items[0].extra_data.keys().cloned().collect();
            keys.sort();
            keys.join(" | ")
        };
        assert_eq!(columns("FILTER(items=[UP], conditions=[BBUP(2, 2) > 1 AND price > 0 AND country = si AND MA(3) < 99])"), "BBUP_2,2 | MA_3 | country");
        assert_eq!(columns("SORT(items=[UP], property=MA(2) / MA(3))"), "MA_2/MA_3");
        assert_eq!(columns("FILTER(items=[UP], conditions=[CROSSES_ABOVE(close - open, AVG(volume, 2)) OR close > (open + low) / 2 * 1])"), "(open+low)/2*1 | AVG(volume, 2) | close | close-open");
    }

    #[test]
    fn groups() {
        let script = "FILTER(items=[stocks], conditions=[price > 0]) & GROUP(conditions=[price > 12], name=\"High\") & CHART(items=[\"High\", INDEX], rebase=100)";
        let response = result(script);
        assert_eq!(response.matching_items.iter().map(id).collect::<Vec<_>>(), ["UP", "DOWN", "INDEX"]);
        assert_eq!(response.matching_items[0].extra_data["group"], ExtraValue::Text("High".into()));
        let charts = response.charts.unwrap();
        assert_eq!((charts[0].chart_type, charts[0].data[0].value.0, charts[0].data[5].value.0), (ChartType::Rebase, 100.0, 150.0));
    }

    fn charts(script: &str) -> Vec<(String, i32, usize)> {
        result(script).charts.unwrap().into_iter().map(|c| (c.id, c.panel_id, c.data.len())).collect()
    }

    #[test]
    fn draws_indicators_with_their_items() {
        let found = charts("CHART(items=[UP, MA(3), RSI(2), close / MA(2), volume, INDEX])");
        let expected = [("UP", 0, 6), ("MA_3_UP", 0, 4), ("RSI_2_UP", 1, 4), ("close/MA_2_UP", 8, 5), ("volume_UP", 6, 6), ("UP_volume", 0, 6), ("INDEX", 0, 6)];
        assert_eq!(found, expected.map(|(id, panel, len)| (id.to_string(), panel, len)));
        // an indicator with a symbol brings its item
        assert_eq!(charts("CHART(items=[INDEX, RSI(2, UP)])").iter().map(|c| c.0.as_str()).collect::<Vec<_>>(), ["INDEX", "UP", "RSI_2_UP", "UP_volume"]);
        // and those of a filter are drawn too, but not what has no place on the price
        let filter = "FILTER(items=[UP], conditions=[MA(3) > 0 AND AVG(volume, 2) > 0 AND HIGHEST(high, 2)[1] > 0]) & CHART()";
        assert_eq!(charts(filter).iter().map(|c| c.0.as_str()).collect::<Vec<_>>(), ["UP", "HIGHEST(high, 2)_UP", "MA_3_UP", "UP_volume"]);
    }

    #[test]
    fn indicators_know_the_prices_before_the_chart() {
        assert_eq!(charts("CHART(items=[UP, MA(3)], from=2025-01-05)"), [("UP".into(), 0, 2), ("MA_3_UP".into(), 0, 2), ("UP_volume".into(), 0, 2)]);
        let needs = |script: &str| {
            let plan = check(parser_core::parse_script(script).unwrap(), parse_day("2025-01-06").unwrap()).unwrap();
            (plan.from.map(|d| date_of(d).to_string()).unwrap_or_default(), plan.history)
        };
        assert_eq!(needs("CHART(items=[UP], from=1y)"), ("2024-01-06".into(), false));
        assert_eq!(needs("x = MA(3)\nFILTER(items=[UP], conditions=[x > 1]) & CHART(from=2025-01-05)"), ("2025-01-05".into(), true));
        // the candles that have a price on or after that day
        assert_eq!(charts("CHART(items=[UP], from=2025-01-05, timeframe=1w)")[0].2, 2);
        assert_eq!(charts("CHART(items=[UP], from=2025-01-06, timeframe=1w)")[0].2, 1);
    }

    #[test]
    fn formulas_are_items() {
        let response = result("half = (UP + DOWN) / 2\nFILTER(items=[half, UP / NEW], conditions=[price > 0 AND MA(2) > 0]) & CHART()");
        assert_eq!(response.matching_items.iter().map(id).collect::<Vec<_>>(), ["(UP+DOWN)/2", "UP/NEW"]);
        let charts = response.charts.unwrap();
        assert_eq!((charts[0].data.len(), charts[0].data[0].value), (6, (15.0, 14.5, 16.0, 14.0)));
        // only the days that both have
        assert_eq!(charts[2].data.len(), 2);
        assert!(screen("country = si AND DOWN / UP > 0").starts_with("UP"));
        assert_eq!(ids("FILTER(items=[UP / DOWN], conditions=[country = si])"), "");
    }

    #[test]
    fn explains_mistakes() {
        for (script, message, place) in [
            ("FILTER(conditions=[price > 1])", "The first command needs items=[...]", "FILTER"),
            ("CHART(items=[UP]) & SORT(property=price)", "CHART must be the last command", "CHART"),
            ("FILTER(items=[stocks])", "FILTER needs conditions=[...], for example conditions=[RSI(14) < 30]", "FILTER"),
            ("FILTER(items=[stocks], conditions=[RSI(14)])", "This is not a condition. Compare it with something, for example RSI(14) < 30", "RSI(14)"),
            ("FILTER(items=[stocks], conditions=[RSI(14) > 50 AND MA(5)])", "This is not a condition. Compare it with something, for example RSI(14) < 30", "MA(5)"),
            ("FILTER(items=[stocks], conditions=[SMA(5) > 1])", "Unknown function: SMA. Did you mean MA?", "SMA(5)"),
            ("FILTER(items=[stocks], conditions=[XYZXYZ(5) > 1])", "Unknown function: XYZXYZ", "XYZXYZ(5)"),
            ("FILTER(items=[stocks], conditions=[RSI(0) > 1])", "RSI needs lengths of 1 or more", "0"),
            ("FILTER(items=[stocks], conditions=[RSI > 1])", "RSI needs brackets, for example RSI(14)", "RSI"),
            ("FILTER(items=[stocks], conditions=[AVG(volume) > 1])", "AVG needs other numbers in its brackets, for example AVG(volume, 20)", "AVG(volume)"),
            ("FILTER(items=[stocks], conditions=[ATR(volume, 5) > 1])", "ATR needs whole candles, so only a symbol can stand here", "volume"),
            ("FILTER(items=[stocks], conditions=[owned[3] > 1])", "Only the latest value of owned is known, not the earlier ones", "owned"),
            ("FILTER(items=[stocks], conditions=[close[1.5] > 1])", "The number in square brackets says how many candles ago, for example close[5]", "1.5"),
            ("FILTER(items=[stocks], conditions=[country > si])", "Text can only be compared with = and !=", "country > si"),
            ("FILTER(items=[stocks], conditions=[symbol = UP])", "Text and a number can't be compared. Text needs quotes, for example symbol = \"KRKG\"", "symbol = UP"),
            ("close = 5 CHART(items=[UP])", "close already means something else. Choose another name", "close"),
            ("a = 5 a = 6 CHART(items=[UP])", "The name a is used twice", "a"),
            ("a = b + 1 b = 5 CHART(items=[UP])", "The name b is used before it gets its meaning", "b"),
            ("a = a CHART(items=[a])", "The name a is used before it gets its meaning", "a"),
            ("f(n) = MA(n) CHART(items=[UP, f])", "f needs other things in its brackets: f(n)", "f"),
            ("f(n) = f(n) CHART(items=[UP, f(3)])", "The name f is used before it gets its meaning", "f(n)"),
            ("f(n, n) = n CHART(items=[UP])", "The name n is used twice", "n"),
            ("f(high) = high CHART(items=[UP])", "high already means something else. Choose another name", "high"),
            ("f(n=0) = MA(n) CHART(items=[UP])", "MA needs lengths of 1 or more", "0"),
            ("x = MA(5) CHART(items=[UP, x(3)])", "x has no settings, so write it without brackets", "x(3)"),
            ("CHART(items=[UP], from=2026-01-01)", "`from` is later than `to`", "2026-01-01"),
            ("CHART(items=[UP], from=2024-02-31)", "This day does not exist: 2024-02-31", "2024-02-31"),
            ("CHART(items=[5 + 5])", "There is no item here, only a number", "5 + 5"),
            ("CHART(items=[\"Nope\"])", "There is no group with the name \"Nope\"", "\"Nope\""),
            ("CHART(items=[prev])", "There is nothing before the first command, so it can't use `prev`", "prev"),
            ("SORT(items=[stocks], property=price, dir=up)", "`dir` is asc (lowest first) or desc (highest first)", "up"),
        ] {
            let error = try_run(script).expect_err(script);
            let span = error.span.unwrap();
            assert_eq!((error.message.as_str(), &script[span.start..span.end]), (message, place), "{script}");
        }
    }

    #[test]
    fn says_what_does_nothing() {
        let plan = check(parser_core::parse_script("SORT(items=[UP], property=price, limt=2) & FILTER(items=[DOWN], conditions=[price > 1], from=2025-01-01) & CHART(limit=3)").unwrap(), 800_000).unwrap();
        assert_eq!(plan.notes.iter().map(|n| n.message.as_str()).collect::<Vec<_>>(), [
            "SORT has no setting `limt`, so it does nothing. Did you mean limit?",
            "`items` does nothing here: only the first command and CHART can choose items",
            "`from` does nothing here: it belongs in the first command or in CHART",
            "CHART has no setting `limit`, so it does nothing.",
        ]);
        assert_eq!(plan.unknown_word("volum"), "Unknown word: volum. Did you mean volume?");
        assert_eq!(plan.unknown_word("KRKK"), "There is no stock or index with the symbol KRKK");
    }

    #[test]
    fn long_calculations_stay_fast() {
        let mut script = "a0 = close\n".to_string();
        for i in 1..60 {
            script += &format!("a{i} = a{0} + a{0}\n", i - 1);
        }
        script += "FILTER(items=[stocks], conditions=[a59 > 0, a59 > UP]) & CHART()";
        assert_eq!(ids(&script), "UP DOWN TURN NEW");
    }
}
