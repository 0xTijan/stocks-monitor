import axios from 'axios';
import { pool } from '../config/db';
import { iconLinks, Image, imageWidth, toImage } from '../helpers/images';

const PARALLEL = 4;
const TIMEOUT_MS = 10_000;
const MAX_BYTES = 3_000_000;
const RETRY_AFTER_MS = 7 * 24 * 60 * 60 * 1000;
const SHARP_WIDTH = 48; // smaller icons look blurry

interface Company { isin: string; logo_url: string | null; website_url: string | null }

let running: Promise<void> | null = null;

/** Throws only when there was no answer at all, for example without internet */
const download = async (url: string) => {
    try {
        const res = await axios.get<ArrayBuffer>(url, {
            timeout: TIMEOUT_MS,
            signal: AbortSignal.timeout(TIMEOUT_MS * 2),
            maxContentLength: MAX_BYTES,
            responseType: 'arraybuffer',
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible)', Accept: 'text/html,image/*,*/*' },
        });
        return { data: Buffer.from(res.data), url: res.request?.res?.responseUrl ?? url };
    } catch (err) {
        if (axios.isAxiosError(err) && err.response) return null;
        throw err;
    }
};

/** The company's website icon if it is sharp enough, else the logo from the exchange */
const findLogo = async ({ logo_url, website_url }: Company): Promise<{ image: Image | null; answered: boolean }> => {
    let answered = false;
    const get = async (url: string) => {
        try {
            const result = await download(url);
            answered = true;
            return result;
        } catch {
            return null;
        }
    };
    const getImage = async (url: string) => {
        const file = await get(url);
        return file && toImage(file.data);
    };

    let small: Image | null = null;
    // a few companies only have a page on the exchange's own website
    const ownSite = website_url && URL.canParse(website_url) && !new URL(website_url).searchParams.has('isin');
    const page = ownSite ? await get(website_url) : null;
    if (page) {
        for (const url of iconLinks(page.data.toString('utf8'), page.url)) {
            const image = await getImage(url);
            if (!image) continue;
            if (imageWidth(image) >= SHARP_WIDTH) return { image, answered };
            if (!small || imageWidth(image) > imageWidth(small)) small = image;
        }
    }
    const fromExchange = logo_url ? await getImage(logo_url) : null;
    return { image: fromExchange ?? small, answered };
};

const downloadMissing = async () => {
    const { rows } = await pool.query<Company>(
        `SELECT s.isin, s.logo_url, s.website_url FROM stocks s LEFT JOIN logos l USING (isin)
         WHERE s.mic <> 'METAL' AND (l.isin IS NULL OR (l.image IS NULL AND l.checked_at < $1))
         ORDER BY s.isin`,
        [Date.now() - RETRY_AFTER_MS],
    );
    if (rows.length === 0) return;

    let found = 0;
    const worker = async () => {
        for (let company = rows.shift(); company; company = rows.shift()) {
            const { image, answered } = await findLogo(company);
            if (!answered) continue; // try again at the next start
            await pool.query(
                `INSERT INTO logos (isin, image, type, checked_at) VALUES ($1, $2, $3, $4)
                 ON CONFLICT (isin) DO UPDATE SET image = EXCLUDED.image, type = EXCLUDED.type, checked_at = EXCLUDED.checked_at`,
                [company.isin, image?.data ?? null, image?.type ?? null, Date.now()],
            );
            if (image) found++;
        }
    };
    const total = rows.length;
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    console.log(`Logos: found ${found} of ${total} missing ones.`);
};

export const syncLogos = () => {
    running ??= downloadMissing()
        .catch(err => console.warn('Logo download failed:', err))
        .finally(() => { running = null; });
    return running;
};

export const listLogos = async () => {
    const loading = running !== null; // before the query, so that the last logo is not missed
    const { rows } = await pool.query<{ isin: string }>('SELECT isin FROM logos WHERE image IS NOT NULL');
    return { isins: rows.map(r => r.isin), loading };
};

export const getLogo = async (isin: string) => {
    const { rows } = await pool.query<{ image: Buffer; type: string }>(
        'SELECT image, type FROM logos WHERE isin = $1 AND image IS NOT NULL', [isin],
    );
    return rows[0];
};
