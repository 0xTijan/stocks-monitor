use crate::ast::*;
use crate::lexer::{Token, tokens};

/// Reads a script. Nothing is calculated here, and words are not checked yet.
pub fn parse_script(script: &str) -> Result<Program, ScriptError> {
    Parser::new(script, false)?.program()
}

/// Until version 2, everything was calculated from left to right: `a + b / 2` was `(a + b) / 2`.
/// This adds the brackets that an old script needs to keep its meaning, and changes nothing else.
pub fn upgrade_script(script: &str) -> Result<String, ScriptError> {
    let mut p = Parser::new(script, true)?;
    p.program()?;
    let mut text = script.to_string();
    // from the end, so that the places before stay right. Brackets that open at one place can go in any order.
    let mut brackets: Vec<(usize, char)> = p.brackets.iter().flat_map(|s| [(s.start, '('), (s.end, ')')]).collect();
    brackets.sort_by_key(|(place, _)| std::cmp::Reverse(*place));
    for (place, bracket) in brackets {
        text.insert(place, bracket);
    }
    Ok(text)
}

/// Brackets inside brackets. More than this is a mistake, and would use up the memory of the engine.
const MAX_DEPTH: usize = 60;

const NAMES_FIRST: &str = "Names get their meaning before the first command";

struct Parser<'a> {
    script: &'a str,
    tokens: Vec<(Token, Span)>,
    at: usize,
    depth: usize,
    /// Reads from left to right, and remembers what needs brackets today
    old: bool,
    brackets: Vec<Span>,
}

impl<'a> Parser<'a> {
    fn new(script: &'a str, old: bool) -> Result<Self, ScriptError> {
        Ok(Self { script, tokens: tokens(script)?, at: 0, depth: 0, old, brackets: Vec::new() })
    }

    fn strength(&self, op: Op) -> u8 {
        match op {
            Op::And if self.old => Op::Or.strength(),
            Op::Mul | Op::Div if self.old => Op::Add.strength(),
            _ => op.strength(),
        }
    }

    fn token(&self) -> &Token {
        &self.tokens[self.at].0
    }

    fn span(&self) -> Span {
        self.tokens[self.at].1
    }

    fn after(&self, n: usize) -> &Token {
        &self.tokens[(self.at + n).min(self.tokens.len() - 1)].0
    }

    fn next(&mut self) -> (Token, Span) {
        let current = self.tokens[self.at].clone();
        if self.at < self.tokens.len() - 1 {
            self.at += 1;
        }
        current
    }

    /// Moves on if this is the next token
    fn take(&mut self, token: &Token) -> bool {
        let found = self.token() == token;
        if found {
            self.next();
        }
        found
    }

    fn expect(&mut self, token: &Token) -> Result<Span, ScriptError> {
        let span = self.span();
        if self.take(token) { Ok(span) } else { Err(self.unexpected()) }
    }

    fn unexpected(&self) -> ScriptError {
        let span = self.span();
        if *self.token() == Token::End {
            return ScriptError::at(span, "The script ends too early, is a bracket missing?");
        }
        let rest: String = self.script[span.start..].chars().take(25).collect();
        ScriptError::at(span, format!("Can't read the script at: {}", rest.trim_end()))
    }

    fn program(&mut self) -> Result<Program, ScriptError> {
        let mut names: Vec<Name> = Vec::new();
        while let Token::Word(name) = self.token().clone() && self.is_definition() {
            let span = self.next().1;
            let params = if *self.token() == Token::Open { self.params()? } else { vec![] };
            self.expect(&Token::Op(Op::Eq))?;
            let value = self.expr(0)?;
            names.push(Name { name, span, params, value });
        }

        let mut commands = Vec::new();
        self.take(&Token::Then); // old scripts could start or end with &
        while *self.token() != Token::End {
            commands.push(self.command()?);
            if *self.token() != Token::End && !self.take(&Token::Then) {
                if self.is_definition() {
                    return Err(ScriptError::at(self.span(), NAMES_FIRST));
                }
                let is_command = matches!(self.token(), Token::Word(w) if CommandKind::find(w).is_some());
                return Err(if is_command { ScriptError::at(self.span(), "Put & between two commands") } else { self.unexpected() });
            }
            while self.take(&Token::Then) {}
        }
        match (commands.is_empty(), names.last()) {
            (false, _) => Ok(Program { names, commands }),
            (true, Some(last)) => Err(ScriptError::at(last.span, "Names alone show nothing. Add a command, for example CHART(items=[...])")),
            (true, None) => Err(ScriptError::general("The script is empty")),
        }
    }

    /// `name = ...` or `name(a, b=5) = ...`
    fn is_definition(&self) -> bool {
        if *self.after(1) != Token::Open {
            return *self.after(1) == Token::Op(Op::Eq);
        }
        let mut depth = 0;
        for (i, (token, _)) in self.tokens[self.at..].iter().enumerate() {
            match token {
                Token::Open => depth += 1,
                Token::Close if depth == 1 => return *self.after(i + 1) == Token::Op(Op::Eq),
                Token::Close => depth -= 1,
                _ => {}
            }
        }
        false
    }

