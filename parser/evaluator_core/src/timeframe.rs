use chrono::{Datelike, NaiveDate};

/// A day as a number: 1 January of the year 1 is day 1
pub type Day = i32;

pub fn parse_day(date: &str) -> Option<Day> {
    NaiveDate::parse_from_str(date.get(..10)?, "%Y-%m-%d").ok().map(|d| d.num_days_from_ce())
}

pub fn date_of(day: Day) -> NaiveDate {
    NaiveDate::from_num_days_from_ce_opt(day).expect("date in range")
}

/// Length of one candle: `n` days, weeks, months or years. The source data is daily.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Timeframe {
    n: i32,
    unit: char,
}

impl Timeframe {
    pub const DAILY: Self = Self { n: 1, unit: 'd' };

    /// Reads durations such as 1d, 1w, 3m or 1y
    pub fn parse(text: &str) -> Option<Self> {
        let (n, unit) = text.split_at_checked(text.len().checked_sub(1)?)?;
        let n = n.parse().ok().filter(|n| (1..=1000).contains(n))?;
        Some(Self { n, unit: unit.chars().next()? })
    }

    /// The day that lies this long before another one
    pub fn before(&self, day: Day) -> Day {
        match self.unit {
            'w' => day - 7 * self.n,
            'd' => day - self.n,
            _ => {
                let months = chrono::Months::new(self.n as u32 * if self.unit == 'y' { 12 } else { 1 });
                date_of(day).checked_sub_months(months).map_or(1, |d| d.num_days_from_ce())
            }
        }
    }

    /// Number of the candle that a day belongs to
    pub fn bucket(&self, day: Day) -> i32 {
        let index = match self.unit {
            // day 1 was a Monday
            'w' => (day - 1).div_euclid(7),
            'm' => date_of(day).year() * 12 + date_of(day).month0() as i32,
            'y' => date_of(day).year(),
            _ => day,
        };
        index.div_euclid(self.n)
    }

    /// First calendar day of the candle that a day belongs to. Using this instead of the first
    /// trading day keeps candles of exchanges with different holidays aligned.
    pub fn start(&self, day: Day) -> Day {
        let first = self.bucket(day) * self.n;
        match self.unit {
            'w' => first * 7 + 1,
            'm' => NaiveDate::from_ymd_opt(first.div_euclid(12), first.rem_euclid(12) as u32 + 1, 1).unwrap().num_days_from_ce(),
            'y' => NaiveDate::from_ymd_opt(first, 1, 1).unwrap().num_days_from_ce(),
            _ => first,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn start(timeframe: &str, date: &str) -> String {
        date_of(Timeframe::parse(timeframe).unwrap().start(parse_day(date).unwrap())).to_string()
    }

    #[test]
    fn candles_start_on_calendar_days() {
        assert_eq!(start("1d", "2025-01-24"), "2025-01-24");
        assert_eq!(start("1w", "2025-01-24"), "2025-01-20");
        assert_eq!(start("1m", "2025-01-24"), "2025-01-01");
        assert_eq!(start("3m", "2025-06-24"), "2025-04-01");
        assert_eq!(start("1y", "2025-06-24"), "2025-01-01");
    }

    #[test]
    fn counts_back() {
        let back = |t: &str| date_of(Timeframe::parse(t).unwrap().before(parse_day("2025-03-31").unwrap())).to_string();
        assert_eq!([back("3d"), back("1w"), back("1m"), back("3y")], ["2025-03-28", "2025-03-24", "2025-02-28", "2022-03-31"]);
        assert_eq!(Timeframe::parse("0d"), None);
        assert_eq!(parse_day("2025-02-30"), None);
    }
}
