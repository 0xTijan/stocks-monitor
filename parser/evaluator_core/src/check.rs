//! Checks a script before anything is loaded or calculated, and finds out what it needs.
//! Every mistake that can be found without prices is found here, with its place.
use crate::timeframe::{Day, Timeframe, parse_day};
use crate::words::{self, Field, FIELDS, FUNCTIONS, PLAIN, Panel, Plain, SETTINGS, Source, suggestion};
use parser_core::ast::*;
use std::collections::{BTreeMap, HashMap, HashSet};

/// Longest length of an indicator, in candles
const MAX_LENGTH: f64 = 10_000.0;
/// Names with a longer calculation than this are not written out in the id of a formula
const MAX_SIZE: usize = 60;

/// Uses of definitions with different settings, and how long and how deep they can get
const MAX_NAMES: usize = 1000;
const MAX_KEY: usize = 300;
const MAX_DEPTH: usize = 40;

pub const VOLUME_PANEL: i32 = 6;
pub const TURNOVER_PANEL: i32 = 7;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Kind {
    Number,
    Condition,
    Text,
    /// Items, a date or a duration: no calculation, but it can have a name
    Other,
}

/// Where the values of a calculation can be drawn
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Scale {
    /// A plain number, which fits on any scale
    Any,
    Price,
    Panel(i32),
    Own,
}

/// What is known about a calculation without doing it
#[derive(Debug, Clone)]
pub struct Info {
    pub kind: Kind,
    pub scale: Scale,
    /// The result, if it is always the same number
    pub number: Option<f64>,
    /// The symbol, if it is nothing but a symbol
    pub symbol: Option<String>,
    /// Differs between items: it uses fields, or indicators without a symbol
    pub per_item: bool,
    /// All symbols in it, and where
    pub symbols: BTreeMap<String, Span>,
    /// Looks at earlier candles
    pub history: bool,
    /// A word in it that has only one value: the latest
    pub now: Option<String>,
    pub size: usize,
}

impl Info {
    fn new(kind: Kind, scale: Scale) -> Self {
        Self { kind, scale, number: None, symbol: None, per_item: false, symbols: BTreeMap::new(), history: false, now: None, size: 1 }
    }

    /// Adds what a part of this calculation uses
    fn uses(mut self, part: &Info) -> Self {
        self.per_item |= part.per_item;
        self.history |= part.history;
        self.symbols.extend(part.symbols.iter().map(|(k, v)| (k.clone(), *v)));
        self.now = self.now.or_else(|| part.now.clone());
        self.size = self.size.saturating_add(part.size);
        self
    }
}

/// One element of items=[...]
#[derive(Debug, Clone)]
pub enum Target {
    Stocks,
    Indexes,
    Portfolio,
    Previous,
    Group(String, Span),
    Symbol(String),
    /// A new item, calculated from others
    Formula(Expr),
    /// Drawn with the items before it, or with the item it belongs to
    Line(Expr, Option<String>),
}

#[derive(Debug)]
pub enum Action {
    Filter(Vec<Expr>),
    Sort { by: Expr, down: bool, limit: Option<usize> },
    Group { conditions: Vec<Expr>, name: String },
    Chart { rebase: Option<f64> },
}

/// What BACKTEST has to test
#[derive(Debug)]
pub struct Test {
    pub span: Span,
    pub items: Vec<Target>,
    /// What decides which companies go first
    pub rank: Option<Expr>,
    pub down: bool,
    /// Only companies that meet these can be bought
    pub conditions: Vec<Expr>,
    pub buy: Vec<Expr>,
    pub sell: Vec<Expr>,
    /// `sell` uses `gain` or other words about the shares of the test
    pub uses_position: bool,
    pub hold: Option<usize>,
    pub every: Timeframe,
    pub cash: f64,
    pub add: f64,
    pub against: Option<String>,
}

#[derive(Debug)]
pub struct Step {
    pub items: Option<Vec<Target>>,
    pub action: Action,
}

/// A checked script
#[derive(Debug)]
pub struct Plan {
    /// Also every use of a definition with settings, under a name such as `calm(13)`
    pub names: HashMap<String, (Expr, Info)>,
    functions: HashMap<String, Name>,
    depth: usize,
    pub steps: Vec<Step>,
    /// Set for BACKTEST, which is the only command then
    pub test: Option<Test>,
    pub from: Option<Day>,
    pub to: Day,
    pub today: Day,
    pub timeframe: Timeframe,
    /// Needs prices from before `from`
    pub history: bool,
    pub symbols: BTreeMap<String, Span>,
    pub stocks: bool,
    pub indexes: bool,
    pub portfolio: Option<Span>,
    /// Settings that do nothing
    pub notes: Vec<ScriptError>,
}

type Checked<T> = Result<T, ScriptError>;

fn wrong<T>(span: Span, message: impl Into<String>) -> Checked<T> {
    Err(ScriptError::at(span, message))
}