    fn params(&mut self) -> Result<Vec<Param>, ScriptError> {
        self.expect(&Token::Open)?;
        let mut params = Vec::new();
        loop {
            let (Token::Word(name), span) = (self.token().clone(), self.span()) else { return Err(self.unexpected()) };
            self.next();
            let default = if self.take(&Token::Op(Op::Eq)) { Some(self.expr(0)?) } else { None };
            params.push(Param { name, span, default });
            if !self.take(&Token::Comma) {
                break;
            }
        }
        self.expect(&Token::Close)?;
        Ok(params)
    }

    fn command(&mut self) -> Result<Command, ScriptError> {
        let Token::Word(word) = self.token().clone() else { return Err(self.unexpected()) };
        if self.is_definition() {
            return Err(ScriptError::at(self.span(), NAMES_FIRST));
        }
        let span = self.next().1;
        let Some(kind) = CommandKind::find(&word) else {
            return Err(ScriptError::at(span, if CommandKind::find(&word.to_uppercase()).is_some() {
                format!("Write commands in capitals: {}", word.to_uppercase())
            } else {
                format!("Unknown command: {word}")
            }));
        };
        let mut args = Vec::new();
        if self.take(&Token::Open) {
            while *self.token() != Token::Close {
                let (Token::Word(name), span) = (self.token().clone(), self.span()) else { return Err(self.unexpected()) };
                self.next();
                self.expect(&Token::Op(Op::Eq))?;
                args.push(Arg { name, span, value: self.expr(0)? });
                if !self.take(&Token::Comma) {
                    break;
                }
            }
            self.expect(&Token::Close)?;
        }
        if args.is_empty() && kind != CommandKind::Chart {
            return Err(ScriptError::at(span, format!("{0} needs arguments, for example {0}(...)", kind.name())));
        }
        Ok(Command { kind, span, args })
    }

    /// Everything that is at least this strong, see `Op::strength`
    fn expr(&mut self, strength: u8) -> Result<Expr, ScriptError> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            return Err(ScriptError::at(self.span(), "Too many brackets inside each other"));
        }
        let mut left = self.prefix()?;
        while let Token::Op(op) = *self.token() {
            if self.strength(op) < strength {
                break;
            }
            if let ExprKind::Binary(a, before, b) = &left.kind
                && before.strength() < op.strength()
                && left.span == a.span.to(b.span) // no brackets around it yet
            {
                self.brackets.push(left.span);
            }
            let sign = self.next().1;
            let right = self.expr(self.strength(op) + 1)?;
            if op.compares() && matches!(self.token(), Token::Op(next) if next.compares()) {
                return Err(ScriptError::at(sign, "Compare two things at a time, for example 30 < RSI(14) AND RSI(14) < 70"));
            }
            left = Expr { span: left.span.to(right.span), kind: ExprKind::Binary(Box::new(left), op, Box::new(right)) };
        }
        self.depth -= 1;
        Ok(left)
    }

    fn prefix(&mut self) -> Result<Expr, ScriptError> {
        let span = self.span();
        if self.take(&Token::Not) {
            let value = self.expr(Op::Eq.strength())?;
            return Ok(Expr { span: span.to(value.span), kind: ExprKind::Not(Box::new(value)) });
        }
        if self.take(&Token::Op(Op::Sub)) {
            let value = self.postfix()?;
            let span = span.to(value.span);
            return Ok(match value.kind {
                ExprKind::Number(n) => Expr { span, kind: ExprKind::Number(-n) },
                _ => Expr { span, kind: ExprKind::Negative(Box::new(value)) },
            });
        }
        self.postfix()
    }

    fn postfix(&mut self) -> Result<Expr, ScriptError> {
        let mut value = self.primary()?;
        while !matches!(value.kind, ExprKind::List(_)) && self.take(&Token::OpenList) {
            let back = self.expr(0)?;
            let end = self.expect(&Token::CloseList)?;
            value = Expr { span: value.span.to(end), kind: ExprKind::Past(Box::new(value), Box::new(back)) };
        }
        Ok(value)
    }

    fn primary(&mut self) -> Result<Expr, ScriptError> {
        let span = self.span();
        let kind = match self.token().clone() {
            Token::Number(n) => ExprKind::Number(n),
            Token::Text(text) => ExprKind::Text(text),
            Token::Date(date) => ExprKind::Date(date),
            Token::Duration(duration) => ExprKind::Duration(duration),
            Token::Word(word) if *self.after(1) == Token::Open => {
                self.next();
                self.next();
                let args = self.list(&Token::Close)?;
                let end = self.expect(&Token::Close)?;
                return Ok(Expr { span: span.to(end), kind: ExprKind::Call(word, args) });
            }
            Token::Word(word) => ExprKind::Word(word),
            Token::Open => {
                self.next();
                let value = self.expr(0)?;
                let end = self.expect(&Token::Close)?;
                return Ok(Expr { span: span.to(end), ..value });
            }
            Token::OpenList => {
                self.next();
                let items = self.list(&Token::CloseList)?;
                let end = self.expect(&Token::CloseList)?;
                return Ok(Expr { span: span.to(end), kind: ExprKind::List(items) });
            }
            _ => return Err(self.unexpected()),
        };
        self.next();
        Ok(Expr { kind, span })
    }

    /// Values with commas between them, until `end`
    fn list(&mut self, end: &Token) -> Result<Vec<Expr>, ScriptError> {
        let mut items = Vec::new();
        while self.token() != end {
            items.push(self.expr(0)?);
            if !self.take(&Token::Comma) {
                break;
            }
        }
        Ok(items)
    }
}
