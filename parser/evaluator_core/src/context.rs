use crate::{functions::functions::indicator_to_panel_id, helpers::{enum_to_chart_data, get_today, rebase_data, vol_to_chart_data}, response_types::{Chart, ChartType, Derived, ExtraValue, Item, ItemType, MatchingItem, Response, ResponseItem, TrackedItem}};
use std::collections::{HashMap, HashSet};
use crate::types::{Stock, Index, DailyPrice, IndexValue};
use chrono::NaiveDate;
use crate::apis::*;
use crate::timeframe::{Candle, Timeframe};


#[derive(Debug)]
pub struct EvalContext {
    // === Raw Market Data ===
    pub stocks: HashMap<String, Stock>, 
    pub indexes: HashMap<String, Index>,

    // === Time Series ===
    pub price_series: HashMap<String, Vec<DailyPrice>>,
    pub index_series: HashMap<String, Vec<IndexValue>>,

    // === Derived Series ===
    pub derived_series: HashMap<String, Vec<(String, (f64, f64, f64, f64))>>,    // (CLOSE, OPEN, HIGH, LOW)

    // === Metadata / Settings ===
    pub date_range: (String, String),
    pub tracked_items: Vec<TrackedItem>,
    pub group_items: HashMap<String, Vec<TrackedItem>>,
    pub tracked_ids: HashSet<String>,
    pub timeframe: Timeframe,
    pub rebase: Option<f64>,
    pub extra_data: HashMap<String, HashMap<String, ExtraValue>>,
}


fn candle(date: &str, close: Option<f64>, open: Option<f64>, high: Option<f64>, low: Option<f64>) -> Option<Candle> {
    let close = close?;
    Some((date.to_string(), (close, open.unwrap_or(close), high.unwrap_or(close), low.unwrap_or(close))))
}

fn stock_candles(prices: &[DailyPrice]) -> Vec<Candle> {
    prices.iter().filter_map(|p| candle(&p.date, p.last_price, p.open_price, p.high_price, p.low_price)).collect()
}

fn index_candles(values: &[IndexValue]) -> Vec<Candle> {
    values.iter().filter_map(|v| candle(&v.date, v.last_value, v.open_value, v.high_value, v.low_value)).collect()
}

impl EvalContext {
    pub fn init() -> Self {
        Self {
            stocks: HashMap::new(),
            indexes: HashMap::new(),
            price_series: HashMap::new(),
            index_series: HashMap::new(),
            derived_series: HashMap::new(),
            date_range: ("2015-01-01".to_string(), get_today()),
            tracked_items: Vec::new(),
            tracked_ids: HashSet::new(),
            timeframe: Timeframe::DAILY,
            rebase: None,
            extra_data: HashMap::new(),
            group_items: HashMap::new(),
        }
    }

    pub fn date_range_len(&self) -> usize {
        let start = NaiveDate::parse_from_str(&self.date_range.0, "%Y-%m-%d")
            .expect("Invalid start date format");
        let end = NaiveDate::parse_from_str(&self.date_range.1, "%Y-%m-%d")
            .expect("Invalid end date format");
        (end - start).num_days().try_into().unwrap()
    }

    pub async fn get_item_prices(&mut self, item_id: &str, add_to_tracked: bool) -> Option<Vec<(String, (f64, f64, f64, f64))>> {
        if let Some(ctx_prices) = self.derived_series.get(item_id) {
            return Some(ctx_prices.clone());
        }

        // Attempt to fetch
        match fetch_api_data_async(item_id, &self.date_range.0, &self.date_range.1).await {
            Ok(api_response) => {
                match api_response {
                    ApiResponse::Stock(stock_res) => {
                        self.stocks.insert(item_id.to_string(), stock_res.info);
                        self.price_series.insert(item_id.to_string(), stock_res.prices.clone());
                        let prices = self.timeframe.resample(stock_candles(&stock_res.prices));
                        self.derived_series.insert(item_id.to_string(), prices.clone());
                        if add_to_tracked  {    
                            if self.tracked_ids.insert(item_id.to_string()) {
                                self.tracked_items.push(TrackedItem {
                                    id: item_id.to_string(),
                                    item_type: ItemType::Stock,
                                });
                            }
                        }
                        Some(prices)
                    },
                    ApiResponse::Index(index_res) => {
                        self.indexes.insert(item_id.to_string(), index_res.info);
                        self.index_series.insert(item_id.to_string(), index_res.prices.clone());
                        let prices = self.timeframe.resample(index_candles(&index_res.prices));
                        self.derived_series.insert(item_id.to_string(), prices.clone());
                        if add_to_tracked {
                            if self.tracked_ids.insert(item_id.to_string()) {
                                self.tracked_items.push(TrackedItem {
                                    id: item_id.to_string(),
                                    item_type: ItemType::Index,
                                });
                            }
                        }
                        Some(prices)
                    },
                }
            }
            Err(err) => {
                eprintln!("Failed to fetch API data for {}: {}", item_id, err);
                None
            }
        }
    }

