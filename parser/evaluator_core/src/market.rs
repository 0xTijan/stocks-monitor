//! Prices and facts of the items: what the backend sends, and how the calculations see it
use crate::timeframe::{Day, Timeframe, parse_day};
use serde::{Deserialize, Deserializer, Serialize};
use std::collections::HashMap;
use std::rc::Rc;

/// PostgreSQL sends decimals as text
fn decimal<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Option<f64>, D::Error> {
    Ok(Option::<&str>::deserialize(deserializer)?.and_then(|text| text.parse().ok()))
}

/// The same in the many price rows, where a missing number is NaN
fn number<'de, D: Deserializer<'de>>(deserializer: D) -> Result<f64, D::Error> {
    Ok(decimal(deserializer)?.unwrap_or(f64::NAN))
}

fn missing() -> f64 {
    f64::NAN
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Stock {
    pub isin: String,
    pub mic: String,
    pub symbol: String,
    pub name: Option<String>,
    pub nace: Option<String>,
    pub sector_id: Option<String>,
    pub sector_name: Option<String>,
    pub first_trading_date: Option<String>,
    pub quantity: Option<u64>,
    pub description: Option<String>,
    pub logo_url: Option<String>,
    pub website_url: Option<String>,
    #[serde(deserialize_with = "decimal")]
    pub last_price: Option<f64>,
    #[serde(deserialize_with = "decimal")]
    pub change_prev_close_percentage: Option<f64>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct Index {
    pub isin: String,
    pub mic: String,
    pub symbol: String,
    pub name: Option<String>,
    #[serde(deserialize_with = "decimal")]
    pub last_value: Option<f64>,
    #[serde(deserialize_with = "decimal")]
    pub change_prev_close_percentage: Option<f64>,
}

#[derive(Debug, Clone, Serialize)]
pub struct Formula {
    pub id: String,
}

#[derive(Debug, Clone, Serialize)]
pub enum Info {
    Stock(Stock),
    Index(Index),
    /// A calculation such as KRKG / SBITOP
    Derived(Formula),
}

/// Dividends and yearly results of a company, corrected for share splits like the prices.
/// What a script sees on a day is only what was public on that day.
#[derive(Debug, Default, Deserialize)]
pub struct Reported {
    /// First day with a known dividend yield. None when nothing is known about the dividends.
    #[serde(default, deserialize_with = "day")]
    pub yield_from: Option<Day>,
    /// The first day without the right to the dividend, and euros per share. Oldest first.
    #[serde(deserialize_with = "days")]
    pub dividends: Vec<(Day, f64)>,
    /// The day of publication, and earnings per share in euros. Oldest first, one for each year.
    #[serde(deserialize_with = "days")]
    pub results: Vec<(Day, f64)>,
}

fn day<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Option<Day>, D::Error> {
    Ok(Option::<String>::deserialize(deserializer)?.and_then(|text| parse_day(&text)))
}

fn days<'de, D: Deserializer<'de>>(deserializer: D) -> Result<Vec<(Day, f64)>, D::Error> {
    let rows = Vec::<(String, f64)>::deserialize(deserializer)?;
    Ok(rows.into_iter().filter_map(|(date, value)| Some((parse_day(&date)?, value))).collect())
}

/// A dividend does not fall on the same day every year, so the one of a year ago counts a bit longer than a year...
const DIVIDEND_LASTS: Day = 400;
/// ...but not together with the new one
const DIVIDENDS_OF_A_YEAR: Day = 300;
/// Results are this old when the next ones are long overdue
const RESULT_LASTS: Day = 550;

impl Reported {
    /// Dividends of a year for one share, as known on a day
    pub fn dividends_on(&self, day: Day) -> f64 {
        if self.yield_from.is_none_or(|from| day < from) {
            return f64::NAN;
        }
        let past = &self.dividends[..self.dividends.partition_point(|(ex, _)| *ex <= day)];
        match past.last() {
            Some((last, _)) if day - last <= DIVIDEND_LASTS => past.iter().filter(|(ex, _)| last - ex < DIVIDENDS_OF_A_YEAR).map(|(_, amount)| amount).sum(),
            _ => 0.0,
        }
    }

    /// Earnings per share of the last year with published results
    pub fn earnings_on(&self, day: Day) -> f64 {
        let past = &self.results[..self.results.partition_point(|(published, _)| *published <= day)];
        past.last().filter(|(published, _)| day - published <= RESULT_LASTS).map_or(f64::NAN, |(_, eps)| *eps)
    }
}

/// The main numbers of one yearly report, in euros. The same words have the same formulas as in frontend/src/lib/fundamentals.ts.
#[derive(Debug, Default, Clone, Deserialize)]
#[serde(default)]
pub struct Year {
    pub year: i32,
    #[serde(deserialize_with = "day")]
    pub published: Option<Day>,
    /// "company", "bank" or "insurer"
    pub kind: String,
    /// Those that others than the company itself own, as shares of today
    pub shares: Option<f64>,
    pub revenue: Option<f64>,
    pub operating_profit: Option<f64>,
    pub depreciation: Option<f64>,
    pub owners_profit: Option<f64>,
    pub assets: Option<f64>,
    pub current_assets: Option<f64>,
    pub cash: Option<f64>,
    pub equity: Option<f64>,
    pub owners_equity: Option<f64>,
    pub current_liabilities: Option<f64>,
    pub debt: Option<f64>,
    pub leases: Option<f64>,
    pub operating_cash: Option<f64>,
    pub investments: Option<f64>,
}

/// Says nothing when the second one isn't above zero: a company with negative equity has no return on it
fn ratio(a: Option<f64>, b: Option<f64>) -> Option<f64> {
    b.filter(|b| *b > 0.0).and_then(|b| Some(a? / b))
}
fn percent(a: Option<f64>, b: Option<f64>) -> Option<f64> {
    ratio(a, b).map(|r| r * 100.0)
}
/// A loss in one of the years can't be a part of the other
fn growth(before: Option<f64>, now: Option<f64>) -> Option<f64> {
    now.filter(|now| *now >= 0.0).and_then(|_| ratio(now, before)).map(|r| (r - 1.0) * 100.0)
}

impl Year {
    fn ebitda(&self) -> Option<f64> {
        Some(self.operating_profit? + self.depreciation?)
    }
    fn net_debt(&self) -> Option<f64> {
        Some(self.debt? + self.leases.unwrap_or(0.0) - self.cash?)
    }
    fn free_cash(&self) -> Option<f64> {
        Some(self.operating_cash? - self.investments?)
    }

    /// A number of this year, with the price of a day and the year before
    pub fn number(&self, word: &str, price: f64, before: Option<&Year>) -> Option<f64> {
        // the debt of banks and insurers is the money of their customers
        let for_companies = matches!(word, "ps" | "ev_ebitda" | "fcf_yield" | "ebitda" | "free_cash_flow" | "operating_margin" | "debt" | "net_debt" | "net_debt_ebitda" | "current_ratio");
        if for_companies && self.kind != "company" || word == "net_margin" && self.kind == "bank" {
            return None;
        }
        let value = || self.shares.map(|shares| shares * price);
        match word {
            "pb" => ratio(value(), self.owners_equity),
            "ps" => ratio(value(), self.revenue),
            "ev_ebitda" => {
                // others own a part of its subsidiaries
                let others = self.equity.unwrap_or(0.0) - self.owners_equity.or(self.equity).unwrap_or(0.0);
                ratio(Some(value()? + self.net_debt()? + others), self.ebitda())
            }
            "fcf_yield" => percent(self.free_cash(), value()),
            "revenue" => self.revenue,
            "revenue_growth" => growth(before?.revenue, self.revenue),
            "ebitda" => self.ebitda(),
            "net_profit" => self.owners_profit,
            "profit_growth" => growth(before?.owners_profit, self.owners_profit),
            "free_cash_flow" => self.free_cash(),
            "operating_margin" => percent(self.operating_profit, self.revenue),
            "net_margin" => percent(self.owners_profit, self.revenue),
            "roe" => percent(self.owners_profit, self.owners_equity),
            "roa" => percent(self.owners_profit, self.assets),
            "assets" => self.assets,
            "equity" => self.owners_equity,
            "cash" => self.cash,
            "debt" => self.debt,
            "net_debt" => self.net_debt(),
            "net_debt_ebitda" => ratio(self.net_debt(), self.ebitda()),
            "equity_ratio" => percent(self.equity, self.assets),
            "current_ratio" => ratio(self.current_assets, self.current_liabilities),
            _ => None,
        }
    }
}

/// The newest year that was published by a day, unless the next one is long overdue
pub fn year_on(years: &[Year], day: Day) -> Option<&Year> {
    let known = years.iter().filter(|y| y.published.is_some_and(|published| published <= day)).max_by_key(|y| y.year)?;
    Some(known).filter(|y| day - y.published.unwrap() <= RESULT_LASTS)
}

/// One day of a stock or an index
#[derive(Debug, Deserialize)]
pub struct Row<'a> {
    pub date: &'a str,
    #[serde(alias = "open_price", alias = "open_value", deserialize_with = "number")]
    pub open: f64,
    #[serde(alias = "high_price", alias = "high_value", deserialize_with = "number")]
    pub high: f64,
    #[serde(alias = "low_price", alias = "low_value", deserialize_with = "number")]
    pub low: f64,
    #[serde(alias = "last_price", alias = "last_value", deserialize_with = "number")]
    pub close: f64,
    #[serde(default = "missing", deserialize_with = "number")]
    pub volume: f64,
    #[serde(default = "missing", deserialize_with = "number")]
    pub turnover: f64,
    #[serde(default = "missing", alias = "change_prev_close_percentage", deserialize_with = "number")]
    pub change: f64,
}

/// One item with its candles, oldest first. Every list has one value for each candle; NaN is a missing one.
#[derive(Debug, Clone)]
pub struct Item {
    pub id: String,
    pub info: Info,
    /// First calendar day of each candle
    pub dates: Vec<Day>,
    /// Last day with a price in each candle
    pub ends: Vec<Day>,
    pub open: Vec<f64>,
    pub high: Vec<f64>,
    pub low: Vec<f64>,
    pub close: Vec<f64>,
    pub volume: Vec<f64>,
    pub turnover: Vec<f64>,
    /// Change on the last day of the candle, in %
    pub change: Vec<f64>,
}

impl Item {
    pub fn empty(id: &str, info: Info) -> Self {
        let none = Vec::new;
        Self { id: id.to_string(), info, dates: vec![], ends: vec![], open: none(), high: none(), low: none(), close: none(), volume: none(), turnover: none(), change: none() }
    }

    /// Merges the days into candles. Days without a price are left out.
    pub fn new(id: &str, info: Info, rows: &[Row], timeframe: Timeframe) -> Self {
        let mut item = Self::empty(id, info);
        let mut bucket = None;
        let mut before = f64::NAN;
        for row in rows {
            let Some(day) = parse_day(row.date).filter(|_| !row.close.is_nan()) else { continue };
            let [open, high, low] = [row.open, row.high, row.low].map(|v| if v.is_nan() { row.close } else { v });
            let change = if row.change.is_nan() { (row.close / before - 1.0) * 100.0 } else { row.change };
            before = row.close;
            if bucket != Some(timeframe.bucket(day)) {
                bucket = Some(timeframe.bucket(day));
                item.dates.push(timeframe.start(day));
                item.ends.push(day);
                item.open.push(open);
                item.high.push(high);
                item.low.push(low);
                item.close.push(row.close);
                item.volume.push(row.volume);
                item.turnover.push(row.turnover);
                item.change.push(change);
                continue;
            }
            let last = item.dates.len() - 1;
            item.ends[last] = day;
            item.high[last] = item.high[last].max(high);
            item.low[last] = item.low[last].min(low);
            item.close[last] = row.close;
            item.volume[last] = add(item.volume[last], row.volume);
            item.turnover[last] = add(item.turnover[last], row.turnover);
            item.change[last] = change;
        }
        item
    }
}

/// A missing volume counts as nothing, unless both are missing
fn add(a: f64, b: f64) -> f64 {
    if a.is_nan() { b } else if b.is_nan() { a } else { a + b }
}

/// What the user owns of one item
#[derive(Debug, Clone, Deserialize)]
pub struct Position {
    pub symbol: String,
    pub owned: f64,
    pub average_price: Option<f64>,
    pub gain: Option<f64>,
    pub share: Option<f64>,
    pub days_held: Option<f64>,
}

/// What a broker charges
#[derive(Debug, Clone, Default, Deserialize)]
pub struct Fees {
    /// Of the value of a trade, in %
    pub percent: f64,
    /// At least this much for a trade
    pub minimum: f64,
    /// For the account, every month
    pub monthly: f64,
}

/// Everything a script works with
#[derive(Debug, Default)]
pub struct Market {
    pub items: HashMap<String, Rc<Item>>,
    /// The same with daily candles, only for strategy tests
    pub daily: HashMap<String, Rc<Item>>,
    /// Symbols of all stocks and all indexes, if the script uses them
    pub stocks: Vec<String>,
    pub indexes: Vec<String>,
    /// By ISIN, if the script uses them
    pub reported: HashMap<String, Reported>,
    /// The yearly reports by ISIN, if the script uses them
    pub yearly: HashMap<String, Vec<Year>>,
    /// None when nothing is known about the portfolio
    pub portfolio: Option<Vec<Position>>,
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::timeframe::date_of;

    fn row(date: &str, open: f64, high: f64, low: f64, close: f64, volume: f64) -> Row<'_> {
        Row { date, open, high, low, close, volume, turnover: f64::NAN, change: f64::NAN }
    }

    #[test]
    fn days_become_candles() {
        // Fri, Mon, Tue, a day without a price, then the next month
        let rows = [
            row("2025-01-24", 10.0, 12.0, 9.0, 11.0, 5.0),
            row("2025-01-27", 11.0, 14.0, 10.0, 13.0, f64::NAN),
            row("2025-01-28", 13.0, 15.0, 11.0, 12.0, 5.0),
            row("2025-01-29", 13.0, 15.0, 11.0, f64::NAN, 5.0),
            row("2025-02-03", 19.0, 21.0, 18.0, 20.0, f64::NAN),
        ];
        let item = |t: &str| Item::new("A", Info::Derived(Formula { id: "A".into() }), &rows, Timeframe::parse(t).unwrap());
        let weekly = item("1w");
        assert_eq!(weekly.dates.iter().map(|d| date_of(*d).to_string()).collect::<Vec<_>>(), ["2025-01-20", "2025-01-27", "2025-02-03"]);
        assert_eq!((&weekly.open, &weekly.high, &weekly.low, &weekly.close), (&vec![10.0, 11.0, 19.0], &vec![12.0, 15.0, 21.0], &vec![9.0, 10.0, 18.0], &vec![11.0, 12.0, 20.0]));
        let monthly = item("1m");
        assert_eq!((monthly.open[0], monthly.high[0], monthly.low[0], monthly.close[0], monthly.volume[0]), (10.0, 15.0, 9.0, 12.0, 10.0));
        assert!(monthly.volume[1].is_nan());
        let daily = item("1d");
        assert_eq!(daily.dates.len(), 4);
        assert!((daily.change[1] - 200.0 / 11.0).abs() < 1e-9);
    }

    #[test]
    fn reported_numbers_count_from_their_day() {
        let text = r#"{"yield_from":"2020-01-01","dividends":[["2020-07-22",4.25],["2021-07-21",5.0],["2021-12-15",1.0]],"results":[["2020-04-16",7.73],["2021-04-15",-1.0]]}"#;
        let company: Reported = serde_json::from_str(text).unwrap();
        let on = |date: &str| (company.dividends_on(parse_day(date).unwrap()), company.earnings_on(parse_day(date).unwrap()));
        assert!(on("2019-12-31").0.is_nan() && on("2020-04-15").1.is_nan());
        assert_eq!(on("2020-04-16"), (0.0, 7.73));
        assert_eq!(on("2020-07-22"), (4.25, 7.73));
        // never twice the same yearly dividend, although it came a day earlier
        assert_eq!([on("2021-07-20").0, on("2021-07-21").0, on("2021-12-15").0], [4.25, 5.0, 6.0]);
        assert_eq!(on("2021-04-15").1, -1.0);
        // no new dividend, and no new results
        assert_eq!(on("2023-01-25").0, 0.0);
        assert!(on("2022-11-01").1.is_nan());
        assert!(Reported::default().dividends_on(20000).is_nan());
    }

    #[test]
    fn years_count_from_their_report() {
        let text = r#"[{"year":2022,"published":"2024-04-10","kind":"company","revenue":80},
            {"year":2023,"published":"2024-04-10","kind":"company","shares":10,"revenue":100,"operating_profit":12,"depreciation":8,"owners_profit":10,"assets":200,
             "cash":5,"equity":110,"owners_equity":100,"debt":40,"leases":5,"operating_cash":18,"investments":6},
            {"year":2024,"published":"2025-04-08","kind":"company","shares":10,"revenue":90,"owners_profit":-5,"owners_equity":95,"assets":200}]"#;
        let years: Vec<Year> = serde_json::from_str(text).unwrap();
        let on = |date: &str, word: &str| {
            let year = year_on(&years, parse_day(date).unwrap())?;
            year.number(word, 15.0, years.iter().find(|y| y.year == year.year - 1))
        };
        assert_eq!(on("2024-04-09", "revenue"), None);
        assert_eq!([on("2024-04-10", "revenue"), on("2025-04-07", "revenue"), on("2025-04-08", "revenue")], [Some(100.0), Some(100.0), Some(90.0)]);
        // the newest one is overdue
        assert_eq!(on("2027-01-01", "revenue"), None);
        for (word, value) in [("pb", 1.5), ("ps", 1.5), ("net_debt", 40.0), ("ebitda", 20.0), ("ev_ebitda", 10.0), ("fcf_yield", 8.0), ("revenue_growth", 25.0), ("roe", 10.0),
            ("roa", 5.0), ("net_margin", 10.0), ("operating_margin", 12.0), ("equity_ratio", 55.0), ("net_debt_ebitda", 2.0), ("equity", 100.0)] {
            assert!((on("2024-05-01", word).unwrap() - value).abs() < 1e-9, "{word}");
        }
        // no profit before, and then a loss
        assert_eq!([on("2024-05-01", "profit_growth"), on("2025-05-01", "profit_growth"), on("2025-05-01", "net_debt")], [None, None, None]);
        assert_eq!(on("2025-05-01", "net_profit"), Some(-5.0));
        let bank = Year { kind: "bank".into(), ..years[1].clone() };
        assert_eq!((bank.number("net_debt", 15.0, None), bank.number("net_margin", 15.0, None), bank.number("pb", 15.0, None)), (None, None, Some(1.5)));
    }

    #[test]
    fn reads_what_the_backend_sends() {
        let text = r#"[{"id":1,"date":"2025-01-24","open_value":null,"high_value":"2","low_value":"1","last_value":"1.5","change_prev_close_percentage":"-1.00","turnover":null}]"#;
        let rows: Vec<Row> = serde_json::from_str(text).unwrap();
        assert!(rows[0].open.is_nan() && rows[0].volume.is_nan() && rows[0].close == 1.5 && rows[0].change == -1.0);
    }
}
