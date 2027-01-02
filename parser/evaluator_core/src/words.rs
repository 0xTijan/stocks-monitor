//! Every word the language knows, apart from commands, symbols and the names in a script
use crate::market::Info;


/// What a field is, which decides where it can be used
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Field {
    /// Has a value for every candle, on the scale of the price
    Price,
    /// Has a value for every candle, on a scale of its own
    History,
    /// Only the latest value is known
    Now,
    /// Only the latest value is known, and it is a price
    NowPrice,
    Text,
}

pub const FIELDS: &[(&str, Field)] = &[
    ("open", Field::Price),
    ("high", Field::Price),
    ("low", Field::Price),
    ("close", Field::Price),
    ("price", Field::Price),
    ("volume", Field::History),
    ("turnover", Field::History),
    ("change", Field::History),
    ("market_cap", Field::History),
    ("pe", Field::History),
    ("eps", Field::History),
    ("dividend_yield", Field::History),
    ("pb", Field::History),
    ("ps", Field::History),
    ("ev_ebitda", Field::History),
    ("fcf_yield", Field::History),
    ("payout", Field::History),
    ("revenue", Field::History),
    ("revenue_growth", Field::History),
    ("ebitda", Field::History),
    ("net_profit", Field::History),
    ("profit_growth", Field::History),
    ("free_cash_flow", Field::History),
    ("operating_margin", Field::History),
    ("net_margin", Field::History),
    ("roe", Field::History),
    ("roa", Field::History),
    ("assets", Field::History),
    ("equity", Field::History),
    ("cash", Field::History),
    ("debt", Field::History),
    ("net_debt", Field::History),
    ("net_debt_ebitda", Field::History),
    ("equity_ratio", Field::History),
    ("current_ratio", Field::History),
    ("quantity", Field::Now),
    ("country", Field::Text),
    ("symbol", Field::Text),
    ("name", Field::Text),
    ("isin", Field::Text),
    ("mic", Field::Text),
    ("sector", Field::Text),
    ("sector_id", Field::Text),
    // from the portfolio
    ("owned", Field::Now),
    ("average_price", Field::NowPrice),
    ("gain", Field::Now),
    ("share", Field::Now),
    ("days_held", Field::Now),
];

/// Words that need the dividends and results of the companies
pub const REPORTED: &[&str] = &["pe", "eps", "dividend_yield", "payout"];

/// Words that need the yearly reports of the companies. They came after people had scripts of their own, so a script may still
/// use them as names, and then its own meaning counts.
pub const YEARLY: &[&str] = &[
    "pb", "ps", "ev_ebitda", "fcf_yield", "revenue", "revenue_growth", "ebitda", "net_profit",
    "profit_growth", "free_cash_flow", "operating_margin", "net_margin", "roe", "roa", "assets", "equity",
    "cash", "debt", "net_debt", "net_debt_ebitda", "equity_ratio", "current_ratio",
];

/// Whether a script has one of these words, and not only as a part of another one
pub fn has_word(script: &str, words: &[&str]) -> bool {
    script.split(|c: char| !c.is_alphanumeric() && c != '_').any(|part| words.contains(&part))
}

/// Countries, to compare with `country`
pub const COUNTRIES: &[(&str, &str)] = &[("si", "Slovenia"), ("hr", "Croatia"), ("at", "Austria")];

/// Words with a meaning in only one place, such as `items=[stocks]`
pub const SETTINGS: &[&str] = &["stocks", "indexes", "all", "prev", "portfolio", "today", "asc", "desc"];

