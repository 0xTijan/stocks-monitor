use chrono::{Duration, Local, NaiveDate};
use parser_core::ast::{FunctionArg, Expr, ArithmeticOp};
use crate::response_types::{ChartData, TrackedItem};


pub fn get_today() -> String {
    Local::now().format("%Y-%m-%d").to_string()
}

/// Country of an exchange
pub fn country_name(mic: &str) -> &'static str {
    match mic {
        "XZAG" => "Croatia",
        "XWBO" => "Austria",
        _ => "Slovenia",
    }
}

pub fn create_function_id(name: &String, args: &Vec<FunctionArg>, item: &String) -> String {
    let args_str: Vec<String> = args
        .iter()
        .filter_map(|arg| {
            if let FunctionArg::Number(num) = arg {
                Some(num.to_string())
            } else {
                None
            }
        })
        .collect();
    
    format!("{}_{}_{}", name, args_str.join(","), item)
}

pub fn expr_to_id(expr: &Expr, tracked_item: Option<&TrackedItem>) -> String {
    match expr {
        Expr::Number(n) => n.to_string(),
        Expr::Ident(s) => s.clone(),
        Expr::Group(inner) => expr_to_id(inner, tracked_item),

        Expr::BinaryOp { left, op, right } => {
            let left_id = expr_to_id(left, tracked_item);
            let right_id = expr_to_id(right, tracked_item);
            let op_str = match op {
                ArithmeticOp::Add => "+",
                ArithmeticOp::Sub => "-",
                ArithmeticOp::Div => "/",
            };
            format!("{}{}{}", left_id, op_str, right_id)
        }

        Expr::FunctionCall(func_call) => {
            let ids = func_call.args.iter().filter_map(|arg| {
                if let FunctionArg::Ident(ident) = arg {
                    Some(ident.clone())
                } else {
                    if let Some(tracked_item) = tracked_item {
                        Some(tracked_item.id.clone())
                    } else {
                        None
                    }
                }
            }).collect::<Vec<String>>();
            create_function_id(&func_call.name, &func_call.args, ids.first().unwrap_or(&"".to_string()))
        }

        Expr::Tuple(_) => {
            panic!("Tuple to_id not supported");
        }
    }
}

pub fn number_series_with_dates(from: &str, to: &str, value: f64) -> Vec<(String, (f64, f64, f64, f64))> {
    let start_date = NaiveDate::parse_from_str(from, "%Y-%m-%d").expect("Invalid start date");
    let end_date = NaiveDate::parse_from_str(to, "%Y-%m-%d").expect("Invalid end date");

    let mut result = Vec::new();
    let mut current = start_date;

    while current <= end_date {
        result.push((current.to_string(), (value, value, value, value)));
        current += Duration::days(1);
    }

    result
}

pub fn enum_to_chart_data(series: Vec<(String, (f64, f64, f64, f64))>) -> Vec<ChartData> {
    series.into_iter()
        .map(|(date, value)| ChartData { date, value })
        .collect()
}

pub fn vol_to_chart_data(series: Vec<(String, (f64, f64))>) -> Vec<ChartData> {
    series.into_iter()
        .map(|(date, value)| ChartData { date, value: (value.0, value.1, 0.0, 0.0) })
        .collect()
}

/// Scales prices so that `base_close` becomes `rebase`
pub fn rebase_data(data: &Vec<ChartData>, base_close: f64, rebase: f64) -> Vec<ChartData> {
    data.iter()
        .map(|entry| {
            let scale = |v: f64| if base_close != 0.0 { v / base_close * rebase } else { 0.0 };
            let (close, open, high, low) = entry.value;
            ChartData {
                date: entry.date.clone(),
                value: (scale(close), scale(open), scale(high), scale(low)),
            }
        })
        .collect()
}