pub fn check(mut program: Program, today: Day) -> Checked<Plan> {
    let mut plan = Plan {
        names: HashMap::new(), functions: HashMap::new(), depth: 0, steps: vec![], test: None, from: None, to: today, today, timeframe: Timeframe::DAILY, history: false,
        symbols: BTreeMap::new(), stocks: false, indexes: false, portfolio: None, notes: vec![],
    };
    let order: Vec<String> = program.names.iter().map(|n| n.name.clone()).collect();
    for (i, name) in std::mem::take(&mut program.names).into_iter().enumerate() {
        let mut used = vec![];
        words_in(&name.value, &mut used);
        let setting = |word: &str| name.params.iter().any(|p| p.name == word);
        if let Some((word, span)) = used.into_iter().find(|(word, _)| order[i..].contains(word) && !setting(word)) {
            return wrong(span, format!("The name {word} is used before it gets its meaning"));
        }
        plan.add_name(name)?;
    }
    for arg in program.commands.iter_mut().flat_map(|c| &mut c.args) {
        arg.value = plan.resolve(&arg.value, &HashMap::new())?;
    }

    let last = program.commands.len() - 1;
    for (i, command) in program.commands.iter().enumerate() {
        match command.kind {
            CommandKind::Backtest if last > 0 => return wrong(command.span, "BACKTEST has to be the only command. Choose companies inside it with conditions=[...]"),
            CommandKind::Chart if i != last => return wrong(command.span, "CHART must be the last command"),
            _ => {}
        }
        if i == 0 && !command.args.iter().any(|a| a.name == "items") {
            return wrong(command.span, "The first command needs items=[...]");
        }
    }
    // the first command decides, if both it and CHART have these settings
    plan.period(&program.commands[last])?;
    plan.period(&program.commands[0])?;
    if plan.from.is_some_and(|from| from > plan.to) {
        let end = program.commands.iter().flat_map(|c| &c.args).find(|a| a.name == "from").unwrap();
        return wrong(end.value.span, "`from` is later than `to`");
    }

    if program.commands[0].kind == CommandKind::Backtest {
        let command = program.commands.into_iter().next().unwrap();
        plan.test = Some(plan.backtest(command)?);
        return Ok(plan);
    }
    for (i, command) in program.commands.into_iter().enumerate() {
        let step = plan.step(command, i == 0)?;
        plan.steps.push(step);
    }
    Ok(plan)
}

/// Words and functions in a calculation
pub fn words_in(expr: &Expr, found: &mut Vec<(String, Span)>) {
    match &expr.kind {
        ExprKind::Word(word) => found.push((word.clone(), expr.span)),
        ExprKind::List(parts) => parts.iter().for_each(|p| words_in(p, found)),
        ExprKind::Call(name, parts) => {
            found.push((name.clone(), expr.span));
            parts.iter().for_each(|p| words_in(p, found));
        }
        ExprKind::Not(x) | ExprKind::Negative(x) => words_in(x, found),
        ExprKind::Past(a, b) | ExprKind::Binary(a, _, b) => [a, b].iter().for_each(|p| words_in(p, found)),
        _ => {}
    }
}

impl Plan {
    fn add_name(&mut self, mut name: Name) -> Checked<()> {
        for (i, (word, span)) in std::iter::once((&name.name, name.span)).chain(name.params.iter().map(|p| (&p.name, p.span))).enumerate() {
            let free = words::YEARLY.contains(&word.as_str()) || word == "payout";
            let taken = (words::field(word).is_some() && !free) || words::country(word).is_some() || SETTINGS.contains(&word.as_str())
                || words::function(word).is_some() || words::plain(word).is_some() || CommandKind::find(word).is_some();
            if taken {
                return wrong(span, format!("{word} already means something else. Choose another name"));
            }
            let twice = if i == 0 { self.names.contains_key(word) || self.functions.contains_key(word) } else { name.params[..i - 1].iter().any(|p| p.name == *word) };
            if twice {
                return wrong(span, format!("The name {word} is used twice"));
            }
        }
        if name.params.is_empty() {
            let value = self.resolve(&name.value, &HashMap::new())?;
            return self.insert(name.name, value);
        }
        for param in &mut name.params {
            param.default = param.default.as_ref().map(|value| self.resolve(value, &HashMap::new())).transpose()?;
        }
        let (word, span, ready) = (name.name.clone(), name.span, name.params.iter().all(|p| p.default.is_some()));
        self.functions.insert(word.clone(), name);
        // with its usual settings, mistakes are found before anybody uses it
        if ready { self.apply(&word, vec![], span).map(|_| ()) } else { Ok(()) }
    }

    fn insert(&mut self, name: String, value: Expr) -> Checked<()> {
        let info = match &value.kind {
            ExprKind::List(_) | ExprKind::Date(_) | ExprKind::Duration(_) => Info::new(Kind::Other, Scale::Any),
            _ => self.info(&value)?,
        };
        self.names.insert(name, (value, info));
        Ok(())
    }

    /// Puts the settings of a definition in their places, and a name in the place of everything that uses a definition
    fn resolve(&mut self, expr: &Expr, settings: &HashMap<String, Expr>) -> Checked<Expr> {
        let mut inner = |e: &Expr| self.resolve(e, settings);
        let kind = match &expr.kind {
            ExprKind::Word(word) => match settings.get(word) {
                Some(value) => return Ok(value.clone()),
                None if self.functions.contains_key(word) => return self.apply(word, vec![], expr.span),
                None => return Ok(expr.clone()),
            },
            ExprKind::Call(name, args) => {
                let args = args.iter().map(inner).collect::<Checked<Vec<_>>>()?;
                if self.functions.contains_key(name) {
                    return self.apply(name, args, expr.span);
                }
                if self.names.contains_key(name) {
                    return wrong(expr.span, format!("{name} has no settings, so write it without brackets"));
                }
                ExprKind::Call(name.clone(), args)
            }
            ExprKind::List(list) => ExprKind::List(list.iter().map(inner).collect::<Checked<_>>()?),
            ExprKind::Past(a, b) => ExprKind::Past(Box::new(inner(a)?), Box::new(inner(b)?)),
            ExprKind::Not(x) => ExprKind::Not(Box::new(inner(x)?)),
            ExprKind::Negative(x) => ExprKind::Negative(Box::new(inner(x)?)),
            ExprKind::Binary(a, op, b) => ExprKind::Binary(Box::new(inner(a)?), *op, Box::new(inner(b)?)),
            _ => return Ok(expr.clone()),
        };
        Ok(Expr { kind, span: expr.span })
    }

