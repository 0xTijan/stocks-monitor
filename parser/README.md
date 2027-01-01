# Script language

Screens, charts and calculations, written as text. [docs.md](docs.md) describes the whole language for its users.

- `parser_core` reads a script into a tree (`ast.rs`). `lexer.rs` cuts it into words, `parser.rs` puts them together.
- `evaluator_core` runs it in the browser, as WebAssembly.

## How a script runs

1. **Read** (`parser_core`): text to commands and calculations. Everything keeps its place in the text, for the messages.
2. **Check** (`check.rs`): what every word means, whether it fits there, and which prices are needed. Names with settings, such as `calm(n=13) = ...`, are put in place here. Most mistakes are found here, before anything is loaded.
3. **Load** (`load.rs`): prices from the backend, turned into candles (`market.rs`). With indicators, also those from before `from`.
4. **Calculate** (`calc.rs`, `indicators.rs`): an expression gives one value for every candle of an item. NaN is a missing value, which no condition accepts.
5. **Run** (`run.rs`): filters, sorts, groups, and makes the charts of `response.rs`. `backtest.rs` runs strategy tests.

`saved.rs` writes the indicators that the user saved in front of a script that uses them.

The website calls it in a worker, see `frontend/public/evaluator-worker.js` and `frontend/src/lib/evaluator.ts`.

## Adding something

- **An indicator:** the calculation in `indicators.rs`, a line in `FUNCTIONS` in `words.rs`, and its name in `indicator()` in `calc.rs`. For the indicator menu also `frontend/src/lib/script.ts`.
- **A field such as `volume`:** a line in `FIELDS` in `words.rs`, and its value in `field()` in `calc.rs`. What the editor says about it is in `frontend/src/lib/words.ts`.
- **A message:** its Slovenian text goes in `SL_ERRORS` in `frontend/src/lib/sl.ts`.

Ids of chart lines (`RSI_14_KRKG`) and columns (`RSI_14`) are used by the website, so they can't change.

## Testing and building

```sh
cd parser_core && cargo test
cd ../evaluator_core && cargo test
wasm-pack build --target web --out-dir ../../frontend/public/wasm
git checkout ../../frontend/public/wasm/package.json
```

The built files are in git, because the app starts without Rust.
