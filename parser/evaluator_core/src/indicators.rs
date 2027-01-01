//! The indicators as plain calculations. Input: values without gaps, oldest first.
//! Output: one value for each input value. NaN means "not enough values yet".

/// Runs a calculation over the values that exist, and puts the results back in their places
pub fn skip_missing(values: &[f64], calculate: impl Fn(&[f64]) -> Vec<f64>) -> Vec<f64> {
    if !values.iter().any(|v| v.is_nan()) {
        return calculate(values);
    }
    let places: Vec<usize> = (0..values.len()).filter(|i| !values[*i].is_nan()).collect();
    let found = calculate(&places.iter().map(|i| values[*i]).collect::<Vec<_>>());
    let mut result = vec![f64::NAN; values.len()];
    for (place, value) in places.into_iter().zip(found) {
        result[place] = value;
    }
    result
}

/// One value for every `len` values in a row
pub fn window(values: &[f64], len: usize, calculate: impl Fn(&[f64]) -> f64) -> Vec<f64> {
    (0..values.len()).map(|i| if i + 1 < len { f64::NAN } else { calculate(&values[i + 1 - len..=i]) }).collect()
}

pub fn mean(values: &[f64]) -> f64 {
    values.iter().sum::<f64>() / values.len() as f64
}

/// Population standard deviation
pub fn deviation(values: &[f64]) -> f64 {
    let m = mean(values);
    (values.iter().map(|v| (v - m) * (v - m)).sum::<f64>() / values.len() as f64).sqrt()
}

pub fn sma(values: &[f64], len: usize) -> Vec<f64> {
    window(values, len, mean)
}

pub fn wma(values: &[f64], len: usize) -> Vec<f64> {
    let weights = (len * (len + 1) / 2) as f64;
    window(values, len, |w| w.iter().enumerate().map(|(i, v)| v * (i + 1) as f64).sum::<f64>() / weights)
}

/// Starts with the average of the first `len` values, then each new one counts for `weight`
fn smooth(values: &[f64], len: usize, weight: f64) -> Vec<f64> {
    let mut result = vec![f64::NAN; values.len()];
    if values.len() < len {
        return result;
    }
    let mut value = mean(&values[..len]);
    result[len - 1] = value;
    for i in len..values.len() {
        value = weight * values[i] + (1.0 - weight) * value;
        result[i] = value;
    }
    result
}

pub fn ema(values: &[f64], len: usize) -> Vec<f64> {
    smooth(values, len, 2.0 / (len as f64 + 1.0))
}

/// Smoothing that Wilder used in RSI and ATR
fn wilder(values: &[f64], len: usize) -> Vec<f64> {
    smooth(values, len, 1.0 / len as f64)
}

pub fn combine(a: &[f64], b: &[f64], calculate: impl Fn(f64, f64) -> f64) -> Vec<f64> {
    a.iter().zip(b).map(|(x, y)| calculate(*x, *y)).collect()
}

/// The moving average plus `deviations` standard deviations
pub fn bollinger_band(values: &[f64], len: usize, deviations: f64) -> Vec<f64> {
    window(values, len, |w| mean(w) + deviations * deviation(w))
}

pub fn rsi(values: &[f64], len: usize) -> Vec<f64> {
    if values.is_empty() {
        return vec![];
    }
    let moves: Vec<f64> = values.windows(2).map(|w| w[1] - w[0]).collect();
    let gains = wilder(&moves.iter().map(|m| m.max(0.0)).collect::<Vec<_>>(), len);
    let losses = wilder(&moves.iter().map(|m| (-m).max(0.0)).collect::<Vec<_>>(), len);
    let rsi = gains.iter().zip(&losses).map(|(gain, loss)| match *loss {
        0.0 => 100.0, // it never fell
        loss => 100.0 - 100.0 / (1.0 + gain / loss),
    });
    std::iter::once(f64::NAN).chain(rsi).collect()
}

/// Width of the Bollinger Bands: which part of the last `lookback` widths was not wider, in %
pub fn bbwp(values: &[f64], len: usize, lookback: usize) -> Vec<f64> {
    let widths = window(values, len, |w| match mean(w) {
        0.0 => 0.0,
        m => 2.0 * deviation(w) / m,
    });
    // a percentile needs something to compare with, so it starts at the second width
    (0..values.len()).map(|i| {
        if i < len {
            return f64::NAN;
        }
        let past = &widths[(len - 1).max((i + 1).saturating_sub(lookback))..=i];
        past.iter().filter(|w| **w <= widths[i]).count() as f64 / past.len() as f64 * 100.0
    }).collect()
}

/// Fast EMA minus slow EMA
pub fn macd(values: &[f64], fast: usize, slow: usize) -> Vec<f64> {
    combine(&ema(values, fast), &ema(values, slow), |a, b| a - b)
}

pub fn macd_signal(values: &[f64], fast: usize, slow: usize, signal: usize) -> Vec<f64> {
    skip_missing(&macd(values, fast, slow), |v| ema(v, signal))
}