    /// `calm(13)` becomes a name with this text, which means the definition of `calm` with 13 in it
    fn apply(&mut self, name: &str, args: Vec<Expr>, span: Span) -> Checked<Expr> {
        let definition = self.functions[name].clone();
        let missing = definition.params.iter().skip(args.len()).any(|p| p.default.is_none());
        if missing || args.len() > definition.params.len() {
            let params: Vec<&str> = definition.params.iter().map(|p| p.name.as_str()).collect();
            return wrong(span, format!("{name} needs other things in its brackets: {name}({})", params.join(", ")));
        }
        let defaults = definition.params.iter().skip(args.len()).filter_map(|p| p.default.clone());
        let values: Vec<Expr> = args.iter().cloned().chain(defaults).map(|value| match self.info(&value) {
            Ok(Info { number: Some(n), .. }) => Expr { kind: ExprKind::Number(n), span: value.span },
            _ => value,
        }).collect();
        let key = format!("{name}({})", values.iter().map(|v| self.label(v, false)).collect::<Vec<_>>().join(", "));
        if !self.names.contains_key(&key) {
            if key.len() > MAX_KEY || self.names.len() > MAX_NAMES || self.depth > MAX_DEPTH {
                return wrong(span, format!("{name} is too long to calculate"));
            }
            self.depth += 1;
            let settings = definition.params.iter().map(|p| p.name.clone()).zip(values).collect();
            let value = self.resolve(&definition.value, &settings)?;
            self.insert(key.clone(), value)?;
            self.depth -= 1;
        }
        Ok(Expr { kind: ExprKind::Word(key), span })
    }

    /// The first word in these definitions that means nothing, also when nothing uses them yet
    pub fn unknown_in(&self, names: &[Name], symbols: &[String]) -> Option<ScriptError> {
        for name in names {
            let mut used = vec![];
            words_in(&name.value, &mut used);
            for (word, span) in used {
                let known = name.params.iter().any(|p| p.name == word) || self.names.contains_key(&word) || self.functions.contains_key(&word)
                    || words::field(&word).is_some() || words::country(&word).is_some() || SETTINGS.contains(&word.as_str());
                if known || words::function(&word).is_some() || words::plain(&word).is_some() || symbols.contains(&word.to_uppercase()) {
                    continue;
                }
                // the place of a function includes its brackets
                let is_function = span.end - span.start > word.len();
                let message = if is_function { self.unknown_function(&word) } else { self.unknown_word(&word) };
                return Some(ScriptError::at(span, message));
            }
        }
        None
    }

    fn unknown_function(&self, name: &str) -> String {
        let known = FUNCTIONS.iter().map(|f| f.name).chain(PLAIN.iter().map(|p| p.0)).chain(self.functions.keys().map(String::as_str));
        format!("Unknown function: {name}.{}", suggestion(name, known)).trim_end_matches('.').to_string()
    }

    /// Whether the chart can draw a definition with its usual settings below any company
    pub fn can_be_drawn(&mut self, name: &str) -> bool {
        let word = Expr { kind: ExprKind::Word(name.to_string()), span: Span::default() };
        let info = self.resolve(&word, &HashMap::new()).and_then(|e| self.info(&e));
        info.is_ok_and(|i| i.per_item && matches!(i.kind, Kind::Number | Kind::Condition))
    }

    /// The value behind a name, or the value itself
    fn behind<'a>(&'a self, value: &'a Expr) -> &'a Expr {
        match &value.kind {
            ExprKind::Word(word) => self.names.get(word).map_or(value, |(expr, _)| self.behind(expr)),
            _ => value,
        }
    }

    /// Reads from, to and timeframe
    fn period(&mut self, command: &Command) -> Checked<()> {
        for arg in &command.args {
            let span = arg.value.span;
            let kind = self.behind(&arg.value).kind.clone();
            match (arg.name.as_str(), kind) {
                ("from" | "to", ExprKind::Date(date)) => {
                    let Some(day) = parse_day(&date) else { return wrong(span, format!("This day does not exist: {date}")) };
                    if arg.name == "from" { self.from = Some(day) } else { self.to = day }
                }
                ("to", ExprKind::Word(word)) if word == "today" => self.to = self.today,
                ("from", ExprKind::Duration(text)) if Timeframe::parse(&text).is_some() => {
                    self.from = Timeframe::parse(&text).map(|t| t.before(self.to));
                }
                ("from", _) => return wrong(span, "`from` needs a day such as 2024-01-31, or a time such as 1y"),
                ("to", _) => return wrong(span, "`to` needs a day such as 2024-01-31, or today"),
                ("timeframe", ExprKind::Duration(text)) if Timeframe::parse(&text).is_some() => self.timeframe = Timeframe::parse(&text).unwrap(),
                ("timeframe", _) => return wrong(span, "`timeframe` needs a length such as 1d, 1w, 1m or 1y"),
                _ => {}
            }
        }
        Ok(())
    }

