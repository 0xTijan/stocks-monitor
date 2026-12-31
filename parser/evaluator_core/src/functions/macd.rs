use crate::functions::ma::ema;
use crate::timeframe::Candle;

/// Fast EMA minus slow EMA
pub fn macd(prices: &Vec<Candle>, fast: u64, slow: u64) -> Vec<Candle> {
    subtract(&ema(prices, fast), &ema(prices, slow))
}

/// EMA of the MACD line
pub fn macd_signal(prices: &Vec<Candle>, fast: u64, slow: u64, signal: u64) -> Vec<Candle> {
    ema(&macd(prices, fast, slow), signal)
}

/// MACD line minus its signal line
pub fn macd_histogram(prices: &Vec<Candle>, fast: u64, slow: u64, signal: u64) -> Vec<Candle> {
    subtract(&macd(prices, fast, slow), &macd_signal(prices, fast, slow, signal))
}

/// Both series end on the same day, but can start on different ones
fn subtract(a: &[Candle], b: &[Candle]) -> Vec<Candle> {
    let len = a.len().min(b.len());
    a[a.len() - len..].iter().zip(&b[b.len() - len..])
        .map(|(x, y)| (x.0.clone(), (x.1.0 - y.1.0, 0.0, 0.0, 0.0)))
        .collect()
}
