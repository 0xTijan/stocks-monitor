//! Reads a script into a tree of commands and calculations. See docs.md for the language.
pub mod ast;
mod lexer;
mod parser;

pub use parser::{parse_script, upgrade_script};

#[cfg(test)]
mod tests {
    use super::*;
    use ast::*;

    /// The tree as text, with brackets around everything that is calculated together
    fn show(e: &Expr) -> String {
        let all = |items: &[Expr]| items.iter().map(show).collect::<Vec<_>>().join(", ");
        match &e.kind {
            ExprKind::Number(n) => n.to_string(),
            ExprKind::Text(t) => format!("\"{t}\""),
            ExprKind::Word(w) | ExprKind::Date(w) | ExprKind::Duration(w) => w.clone(),
            ExprKind::List(items) => format!("[{}]", all(items)),
            ExprKind::Call(name, args) => format!("{name}({})", all(args)),
            ExprKind::Past(x, n) => format!("{}[{}]", show(x), show(n)),
            ExprKind::Not(x) => format!("(NOT {})", show(x)),
            ExprKind::Negative(x) => format!("(-{})", show(x)),
            ExprKind::Binary(a, op, b) => format!("({} {} {})", show(a), op.symbol(), show(b)),
        }
    }

    fn read(expression: &str) -> String {
        show(&parse_script(&format!("x = {expression}\nCHART")).unwrap().names[0].value)
    }

    fn mistake(script: &str) -> (String, String) {
        let e = parse_script(script).unwrap_err();
        let span = e.span.unwrap_or_default();
        (e.message, script[span.start..span.end].to_string())
    }

    #[test]
    fn calculates_in_the_usual_order() {
        assert_eq!(read("KRKG + PETG / 2"), "(KRKG + (PETG / 2))");
        assert_eq!(read("(KRKG + PETG) / 2"), "((KRKG + PETG) / 2)");
        assert_eq!(read("a - b - c"), "((a - b) - c)");
        assert_eq!(read("a / b * c"), "((a / b) * c)");
        assert_eq!(read("-5 + -a * 2"), "(-5 + ((-a) * 2))");
        assert_eq!(read("A > 1 OR B > 2 AND C > 3"), "((A > 1) OR ((B > 2) AND (C > 3)))");
        assert_eq!(read("NOT a > 1 AND b < 2"), "((NOT (a > 1)) AND (b < 2))");
        assert_eq!(read("close > 1.5 * MA(20)[1]"), "(close > (1.5 * MA(20)[1]))");
        assert_eq!(read("MA(5)-1"), "(MA(5) - 1)");
    }

    #[test]
    fn reads_values() {
        assert_eq!(read("2024-01-31"), "2024-01-31");
        assert_eq!(read("2024 - 1"), "(2024 - 1)");
        assert_eq!(read("moč + 5mm + 1dd"), "((moč + 5mm) + 1dd)");
        assert_eq!(read("[1w, 3m, today, \"Bull trend\", 7CRO, 0.05]"), "[1w, 3m, today, \"Bull trend\", 7CRO, 0.05]");
    }

    #[test]
    fn reads_names_comments_and_commands() {
        let script = "# uptrend\ntrend = MA(50) / MA(200) # strength\ncalm = BBWP(13, 252) < 20\n\nFILTER(items=[stocks], conditions=[trend > 1 AND calm])\n & SORT(property=trend, dir=desc,) & CHART";
        let program = parse_script(script).unwrap();
        assert_eq!(program.names.iter().map(|n| n.name.as_str()).collect::<Vec<_>>(), ["trend", "calm"]);
        assert_eq!(program.commands.iter().map(|c| c.kind).collect::<Vec<_>>(), [CommandKind::Filter, CommandKind::Sort, CommandKind::Chart]);
        assert_eq!(program.commands[1].args.iter().map(|a| a.name.as_str()).collect::<Vec<_>>(), ["property", "dir"]);
        assert!(parse_script("CHART()").unwrap().commands[0].args.is_empty());
    }

    #[test]
    fn reads_definitions_with_settings() {
        let program = parse_script("a = 5\ncalm(n, limit=4 * 5) = BBWP(n, 252) < limit\nb = calm(13)\nCHART(items=[KRKG, calm(13)])").unwrap();
        let params = |i: usize| program.names[i].params.iter().map(|p| (p.name.as_str(), p.default.as_ref().map(show))).collect::<Vec<_>>();
        assert_eq!(params(0), []);
        assert_eq!(params(1), [("n", None), ("limit", Some("(4 * 5)".into()))]);
        assert_eq!(show(&program.names[1].value), "(BBWP(n, 252) < limit)");
        assert_eq!(program.names.len(), 3);
    }

    #[test]
    fn shows_where_a_mistake_is() {
        for (script, message, place) in [
            ("", "The script is empty", ""),
            ("# only a comment", "The script is empty", ""),
            ("NOPE(x=1)", "Unknown command: NOPE", "NOPE"),
            ("chart()", "Write commands in capitals: CHART", "chart"),
            ("SORT", "SORT needs arguments, for example SORT(...)", "SORT"),
            ("CHART(items=[KRKG)", "Can't read the script at: )", ")"),
            ("CHART(items=[KRKG]", "The script ends too early, is a bracket missing?", ""),
            ("CHART() CHART()", "Put & between two commands", "CHART"),
            ("CHART(items=[KRKG PETG])", "Can't read the script at: PETG])", "PETG"),
            ("FILTER(conditions=[30 < RSI(14) < 70])", "Compare two things at a time, for example 30 < RSI(14) AND RSI(14) < 70", "<"),
            ("CHART(items=[\"A])", "This text has no closing quote", "\"A])"),
            ("CHART(items=[KRKG €])", "This sign is not used in scripts: €", "€"),
            ("f() = 5", "Can't read the script at: ) = 5", ")"),
            ("f(5) = 5", "Can't read the script at: 5) = 5", "5"),
            ("CHART(items=[KRKG])\nf(n) = n", "Names get their meaning before the first command", "f"),
            ("CHART(items=[KRKG]) & f(n) = n", "Names get their meaning before the first command", "f"),
            ("a = 5", "Names alone show nothing. Add a command, for example CHART(items=[...])", "a"),
        ] {
            assert_eq!(mistake(script), (message.to_string(), place.to_string()), "{script}");
        }
        assert!(mistake(&format!("a = {}", "(".repeat(5000))).0.starts_with("Too many brackets"));
    }

    #[test]
    fn old_scripts_keep_their_meaning() {
        for (old, new) in [
            ("CHART(items=[KRKG + PETG / 2])", "CHART(items=[(KRKG + PETG) / 2])"),
            ("CHART(items=[(KRKG + PETG) / 2, A / B + C])", "CHART(items=[(KRKG + PETG) / 2, A / B + C])"),
            ("CHART(items=[A + B / C + D / E])", "CHART(items=[((A + B) / C + D) / E])"),
            ("CHART(items=[(A + B) + C / D])", "CHART(items=[((A + B) + C) / D])"),
            ("FILTER(items=[stocks], conditions=[a < 1 OR b > 2 AND c = si])\n  & CHART", "FILTER(items=[stocks], conditions=[(a < 1 OR b > 2) AND c = si])\n  & CHART"),
            ("FILTER(items=[stocks], conditions=[a < 1 AND b > 2 OR c = si])", "FILTER(items=[stocks], conditions=[a < 1 AND b > 2 OR c = si])"),
        ] {
            assert_eq!(upgrade_script(old).unwrap(), new);
            assert_eq!(upgrade_script(new).unwrap(), new);
        }
    }
}
