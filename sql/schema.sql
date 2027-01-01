-- Table: stocks
CREATE TABLE IF NOT EXISTS stocks (
    isin CHAR(12) PRIMARY KEY,
    mic VARCHAR(10) NOT NULL,
    symbol VARCHAR(10) NOT NULL,
    name TEXT,
    nace TEXT,
    sector_id VARCHAR(10),
    sector_name TEXT,
    first_trading_date DATE,
    quantity BIGINT,
    description TEXT,
    logo_url TEXT,
    website_url TEXT,
    web_id TEXT,
    last_price NUMERIC(10, 2),
    change_prev_close_percentage NUMERIC(6, 2),
    CONSTRAINT unique_stock UNIQUE (mic, symbol)
);

-- add stock financial data table (revenue, equity, assests, net profit, net liability, ROE, liability/equity, p/e, p/b, p/s, gross dividend, dividend yield, )

-- Table: indexes
CREATE TABLE IF NOT EXISTS indexes (
    isin CHAR(12) PRIMARY KEY,
    mic VARCHAR(10) NOT NULL,
    symbol VARCHAR(10) NOT NULL,
    name TEXT,
    last_value NUMERIC(10, 2),
    change_prev_close_percentage NUMERIC(6, 2),
    CONSTRAINT unique_index UNIQUE (mic, symbol)
);

-- Table: index_members
CREATE TABLE IF NOT EXISTS index_members (
    index_isin CHAR(12) NOT NULL,
    stock_isin CHAR(12) NOT NULL,
    weight NUMERIC(6, 4),  -- e.g., 12.3456%, can go up to 9999.9999 if needed
    PRIMARY KEY (index_isin, stock_isin),
    FOREIGN KEY (index_isin) REFERENCES indexes(isin) ON DELETE CASCADE,
    FOREIGN KEY (stock_isin) REFERENCES stocks(isin) ON DELETE CASCADE
);

-- Table: daily_prices
CREATE TABLE IF NOT EXISTS daily_prices (
    id SERIAL PRIMARY KEY,
    stock_isin CHAR(12) REFERENCES stocks(isin) ON DELETE CASCADE,
    date DATE NOT NULL,
    trading_model_id VARCHAR(10),
    open_price NUMERIC(10, 2),
    high_price NUMERIC(10, 2),
    low_price NUMERIC(10, 2),
    last_price NUMERIC(10, 2),
    vwap_price NUMERIC(15, 8),
    change_prev_close_percentage NUMERIC(6, 2),
    num_trades INTEGER,
    volume NUMERIC(20, 5),
    turnover NUMERIC(20, 2),
    price_currency CHAR(3),
    turnover_currency CHAR(3),
    CONSTRAINT unique_stock_date UNIQUE (stock_isin, date)
);

-- Table: index_values
CREATE TABLE IF NOT EXISTS index_values (
    id SERIAL PRIMARY KEY,
    index_isin CHAR(12) REFERENCES indexes(isin) ON DELETE CASCADE,
    date DATE NOT NULL,
    open_value NUMERIC(10, 2),
    high_value NUMERIC(10, 2),
    low_value NUMERIC(10, 2),
    last_value NUMERIC(10, 2),
    change_prev_close_percentage NUMERIC(6, 2),
    turnover NUMERIC(20, 2),
    CONSTRAINT unique_index_date UNIQUE (index_isin, date)
);


-- Table: sync_state (what the backend has already downloaded, so it is not fetched again)
CREATE TABLE IF NOT EXISTS sync_state (
    isin CHAR(12) PRIMARY KEY,
    synced_through DATE,                  -- prices up to this day were downloaded (this day may be partial)
    checked_at BIGINT NOT NULL DEFAULT 0  -- time of the last check, unix ms
);


-- Table: user_data (watchlists, layouts, drawings and other things saved by the website)
CREATE TABLE IF NOT EXISTS user_data (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL
);


-- Table: logos (company logos, downloaded once)
CREATE TABLE IF NOT EXISTS logos (
    isin CHAR(12) PRIMARY KEY REFERENCES stocks(isin) ON DELETE CASCADE,
    image BYTEA,                 -- empty if no logo was found
    type TEXT,                   -- e.g. image/png
    checked_at BIGINT NOT NULL   -- time of the last download, unix ms
);


-- Table: portfolios
CREATE TABLE IF NOT EXISTS portfolios (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    tracks_cash BOOLEAN NOT NULL DEFAULT TRUE  -- false: only the companies, money comes and goes with each trade
);

-- Table: portfolio_entries (everything typed in by hand; all results are calculated from it)
CREATE TABLE IF NOT EXISTS portfolio_entries (
    id SERIAL PRIMARY KEY,
    portfolio_id INTEGER NOT NULL REFERENCES portfolios(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('buy', 'sell', 'dividend', 'split', 'deposit', 'withdrawal', 'interest', 'fee')),
    date DATE NOT NULL,
    stock_isin CHAR(12) REFERENCES stocks(isin),  -- buy, sell, dividend, split
    shares NUMERIC(20, 6),   -- buy, sell; for a split the number of new shares for each old one
    price NUMERIC(20, 6),    -- buy, sell: euros per share, as paid that day
    amount NUMERIC(20, 2),   -- the other types: euros in total
    fees NUMERIC(20, 2) NOT NULL DEFAULT 0,
    note TEXT NOT NULL DEFAULT ''
);
-- buy or sell gold and silver: the unit in which shares and price were typed, 'oz' (troy ounce) or 'g'
ALTER TABLE portfolio_entries ADD COLUMN IF NOT EXISTS unit TEXT;
-- first day of the share split that the saved prices are corrected for (see SPLITS in priceStore.ts)
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS corrected_split DATE;
CREATE INDEX IF NOT EXISTS portfolio_entries_portfolio ON portfolio_entries (portfolio_id);
