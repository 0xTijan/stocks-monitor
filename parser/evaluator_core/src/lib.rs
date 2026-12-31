use parser_core::ast::Program;
use parser_core::parse_script;

pub mod evaluator;
pub mod response_types;
pub mod types;
pub mod helpers;
pub mod context;
pub mod apis;
pub mod functions;
pub mod eval_sort;
pub mod eval_filter;
pub mod eval_plot;
pub mod eval_group;
pub mod timeframe;
use crate::response_types::Response;
use evaluator::evaluate_input;

use wasm_bindgen::prelude::*;

/// Runs a script in the browser. Mistakes in the script's syntax reject the promise.
/// Everything else that goes wrong panics: the message is passed to the global function
/// `onEvaluatorPanic`, and the caller has to load a fresh instance (see evaluator-worker.js).
#[wasm_bindgen]
pub async fn evaluate_script_wasm(input: &str) -> Result<JsValue, JsValue> {
    std::panic::set_hook(Box::new(|info| {
        let message = info.payload().downcast_ref::<String>().cloned()
            .or_else(|| info.payload().downcast_ref::<&str>().map(|s| s.to_string()))
            .unwrap_or_else(|| "Unknown error".to_string());
        let global = js_sys::global();
        if let Ok(callback) = js_sys::Reflect::get(&global, &"onEvaluatorPanic".into()) {
            if let Some(callback) = callback.dyn_ref::<js_sys::Function>() {
                let _ = callback.call1(&global, &message.into());
            }
        }
    }));

    let ast = parse_script(input).map_err(|e| JsValue::from_str(&e))?;
    let response = evaluate_ast(&ast).await;
    serde_wasm_bindgen::to_value(&response).map_err(|e| e.into())
}

pub async fn evaluate_script(input: &str) -> Result<Response, String> {
    let ast = parse_script(input)?;
    Ok(evaluate_ast(&ast).await)
}

pub async fn evaluate_ast(ast: &Program) -> Response {
    evaluate_input(ast).await
}
