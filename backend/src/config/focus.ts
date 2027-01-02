import dotenv from 'dotenv';
dotenv.config();

const choice = (process.env.FOCUS ?? '').trim().toLowerCase();
const isKnown = choice === 'technical' || choice === 'fundamentals';
if (choice && !isKnown) console.warn(`FOCUS=${choice} in backend/.env is not known. Use technical or fundamentals.`);

/** What the website puts first, or null when .env says nothing. The switch on the page is only there without it. */
export const FOCUS = isKnown ? choice : null;
