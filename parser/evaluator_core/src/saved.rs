//! Indicators that the user saved. Those that a script uses are written in front of it, so it runs as if they were part of it.
use crate::check::words_in;
use crate::response::Mistake;
use parser_core::ast::{Program, ScriptError, Span};
use std::collections::HashMap;

/// A script with the saved definitions it needs
pub struct Complete {
    pub text: String,
    /// The definitions in front of the script: their names, and where they end
    added: Vec<(String, usize)>,
}

struct Definition<'a> {
    code: &'a str,
    uses: Vec<String>,
}

/// Names that a definition uses, without its own settings
fn uses(name: &parser_core::ast::Name) -> Vec<String> {
    let mut found = vec![];
    words_in(&name.value, &mut found);
    let setting = |word: &String| name.params.iter().any(|p| p.name == *word);
    found.into_iter().map(|(word, _)| word).filter(|word| !setting(word)).collect()
}

impl Complete {
    pub fn new(script: &str, program: &Program, saved: &[String]) -> Result<Self, ScriptError> {
        let parsed: Vec<_> = saved.iter().filter_map(|code| Some((code.trim(), parser_core::parse_script(&format!("{code}\nCHART")).ok()?))).collect();
        let definitions: HashMap<String, Definition> = parsed.iter()
            .filter_map(|(code, program)| program.names.first().map(|n| (n.name.clone(), Definition { code, uses: uses(n) })))
            .collect();

        let mut words: Vec<String> = program.names.iter().flat_map(uses).collect();
        for arg in program.commands.iter().flat_map(|c| &c.args) {
            let mut found = vec![];
            words_in(&arg.value, &mut found);
            words.extend(found.into_iter().map(|(word, _)| word));
        }
        // what the script defines itself goes first
        words.retain(|word| !program.names.iter().any(|n| n.name == *word));

        let mut complete = Self { text: String::new(), added: vec![] };
        let mut seen = vec![];
        for word in &words {
            complete.add(word, &definitions, &mut seen);
        }
        if let Some(name) = program.names.iter().find(|n| complete.added.iter().any(|(added, _)| n.name == *added)) {
            return Err(ScriptError::at(name.span, format!("Another saved indicator in this script uses your saved {}. Choose another name here", name.name)));
        }
        complete.text += script;
        Ok(complete)
    }

    /// Adds a definition after those that it uses
    fn add(&mut self, word: &str, definitions: &HashMap<String, Definition>, seen: &mut Vec<String>) {
        let Some(definition) = definitions.get(word) else { return };
        if seen.iter().any(|s| s == word) {
            return;
        }
        seen.push(word.to_string());
        for used in &definition.uses {
            self.add(used, definitions, seen);
        }
        self.text += definition.code;
        self.text += "\n";
        self.added.push((word.to_string(), self.text.len()));
    }

    /// A message with its place in the script that the user sees
    pub fn mistake(&self, error: &ScriptError, script: &str) -> Mistake {
        let before = self.text.len() - script.len();
        match error.span {
            Some(span) if span.start < before => {
                let name = self.added.iter().find(|(_, end)| span.start < *end).map_or("", |(name, _)| name);
                Mistake::new(&ScriptError::general(format!("In your indicator {name}: {}", error.message)), script)
            }
            Some(span) => Mistake::new(&ScriptError { span: Some(Span { start: span.start - before, end: span.end - before }), ..error.clone() }, script),
            None => Mistake::new(error, script),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn complete(script: &str, saved: &[&str]) -> Result<Complete, ScriptError> {
        let saved: Vec<String> = saved.iter().map(|s| s.to_string()).collect();
        Complete::new(script, &parser_core::parse_script(script).unwrap(), &saved)
    }

    const SAVED: &[&str] = &["calm(n=13) = narrow(n) < 20", "narrow(n) = BBWP(n, 252) # the width", "other = 5", "(broken"];

    #[test]
    fn adds_only_what_a_script_needs() {
        let text = |script: &str| complete(script, SAVED).unwrap().text;
        assert_eq!(text("CHART(items=[KRKG, calm(20)])"), "narrow(n) = BBWP(n, 252) # the width\ncalm(n=13) = narrow(n) < 20\nCHART(items=[KRKG, calm(20)])");
        assert_eq!(text("CHART(items=[KRKG])"), "CHART(items=[KRKG])");
        // its own names go first, and settings are not names
        assert_eq!(text("calm = 5\nCHART(items=[KRKG, calm])"), "calm = 5\nCHART(items=[KRKG, calm])");
        assert_eq!(text("f(other) = other\nCHART(items=[KRKG, f(1)])"), "f(other) = other\nCHART(items=[KRKG, f(1)])");
        assert!(complete("narrow = 1\nCHART(items=[KRKG, calm(20), narrow])", SAVED).is_err_and(|e| e.span == Some(Span { start: 0, end: 6 })));
    }

    #[test]
    fn places_are_those_of_the_script() {
        let script = "č = 1\nCHART(items=[KRKG, calm(0)])";
        let all = complete(script, SAVED).unwrap();
        let at = all.text.find("0)]").unwrap();
        let found = all.mistake(&ScriptError::at(Span { start: at, end: at + 1 }, "No"), script);
        assert_eq!((found.start, found.line, found.message.as_str()), (Some(script.chars().position(|c| c == '0').unwrap()), Some(2), "No"));
        let found = all.mistake(&ScriptError::at(Span { start: 40, end: 42 }, "No"), script);
        assert_eq!((found.start, found.message.as_str()), (None, "In your indicator calm: No"));
    }
}
