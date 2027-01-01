//! Runs scripts: read (parser_core) -> check -> load the prices -> calculate -> response.
//! Everything except `load` works without a browser, which is how the tests run it.
mod backtest;
mod calc;
mod check;
mod indicators;
mod load;
mod market;
mod response;
mod run;
mod saved;
mod timeframe;
mod words;

use parser_core::ast::ScriptError;
use response::{Checked, Definition, Mistake, Response, Setting};
use saved::Complete;
use serde::Deserialize;
use wasm_bindgen::prelude::*;

/// What the website knows and the backend doesn't
#[derive(Default, Deserialize)]
struct Context {
    portfolio: Option<Vec<market::Position>>,
    /// What the broker charges, for strategy tests
    #[serde(default)]
    fees: market::Fees,
    /// Definitions that the user saved
    #[serde(default)]
    saved: Vec<String>,
    /// Runs the script as it would have run on this day
    today: Option<String>,
}

fn today() -> timeframe::Day {
    timeframe::parse_day(&chrono::Local::now().format("%Y-%m-%d").to_string()).unwrap()
}

/// The script with the saved definitions that it uses
fn complete(script: &str, saved: &[String]) -> Result<Complete, Mistake> {
    parser_core::parse_script(script).and_then(|program| Complete::new(script, &program, saved)).map_err(|e| Mistake::new(&e, script))
}

async fn evaluate(script: &str, context: Context) -> Result<Response, Mistake> {
    let all = complete(script, &context.saved)?;
    run(&all, script, context).await.map_err(|e| all.mistake(&e, script))
}

async fn run(all: &Complete, script: &str, context: Context) -> Result<Response, ScriptError> {
    let day = context.today.as_deref().and_then(timeframe::parse_day);
    let plan = check::check(parser_core::parse_script(&all.text)?, day.unwrap_or_else(today))?;
    // for a day in the past, the same prices are loaded as for today, so that they are downloaded only once
    let until = if day.is_some() { today().max(plan.to) } else { plan.to };
    let market = load::load(&plan, &all.text, context.portfolio, until).await?;
    let mut response = match &plan.test {
        Some(test) => Response { backtest: Some(backtest::run(&plan, test, &market, &context.fees)?), ..Response::default() },
        None => run::run(&plan, &market)?,
    };
    response.notes = plan.notes.iter().map(|note| all.mistake(note, script)).collect();
    Ok(response)
}

/// Finds mistakes while a script is typed. Loads nothing. `symbols` are all that exist.
fn check_only(script: &str, saved: &[String], symbols: &[String]) -> Checked {
    let failed = |error| Checked { error: Some(error), ..Checked::default() };
    let all = match complete(script, saved) {
        Ok(all) => all,
        Err(error) => return failed(error),
    };
    let parsed = parser_core::parse_script(&all.text);
    let mut plan = match parsed.and_then(|program| check::check(program, today())) {
        Ok(plan) => plan,
        Err(error) => return failed(all.mistake(&error, script)),
    };
    let unknown = plan.symbols.iter().filter(|(symbol, _)| !symbols.is_empty() && !symbols.contains(symbol)).min_by_key(|(_, span)| span.start);
    if let Some((symbol, span)) = unknown {
        let word = all.text.get(span.start..span.end).unwrap_or(symbol);
        return failed(all.mistake(&ScriptError::at(*span, plan.unknown_word(word)), script));
    }
    let names = parser_core::parse_script(script).map(|p| p.names).unwrap_or_default();
    if let Some(error) = Some(&names).filter(|_| !symbols.is_empty()).and_then(|names| plan.unknown_in(names, symbols)) {
        return failed(Mistake::new(&error, script));
    }
    let number = |value: &Option<parser_core::ast::Expr>| value.as_ref().and_then(|v| plan.info(v).ok()?.number);
    let mut definitions: Vec<Definition> = names.iter().map(|n| Definition {
        name: n.name.clone(),
        code: script[n.span.start..n.value.span.end].to_string(),
        params: n.params.iter().map(|p| Setting { name: p.name.clone(), value: number(&p.default) }).collect(),
        drawable: false,
    }).collect();
    for d in &mut definitions {
        d.drawable = d.params.iter().all(|p| p.value.is_some()) && plan.can_be_drawn(&d.name);
    }
    Checked { error: None, notes: plan.notes.iter().map(|note| all.mistake(note, script)).collect(), definitions }
}