/// What a function calculates with when a script doesn't say it
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Source {
    Field(&'static str),
    /// Open, high, low and close together
    Candles,
    /// The script has to say it
    Needed,
    /// The script has to say it, and it is a condition
    Condition,
}

/// A function such as RSI(14): numbers, and optionally what to calculate with
#[derive(Debug)]
pub struct Function {
    pub name: &'static str,
    pub source: Source,
    /// Default of each number. None when the script has to say it.
    pub numbers: &'static [Option<f64>],
    /// The number at this place is not a length
    pub free: Option<usize>,
    pub panel: Panel,
    pub example: &'static str,
}

/// Where a line is drawn
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Panel {
    /// Where its source is
    Source,
    Number(i32),
    /// A panel of its own
    Own,
}

const fn f(name: &'static str, source: Source, numbers: &'static [Option<f64>], panel: Panel, example: &'static str) -> Function {
    Function { name, source, numbers, free: None, panel, example }
}

const fn band(name: &'static str, example: &'static str) -> Function {
    Function { name, source: CLOSE, numbers: &[Some(20.0), Some(2.0)], free: Some(1), panel: Panel::Source, example }
}

const CLOSE: Source = Source::Field("close");

pub const FUNCTIONS: &[Function] = &[
    f("MA", CLOSE, &[Some(14.0)], Panel::Source, "MA(50)"),
    f("EMA", CLOSE, &[Some(14.0)], Panel::Source, "EMA(20)"),
    f("WMA", CLOSE, &[Some(14.0)], Panel::Source, "WMA(20)"),
    band("BBMID", "BBMID(20, 2)"),
    band("BBUP", "BBUP(20, 2)"),
    band("BBLOW", "BBLOW(20, 2)"),
    f("RSI", CLOSE, &[Some(14.0)], Panel::Number(1), "RSI(14)"),
    f("RSIMA", CLOSE, &[Some(14.0), Some(14.0)], Panel::Number(1), "RSIMA(14, 14)"),
    f("BBWP", CLOSE, &[Some(13.0), Some(252.0)], Panel::Number(2), "BBWP(13, 252)"),
    f("BBWPMA", CLOSE, &[Some(13.0), Some(252.0), Some(5.0)], Panel::Number(2), "BBWPMA(13, 252, 5)"),
    f("MACD", CLOSE, &[Some(12.0), Some(26.0)], Panel::Number(3), "MACD(12, 26)"),
    f("MACDSIGNAL", CLOSE, &[Some(12.0), Some(26.0), Some(9.0)], Panel::Number(3), "MACDSIGNAL(12, 26, 9)"),
    f("MACDHIST", CLOSE, &[Some(12.0), Some(26.0), Some(9.0)], Panel::Number(3), "MACDHIST(12, 26, 9)"),
    f("STOCHK", Source::Candles, &[Some(14.0), Some(3.0)], Panel::Number(4), "STOCHK(14, 3)"),
    f("STOCHD", Source::Candles, &[Some(14.0), Some(3.0), Some(3.0)], Panel::Number(4), "STOCHD(14, 3, 3)"),
    f("ATR", Source::Candles, &[Some(14.0)], Panel::Number(5), "ATR(14)"),
    f("AVG", CLOSE, &[None], Panel::Source, "AVG(volume, 20)"),
    f("SUM", Source::Needed, &[None], Panel::Own, "SUM(volume, 20)"),
    f("HIGHEST", Source::Field("high"), &[None], Panel::Source, "HIGHEST(high, 252)"),
    f("LOWEST", Source::Field("low"), &[None], Panel::Source, "LOWEST(low, 252)"),
    f("CHANGE", CLOSE, &[None], Panel::Own, "CHANGE(close, 20)"),
    f("COUNT", Source::Condition, &[None], Panel::Own, "COUNT(close > open, 10)"),
    f("SINCE", Source::Condition, &[], Panel::Own, "SINCE(CROSSES_ABOVE(MA(50), MA(200)))"),
];

/// Functions that take calculations instead of lengths
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Plain {
    CrossesAbove,
    CrossesBelow,
    Abs,
    Min,
    Max,
}

pub const PLAIN: &[(&str, Plain, &str)] = &[
    ("CROSSES_ABOVE", Plain::CrossesAbove, "CROSSES_ABOVE(MA(50), MA(200))"),
    ("CROSSES_BELOW", Plain::CrossesBelow, "CROSSES_BELOW(MA(50), MA(200))"),
    ("ABS", Plain::Abs, "ABS(change)"),
    ("MIN", Plain::Min, "MIN(open, close)"),
    ("MAX", Plain::Max, "MAX(open, close)"),
];

pub fn field(word: &str) -> Option<Field> {
    FIELDS.iter().find(|(name, _)| *name == word).map(|(_, field)| *field)
}

pub fn country(word: &str) -> Option<&'static str> {
    COUNTRIES.iter().find(|(name, _)| *name == word).map(|(_, country)| *country)
}

pub fn function(name: &str) -> Option<&'static Function> {
    FUNCTIONS.iter().find(|f| f.name.eq_ignore_ascii_case(name))
}

pub fn plain(name: &str) -> Option<&'static (&'static str, Plain, &'static str)> {
    PLAIN.iter().find(|(n, ..)| n.eq_ignore_ascii_case(name))
}

/// " Did you mean volume?", when a word looks like one of these
pub fn suggestion<'a>(word: &str, known: impl Iterator<Item = &'a str>) -> String {
    let word = word.to_lowercase();
    known
        .map(|k| (distance(&word, &k.to_lowercase()), k))
        .filter(|(d, k)| *d <= if k.len() > 4 { 2 } else { 1 } && *d < word.chars().count())
        .min_by_key(|(d, _)| *d)
        .map_or(String::new(), |(_, k)| format!(" Did you mean {k}?"))
}

/// How many letters have to be added, removed or changed
fn distance(a: &str, b: &str) -> usize {
    let b: Vec<char> = b.chars().collect();
    let mut row: Vec<usize> = (0..=b.len()).collect();
    for (i, x) in a.chars().enumerate() {
        let mut corner = row[0];
        row[0] = i + 1;
        for (j, y) in b.iter().enumerate() {
            let next = (corner + usize::from(x != *y)).min(row[j] + 1).min(row[j + 1] + 1);
            corner = std::mem::replace(&mut row[j + 1], next);
        }
    }
    row[b.len()]
}

/// Texts about an item
pub struct Texts {
    pub symbol: Option<String>,
    pub name: Option<String>,
    pub isin: Option<String>,
    pub mic: Option<String>,
    pub country: Option<String>,
    pub sector: Option<String>,
    pub sector_id: Option<String>,
}

impl Texts {
    pub fn of(info: &Info) -> Self {
        let (symbol, name, isin, mic, sector, sector_id) = match info {
            Info::Stock(s) => (&s.symbol, &s.name, &s.isin, &s.mic, &s.sector_name, &s.sector_id),
            Info::Index(i) => (&i.symbol, &i.name, &i.isin, &i.mic, &None, &None),
            Info::Derived(f) => return Self { symbol: Some(f.id.clone()), name: None, isin: None, mic: None, country: None, sector: None, sector_id: None },
        };
        // gold and silver belong to no country
        let country = match mic.as_str() {
            "XLJU" => Some("Slovenia"),
            "XZAG" => Some("Croatia"),
            "XWBO" => Some("Austria"),
            _ => None,
        };
        Self {
            symbol: Some(symbol.clone()), name: name.clone(), isin: Some(isin.clone()), mic: Some(mic.clone()),
            country: country.map(str::to_string), sector: sector.clone(), sector_id: sector_id.clone(),
        }
    }
}
