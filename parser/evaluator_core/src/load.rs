//! Loads what a checked script needs from the backend.
//! The addresses are relative: the website forwards /api/* to the backend (see next.config.ts).
use crate::check::Plan;
use crate::market::{Index, Info, Item, Market, Position, Row, Stock};
use crate::timeframe::{Timeframe, date_of, parse_day};
use gloo_net::http::Request;
use parser_core::ast::{ScriptError, Span};
use serde::Deserialize;
use std::collections::HashMap;
use std::rc::Rc;

/// The first day of the saved prices
const FIRST_DAY: &str = "2015-01-01";

#[derive(Deserialize)]
#[serde(tag = "type")]
enum Kind {
    Stock { info: Stock },
    Index { info: Index },
}

#[derive(Deserialize)]
struct Prices<'a> {
    #[serde(borrow)]
    prices: Vec<Row<'a>>,
}

impl Market {
    /// A strategy test decides with candles, but trades on days
    pub fn add(&mut self, plan: &Plan, symbol: &str, info: Info, rows: &[Row]) {
        let item = Rc::new(Item::new(symbol, info.clone(), rows, plan.timeframe));
        if plan.test.is_some() {
            let daily = if plan.timeframe == Timeframe::DAILY { item.clone() } else { Rc::new(Item::new(symbol, info, rows, Timeframe::DAILY)) };
            self.daily.insert(symbol.to_string(), daily);
        }
        self.items.insert(symbol.to_string(), item);
    }
}

fn failed<T>(_: T) -> ScriptError {
    ScriptError::general("The prices could not be loaded. Is the app still running?")
}

/// Text at an address, and whether it was found
async fn get(url: &str) -> Result<(bool, String), ScriptError> {
    let response = Request::get(url).send().await.map_err(failed)?;
    Ok((response.ok(), response.text().await.map_err(failed)?))
}

async fn found(url: &str) -> Result<String, ScriptError> {
    match get(url).await? {
        (true, text) => Ok(text),
        _ => Err(failed(())),
    }
}

pub async fn load(plan: &Plan, script: &str, portfolio: Option<Vec<Position>>) -> Result<Market, ScriptError> {
    let mut market = Market { portfolio, ..Market::default() };
    let first = parse_day(FIRST_DAY).unwrap();
    let from = match plan.from.map(|day| plan.timeframe.start(day)) {
        // indicators look back, so they get everything there is
        Some(day) if !plan.history || day < first => day,
        _ => first,
    };
    let period = format!("from={}&until={}", date_of(from), date_of(plan.to));

    if plan.stocks {
        let stocks: Vec<Stock> = serde_json::from_str(&found("/api/stocks").await?).map_err(failed)?;
        let text = found(&format!("/api/stocks/prices?{period}")).await?;
        let prices: HashMap<String, Vec<Row>> = serde_json::from_str(&text).map_err(failed)?;
        for stock in stocks {
            let (symbol, rows) = (stock.symbol.clone(), prices.get(&stock.isin).map_or(&[][..], |rows| rows));
            market.stocks.push(symbol.clone());
            market.add(plan, &symbol, Info::Stock(stock), rows);
        }
    }
    if plan.indexes {
        let indexes: Vec<Index> = serde_json::from_str(&found("/api/indexes").await?).map_err(failed)?;
        let text = found(&format!("/api/indexes/prices?{period}")).await?;
        let prices: HashMap<String, Vec<Row>> = serde_json::from_str(&text).map_err(failed)?;
        for index in indexes {
            let (symbol, rows) = (index.symbol.clone(), prices.get(&index.isin).map_or(&[][..], |rows| rows));
            market.indexes.push(symbol.clone());
            market.add(plan, &symbol, Info::Index(index), rows);
        }
    }

    let mut wanted: Vec<(String, Span)> = plan.symbols.iter().map(|(k, v)| (k.clone(), *v)).collect();
    if let Some(span) = plan.portfolio {
        let owned = market.portfolio.as_deref().unwrap_or_default();
        if owned.is_empty() {
            return Err(ScriptError::at(span, "Your portfolio has no companies yet, so `portfolio` is empty"));
        }
        wanted.extend(owned.iter().map(|p| (p.symbol.clone(), span)));
    }
    for (symbol, span) in wanted {
        if market.items.contains_key(&symbol) {
            continue;
        }
        let address: String = js_sys::encode_uri_component(&symbol).into();
        let (ok, text) = get(&format!("/api/general/{address}?{period}")).await?;
        if !ok && text.contains("Symbol not found") {
            return Err(ScriptError::at(span, plan.unknown_word(script.get(span.start..span.end).unwrap_or(&symbol))));
        }
        let info = match serde_json::from_str::<Kind>(&text).map_err(failed)? {
            Kind::Stock { info } => Info::Stock(info),
            Kind::Index { info } => Info::Index(info),
        };
        let rows = serde_json::from_str::<Prices>(&text).map_err(failed)?.prices;
        market.add(plan, &symbol, info, &rows);
    }
    Ok(market)
}