/// Runs a script. A mistake in it rejects the promise with { message, start, end, line }.
/// A bug in the engine panics: the message goes to the global function `onEvaluatorPanic`,
/// and the caller has to load a fresh instance (see evaluator-worker.js).
#[wasm_bindgen]
pub async fn evaluate_script_wasm(script: String, context: JsValue) -> Result<JsValue, JsValue> {
    std::panic::set_hook(Box::new(|info| {
        let global = js_sys::global();
        if let Ok(callback) = js_sys::Reflect::get(&global, &"onEvaluatorPanic".into())
            && let Some(callback) = callback.dyn_ref::<js_sys::Function>()
        {
            let _ = callback.call1(&global, &info.to_string().into());
        }
    }));

    let context = serde_wasm_bindgen::from_value::<Option<Context>>(context)?.unwrap_or_default();
    match evaluate(&script, context).await {
        Ok(response) => Ok(serde_wasm_bindgen::to_value(&response)?),
        Err(error) => Err(serde_wasm_bindgen::to_value(&error)?),
    }
}

#[wasm_bindgen]
pub fn check_script_wasm(script: &str, saved: JsValue, symbols: JsValue) -> Result<JsValue, JsValue> {
    let (saved, symbols): (Vec<String>, Vec<String>) = (serde_wasm_bindgen::from_value(saved)?, serde_wasm_bindgen::from_value(symbols)?);
    Ok(serde_wasm_bindgen::to_value(&check_only(script, &saved, &symbols))?)
}

/// The script with everything that somebody else needs to run it
#[wasm_bindgen]
pub fn complete_script_wasm(script: &str, saved: JsValue) -> Result<String, JsValue> {
    let saved: Vec<String> = serde_wasm_bindgen::from_value(saved)?;
    Ok(complete(script, &saved).map_or_else(|_| script.to_string(), |all| all.text))
}

/// Adds the brackets that a script from before version 2 needs. Returns scripts it can't read as they are.
#[wasm_bindgen]
pub fn upgrade_script_wasm(script: &str) -> String {
    parser_core::upgrade_script(script).unwrap_or_else(|_| script.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn checked(script: &str) -> Checked {
        let strings = |list: &[&str]| list.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        check_only(script, &strings(&["calm(n=13) = BBWP(n, 252) < 20", "bad(n) = RSI(n) + nothing"]), &strings(&["KRKG", "SBITOP"]))
    }

    #[test]
    fn finds_mistakes_without_prices() {
        let message = |script: &str| checked(script).error.map(|e| (e.message, e.start));
        assert_eq!(message("CHART(items=[KRKG, calm(20)])"), None);
        assert_eq!(message("CHART(items=[KRKG, PETR])"), Some(("There is no stock or index with the symbol PETR".into(), Some(19))));
        assert_eq!(message("CHART(items=[KRKG, calm(0)])"), Some(("BBWP needs lengths of 1 or more".into(), Some(24))));
        assert_eq!(message("CHART(items=[KRKG, bad(5)])"), Some(("In your indicator bad: Unknown word: nothing".into(), None)));
        assert_eq!(message("CHART(items=[KRKG, calm(1, 2)])"), Some(("calm needs other things in its brackets: calm(n)".into(), Some(19))));
    }

    #[test]
    fn finds_mistakes_in_definitions_that_nothing_uses() {
        let message = |script: &str| checked(&format!("{script}\nCHART(items=[KRKG])")).error.map(|e| (e.message, e.start));
        assert_eq!(message("č(n=5) = close / MA(n) + volum"), Some(("Unknown word: volum. Did you mean volume?".into(), Some(25))));
        assert_eq!(message("f(n) = n + PETR"), Some(("There is no stock or index with the symbol PETR".into(), Some(11))));
        assert_eq!(message("f(n) = SMA(n)"), Some(("Unknown function: SMA. Did you mean MA?".into(), Some(7))));
        assert_eq!(message("g = calm(5)\nf(n) = n / krkg + stdev"), Some(("Unknown word: stdev".into(), Some(30))));
    }

    #[test]
    fn describes_definitions() {
        let found = checked("ratio(a, b) = a / b # spread\nwide(n=5 * 2, up=1.5) = (close > MA(n) * up)\nday = 2024-01-01\nindex = SBITOP / 2\nCHART(items=[KRKG, wide])").definitions;
        let text = |d: &Definition| format!("{} {:?} {}", d.code, d.params.iter().map(|p| p.value).collect::<Vec<_>>(), d.drawable);
        assert_eq!(found.iter().map(text).collect::<Vec<_>>(), [
            "ratio(a, b) = a / b [None, None] false", "wide(n=5 * 2, up=1.5) = (close > MA(n) * up) [Some(10.0), Some(1.5)] true",
            "day = 2024-01-01 [] false", "index = SBITOP / 2 [] false",
        ]);
    }
}
