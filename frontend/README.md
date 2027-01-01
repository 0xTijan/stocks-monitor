# Website

The Next.js app: charts, market line, script editor, portfolio and the documentation under `/docs`.
Start everything together from the main folder, see the [main README](../README.md). On its own it has no data.

- `src/app`: the pages
- `src/components`: `terminal` (market, chart and scripts), `chart`, `portfolio` and `docs`
- `src/lib`: everything without a user interface, such as the themes, the translations (`sl.ts`) and the script library (`library.ts`)
- `public/wasm`: the script engine, built from [parser](../parser/README.md)

How it works inside: [docs/technical.md](../docs/technical.md).
