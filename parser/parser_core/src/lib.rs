use pest::Parser;
use pest_derive::Parser;

#[derive(Parser)]
#[grammar = "grammar.pest"]
pub struct ScriptParser;

pub mod ast;
pub mod parser;

use ast::{Command, Program};
use parser::parse_pairs;

pub fn parse_script(input: &str) -> Result<Program, String> {
    let mut program = Program { commands: Vec::new() };

    for command in input.split('&').map(str::trim).filter(|s| !s.is_empty()) {
        if command.contains('(') {
            let pair = ScriptParser::parse(Rule::program, command)
                .map_err(|e| describe_error(command, &e))?
                .next()
                .ok_or("Nothing to run")?;
            program.commands.extend(parse_pairs(pair).commands);
        } else {
            // it is just a command without args
            program.commands.push(match command {
                "CHART" => Command::Plot(Vec::new()),
                "FILTER" | "SORT" | "GROUP" | "BACKTEST" => {
                    return Err(format!("{command} needs arguments, for example {command}(...)"));
                }
                _ => return Err(format!("Unknown command: {command}")),
            });
        }
    }

    if program.commands.is_empty() {
        return Err("The script is empty".to_string());
    }
    Ok(program)
}

fn describe_error(command: &str, error: &pest::error::Error<Rule>) -> String {
    let pos = match error.location {
        pest::error::InputLocation::Pos(p) => p,
        pest::error::InputLocation::Span((p, _)) => p,
    };
    let rest: String = command[pos..].chars().take(25).collect();
    if rest.is_empty() {
        format!("The script ends too early, is a bracket missing? {command}")
    } else {
        format!("Can't read the script at: {rest}")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use ast::*;

    fn items(script: &str) -> Vec<Value> {
        let program = parse_script(script).unwrap();
        let Command::Plot(args) = &program.commands[0] else { panic!("not a chart") };
        let Value::List(items) = &args[0].value else { panic!("not a list") };
        items.clone()
    }

    #[test]
    fn parses_chart_without_arguments() {
        for script in ["CHART", "CHART()"] {
            assert!(matches!(&parse_script(script).unwrap().commands[0], Command::Plot(a) if a.is_empty()));
        }
    }

    #[test]
    fn parses_arithmetic_with_and_without_brackets() {
        for script in ["CHART(items=[SBITOP / CBX])", "CHART(items=[(SBITOP / CBX)])"] {
            assert!(matches!(&items(script)[..], [Value::ArithmeticExpr(_)]), "{script}");
        }
        assert!(matches!(&items("CHART(items=[KRKG, MA(36) / MA(58)])")[..], [Value::Ident(_), Value::ArithmeticExpr(_)]));
        assert!(matches!(&items("CHART(items=[KRKG, RSI(14)])")[..], [Value::Ident(_), Value::FunctionCall(_)]));
    }

    #[test]
    fn parses_numbers_in_conditions() {
        for (text, expected) in [("5", 5.0), ("-5", -5.0), ("0.05", 0.05)] {
            let program = parse_script(&format!("FILTER(items=[stocks], conditions=[change != {text}])")).unwrap();
            let Command::Filter(args) = &program.commands[0] else { panic!() };
            let Value::LogicalExpr(LogicalExpr::Comparison { op, right, .. }) = &args[1].value else { panic!() };
            assert!(matches!(op, Comparator::Neq));
            assert!(matches!(right, Operand::Number(n) if *n == expected), "{text}");
        }
    }

    #[test]
    fn parses_timeframe_dates_and_strings() {
        let program = parse_script("CHART(items=[\"bull trend\"], from=2024-01-01, to=today, timeframe=1w)").unwrap();
        let Command::Plot(args) = &program.commands[0] else { panic!() };
        assert!(matches!(&args[0].value, Value::List(v) if matches!(&v[0], Value::String(s) if s == "bull trend")));
        assert!(matches!(&args[1].value, Value::Date(d) if d == "2024-01-01"));
        assert!(matches!(&args[2].value, Value::Keyword(Keyword::Today)));
        assert!(matches!(&args[3].value, Value::Duration(d) if d == "1w"));
    }

    #[test]
    fn reports_errors() {
        for script in ["", "NOPE", "SORT", "CHART(items=[KRKG)", "CHART(items=[KRKG]", "CHART(items=[KRKG]) CHART()"] {
            assert!(parse_script(script).is_err(), "{script}");
        }
    }
}
