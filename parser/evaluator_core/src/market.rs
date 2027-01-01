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
    fn reads_what_the_backend_sends() {
        let text = r#"[{"id":1,"date":"2025-01-24","open_value":null,"high_value":"2","low_value":"1","last_value":"1.5","change_prev_close_percentage":"-1.00","turnover":null}]"#;
        let rows: Vec<Row> = serde_json::from_str(text).unwrap();
        assert!(rows[0].open.is_nan() && rows[0].volume.is_nan() && rows[0].close == 1.5 && rows[0].change == -1.0);
    }
}