    fn step(&mut self, command: Command, first: bool) -> Checked<Step> {
        let Command { kind, span, args } = command;
        let mut items = None;
        let (mut conditions, mut by, mut group) = (vec![], None, None);
        let (mut down, mut limit, mut rebase) = (false, None, None);

        for Arg { name, span: place, value } in args {
            match (kind, name.as_str()) {
                (_, "items") if first || kind == CommandKind::Chart => items = Some(self.items(&value, first)?),
                (_, "items") => self.note(place, "`items` does nothing here: only the first command and CHART can choose items"),
                (_, "from" | "to" | "timeframe") if first || kind == CommandKind::Chart => {}
                (_, "from" | "to" | "timeframe") => self.note(place, format!("`{name}` does nothing here: it belongs in the first command or in CHART")),
                (CommandKind::Filter | CommandKind::Group, "conditions") => conditions = self.conditions(value)?,
                (CommandKind::Group, "name") => match &self.behind(&value).kind {
                    ExprKind::Text(text) => group = Some(text.clone()),
                    _ => return wrong(value.span, "The name of a group needs quotes, for example name=\"Uptrend\""),
                },
                (CommandKind::Sort, "property") => {
                    let info = self.info(&value)?;
                    self.need(&info);
                    by = Some(value);
                }
                (CommandKind::Sort, "dir") => down = match &value.kind {
                    ExprKind::Word(word) if word == "asc" => false,
                    ExprKind::Word(word) if word == "desc" => true,
                    _ => return wrong(value.span, "`dir` is asc (lowest first) or desc (highest first)"),
                },
                (CommandKind::Sort, "limit") => match self.info(&value)?.number {
                    Some(n) if n >= 0.0 => limit = Some(n as usize),
                    _ => return wrong(value.span, "`limit` needs a number, for example limit=10"),
                },
                (CommandKind::Chart, "rebase") => match self.info(&value)?.number {
                    Some(n) => rebase = Some(n),
                    _ => return wrong(value.span, "`rebase` needs a number, for example rebase=100"),
                },
                _ => {
                    let known: &[&str] = match kind {
                        CommandKind::Filter => &["items", "conditions", "from", "to", "timeframe"],
                        CommandKind::Sort => &["items", "property", "dir", "limit", "from", "to", "timeframe"],
                        CommandKind::Group => &["items", "conditions", "name", "from", "to", "timeframe"],
                        _ => &["items", "from", "to", "timeframe", "rebase"],
                    };
                    self.note(place, format!("{} has no setting `{name}`, so it does nothing.{}", kind.name(), suggestion(&name, known.iter().copied())));
                }
            }
        }

        let action = match kind {
            CommandKind::Filter | CommandKind::Group if conditions.is_empty() => {
                return wrong(span, format!("{} needs conditions=[...], for example conditions=[RSI(14) < 30]", kind.name()));
            }
            CommandKind::Filter => Action::Filter(conditions),
            CommandKind::Group => match group {
                Some(name) => Action::Group { conditions, name },
                None => return wrong(span, "GROUP needs a name, for example name=\"Uptrend\""),
            },
            CommandKind::Sort => match by {
                Some(by) => Action::Sort { by, down, limit },
                None => return wrong(span, "SORT needs a property, for example property=RSI(14)"),
            },
            _ => Action::Chart { rebase },
        };
        Ok(Step { items, action })
    }

