export interface Stock {
    isin: string;
    mic: string;
    symbol: string;
    name?: string;
    nace?: string;
    sector_id?: string;
    sector_name?: string;
    first_trading_date?: string;
    quantity?: number;
    description?: string;
    logo_url?: string;
    website_url?: string;
    last_price?: number;
    change_prev_close_percentage?: number;
}
  
export interface Index {
    isin: string;
    mic: string;
    symbol: string;
    name?: string;
    last_value?: number;
    change_prev_close_percentage?: number;
}
  
export interface IndexMember {
    index_isin: string;
    stock_isin: string;
    weight?: number;
}
  
export interface DailyPrice {
    id: number;
    stock_isin: string;
    date: string;
    trading_model_id?: string;
    open_price?: number;
    high_price?: number;
    low_price?: number;
    last_price?: number;
    vwap_price?: number;
    change_prev_close_percentage?: number;
    num_trades?: number;
    volume?: number;
    turnover?: number;
    price_currency?: string;
    turnover_currency?: string;
}
  
export interface IndexValue {
    id: number;
    index_isin: string;
    date: string;
    open_value?: number;
    high_value?: number;
    low_value?: number;
    last_value?: number;
    change_prev_close_percentage?: number;
    turnover?: number;
}

export interface Response {
    backtest?: Backtest;
    charts?: Chart[];
    matching_items?: Item[];
    /** Parts of the script that do nothing */
    notes?: Note[];
}

/** What a strategy would have done. Lists have one value for every day, in the evening. */
export interface Backtest {
    dates: string[];
    values: number[];
    /** Not invested */
    cash: number[];
    /** Paid in, in the morning */
    flows: number[];
    trades: Trade[];
    owned: { symbol: string; shares: number; value: number; cost: number }[];
    /** The same money in an index, or without a symbol in all companies of the test */
    against: { symbol?: string; values: number[] };
    from_fees: number;
    monthly_fees: number;
    companies: number;
    /** Times that the money was not enough for one share */
    too_expensive: number;
    /** Days with a change that is probably a mistake in the prices */
    jumps: { symbol: string; date: string; times: number }[];
}

export interface Trade {
    date: string;
    symbol: string;
    /** Negative for a sale */
    shares: number;
    price: number;
    fee: number;
    /** Of a sale, after fees */
    gain?: number;
    gain_percent?: number;
    /** Part of all shares traded that day, if it is known */
    part?: number;
}

/** What the broker charges: percent of a trade but at least the minimum, and euros every month */
export interface BrokerFees { percent: number; minimum: number; monthly: number }

/** A message about a place in a script, in characters from its start. Lines start at 1. */
export interface Note {
    message: string;
    start?: number;
    end?: number;
    line?: number;
}

export interface Chart {
    id: string;
    /** Id of the item it belongs to */
    item: string;
    panel_id: number;
    chart_type: string;
    data: ChartData[];
}

export interface ChartData {
    date: string;
    value: number[];
}

export interface Item {
    item: MatchingItem;
    extra_data: Map<string, ExtraValue>;
}

export type MatchingItem = 
    | { Stock: Stock }
    | { Derived: Derived }
    | { Index: Index}

export interface Derived {
    id: string;
}

export type ExtraValue = 
    | { Number: number }
    | { Text: string }