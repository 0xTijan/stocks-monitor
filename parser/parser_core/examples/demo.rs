//! Shows how a script is read: cargo run --example demo 'CHART(items=[KRKG])'
fn main() {
    let script = std::env::args().nth(1).unwrap_or("trend = MA(50) / MA(200)\nFILTER(items=[stocks], conditions=[trend > 1])".to_string());
    match parser_core::parse_script(&script) {
        Ok(program) => println!("{program:#?}"),
        Err(e) => eprintln!("{} {:?}", e.message, e.span),
    }
}