    fn backtest(&mut self, command: Command) -> Checked<Test> {
        let mut test = Test {
            span: command.span, items: vec![], rank: None, down: true, conditions: vec![], buy: vec![], sell: vec![], uses_position: false,
            hold: None, every: Timeframe::parse("1m").unwrap(), cash: 10_000.0, add: 0.0, against: None,
        };
        let (mut cash, mut every, mut dir) = (None, None, None);
        for Arg { name, span: place, value } in command.args {
            let span = value.span;
            let amount = |plan: &Self| match plan.info(&value)?.number {
                Some(n) if n >= 0.0 => Ok(n),
                _ => wrong(span, format!("`{name}` needs a number, for example {name}={}", if name == "add" { 300 } else { 10000 })),
            };
            match name.as_str() {
                "items" => {
                    test.items = self.items(&value, true)?;
                    if test.items.iter().any(|t| !matches!(t, Target::Stocks | Target::Portfolio | Target::Symbol(_))) {
                        return wrong(span, "A strategy can only buy companies, gold and silver, for example items=[stocks] or items=[KRKG, PETG]");
                    }
                    if let Some(span) = self.portfolio {
                        self.note(span, "These are the companies that you own today. Nobody knew that in the past, so the result looks better than it would have been.");
                    }
                }
                "rank" => {
                    let info = self.info(&value)?;
                    self.number(&value, &info)?;
                    self.need(&info);
                    self.known_then(&value, false)?;
                    test.rank = Some(value);
                }
                "dir" => {
                    dir = Some(place);
                    test.down = match &value.kind {
                        ExprKind::Word(word) if word == "asc" => false,
                        ExprKind::Word(word) if word == "desc" => true,
                        _ => return wrong(span, "`dir` is asc (lowest first) or desc (highest first)"),
                    };
                }
                "conditions" | "buy" | "sell" => {
                    let conditions = self.conditions(value)?;
                    for condition in &conditions {
                        test.uses_position |= self.known_then(condition, name == "sell")?;
                    }
                    *match name.as_str() { "buy" => &mut test.buy, "sell" => &mut test.sell, _ => &mut test.conditions } = conditions;
                }
                "hold" => match self.info(&value)?.number {
                    Some(n) if n >= 1.0 && n.fract() == 0.0 => test.hold = Some(n as usize),
                    _ => return wrong(span, "`hold` says how many companies to own at once, for example hold=5"),
                },
                "every" => match &self.behind(&value).kind {
                    ExprKind::Duration(text) if Timeframe::parse(text).is_some() => {
                        every = Some(place);
                        test.every = Timeframe::parse(text).unwrap();
                    }
                    _ => return wrong(span, "`every` needs a time such as 1w, 1m or 3m"),
                },
                "cash" => cash = Some(amount(self)?),
                "add" => test.add = amount(self)?,
                "against" => match self.info(&value)?.symbol {
                    Some(symbol) => {
                        self.symbols.insert(symbol.clone(), span);
                        test.against = Some(symbol);
                    }
                    None => return wrong(span, "`against` needs one symbol, for example against=SBITOP"),
                },
                "from" | "to" | "timeframe" => {}
                _ => {
                    let known = ["items", "rank", "dir", "conditions", "buy", "sell", "hold", "every", "cash", "add", "against", "from", "to", "timeframe"];
                    self.note(place, format!("BACKTEST has no setting `{name}`, so it does nothing.{}", suggestion(&name, known.into_iter())));
                }
            }
        }
        if test.rank.is_none() && test.buy.is_empty() && test.add == 0.0 {
            return wrong(test.span, "BACKTEST has to know what to buy. Use rank=..., buy=[...] or add=..., for example rank=CHANGE(close, 120)");
        }
        // regular investing starts with nothing
        test.cash = cash.unwrap_or(if test.add > 0.0 { 0.0 } else { test.cash });
        if test.cash + test.add <= 0.0 {
            return wrong(test.span, "There is no money to invest. Use cash=10000 or add=300");
        }
        if let Some(place) = every.filter(|_| !test.buy.is_empty() && test.add == 0.0) {
            self.note(place, "`every` does nothing here: `buy` and `sell` are checked every candle");
        }
        if let Some(place) = dir.filter(|_| test.rank.is_none()) {
            self.note(place, "`dir` does nothing without `rank`");
        }
        self.history = true;
        Ok(test)
    }

    /// Refuses what was not known in the past. Returns whether it uses words about the shares of the test.
    fn known_then(&self, expr: &Expr, sells: bool) -> Checked<bool> {
        let mut words = vec![];
        words_in(expr, &mut words);
        let mut position = false;
        let mut seen = HashSet::new();
        while let Some((word, _)) = words.pop() {
            if !seen.insert(word.clone()) {
                continue;
            }
            if let Some((value, _)) = self.names.get(&word) {
                words_in(value, &mut words);
                continue;
            }
            match word.as_str() {
                "owned" | "average_price" | "gain" | "days_held" if sells => position = true,
                "owned" | "average_price" | "gain" | "days_held" => return wrong(expr.span, format!("In a strategy test, {word} is about the shares of the test, so it can only be used in sell=[...]")),
                "share" | "quantity" => return wrong(expr.span, format!("Only today's {word} is known, so a strategy test can't use it")),
                _ => {}
            }
        }
        Ok(position)
    }

    fn note(&mut self, span: Span, message: impl Into<String>) {
        self.notes.push(ScriptError::at(span, message));
    }

    /// Remembers what has to be loaded for a calculation
    fn need(&mut self, info: &Info) {
        self.history |= info.history;
        self.symbols.extend(info.symbols.iter().map(|(k, v)| (k.clone(), *v)));
    }

    /// All of them have to be true
    fn conditions(&mut self, value: Expr) -> Checked<Vec<Expr>> {
        let list = match value.kind {
            ExprKind::List(list) => list,
            _ => vec![value],
        };
        for condition in &list {
            let info = self.info(condition)?;
            self.condition(condition, &info)?;
            self.need(&info);
        }
        Ok(list)
    }

    fn condition(&self, expr: &Expr, info: &Info) -> Checked<()> {
        if info.kind == Kind::Condition { Ok(()) } else { wrong(expr.span, "This is not a condition. Compare it with something, for example RSI(14) < 30") }
    }

    fn items(&mut self, value: &Expr, first: bool) -> Checked<Vec<Target>> {
        let list = match self.behind(value).clone().kind {
            ExprKind::List(list) => list,
            _ => return wrong(value.span, "`items` needs square brackets, for example items=[KRKG, PETG]"),
        };
        let mut targets = vec![];
        for item in &list {
            match &item.kind {
                ExprKind::Text(name) => targets.push(Target::Group(name.clone(), item.span)),
                ExprKind::List(_) => targets.extend(self.items(item, first)?),
                ExprKind::Word(word) => match word.as_str() {
                    "stocks" | "all" | "indexes" => {
                        if word != "indexes" {
                            self.stocks = true;
                            targets.push(Target::Stocks);
                        }
                        if word != "stocks" {
                            self.indexes = true;
                            targets.push(Target::Indexes);
                        }
                    }
                    "prev" if first => return wrong(item.span, "There is nothing before the first command, so it can't use `prev`"),
                    "prev" => targets.push(Target::Previous),
                    "portfolio" => {
                        self.portfolio.get_or_insert(item.span);
                        targets.push(Target::Portfolio);
                    }
                    _ if matches!(self.behind(item).kind, ExprKind::List(_)) => targets.extend(self.items(item, first)?),
                    _ => targets.push(self.target(item)?),
                },
                _ => targets.push(self.target(item)?),
            }
        }
        Ok(targets)
    }

