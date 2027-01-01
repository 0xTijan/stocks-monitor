/// Place in the script, in bytes
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Span {
    pub start: usize,
    pub end: usize,
}

impl Span {
    pub fn to(self, other: Span) -> Span {
        Span { start: self.start, end: other.end }
    }
}

/// A mistake in a script, with the place where it is
#[derive(Debug, Clone, PartialEq)]
pub struct ScriptError {
    pub message: String,
    pub span: Option<Span>,
}

impl ScriptError {
    pub fn at(span: Span, message: impl Into<String>) -> Self {
        Self { message: message.into(), span: Some(span) }
    }
    pub fn general(message: impl Into<String>) -> Self {
        Self { message: message.into(), span: None }
    }
}

/// Names first, then the commands:
/// `trend = MA(50) / MA(200)  FILTER(...) & SORT(...)`
#[derive(Debug, Clone)]
pub struct Program {
    pub names: Vec<Name>,
    pub commands: Vec<Command>,
}

#[derive(Debug, Clone)]
pub struct Name {
    pub name: String,
    pub span: Span,
    /// Settings, as in `calm(n=13) = BBWP(n, 252) < 20`
    pub params: Vec<Param>,
    pub value: Expr,
}

#[derive(Debug, Clone)]
pub struct Param {
    pub name: String,
    pub span: Span,
    pub default: Option<Expr>,
}

#[derive(Debug, Clone)]
pub struct Command {
    pub kind: CommandKind,
    pub span: Span,
    pub args: Vec<Arg>,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum CommandKind {
    Filter,
    Sort,
    Group,
    Chart,
    Backtest,
}

impl CommandKind {
    pub const ALL: [(&'static str, CommandKind); 5] = [
        ("FILTER", CommandKind::Filter),
        ("SORT", CommandKind::Sort),
        ("GROUP", CommandKind::Group),
        ("CHART", CommandKind::Chart),
        ("BACKTEST", CommandKind::Backtest),
    ];
    pub fn find(name: &str) -> Option<CommandKind> {
        Self::ALL.iter().find(|(n, _)| *n == name).map(|(_, kind)| *kind)
    }
    pub fn name(self) -> &'static str {
        Self::ALL.iter().find(|(_, kind)| *kind == self).unwrap().0
    }
}

/// One setting of a command, such as `limit=10`
#[derive(Debug, Clone)]
pub struct Arg {
    pub name: String,
    pub span: Span,
    pub value: Expr,
}

#[derive(Debug, Clone)]
pub struct Expr {
    pub kind: ExprKind,
    pub span: Span,
}

#[derive(Debug, Clone)]
pub enum ExprKind {
    Number(f64),
    /// "in quotes"
    Text(String),
    /// A field, a name, a symbol or a setting. What it means is decided later.
    Word(String),
    Date(String),
    /// Such as 1w or 3m
    Duration(String),
    List(Vec<Expr>),
    Call(String, Vec<Expr>),
    /// `close[5]`: the value some candles ago
    Past(Box<Expr>, Box<Expr>),
    Not(Box<Expr>),
    Negative(Box<Expr>),
    Binary(Box<Expr>, Op, Box<Expr>),
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Op {
    Add,
    Sub,
    Mul,
    Div,
    Gt,
    Gte,
    Lt,
    Lte,
    Eq,
    Ne,
    And,
    Or,
}

impl Op {
    pub fn symbol(self) -> &'static str {
        match self {
            Op::Add => "+",
            Op::Sub => "-",
            Op::Mul => "*",
            Op::Div => "/",
            Op::Gt => ">",
            Op::Gte => ">=",
            Op::Lt => "<",
            Op::Lte => "<=",
            Op::Eq => "=",
            Op::Ne => "!=",
            Op::And => "AND",
            Op::Or => "OR",
        }
    }

    /// What is calculated first: `*` before `+`, before comparisons, before AND, before OR
    pub fn strength(self) -> u8 {
        match self {
            Op::Or => 1,
            Op::And => 2,
            Op::Gt | Op::Gte | Op::Lt | Op::Lte | Op::Eq | Op::Ne => 4, // 3 is NOT
            Op::Add | Op::Sub => 5,
            Op::Mul | Op::Div => 6,
        }
    }

    pub fn compares(self) -> bool {
        self.strength() == 4
    }
}
