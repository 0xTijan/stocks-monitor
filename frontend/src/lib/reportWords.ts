import type { Text } from "./language";

// The numbers of companies that scripts, the market line, the lists and the chart can use. The engine calculates them
// (parser/evaluator_core/src), with the same formulas as the window with the fundamentals (fundamentals.ts).

export interface ReportWord {
  word: string; name: Text; about: Text;
  /** "big" is an amount of money, "part" a percentage and "percent" a change, with its sign */
  unit: "big" | "part" | "percent" | "number" | "money";
  /** In the menu of the chart, next to others like it */
  group: Text;
}
const COST: Text = "What it costs";
const EARNS: Text = "What it earns";
const OWNS: Text = "What it owns and owes";
export const REPORT_GROUPS = [COST, EARNS, OWNS];

export const REPORT_WORDS: ReportWord[] = [
  { word: "pe", name: "P/E", unit: "number", group: COST, about: "Price divided by the earnings per share of the last published year" },
  { word: "pb", name: "P/B", unit: "number", group: COST, about: "Market value divided by the equity of the owners. Below 1 it costs less than its books say" },
  { word: "ps", name: "P/S", unit: "number", group: COST, about: "Market value divided by the revenue of a year" },
  { word: "ev_ebitda", name: "EV/EBITDA", unit: "number", group: COST, about: "Market value and net debt together, divided by EBITDA" },
  { word: "fcf_yield", name: "Free cash flow yield", unit: "part", group: COST, about: "Free cash flow as a part of the market value, in %" },
  { word: "dividend_yield", name: "Dividend yield", unit: "part", group: COST, about: "Dividends of a year as a part of the price, in %" },
  { word: "payout", name: "Share of the profit paid out", unit: "part", group: COST, about: "Dividends of a year as a part of the earnings per share, in %" },
  { word: "revenue", name: "Revenue", unit: "big", group: EARNS, about: "Everything sold in the last published year, in euros" },
  { word: "revenue_growth", name: "Growth of revenue", unit: "percent", group: EARNS, about: "Revenue compared with the year before, in %" },
  { word: "ebitda", name: "EBITDA", unit: "big", group: EARNS, about: "Operating profit and depreciation together, in euros" },
  { word: "net_profit", name: "Net profit", unit: "big", group: EARNS, about: "Profit of the owners in the last published year, in euros" },
  { word: "profit_growth", name: "Growth of net profit", unit: "percent", group: EARNS, about: "Net profit compared with the year before, in %. Empty with a loss" },
  { word: "eps", name: "Earnings per share", unit: "money", group: EARNS, about: "Earnings per share of the last published year, in euros" },
  { word: "free_cash_flow", name: "Free cash flow", unit: "big", group: EARNS, about: "Cash from the business without the investments, in euros" },
  { word: "operating_margin", name: "Operating margin", unit: "part", group: EARNS, about: "Operating profit as a part of the revenue, in %" },
  { word: "net_margin", name: "Net margin", unit: "part", group: EARNS, about: "Net profit as a part of the revenue, in %" },
  { word: "roe", name: "Return on equity (ROE)", unit: "part", group: EARNS, about: "Net profit as a part of the equity of the owners, in %" },
  { word: "roa", name: "Return on assets (ROA)", unit: "part", group: EARNS, about: "Net profit as a part of everything the company has, in %" },
  { word: "assets", name: "Assets", unit: "big", group: OWNS, about: "Everything the company has, in euros" },
  { word: "equity", name: "Equity", unit: "big", group: OWNS, about: "What belongs to the owners, in euros" },
  { word: "cash", name: "Money of the company", unit: "big", group: OWNS, about: "Money in the bank of the company, in euros" },
  { word: "debt", name: "Debt", unit: "big", group: OWNS, about: "Loans and bonds, in euros. Banks and insurers have none here" },
  { word: "net_debt", name: "Net debt", unit: "big", group: OWNS, about: "Debt and leases without the cash, in euros. Below 0 there is more cash than debt" },
  { word: "net_debt_ebitda", name: "Net debt / EBITDA", unit: "number", group: OWNS, about: "In how many years the business could pay its debt" },
  { word: "equity_ratio", name: "Equity ratio", unit: "part", group: OWNS, about: "Equity as a part of everything the company has, in %" },
  { word: "current_ratio", name: "Current ratio", unit: "number", group: OWNS, about: "What turns into money within a year, divided by what has to be paid within it" },
];
export const reportWord = (word: string) => REPORT_WORDS.find((w) => w.word === word);
