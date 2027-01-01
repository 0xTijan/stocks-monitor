//! What the website gets back. The names and shapes here are used in frontend/src/types/types.ts.
use crate::market::Info;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Default, Serialize)]
pub struct Response {
    pub backtest: Option<Backtest>,
    pub charts: Option<Vec<Chart>>,
    pub matching_items: Vec<MatchingItem>,
    /// Parts of the script that do nothing
    pub notes: Vec<Mistake>,
}

/// What a strategy would have done. The lists have one value for every day, in the evening.
#[derive(Debug, Default, Serialize)]
pub struct Backtest {
    pub dates: Vec<String>,
    pub values: Vec<f64>,
    /// Part of the value that is not invested
    pub cash: Vec<f64>,
    /// Money paid in, in the morning
    pub flows: Vec<f64>,
    pub trades: Vec<Trade>,
    /// What it has at the end
    pub owned: Vec<Owned>,
    pub against: Comparison,
    /// Fees of the trades, and of the account
    pub from_fees: f64,
    pub monthly_fees: f64,
    /// Days when something it owned changed so much that the prices are probably wrong
    pub jumps: Vec<Jump>,
    /// How many companies it could choose from
    pub companies: usize,
    /// Times that the money was not enough for one share
    pub too_expensive: usize,
}

#[derive(Debug, Serialize)]
pub struct Trade {
    pub date: String,
    pub symbol: String,
    /// Negative when they were sold
    pub shares: f64,
    pub price: f64,
    pub fee: f64,
    /// Of a sale, after all fees
    pub gain: Option<f64>,
    pub gain_percent: Option<f64>,
    /// Part of all shares that were traded that day, if it is known
    pub part: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct Owned {
    pub symbol: String,
    pub shares: f64,
    pub value: f64,
    pub cost: f64,
}

/// Such a change in one day is mostly a share split that the prices were not corrected for
#[derive(Debug, Serialize)]
pub struct Jump {
    pub symbol: String,
    pub date: String,
    pub times: f64,
}

/// The same money in something else. Without a symbol it is in all companies of the test.
#[derive(Debug, Default, Serialize)]
pub struct Comparison {
    pub symbol: Option<String>,
    pub values: Vec<f64>,
}

#[derive(Debug, Serialize)]
pub struct MatchingItem {
    pub item: Info,
    /// Values that were needed for the result, such as RSI_14
    pub extra_data: HashMap<String, ExtraValue>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub enum ExtraValue {
    Number(f64),
    Text(String),
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Chart {
    /// `KRKG` for its price, `RSI_14_KRKG` for a line of it, `KRKG_volume` for its volume
    pub id: String,
    /// The item it belongs to
    pub item: String,
    pub data: Vec<ChartData>,
    pub chart_type: ChartType,
    /// 0 is the price, the others are below it
    pub panel_id: i32,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub enum ChartType {
    Volume,
    Price,
    Indicator,
    Rebase,
}

/// Prices are (close, open, high, low), lines (value, 0, 0, 0), volume (volume, 1 if the price rose, 0, 0)
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ChartData {
    pub date: String,
    pub value: (f64, f64, f64, f64),
}

/// A message about a place in the script. The places count UTF-16 units, as JavaScript does.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Mistake {
    pub message: String,
    pub start: Option<usize>,
    pub end: Option<usize>,
    /// Counted from 1
    pub line: Option<usize>,
}

/// What is known about a script without running it
#[derive(Debug, Default, Serialize)]
pub struct Checked {
    pub error: Option<Mistake>,
    pub notes: Vec<Mistake>,
    pub definitions: Vec<Definition>,
}

/// A name with its meaning, which can be saved as an indicator
#[derive(Debug, PartialEq, Serialize)]
pub struct Definition {
    pub name: String,
    pub code: String,
    pub params: Vec<Setting>,
    /// Has a value for every candle of any company, so it can be in the menu of the indicators
    pub drawable: bool,
}

#[derive(Debug, PartialEq, Serialize)]
pub struct Setting {
    pub name: String,
    /// The usual one, if it is a number
    pub value: Option<f64>,
}

impl Mistake {
    pub fn new(error: &parser_core::ast::ScriptError, script: &str) -> Self {
        let place = |byte: usize| script.get(..byte).map(|before| before.encode_utf16().count());
        Self {
            message: error.message.clone(),
            start: error.span.and_then(|s| place(s.start)),
            end: error.span.and_then(|s| place(s.end)),
            line: error.span.and_then(|s| script.get(..s.start)).map(|before| before.matches('\n').count() + 1),
        }
    }
}
