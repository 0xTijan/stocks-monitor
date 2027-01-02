import { VISIBLE } from '../config/country';
import { pool } from '../config/db';

const DAYS = 400; // a year and some room for days without trading
const SPARK_POINTS = 40;

interface Row { symbol: string; date: string; close: number }

const PERIODS: Record<string, (d: Date) => void> = {
    week: d => d.setUTCDate(d.getUTCDate() - 7),
    month: d => d.setUTCMonth(d.getUTCMonth() - 1),
    quarter: d => d.setUTCMonth(d.getUTCMonth() - 3),
    half: d => d.setUTCMonth(d.getUTCMonth() - 6),
    ytd: d => d.setUTCMonth(0, 0), // last day of the previous year
    year: d => d.setUTCFullYear(d.getUTCFullYear() - 1),
};

const back = (date: string, move: (d: Date) => void) => {
    const day = new Date(`${date}T00:00:00Z`);
    move(day);
    return day.toISOString().slice(0, 10);
};

/** The newest days with prices, the last one first. A day counts when a company was traded, because gold also has prices on holidays. */
export const tradingDays = async (count: number): Promise<string[]> => {
    const { rows } = await pool.query<{ date: string }>(
        `SELECT DISTINCT p.date FROM daily_prices p JOIN stocks s ON s.isin = p.stock_isin
         WHERE p.date > CURRENT_DATE - 60 AND s.mic <> 'METAL' AND ${VISIBLE} ORDER BY p.date DESC LIMIT $1`, [count]);
    return rows.map(r => r.date);
};

/**
 * What was traded on the newest day. Companies that nobody traded are not in it: the change that is saved with them is from an older day.
 * `usual` is the average turnover of the days on which it was traded in the two months before.
 */
export const lastDay = async () => {
    const [date] = await tradingDays(1);
    if (!date) return null;
    const [{ rows: stocks }, { rows: indexes }] = await Promise.all([
        pool.query<{ symbol: string; change: number | null; turnover: number | null; usual: number | null }>(
            `SELECT s.symbol, p.change_prev_close_percentage::float8 AS change, p.turnover::float8 AS turnover,
                    (SELECT AVG(b.turnover)::float8 FROM daily_prices b WHERE b.stock_isin = s.isin AND b.date < p.date AND b.date > p.date - 60) AS usual
             FROM daily_prices p JOIN stocks s ON s.isin = p.stock_isin WHERE p.date = $1 AND s.mic <> 'METAL' AND ${VISIBLE} ORDER BY s.symbol`, [date]),
        pool.query<{ symbol: string; change: number | null }>(
            `SELECT i.symbol, v.change_prev_close_percentage::float8 AS change
             FROM index_values v JOIN indexes i ON i.isin = v.index_isin WHERE v.date = $1 AND ${VISIBLE} ORDER BY i.symbol`, [date]),
    ]);
    return { date, stocks, indexes };
};

/** Performance of every stock and index, measured from the same dates so that they can be ranked */
export const marketOverview = async () => {
    const { rows } = await pool.query<Row>(
        `SELECT s.symbol, p.date, p.last_price::float8 AS close
         FROM daily_prices p JOIN stocks s ON s.isin = p.stock_isin
         WHERE p.date > CURRENT_DATE - $1::int AND p.last_price > 0 AND ${VISIBLE}
         UNION ALL
         SELECT i.symbol, v.date, v.last_value::float8
         FROM index_values v JOIN indexes i ON i.isin = v.index_isin
         WHERE v.date > CURRENT_DATE - $1::int AND v.last_value > 0 AND ${VISIBLE}
         ORDER BY symbol, date`,
        [DAYS],
    );
    if (rows.length === 0) return [];
    // From everything that is saved, not only the past year. Saved prices are not corrected for stock splits, so a fall in
    // one day to a third, a quarter, a fifth... counts as a split, and the prices before it are divided by the same number.
    const { rows: peaks } = await pool.query<{ symbol: string; peak: number }>(
        `WITH steps AS (
             SELECT stock_isin, date, LAG(last_price) OVER (PARTITION BY stock_isin ORDER BY date) / last_price AS ratio
             FROM daily_prices WHERE last_price > 0
         ), splits AS MATERIALIZED (
             SELECT stock_isin, date, ROUND(ratio) AS ratio FROM steps
             WHERE ratio > 2.9 AND ABS(ratio / ROUND(ratio) - 1) < 0.03
         )
         SELECT s.symbol, MAX(p.last_price / COALESCE(
             (SELECT EXP(SUM(LN(x.ratio))) FROM splits x WHERE x.stock_isin = p.stock_isin AND x.date > p.date), 1))::float8 AS peak
         FROM daily_prices p JOIN stocks s ON s.isin = p.stock_isin WHERE p.last_price > 0 AND ${VISIBLE} GROUP BY s.symbol
         UNION ALL
         SELECT i.symbol, MAX(v.last_value)::float8
         FROM index_values v JOIN indexes i ON i.isin = v.index_isin WHERE ${VISIBLE} GROUP BY i.symbol`,
    );
    const peakOf = new Map(peaks.map(p => [p.symbol, p.peak]));

    const today = rows.reduce((max, r) => (r.date > max ? r.date : max), '');
    const starts = Object.entries(PERIODS).map(([name, move]) => [name, back(today, move)] as const);
    const yearAgo = back(today, PERIODS.year);

    const bySymbol = new Map<string, Row[]>();
    for (const row of rows) {
        const list = bySymbol.get(row.symbol);
        if (list) list.push(row);
        else bySymbol.set(row.symbol, [row]);
    }

    return [...bySymbol].map(([symbol, all]) => {
        const last = all[all.length - 1].close;
        const periods = Object.fromEntries(starts.map(([name, start]) => {
            const base = all.filter(r => r.date <= start).pop();
            return [name, base ? (last / base.close - 1) * 100 : null];
        }));
        const year = all.filter(r => r.date >= yearAgo).map(r => r.close);
        const step = Math.max(1, (year.length - 1) / (SPARK_POINTS - 1));
        const spark = Array.from({ length: Math.min(SPARK_POINTS, year.length) }, (_, i) => year[Math.round(i * step)]);
        return { symbol, last, periods, high: Math.max(last, ...year), low: Math.min(last, ...year), peak: peakOf.get(symbol) ?? last, spark };
    });
};
