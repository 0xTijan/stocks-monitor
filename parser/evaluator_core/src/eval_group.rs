use parser_core::ast::{LogicalExpr, NamedArg, Value};
use crate::{context::EvalContext, eval_filter::evaluate_condition, response_types::{ExtraValue, TrackedItem}};


/**
 * check all tracked items or items=[] if given and add group: name to their extra data obj in ctx
 */
pub async fn group_eval(ctx: &mut EvalContext, args: &Vec<NamedArg>) {
    let mut name: Option<String> = None;
    let mut conditions: Option<LogicalExpr> = None;

    for arg in args {
        match arg.name.as_str() {
            "name" => {
                match &arg.value {
                    Value::String(s) => name = Some(s.clone()),
                    _ => panic!("Expected string for name.")
                }
            },
            "conditions" => {
                match &arg.value {
                    Value::LogicalExpr(expr) => conditions = Some(expr.clone()),
                    _ => {}
                }
            }
            _ => {}
        }
    }

    if let Some(name) = name {
        if let Some(expr) = conditions {
            let tracked_items = ctx.tracked_items.clone();
            let mut new_group_items: Vec<TrackedItem> = Vec::new();
            for tracked_item in tracked_items {
                let eval = evaluate_condition(ctx, &expr, &tracked_item).await;
                if eval {
                    // add group name to extra data
                    ctx.save_extra_data(&tracked_item.id, "group", ExtraValue::Text(name.clone()));
                    new_group_items.push(tracked_item);
                }
            }
            // add group items to context (in hashmap)
            ctx.group_items.insert(name, new_group_items);
        } else {
            panic!("No group conditions provided");
        }
    } else {
        panic!("No name value provided");
    }
}