    pub fn get_item_data(&mut self, item_id: &str) -> Option<Item> {
        if let Some(stock) = self.stocks.get(item_id) {
            return Some(Item::Stock(stock.clone()));
        }
        if let Some(index) = self.indexes.get(item_id) {
            return Some(Item::Index(index.clone()));
        }
        None
        
        // get id from symbol
        // fetch prices and item info and store in context
        // return the data
    }

    pub async fn add_all_indexes_to_tracked(&mut self) {
        let from = &self.date_range.0;
        let to = &self.date_range.1;
        let res = fetch_all_indexes().await;
        let res_prices = fetch_all_indexes_prices(from, to).await;

        let all_prices = match &res_prices {
            Ok(prices) => Some(prices),
            Err(_) => None,
        };

        match res {
            Ok(indexes) => {
                for s in indexes {
                    if self.tracked_ids.insert(s.symbol.to_string()) {
                        self.tracked_items.push(TrackedItem {
                            id: s.symbol.to_string(),
                            item_type: ItemType::Index,
                        });
                    }
                    self.indexes.insert(s.symbol.to_string(), s.clone());

                    // save prices
                    if let Some(prices_map) = all_prices {
                        if let Some(prices) = prices_map.get(&s.isin) {
                            self.index_series.insert(s.symbol.to_string(), prices.clone());
                            let prices = self.timeframe.resample(index_candles(prices));
                            self.derived_series.insert(s.symbol.to_string(), prices.clone());
                        }
                    }
                }
            },
            Err(err) => {
                eprintln!("Failed to fetch all indexes: {}", err);
            }
        }
    }

    pub async fn add_all_stocks_to_tracked(&mut self) {
        let from = &self.date_range.0;
        let to = &self.date_range.1;
        let res = fetch_all_stocks().await;
        let res_prices = fetch_all_stocks_prices(from, to).await;

        let all_prices = match &res_prices {
            Ok(prices) => Some(prices),
            Err(_) => None,
        };

        match res {
            Ok(stocks) => {
                for s in stocks {
                    if self.tracked_ids.insert(s.symbol.to_string()) {
                        self.tracked_items.push(TrackedItem {
                            id: s.symbol.to_string(),
                            item_type: ItemType::Stock,
                        });
                    }
                    self.stocks.insert(s.symbol.to_string(), s.clone());

                    // save price
                    if let Some(prices_map) = all_prices {
                        if let Some(prices) = prices_map.get(&s.isin) {
                            self.price_series.insert(s.symbol.to_string(), prices.clone());
                            let prices = self.timeframe.resample(stock_candles(prices));
                            self.derived_series.insert(s.symbol.to_string(), prices.clone());
                        }
                    }
                }
            },
            Err(err) => {
                eprintln!("Failed to fetch all stocks: {}", err);
            }
        }
    }

    // copies items from group items to tracked items
    pub fn add_group_to_tracked(&mut self, group_name: &str) {
        if let Some(group_items) = self.group_items.get(group_name) {
            for item in group_items {
                if self.tracked_ids.insert(item.id.clone()) {
                    self.tracked_items.push(item.clone());
                }
            }
        }
    }

