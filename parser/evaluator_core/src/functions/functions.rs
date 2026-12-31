use crate::context::EvalContext;
use crate::functions::atr::*;
use crate::functions::bb::*;
use crate::functions::ma::*;
use crate::functions::macd::*;
use crate::functions::rsi::*;
use crate::functions::stoch::*;
use crate::helpers::create_function_id;
use crate::timeframe::Candle;
use parser_core::ast::FunctionArg;

pub async fn handle_calculate_function(ctx: &mut EvalContext, args: &Vec<FunctionArg>, name: &String) {
    // items named in the arguments, or else all tracked items
    let mut ids = args.iter().filter_map(|arg| match arg {
        FunctionArg::Ident(ident) => Some(ident.clone()),
        _ => None,
    }).collect::<Vec<String>>();
    if ids.is_empty() {
        ids = ctx.tracked_items.iter().map(|item| item.id.clone()).collect();
    }

    for id in ids {
        let key = create_function_id(name, args, &id);
        if ctx.derived_series.contains_key(&key) {
            continue;
        }
        let Some(prices) = ctx.get_item_prices(&id, true).await else {
            panic!("Could not load prices for {}", id);
        };
        ctx.derived_series.insert(key, calculate(name, args, &prices));
    }
}

pub fn calculate(name: &str, args: &[FunctionArg], prices: &Vec<Candle>) -> Vec<Candle> {
    let numbers: Vec<f64> = args.iter().filter_map(|arg| match arg {
        FunctionArg::Number(n) => Some(*n),
        _ => None,
    }).collect();
    // number at position `i`, or its default. Lengths must be at least 1.
    let len = |i: usize, default: u64| match numbers.get(i) {
        Some(n) if *n < 1.0 => panic!("{} needs lengths of 1 or more", name),
        Some(n) => *n as u64,
        None => default,
    };
    let deviations = numbers.get(1).copied().unwrap_or(2.0);

    match name {
        "MA" => sma(prices, len(0, 14)),
        "EMA" => ema(prices, len(0, 14)),
        "WMA" => wma(prices, len(0, 14)),
        "BBMID" => sma(prices, len(0, 20)),
        "BBUP" => bollinger_band(prices, len(0, 20) as usize, deviations),
        "BBLOW" => bollinger_band(prices, len(0, 20) as usize, -deviations),
        "RSI" => rsi(prices, len(0, 14)),
        "RSIMA" => sma(&rsi(prices, len(0, 14)), len(1, 14)),
        "BBWP" => bbwp(prices, len(0, 13) as usize, len(1, 252) as usize),
        "BBWPMA" => sma(&bbwp(prices, len(0, 13) as usize, len(1, 252) as usize), len(2, 5)),
        "MACD" => macd(prices, len(0, 12), len(1, 26)),
        "MACDSIGNAL" => macd_signal(prices, len(0, 12), len(1, 26), len(2, 9)),
        "MACDHIST" => macd_histogram(prices, len(0, 12), len(1, 26), len(2, 9)),
        "STOCHK" => stoch_k(prices, len(0, 14), len(1, 3)),
        "STOCHD" => stoch_d(prices, len(0, 14), len(1, 3), len(2, 3)),
        "ATR" => atr(prices, len(0, 14)),
        _ => panic!("Unknown function: {}", name),
    }
}

/// Indicators with their own scale get a panel below the price. Related ones share it.
pub fn indicator_to_panel_id(id: &str) -> i32 {
    match id.split('_').next().unwrap_or("") {
        "RSI" | "RSIMA" => 1,
        "BBWP" | "BBWPMA" => 2,
        "MACD" | "MACDSIGNAL" | "MACDHIST" => 3,
        "STOCHK" | "STOCHD" => 4,
        "ATR" => 5,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn prices(closes: &[f64]) -> Vec<Candle> {
        closes.iter().enumerate()
            .map(|(i, c)| (format!("day {i:03}"), (*c, *c, c + 1.0, c - 1.0)))
            .collect()
    }

    fn run(name: &str, args: &[f64], closes: &[f64]) -> Vec<(String, f64)> {
        let args: Vec<FunctionArg> = args.iter().map(|n| FunctionArg::Number(*n)).collect();
        calculate(name, &args, &prices(closes)).into_iter().map(|p| (p.0, p.1.0)).collect()
    }

    #[test]
    fn bollinger_bands() {
        // mean 5, population deviation 2
        let closes = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0];
        assert_eq!(run("BBUP", &[8.0, 2.0], &closes), vec![("day 007".to_string(), 9.0)]);
        assert_eq!(run("BBMID", &[8.0, 2.0], &closes), vec![("day 007".to_string(), 5.0)]);
        assert_eq!(run("BBLOW", &[8.0, 2.0], &closes), vec![("day 007".to_string(), 1.0)]);
    }

    #[test]
    fn macd_parts_add_up() {
        let closes: Vec<f64> = (0..60).map(|i| 100.0 + (i as f64 / 5.0).sin() * 10.0).collect();
        let (line, signal, hist) = (run("MACD", &[], &closes), run("MACDSIGNAL", &[], &closes), run("MACDHIST", &[], &closes));
        assert_eq!((line[0].0.as_str(), signal[0].0.as_str(), hist[0].0.as_str()), ("day 025", "day 033", "day 033"));
        let last = |v: &Vec<(String, f64)>| v[v.len() - 1].clone();
        assert_eq!(last(&hist).0, "day 059");
        assert!((last(&line).1 - last(&signal).1 - last(&hist).1).abs() < 1e-9);
    }

    #[test]
    fn stochastic_and_atr() {
        // range of 3 candles is 9..13, close 12
        assert_eq!(run("STOCHK", &[3.0, 1.0], &[10.0, 11.0, 12.0]), vec![("day 002".to_string(), 75.0)]);
        // high - low is always 2
        let atr = run("ATR", &[3.0], &[10.0, 10.0, 10.0, 10.0, 10.0]);
        assert_eq!(atr, vec![("day 003".to_string(), 2.0), ("day 004".to_string(), 2.0)]);
    }

    #[test]
    fn too_little_data_gives_an_empty_series() {
        for name in ["MA", "EMA", "WMA", "BBUP", "RSI", "RSIMA", "BBWP", "BBWPMA", "MACD", "MACDSIGNAL", "MACDHIST", "STOCHK", "STOCHD", "ATR"] {
            assert!(run(name, &[], &[1.0, 2.0]).is_empty(), "{name}");
            assert!(run(name, &[], &[]).is_empty(), "{name}");
        }
    }
}
