use crate::functions::ma::sma;
use crate::timeframe::Candle;

/// Stochastic %K: where the close is within the high-low range of the last `len` candles, smoothed
pub fn stoch_k(prices: &Vec<Candle>, len: u64, smooth: u64) -> Vec<Candle> {
    let raw = prices.windows(len.max(1) as usize)
        .map(|w| {
            let high = w.iter().map(|p| p.1.2).fold(f64::MIN, f64::max);
            let low = w.iter().map(|p| p.1.3).fold(f64::MAX, f64::min);
            let last = &w[w.len() - 1];
            let k = if high > low { (last.1.0 - low) / (high - low) * 100.0 } else { 50.0 };
            (last.0.clone(), (k, 0.0, 0.0, 0.0))
        })
        .collect();
    sma(&raw, smooth)
}

/// Stochastic %D: moving average of %K
pub fn stoch_d(prices: &Vec<Candle>, len: u64, smooth: u64, d: u64) -> Vec<Candle> {
    sma(&stoch_k(prices, len, smooth), d)
}
