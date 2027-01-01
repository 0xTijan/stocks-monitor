//! What the website gets back. The names and shapes here are used in frontend/src/types/types.ts.
use crate::market::Info;
use serde::Serialize;
use std::collections::HashMap;

#[derive(Debug, Serialize)]
pub struct Response {
    pub charts: Option<Vec<Chart>>,
    pub matching_items: Vec<MatchingItem>,
    /// Parts of the script that do nothing
    pub notes: Vec<Mistake>,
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
