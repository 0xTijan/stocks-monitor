// Yearly reports of listed companies in the official European format: a zip with a web page in which
// important numbers are marked with their meaning, for example "basic earnings per share of 2025".
import { inflateRawSync } from 'zlib';
import { Numbers, readStatements, Statements } from './statements';

/** The files with text in a zip file, also when they are in another zip file inside it */
function* filesIn(zip: Buffer, deep = 0): Generator<{ path: string; text: string }> {
    // the list of files is at the end, and its place is in the last record
    const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
    if (end < 0) return;
    let at = zip.readUInt32LE(end + 16);
    for (let left = zip.readUInt16LE(end + 10); left > 0 && zip.readUInt32LE(at) === 0x02014b50; left--) {
        const [method, size, name, extra, comment] = [zip.readUInt16LE(at + 10), zip.readUInt32LE(at + 20), zip.readUInt16LE(at + 28), zip.readUInt16LE(at + 30), zip.readUInt16LE(at + 32)];
        const path = zip.toString('utf8', at + 46, at + 46 + name);
        const isText = /\.x?html$|(?:pre|lab|lab-en|presentation|label)\.xml$/i.test(path);
        if (size > 0 && (isText || (deep < 3 && /\.(zip|xbri?)$/i.test(path)))) {
            const file = zip.readUInt32LE(at + 42);
            const start = file + 30 + zip.readUInt16LE(file + 26) + zip.readUInt16LE(file + 28);
            const data = zip.subarray(start, start + size);
            const content = method === 8 ? inflateRawSync(data) : data;
            if (isText) yield { path, text: content.toString('utf8') };
            else yield* filesIn(content, deep + 1);
        }
        at += 46 + name + extra + comment;
    }
}

const EARNINGS = ['BasicEarningsLossPerShare', 'BasicAndDilutedEarningsLossPerShare', 'DilutedEarningsLossPerShare'];
const PROFIT = ['ProfitLossAttributableToOwnersOfParent', 'ProfitLoss'];

/**
 * Earnings per share, or null when the report does not have them or they make no sense.
 * Some reports mark a wrong number, so it has to fit the profit and the number of shares.
 */
export const earningsPerShare = (numbers: Numbers, shares: number): number | null => {
    const [eps, profit] = [EARNINGS, PROFIT].map(names => names.map(n => numbers.get(n)).find(v => v !== undefined));
    if (!eps || !profit) return null;
    const ratio = (eps * shares) / profit;
    if (ratio > 0.6 && ratio < 1.7) return eps;
    // one of the two is often marked as thousands by mistake, and no share earns thousands
    if (ratio > 600 && ratio < 1700) return eps > 5000 ? eps / 1000 : eps;
    return null;
};

/** The statements of a year in a report. The web pages with them are large, so they are read one by one. */
export const readReport = (zip: Buffer, year: number, shares: number): Statements | null => {
    const files = [...filesIn(zip)];
    const links = files.filter(f => f.path.endsWith('.xml')).map(f => f.text);
    const pages = files.filter(f => !f.path.endsWith('.xml')).map(f => f.text);
    return readStatements({ pages, links }, year, shares);
};
