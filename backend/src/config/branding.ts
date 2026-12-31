import dotenv from 'dotenv';
dotenv.config();

const shown = /^(true|1|yes|on)$/i.test((process.env.SHOW_BRANDING ?? '').trim());

/** Name to show on the website, or null for none */
export const BRANDING = shown ? (process.env.BRANDING_NAME ?? '').trim().slice(0, 40) || 'Stocks Monitor' : null;
