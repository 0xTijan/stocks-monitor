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
mod timeframe;
mod words;

use parser_core::ast::ScriptError;
use response::{Mistake, Response};
use serde::Deserialize;
use wasm_bindgen::prelude::*;

/// What the website knows and the backend doesn't
#[derive(Default, Deserialize)]
struct Context {
    portfolio: Option<Vec<market::Position>>,
    /// What the broker charges, for strategy tests
    #[serde(default)]
    fees: market::Fees,
}

async fn evaluate(script: &str, context: Context) -> Result<Response, ScriptError> {
    let program = parser_core::parse_script(script)?;
    let today = timeframe::parse_day(&chrono::Local::now().format("%Y-%m-%d").to_string()).unwrap();
    let plan = check::check(program, today)?;
    let market = load::load(&plan, script, context.portfolio).await?;
    let mut response = match &plan.test {
        Some(test) => Response { backtest: Some(backtest::run(&plan, test, &market, &context.fees)?), ..Response::default() },
        None => run::run(&plan, &market)?,
    };
    response.notes = plan.notes.iter().map(|note| Mistake::new(note, script)).collect();
    Ok(response)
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
        Err(error) => Err(serde_wasm_bindgen::to_value(&Mistake::new(&error, &script))?),
    }
}

/// Adds the brackets that a script from before version 2 needs. Returns scripts it can't read as they are.
#[wasm_bindgen]
pub fn upgrade_script_wasm(script: &str) -> String {
    parser_core::upgrade_script(script).unwrap_or_else(|_| script.to_string())
}