    /// A calculation between the items
    fn target(&mut self, item: &Expr) -> Checked<Target> {
        let info = self.info(item)?;
        self.need(&info);
        if let Some(symbol) = info.symbol {
            return Ok(Target::Symbol(symbol));
        }
        if info.per_item {
            return if info.kind == Kind::Text { wrong(item.span, "Text can't be drawn on a chart") } else { Ok(Target::Line(item.clone(), None)) };
        }
        if info.symbols.is_empty() {
            return wrong(item.span, "There is no item here, only a number");
        }
        // RSI(14, SBITOP) is a line of SBITOP
        if let ExprKind::Call(name, args) = &self.behind(item).kind
            && words::function(name).is_some()
            && let Some(symbol) = args.iter().find_map(|arg| self.info(arg).ok()?.symbol)
        {
            return Ok(Target::Line(item.clone(), Some(symbol)));
        }
        if info.kind != Kind::Number {
            return wrong(item.span, "An item has to be a symbol or a calculation with symbols");
        }
        Ok(Target::Formula(item.clone()))
    }

    /// Checks a calculation
    pub fn info(&self, expr: &Expr) -> Checked<Info> {
        match &expr.kind {
            ExprKind::Number(n) => Ok(Info { number: Some(*n), ..Info::new(Kind::Number, Scale::Any) }),
            ExprKind::Text(_) => Ok(Info::new(Kind::Text, Scale::Any)),
            ExprKind::Word(word) => self.word(word, expr.span),
            ExprKind::Call(name, args) => self.call(name, args, expr.span),
            ExprKind::Date(_) | ExprKind::Duration(_) => wrong(expr.span, "You can't calculate with a date or a time"),
            ExprKind::List(_) => wrong(expr.span, "A list can't be used in a calculation"),
            ExprKind::Past(value, back) => {
                let info = self.info(value)?;
                if !self.info(back)?.number.is_some_and(|n| (0.0..=MAX_LENGTH).contains(&n) && n.fract() == 0.0) {
                    return wrong(back.span, "The number in square brackets says how many candles ago, for example close[5]");
                }
                self.has_past(value, &info)?;
                Ok(Info { number: None, symbol: None, history: true, ..info })
            }
            ExprKind::Not(value) => {
                let info = self.info(value)?;
                self.condition(value, &info)?;
                Ok(Info { scale: Scale::Own, ..info })
            }
            ExprKind::Negative(value) => {
                let info = self.info(value)?;
                self.number(value, &info)?;
                Ok(Info { number: info.number.map(|n| -n), symbol: None, ..info })
            }
            ExprKind::Binary(a, op, b) => {
                let (left, right) = (self.info(a)?, self.info(b)?);
                let (kind, scale) = self.combine((a, &left), *op, (b, &right))?;
                let number = left.number.zip(right.number).filter(|_| kind == Kind::Number).map(|(x, y)| calculate(*op, x, y));
                Ok(Info { number, ..Info::new(kind, scale).uses(&left).uses(&right) })
            }
        }
    }

    fn number(&self, expr: &Expr, info: &Info) -> Checked<()> {
        match info.kind {
            Kind::Number => Ok(()),
            Kind::Condition => wrong(expr.span, "This is a condition, and a number is needed here"),
            Kind::Text => wrong(expr.span, "This is text, and a number is needed here"),
            Kind::Other => wrong(expr.span, "This can't be used in a calculation"),
        }
    }

    fn has_past(&self, expr: &Expr, info: &Info) -> Checked<()> {
        match &info.now {
            Some(word) => wrong(expr.span, format!("Only the latest value of {word} is known, not the earlier ones")),
            None if matches!(info.kind, Kind::Number | Kind::Condition) => Ok(()),
            None => self.number(expr, info),
        }
    }

    fn combine(&self, (a, left): (&Expr, &Info), op: Op, (b, right): (&Expr, &Info)) -> Checked<(Kind, Scale)> {
        match op {
            Op::And | Op::Or => {
                self.condition(a, left)?;
                self.condition(b, right)?;
                Ok((Kind::Condition, Scale::Own))
            }
            _ if op.compares() => {
                if (left.kind, right.kind) == (Kind::Text, Kind::Text) {
                    return if matches!(op, Op::Eq | Op::Ne) { Ok((Kind::Condition, Scale::Own)) } else { wrong(a.span.to(b.span), "Text can only be compared with = and !=") };
                }
                if left.kind == Kind::Text || right.kind == Kind::Text {
                    return wrong(a.span.to(b.span), "Text and a number can't be compared. Text needs quotes, for example symbol = \"KRKG\"");
                }
                self.number(a, left)?;
                self.number(b, right)?;
                Ok((Kind::Condition, Scale::Own))
            }
            _ => {
                self.number(a, left)?;
                self.number(b, right)?;
                let scale = match (left.scale, op, right.scale) {
                    (x, _, Scale::Any) => x,
                    (Scale::Any, Op::Div, _) => Scale::Own,
                    (Scale::Any, _, y) => y,
                    // a band around the price, such as MA(20) - 2 * ATR(14)
                    (Scale::Price, Op::Add | Op::Sub, y) if y != Scale::Price => Scale::Price,
                    (Scale::Price, Op::Add, Scale::Price) => Scale::Price,
                    _ => Scale::Own,
                };
                Ok((Kind::Number, scale))
            }
        }
    }

