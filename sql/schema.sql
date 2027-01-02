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


-- Table: dividends. Amounts are as paid at the time; they are corrected for share splits when they are read.
CREATE TABLE IF NOT EXISTS dividends (
    id SERIAL PRIMARY KEY,
    stock_isin CHAR(12) NOT NULL REFERENCES stocks(isin) ON DELETE CASCADE,
    ex_date DATE NOT NULL,       -- the first day on which a buyer no longer gets the dividend
    pay_date DATE,
    amount NUMERIC(16, 6) NOT NULL CHECK (amount > 0),  -- for one share, before tax
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    source TEXT,                 -- web address of the announcement
    origin TEXT NOT NULL CHECK (origin IN ('list', 'web', 'user')),  -- scripts/reported.json, downloaded, or typed in
    hidden BOOLEAN NOT NULL DEFAULT FALSE  -- deleted by the user, and kept so that it is not added again
);
CREATE INDEX IF NOT EXISTS dividends_stock ON dividends (stock_isin);

-- Table: results (earnings per share of each year, also as published at the time)
CREATE TABLE IF NOT EXISTS results (
    id SERIAL PRIMARY KEY,
    stock_isin CHAR(12) NOT NULL REFERENCES stocks(isin) ON DELETE CASCADE,
    year SMALLINT NOT NULL,
    eps NUMERIC(16, 6) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    published DATE NOT NULL,     -- scripts see the number from this day on
    source TEXT,
    origin TEXT NOT NULL CHECK (origin IN ('list', 'web', 'user')),
    hidden BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT one_result_a_year UNIQUE (stock_isin, year)
);
-- all dividends from a year before this day are known, so the dividend yield is too
ALTER TABLE stocks ADD COLUMN IF NOT EXISTS yield_from DATE;
ALTER TABLE sync_state ADD COLUMN IF NOT EXISTS dividends_checked_at BIGINT NOT NULL DEFAULT 0;
ALTER TABLE sync_state ADD COLUMN IF NOT EXISTS results_checked_at BIGINT NOT NULL DEFAULT 0;
ALTER TABLE sync_state ADD COLUMN IF NOT EXISTS results_tried TEXT;  -- newest report that was read, so that a large file is not downloaded twice

-- Table: announcements (titles and links of what companies published)
CREATE TABLE IF NOT EXISTS announcements (
    stock_isin CHAR(12) NOT NULL REFERENCES stocks(isin) ON DELETE CASCADE,
    language CHAR(2) NOT NULL,   -- Ljubljana has both 'sl' and 'en', Zagreb only 'en'
    id INTEGER NOT NULL,         -- number on the website of the exchange, higher is newer
    published DATE NOT NULL,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    PRIMARY KEY (stock_isin, language, id)
);
ALTER TABLE sync_state ADD COLUMN IF NOT EXISTS news_checked_at BIGINT NOT NULL DEFAULT 0;

-- Table: articles (what the media and the companies' own websites wrote: title, short text and link, never the whole article)
CREATE TABLE IF NOT EXISTS articles (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source TEXT NOT NULL,        -- id from backend/src/config/newsSources.ts
    url TEXT NOT NULL UNIQUE,
    published TIMESTAMPTZ NOT NULL,
    day_only BOOLEAN NOT NULL DEFAULT FALSE,  -- the source gives no time
    title TEXT NOT NULL,
    summary TEXT,
    tags TEXT,                   -- keywords of the source, only used to find the companies
    business BOOLEAN NOT NULL,   -- from a business section
    added_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS articles_by_date ON articles (published DESC);
-- Table: article_stocks (which companies an article is about)
CREATE TABLE IF NOT EXISTS article_stocks (
    article_id BIGINT NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
    stock_isin CHAR(12) NOT NULL REFERENCES stocks(isin) ON DELETE CASCADE,
    PRIMARY KEY (article_id, stock_isin)
);
CREATE INDEX IF NOT EXISTS articles_of_stock ON article_stocks (stock_isin);
ALTER TABLE announcements ADD COLUMN IF NOT EXISTS added_at TIMESTAMPTZ NOT NULL DEFAULT now();
-- Table: news_marks (what the user saved for later, and what was opened)
CREATE TABLE IF NOT EXISTS news_marks (
    id TEXT PRIMARY KEY,         -- 'a' and the id of an article, or 'e' with ISIN, language and id of an announcement
    saved_at TIMESTAMPTZ,
    opened_at TIMESTAMPTZ
);
-- Table: news_sources (when each source was last read)
CREATE TABLE IF NOT EXISTS news_sources (
    source TEXT PRIMARY KEY,
    read_at TIMESTAMPTZ,         -- last time it worked
    error TEXT                   -- of the last try, empty when it worked
);

-- Table: ai_chats (conversations with the local AI)
CREATE TABLE IF NOT EXISTS ai_chats (
    id SERIAL PRIMARY KEY,
    place TEXT NOT NULL,         -- where it was written: 'script', 'portfolio' or 'company:' and the ISIN
    title TEXT NOT NULL,
    messages JSONB NOT NULL,     -- [{ role: 'user' | 'assistant', text }]
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Table: fundamentals (the statements of each yearly report, for the whole group)
CREATE TABLE IF NOT EXISTS fundamentals (
    stock_isin CHAR(12) NOT NULL REFERENCES stocks(isin) ON DELETE CASCADE,
    year SMALLINT NOT NULL,
    kind TEXT NOT NULL,           -- company, bank or insurer
    currency CHAR(3) NOT NULL DEFAULT 'EUR',
    published DATE NOT NULL,      -- scripts see the numbers from this day on
    source TEXT,
    main JSONB NOT NULL,          -- { revenue: 2041025000, ... }, the same names for every company, in whole units of the currency
    lines JSONB NOT NULL,         -- [{ part, name, label, depth, value }], as the company published them
    origin TEXT NOT NULL CHECK (origin IN ('list', 'web')),  -- scripts/fundamentals.json, or downloaded
    PRIMARY KEY (stock_isin, year)
);
-- Table: fundamental_fixes (main numbers typed in by the user, in euros; they stay when new reports come)
CREATE TABLE IF NOT EXISTS fundamental_fixes (
    stock_isin CHAR(12) NOT NULL REFERENCES stocks(isin) ON DELETE CASCADE,
    year SMALLINT NOT NULL,
    name TEXT NOT NULL,
    value NUMERIC(20, 2) NOT NULL,
    PRIMARY KEY (stock_isin, year, name)
);