/// Where the close is between the lowest and the highest price of the last `len` candles, smoothed
pub fn stochastic(close: &[f64], high: &[f64], low: &[f64], len: usize, smoothing: usize) -> Vec<f64> {
    let (top, bottom) = (highest(high, len), lowest(low, len));
    let raw: Vec<f64> = (0..close.len()).map(|i| match top[i] - bottom[i] {
        0.0 => 50.0, // no range at all
        range => (close[i] - bottom[i]) / range * 100.0,
    }).collect();
    skip_missing(&raw, |v| sma(v, smoothing))
}

/// Average True Range with Wilder's smoothing
pub fn atr(close: &[f64], high: &[f64], low: &[f64], len: usize) -> Vec<f64> {
    if close.is_empty() {
        return vec![];
    }
    let ranges: Vec<f64> = (1..close.len()).map(|i| high[i].max(close[i - 1]) - low[i].min(close[i - 1])).collect();
    std::iter::once(f64::NAN).chain(wilder(&ranges, len)).collect()
}

pub fn highest(values: &[f64], len: usize) -> Vec<f64> {
    window(values, len, |w| w.iter().copied().fold(f64::MIN, f64::max))
}

pub fn lowest(values: &[f64], len: usize) -> Vec<f64> {
    window(values, len, |w| w.iter().copied().fold(f64::MAX, f64::min))
}

/// The value `n` places earlier
pub fn past(values: &[f64], n: usize) -> Vec<f64> {
    (0..values.len()).map(|i| if i < n { f64::NAN } else { values[i - n] }).collect()
}

/// How many places ago the last 1 was. 0 when it is there now.
pub fn since(values: &[f64]) -> Vec<f64> {
    let mut last = f64::NAN;
    values.iter().map(|v| {
        last = if *v == 1.0 { 0.0 } else { last + 1.0 };
        last
    }).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const NONE: f64 = f64::NAN;

    /// Equal, where missing values are equal too
    fn same(a: &[f64], b: &[f64]) {
        assert!(a.len() == b.len() && a.iter().zip(b).all(|(x, y)| (x.is_nan() && y.is_nan()) || (x - y).abs() < 1e-9), "{a:?} is not {b:?}");
    }

    #[test]
    fn averages() {
        let v = [1.0, 2.0, 3.0, 4.0];
        same(&sma(&v, 2), &[NONE, 1.5, 2.5, 3.5]);
        same(&wma(&v, 2), &[NONE, 5.0 / 3.0, 8.0 / 3.0, 11.0 / 3.0]);
        same(&ema(&v, 3), &[NONE, NONE, 2.0, 3.0]);
        same(&skip_missing(&[NONE, 1.0, NONE, 3.0], |v| sma(v, 2)), &[NONE, NONE, NONE, 2.0]);
    }

    #[test]
    fn bollinger_bands() {
        // mean 5, population deviation 2
        let v = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0];
        assert_eq!(bollinger_band(&v, 8, 2.0)[7], 9.0);
        assert_eq!(bollinger_band(&v, 8, -2.0)[7], 1.0);
    }

    #[test]
    fn rsi_follows_the_textbook() {
        // gains 1 and 1, losses 0 and 1: (1 + 0) / 2 against (0 + 1) / 2, and so on
        same(&rsi(&[10.0, 11.0, 10.0, 11.0], 2), &[NONE, NONE, 50.0, 75.0]);
        same(&rsi(&[1.0, 2.0, 3.0], 2), &[NONE, NONE, 100.0]);
    }

    #[test]
    fn macd_starts_after_its_slow_average() {
        let v: Vec<f64> = (0..60).map(|i| 100.0 + (i as f64 / 5.0).sin() * 10.0).collect();
        let first = |v: Vec<f64>| v.iter().position(|x| !x.is_nan());
        assert_eq!((first(macd(&v, 12, 26)), first(macd_signal(&v, 12, 26, 9))), (Some(25), Some(33)));
    }

    #[test]
    fn candle_indicators() {
        let (close, high, low) = ([10.0, 11.0, 12.0], [11.0, 12.0, 13.0], [9.0, 10.0, 11.0]);
        same(&stochastic(&close, &high, &low, 3, 1), &[NONE, NONE, 75.0]);
        same(&atr(&[10.0; 5], &[11.0; 5], &[9.0; 5], 3), &[NONE, NONE, NONE, 2.0, 2.0]);
    }

    #[test]
    fn looks_back() {
        same(&past(&[1.0, 2.0, 3.0], 1), &[NONE, 1.0, 2.0]);
        same(&since(&[0.0, 1.0, 0.0, 0.0, 1.0]), &[NONE, 0.0, 1.0, 2.0, 0.0]);
        same(&highest(&[1.0, 5.0, 2.0, 3.0], 2), &[NONE, 5.0, 5.0, 3.0]);
        same(&bbwp(&[1.0, 1.0, 1.0, 9.0], 2, 2), &[NONE, NONE, 100.0, 100.0]);
    }

    #[test]
    fn nothing_from_nothing() {
        for v in [vec![], vec![1.0]] {
            for result in [sma(&v, 3), ema(&v, 3), wma(&v, 3), rsi(&v, 3), bbwp(&v, 3, 9), macd_signal(&v, 2, 3, 2), atr(&v, &v, &v, 3), stochastic(&v, &v, &v, 3, 2)] {
                assert!(result.len() == v.len() && result.iter().all(|x| x.is_nan()));
            }
        }
    }
}