    fn word(&self, word: &str, span: Span) -> Checked<Info> {
        if let Some((_, info)) = self.names.get(word) {
            return if info.kind == Kind::Other { wrong(span, format!("{word} can't be used in a calculation")) } else { Ok(info.clone()) };
        }
        if let Some(field) = words::field(word) {
            let now = Some(word.to_string()).filter(|_| !matches!(field, Field::Price | Field::History));
            let kind = if field == Field::Text { Kind::Text } else { Kind::Number };
            let scale = match (field, word) {
                (Field::Price | Field::NowPrice, _) => Scale::Price,
                (_, "volume") => Scale::Panel(VOLUME_PANEL),
                (_, "turnover") => Scale::Panel(TURNOVER_PANEL),
                _ => Scale::Own,
            };
            return Ok(Info { per_item: true, now, ..Info::new(kind, scale) });
        }
        if words::country(word).is_some() {
            return Ok(Info::new(Kind::Text, Scale::Any));
        }
        if SETTINGS.contains(&word) {
            return wrong(span, format!("`{word}` can't be used here"));
        }
        if words::function(word).is_some() || words::plain(word).is_some() {
            let example = words::function(word).map_or_else(|| words::plain(word).unwrap().2, |f| f.example);
            return wrong(span, format!("{word} needs brackets, for example {example}"));
        }
        // whether it exists is known when its prices are loaded
        let symbol = word.to_uppercase();
        Ok(Info { symbol: Some(symbol.clone()), symbols: BTreeMap::from([(symbol, span)]), ..Info::new(Kind::Number, Scale::Price) })
    }

    fn call(&self, name: &str, args: &[Expr], span: Span) -> Checked<Info> {
        let infos = args.iter().map(|arg| self.info(arg)).collect::<Checked<Vec<_>>>()?;
        if let Some((name, function, example)) = words::plain(name) {
            return self.plain(name, *function, example, args, &infos, span);
        }
        let Some(function) = words::function(name) else {
            return wrong(span, self.unknown_function(name));
        };
        let (name, example) = (function.name, function.example);

        let mut source = None;
        let mut numbers = 0;
        for (arg, info) in args.iter().zip(&infos) {
            if let Some(n) = info.number {
                let free = function.free == Some(numbers);
                if !free && !(1.0..=MAX_LENGTH).contains(&n) {
                    return wrong(arg.span, format!("{name} needs lengths of 1 or more"));
                }
                if !free && n.fract() != 0.0 {
                    return wrong(arg.span, format!("{name} needs whole lengths"));
                }
                numbers += 1;
            } else if source.replace((arg, info)).is_some() {
                return wrong(arg.span, format!("{name} can calculate with only one thing, for example {example}"));
            }
        }
        if numbers > function.numbers.len() || function.numbers.iter().skip(numbers).any(|n| n.is_none()) {
            return wrong(span, format!("{name} needs other numbers in its brackets, for example {example}"));
        }

        let result = Info { history: true, ..Info::new(Kind::Number, Scale::Price) };
        let Some((arg, info)) = source else {
            return match function.source {
                Source::Needed | Source::Condition => wrong(span, format!("{name} has to know what to calculate with, for example {example}")),
                _ => Ok(Info { per_item: true, scale: panel(function.panel, Scale::Price), ..result }),
            };
        };
        if info.symbol.is_none() {
            match function.source {
                Source::Candles => return wrong(arg.span, format!("{name} needs whole candles, so only a symbol can stand here")),
                Source::Condition => self.condition(arg, info)?,
                _ => self.number(arg, info)?,
            }
            self.has_past(arg, info)?;
        } else if function.source == Source::Condition {
            self.condition(arg, info)?;
        }
        Ok(Info { scale: panel(function.panel, info.scale), ..result.uses(info) })
    }

    fn plain(&self, name: &str, function: Plain, example: &str, args: &[Expr], infos: &[Info], span: Span) -> Checked<Info> {
        let crosses = matches!(function, Plain::CrossesAbove | Plain::CrossesBelow);
        let fits = match function {
            Plain::Abs => args.len() == 1,
            Plain::Min | Plain::Max => args.len() >= 2,
            _ => args.len() == 2,
        };
        if !fits {
            return wrong(span, format!("{name} needs something else in its brackets, for example {example}"));
        }
        let mut result = Info::new(if crosses { Kind::Condition } else { Kind::Number }, infos[0].scale);
        for (arg, info) in args.iter().zip(infos) {
            self.number(arg, info)?;
            if crosses {
                self.has_past(arg, info)?;
            }
            result = result.uses(info);
        }
        if crosses {
            result.history = true;
            result.scale = Scale::Own;
        } else if function != Plain::Abs {
            let real: Vec<Scale> = infos.iter().map(|i| i.scale).filter(|s| *s != Scale::Any).collect();
            result.scale = if real.windows(2).all(|w| w[0] == w[1]) { real.first().copied().unwrap_or(Scale::Any) } else { Scale::Own };
        }
        Ok(result)
    }

