use crate::ast::{Op, ScriptError, Span};

#[derive(Debug, Clone, PartialEq)]
pub enum Token {
    Number(f64),
    Word(String),
    Text(String),
    Date(String),
    Duration(String),
    Op(Op),
    Not,
    /// `&` between commands
    Then,
    Comma,
    Open,
    Close,
    OpenList,
    CloseList,
    End,
}

/// Cuts a script into words, numbers and signs. Spaces, new lines and `# comments` mean nothing.
pub fn tokens(script: &str) -> Result<Vec<(Token, Span)>, ScriptError> {
    let bytes = script.as_bytes();
    let mut result = Vec::new();
    let mut i = 0;
    while i < bytes.len() {
        let start = i;
        let c = script[i..].chars().next().unwrap();
        let pair = |second: u8| bytes.get(i + 1) == Some(&second);
        let (token, len) = match c {
            _ if c.is_whitespace() => {
                i += c.len_utf8();
                continue;
            }
            '#' => {
                i += script[i..].find('\n').unwrap_or(script.len() - i);
                continue;
            }
            '"' => match script[i + 1..].find('"') {
                Some(len) => (Token::Text(script[i + 1..i + 1 + len].to_string()), len + 2),
                None => return Err(ScriptError::at(Span { start, end: script.len() }, "This text has no closing quote")),
            },
            '(' => (Token::Open, 1),
            ')' => (Token::Close, 1),
            '[' => (Token::OpenList, 1),
            ']' => (Token::CloseList, 1),
            ',' => (Token::Comma, 1),
            '&' => (Token::Then, if pair(b'&') { 2 } else { 1 }),
            '+' => (Token::Op(Op::Add), 1),
            '-' => (Token::Op(Op::Sub), 1),
            '*' => (Token::Op(Op::Mul), 1),
            '/' => (Token::Op(Op::Div), 1),
            '>' if pair(b'=') => (Token::Op(Op::Gte), 2),
            '<' if pair(b'=') => (Token::Op(Op::Lte), 2),
            '!' if pair(b'=') => (Token::Op(Op::Ne), 2),
            '=' => (Token::Op(Op::Eq), if pair(b'=') { 2 } else { 1 }),
            '>' => (Token::Op(Op::Gt), 1),
            '<' => (Token::Op(Op::Lt), 1),
            _ if c.is_alphanumeric() || c == '_' => word(&script[i..]),
            _ => return Err(ScriptError::at(Span { start, end: start + c.len_utf8() }, format!("This sign is not used in scripts: {c}"))),
        };
        i += len;
        result.push((token, Span { start, end: i }));
    }
    result.push((Token::End, Span { start: script.len(), end: script.len() }));
    Ok(result)
}

/// A number, a date, a duration or a word. Symbols can start with a digit.
fn word(text: &str) -> (Token, usize) {
    let bytes = text.as_bytes();
    let digits = |from: usize, len: usize| bytes.len() >= from + len && bytes[from..from + len].iter().all(u8::is_ascii_digit);
    if digits(0, 4) && digits(5, 2) && digits(8, 2) && bytes[4] == b'-' && bytes[7] == b'-' && !bytes.get(10).is_some_and(u8::is_ascii_alphanumeric) {
        return (Token::Date(text[..10].to_string()), 10);
    }

    let len = text.find(|c: char| !c.is_alphanumeric() && c != '_').unwrap_or(text.len());
    let word = &text[..len];
    if word.bytes().all(|b| b.is_ascii_digit()) {
        let decimals = match bytes.get(len) {
            Some(b'.') => 1 + bytes[len + 1..].iter().take_while(|b| b.is_ascii_digit()).count(),
            _ => 0,
        };
        let len = if decimals > 1 { len + decimals } else { len };
        return (Token::Number(text[..len].parse().unwrap()), len);
    }
    let number = word.trim_end_matches(['d', 'w', 'm', 'y']);
    if !number.is_empty() && number.len() == len - 1 && number.bytes().all(|b| b.is_ascii_digit()) {
        return (Token::Duration(word.to_string()), len);
    }
    let token = match word {
        "AND" | "and" => Token::Op(Op::And),
        "OR" | "or" => Token::Op(Op::Or),
        "NOT" | "not" => Token::Not,
        _ => Token::Word(word.to_string()),
    };
    (token, len)
}
