// Yearly reports of listed companies in the official European format: a zip with a web page in which
// important numbers are marked with their meaning, for example "basic earnings per share of 2025".
import { inflateRawSync } from 'zlib';

/** The web pages in a zip file, also when they are in another zip file inside it */
function* pagesIn(zip: Buffer, deep = 0): Generator<string> {
    // the list of files is at the end, and its place is in the last record
    const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (end < 0) return;
    let at = zip.readUInt32LE(end + 16);
    for (let left = zip.readUInt16LE(end + 10); left > 0 && zip.readUInt32LE(at) === 0x02014b50; left--) {
        const [method, size, name, extra, comment] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32)];
        const path = zip.toString('utf8', at + 46, at + 46 + name);
        const isPage = /\.x?html$/i.test(path);
        if (size > 0 && (isPage || (deep < 3 && /\.(zip|xbri?)$/i.test(path)))) {
            const file = zip.readUInt32LE(at + 42);
            const start = file + 30 + zip.readUInt16LE(file + 26) + zip.readUInt16LE(file + 28);
            const data = zip.subarray(start, start + size);
            const content = method === 8 ? inflateRawSync(data) : data;
            if (isPage) yield content.toString('utf8');
            else yield* pagesIn(content, deep + 1);
        }
        at += 46 + name + extra + comment;
    }
}

const attribute = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1];

/** "1.234,56" or "1,234.56", depending on the format that the report names */
const parseNumber = (text: string, attributes: string) => {
    const format = attribute(attributes, 'format') ?? '';
    const digits = text.replace(/<[^>]*>|&nbsp;|&#160;|\s/g, '');
    const comma = /comma-?decimal/i.test(format) || (!/dot-?decimal/i.test(format) && /,\d+$/.test(digits) && !/,\d{3}$/.test(digits));
    const plain = comma ? digits.replace(/\./g, '').replace(',', '.') : digits.replace(/,/g, '');
    if (!/^\d+(\.\d+)?$/.test(plain)) return null;
    return Number(plain) * 10 ** Number(attribute(attributes, 'scale') ?? 0) * (attribute(attributes, 'sign') === '-' ? -1 : 1);
};

const EARNINGS = ['BasicEarningsLossPerShare', 'BasicAndDilutedEarningsLossPerShare', 'DilutedEarningsLossPerShare'];
const PROFIT = ['ProfitLossAttributableToOwnersOfParent', 'ProfitLoss'];

/**
 * Earnings per share of a year, or null when the report does not have them or they make no sense.
 * Some reports mark a wrong number, so it has to fit the profit and the number of shares.
 */
export const earningsPerShare = (zip: Buffer, year: number, shares: number): number | null => {
    for (const page of pagesIn(zip)) {
        // numbers for the whole year, and not for a part of the company
        const periods = new Set<string>();
        for (const [, id, body] of page.matchAll(/<(?:\w+:)?context\b[^>]*?\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:\w+:)?context>/g)) {
            if (/explicitMember|typedMember/.test(body)) continue;
            if (body.match(/startDate>\s*([\d-]{10})/)?.[1] === `${year}-01-01` && body.match(/endDate>\s*([\d-]{10})/)?.[1] === `${year}-12-31`) periods.add(id);
        }
        const found = new Map<string, number>();
        for (const [, attributes, text] of page.matchAll(/<ix:nonFraction\b([^>]*)>([\s\S]*?)<\/ix:nonFraction>/g)) {
            const name = attribute(attributes, 'name')?.split(':').pop() ?? '';
            if (found.has(name) || !(EARNINGS.includes(name) || PROFIT.includes(name)) || !periods.has(attribute(attributes, 'contextRef') ?? '')) continue;
            const value = parseNumber(text, attributes);
            if (value !== null) found.set(name, value);
        }
        const [eps, profit] = [EARNINGS, PROFIT].map(names => names.map(n => found.get(n)).find(v => v !== undefined));
        if (!eps || !profit) continue;
        const ratio = (eps * shares) / profit;
        if (ratio > 0.6 && ratio < 1.7) return eps;
        // one of the two is often marked as thousands by mistake, and no share earns thousands
        if (ratio > 600 && ratio < 1700) return eps > 5000 ? eps / 1000 : eps;
    }
    return null;
};