    pub fn create_response(&mut self, has_plot: bool) -> Response {
        let rebase = self.rebase;

        let mut response = Response {
            matching_items: Some(Vec::new()),
            charts: None,
            backtest: None,
        };

        let tracked_items = self.tracked_items.clone();
        for tracked_item in tracked_items {
            // add to matching items
            let data = self.get_item_data(&tracked_item.id);
            let extra_data = self.extra_data.get(&tracked_item.id).cloned().unwrap_or_default();
            match data {
                Some(d) => {
                    let obj: MatchingItem = MatchingItem {
                        item: match d {
                            Item::Index(index) => ResponseItem::Index(index),
                            Item::Stock(stock) => ResponseItem::Stock(stock),
                        },
                        extra_data: extra_data,
                    };
                    response
                        .matching_items
                        .as_mut()
                        .expect("Expected matching_items to be Some")
                        .push(obj);
                }
                None => {
                    // derived item
                    response
                        .matching_items
                        .as_mut()
                        .expect("Expected matching_items to be Some")
                        .push(MatchingItem {
                            item: ResponseItem::Derived(Derived {id: tracked_item.id}),
                            extra_data: extra_data
                        });
                }
            }
        }

        if has_plot {
            // add charts
            if let Some(items) = &response.matching_items {  
                for item in items {
                    // create chart {} for all ids in derived series hashmap that include item id and push to charts
                    let id = match &item.item {
                        ResponseItem::Derived(d) => &d.id,
                        ResponseItem::Index(i) => &i.symbol,
                        ResponseItem::Stock(s) => &s.symbol
                    };

                    let matches = self.get_matching_values_from_derived(id);

                    let base_close = self.derived_series.get(id)
                        .and_then(|prices| prices.first())
                        .map_or(0.0, |first| first.1.0);

                    for (chart_id, series) in matches {
                        let is_price = &chart_id == id;
                        let panel_id = indicator_to_panel_id(&chart_id);
                        let mut data = enum_to_chart_data(series);
                        let mut chart_type = if is_price { ChartType::Price } else { ChartType::Indicator };
                        // indicators such as RSI have their own scale
                        if let (Some(rebase), 0) = (rebase, panel_id) {
                            data = rebase_data(&data, base_close, rebase);
                            chart_type = ChartType::Rebase;
                        }
                        response.charts
                            .get_or_insert_with(Vec::new)
                            .push(Chart { id: chart_id, chart_type, panel_id, data });
                    }

                    if rebase.is_none() && self.price_series.contains_key(id) {
                        let volume = Chart {
                            id: format!("{}_volume", id),
                            chart_type: ChartType::Volume,
                            panel_id: 0,
                            data: vol_to_chart_data(self.get_volume_for_stock(id)),
                        };
                        response.charts
                            .get_or_insert_with(Vec::new)
                            .push(volume);
                    }
                }
            }
        }

        response
    }

    /// The item's own prices first, then its indicators (their ids end with "_" and the item's id)
    pub fn get_matching_values_from_derived(&self, id: &str) -> Vec<(String, Vec<Candle>)> {
        let suffix = format!("_{}", id);
        let mut matches: Vec<_> = self.derived_series
            .iter()
            .filter(|(key, _)| *key == id || key.ends_with(&suffix))
            .map(|(key, series)| (key.clone(), series.clone()))
            .collect();
        matches.sort_by(|a, b| (a.0 != id, &a.0).cmp(&(b.0 != id, &b.0)));
        matches
    }

    /// (date, (volume, 1 if the price rose or stayed the same, otherwise 0))
    pub fn get_volume_for_stock(&self, id: &str) -> Vec<(String, (f64, f64))> {
        let daily = self.price_series.get(id).into_iter().flatten()
            .filter(|p| p.last_price.is_some())
            .map(|p| (p.date.clone(), p.volume.unwrap_or(0.0)))
            .collect();
        let candles = self.derived_series.get(id);
        self.timeframe.sum(daily).into_iter()
            .enumerate()
            .map(|(i, (date, volume))| {
                let rose = candles.is_none_or(|c| {
                    let close = c[i].1.0;
                    close >= if i > 0 { c[i - 1].1.0 } else { c[i].1.1 }
                });
                (date, (volume, if rose { 1.0 } else { 0.0 }))
            })
            .collect()
    }

    pub fn save_extra_data(&mut self, item_id: &str, key: &str, value: ExtraValue) {
        let item_map = self.extra_data.entry(item_id.to_string()).or_insert_with(HashMap::new);
        item_map.insert(key.to_string(), value);
    }
}