use chrono::{Datelike, NaiveDate};

/// (date, (CLOSE, OPEN, HIGH, LOW))
pub type Candle = (String, (f64, f64, f64, f64));

/// Length of one candle: `n` days, weeks, months or years. The source data is daily.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Timeframe {
    n: i32,
    unit: char,
}

impl Timeframe {
    pub const DAILY: Self = Self { n: 1, unit: 'd' };

    /// Reads durations such as 1d, 1w, 3m or 1y
    pub fn parse(text: &str) -> Self {
        let (n, unit) = text.split_at(text.len() - 1);
        match (n.parse::<i32>(), unit.chars().next()) {
            (Ok(n), Some(unit)) if n > 0 => Self { n, unit },
            _ => panic!("Unknown timeframe: {}", text),
        }
    }

    /// Number of the candle that a date belongs to
    fn bucket(&self, date: &str) -> i32 {
        let day = NaiveDate::parse_from_str(date.get(..10).unwrap_or(date), "%Y-%m-%d")
            .unwrap_or_else(|_| panic!("Invalid date: {}", date));
        let index = match self.unit {
            // day 1 of the common era was a Monday
            'w' => (day.num_days_from_ce() - 1).div_euclid(7),
            'm' => day.year() * 12 + day.month0() as i32,
            'y' => day.year(),
            _ => day.num_days_from_ce(),
        };
        index.div_euclid(self.n)
    }

    /// First calendar day of the candle that a date belongs to. Using this instead of the first
    /// trading day keeps candles of exchanges with different holidays aligned.
    fn start(&self, date: &str) -> String {
        let first = self.bucket(date) * self.n;
        let day = match self.unit {
            'w' => NaiveDate::from_num_days_from_ce_opt(first * 7 + 1),
            'm' => NaiveDate::from_ymd_opt(first.div_euclid(12), first.rem_euclid(12) as u32 + 1, 1),
            'y' => NaiveDate::from_ymd_opt(first, 1, 1),
            _ => NaiveDate::from_num_days_from_ce_opt(first),
        };
        day.expect("date in range").to_string()
    }

    /// Groups dates (oldest first) into candles
    fn group<'a, T>(&self, rows: &'a [T], date: impl Fn(&T) -> &str) -> Vec<&'a [T]> {
        rows.chunk_by(|a, b| self.bucket(date(a)) == self.bucket(date(b))).collect()
    }

    /// Merges daily candles into longer ones
    pub fn resample(&self, prices: Vec<Candle>) -> Vec<Candle> {
        if *self == Self::DAILY {
            return prices;
        }
        self.group(&prices, |p| &p.0)
            .into_iter()
            .map(|days| {
                let close = days[days.len() - 1].1.0;
                let open = days[0].1.1;
                let high = days.iter().map(|d| d.1.2).fold(f64::MIN, f64::max);
                let low = days.iter().map(|d| d.1.3).fold(f64::MAX, f64::min);
                (self.start(&days[0].0), (close, open, high, low))
            })
            .collect()
    }

    /// Adds up daily volumes: (date, volume)
    pub fn sum(&self, volumes: Vec<(String, f64)>) -> Vec<(String, f64)> {
        if *self == Self::DAILY {
            return volumes;
        }
        self.group(&volumes, |v| &v.0)
            .into_iter()
            .map(|days| (self.start(&days[0].0), days.iter().map(|d| d.1).sum()))
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn days() -> Vec<Candle> {
        // Fri, Mon, Tue, then the next month
        vec![
            ("2025-01-24".into(), (11.0, 10.0, 12.0, 9.0)),
            ("2025-01-27".into(), (13.0, 11.0, 14.0, 10.0)),
            ("2025-01-28".into(), (12.0, 13.0, 15.0, 11.0)),
            ("2025-02-03".into(), (20.0, 19.0, 21.0, 18.0)),
        ]
    }

    #[test]
    fn weekly() {
        assert_eq!(Timeframe::parse("1w").resample(days()), vec![
            ("2025-01-20".into(), (11.0, 10.0, 12.0, 9.0)),
            ("2025-01-27".into(), (12.0, 11.0, 15.0, 10.0)),
            ("2025-02-03".into(), (20.0, 19.0, 21.0, 18.0)),
        ]);
    }

    #[test]
    fn monthly_and_quarterly() {
        assert_eq!(Timeframe::parse("1m").resample(days())[0], ("2025-01-01".into(), (12.0, 10.0, 15.0, 9.0)));
        assert_eq!(Timeframe::parse("3m").resample(days())[0].0, "2025-01-01");
        assert_eq!(Timeframe::parse("1d").resample(days()), days());
    }

    #[test]
    fn volume_uses_the_same_dates() {
        let volumes = days().into_iter().map(|d| (d.0, 5.0)).collect();
        assert_eq!(Timeframe::parse("1m").sum(volumes), vec![("2025-01-01".into(), 15.0), ("2025-02-01".into(), 5.0)]);
    }
}
