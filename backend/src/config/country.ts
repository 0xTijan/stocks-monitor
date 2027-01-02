import dotenv from 'dotenv';
dotenv.config();

const EXCHANGES: Record<string, string> = { si: 'XLJU', hr: 'XZAG' };

const choice = (process.env.SHOW_ONLY ?? '').trim().toLowerCase();
const exchange = EXCHANGES[choice];
if (choice && !exchange) console.warn(`SHOW_ONLY=${choice} in backend/.env is not known. Use si or hr. Showing both countries.`);
if (exchange) console.log(`Showing only ${choice === 'si' ? 'Slovenia' : 'Croatia'} (SHOW_ONLY). Prices of both countries are still saved.`);

/**
 * SQL condition for the stocks or indexes that the website may see. Only used for reading:
 * downloads and everything in the database stay the same for both countries. Gold and silver belong to no country.
 */
export const VISIBLE = exchange ? `mic IN ('${exchange}', 'METAL')` : 'TRUE';

/** What belongs to a country but has no stock, such as a newspaper. Null belongs to none and is always shown. */
export const isShown = (mic: string | null) => !exchange || mic === null || mic === exchange;
