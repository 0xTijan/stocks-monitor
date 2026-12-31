use crate::timeframe::Candle;

/// Average True Range with Wilder's smoothing
pub fn atr(prices: &Vec<Candle>, len: u64) -> Vec<Candle> {
    let len = len.max(1) as usize;
    let ranges: Vec<f64> = prices.windows(2)
        .map(|w| {
            let previous_close = w[0].1.0;
            let (_, _, high, low) = w[1].1;
            high.max(previous_close) - low.min(previous_close)
        })
        .collect();
    if ranges.len() < len {
        return vec![];
    }

    let mut value = ranges[..len].iter().sum::<f64>() / len as f64;
    let mut result = vec![(prices[len].0.clone(), (value, 0.0, 0.0, 0.0))];
    for i in len..ranges.len() {
        value = (value * (len as f64 - 1.0) + ranges[i]) / len as f64;
        result.push((prices[i + 1].0.clone(), (value, 0.0, 0.0, 0.0)));
    }
    result
}