    /// Short text of a calculation, used for the columns of the results and the ids of chart lines: `RSI_14`, `close/MA_200`.
    /// With `expand`, names are replaced by what they stand for.
    pub fn label(&self, expr: &Expr, expand: bool) -> String {
        let inner = |e: &Expr| self.label(e, expand);
        match &expr.kind {
            ExprKind::Number(n) => n.to_string(),
            ExprKind::Text(text) => format!("\"{text}\""),
            ExprKind::Date(text) | ExprKind::Duration(text) => text.clone(),
            ExprKind::List(list) => format!("[{}]", list.iter().map(inner).collect::<Vec<_>>().join(",")),
            ExprKind::Word(word) => match self.names.get(word) {
                Some((value, info)) if expand && info.size <= MAX_SIZE => inner(value),
                Some(_) => word.clone(),
                None if words::field(word).is_some() || words::country(word).is_some() => word.clone(),
                None => word.to_uppercase(),
            },
            ExprKind::Past(value, back) => format!("{}[{}]", self.in_brackets(value, 7, expand), inner(back)),
            ExprKind::Not(value) => format!("NOT {}", self.in_brackets(value, 4, expand)),
            ExprKind::Negative(value) => format!("-{}", self.in_brackets(value, 7, expand)),
            ExprKind::Binary(a, op, b) => {
                let (a, b) = (self.in_brackets(a, op.strength(), expand), self.in_brackets(b, op.strength() + u8::from(matches!(op, Op::Sub | Op::Div)), expand));
                if op.strength() < 4 { format!("{a} {} {b}", op.symbol()) } else { format!("{a}{}{b}", op.symbol()) }
            }
            ExprKind::Call(name, args) => {
                let name = name.to_uppercase();
                let number = |arg: &Expr| self.info(arg).ok().and_then(|i| i.number);
                let (numbers, others): (Vec<&Expr>, Vec<&Expr>) = args.iter().partition(|arg| number(arg).is_some());
                let numbers = numbers.iter().map(|arg| number(arg).unwrap().to_string()).collect::<Vec<_>>().join(",");
                if words::plain(&name).is_some() || others.is_empty() {
                    let all = args.iter().map(|arg| number(arg).map_or_else(|| inner(arg), |n| n.to_string()));
                    return if others.is_empty() { format!("{name}_{numbers}") } else { format!("{name}({})", all.collect::<Vec<_>>().join(", ")) };
                }
                let source = inner(others[0]);
                if self.info(others[0]).is_ok_and(|i| i.symbol.is_some()) {
                    return format!("{name}_{numbers}_{source}");
                }
                if numbers.is_empty() { format!("{name}({source})") } else { format!("{name}({source}, {})", numbers.replace(',', ", ")) }
            }
        }
    }

    fn in_brackets(&self, expr: &Expr, strength: u8, expand: bool) -> String {
        let text = self.label(expr, expand);
        let weaker = match &if expand { self.behind(expr) } else { expr }.kind {
            ExprKind::Binary(_, op, _) => op.strength() < strength,
            ExprKind::Not(_) => strength > 3,
            ExprKind::Negative(_) => strength > 6,
            _ => false,
        };
        if weaker { format!("({text})") } else { text }
    }

    /// Message for a symbol that the backend doesn't have
    pub fn unknown_word(&self, word: &str) -> String {
        let known = FIELDS.iter().map(|f| f.0).chain(self.names.keys().map(String::as_str).filter(|n| !n.contains('('))).chain(self.functions.keys().map(String::as_str)).chain(SETTINGS.iter().copied());
        match suggestion(word, known) {
            hint if hint.is_empty() && word == word.to_uppercase() => format!("There is no stock or index with the symbol {word}"),
            hint if hint.is_empty() => format!("Unknown word: {word}"),
            hint => format!("Unknown word: {word}.{hint}"),
        }
    }
}

fn panel(panel: Panel, source: Scale) -> Scale {
    match panel {
        Panel::Source => source,
        // RSI of the volume has the same scale as RSI of the price, but ATR and MACD don't
        Panel::Number(n) if source == Scale::Price || n == 1 || n == 2 => Scale::Panel(n),
        Panel::Number(_) | Panel::Own => Scale::Own,
    }
}

/// Dividing by zero has no result
pub fn calculate(op: Op, a: f64, b: f64) -> f64 {
    let same = || (a - b).abs() <= 1e-9 * a.abs().max(b.abs()).max(1e-6);
    let yes = |found: bool| if a.is_nan() || b.is_nan() { f64::NAN } else { f64::from(u8::from(found)) };
    match op {
        Op::Add => a + b,
        Op::Sub => a - b,
        Op::Mul => a * b,
        Op::Div if b == 0.0 => f64::NAN,
        Op::Div => a / b,
        Op::Gt => yes(a > b && !same()),
        Op::Gte => yes(a > b || same()),
        Op::Lt => yes(a < b && !same()),
        Op::Lte => yes(a < b || same()),
        Op::Eq => yes(same()),
        Op::Ne => yes(!same()),
        // one answer can be enough: false AND missing is false, true OR missing is true
        Op::And if a == 0.0 || b == 0.0 => 0.0,
        Op::Or if a == 1.0 || b == 1.0 => 1.0,
        Op::And | Op::Or => yes(op == Op::And),
    }
}
