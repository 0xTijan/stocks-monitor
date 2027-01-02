// Who owns the companies. The lists are in scripts/owners.json, taken by hand from the yearly reports, because every report writes them differently.
import fs from 'fs/promises';
import path from 'path';
import { pool } from '../config/db';

type Language = 'sl' | 'en';
type Kind = 'state' | 'pension' | 'fund' | 'company' | 'person' | 'account' | 'own' | 'group';
interface Listed {
    isin: string; date: string; source: string; holders?: number; note?: Record<Language, string>;
    owners: { name: string; /** The name in Slovenian, when it is another one */ sl?: string; kind: Kind; /** In percent of all shares */ share: number }[];
}

let listed: Promise<Map<string, Listed>> | null = null;
const readList = () => listed ??= fs.readFile(path.resolve(__dirname, '../../../scripts/owners.json'), 'utf-8')
    .then(text => new Map(Object.values(JSON.parse(text) as Record<string, Listed>).map(c => [c.isin, c])))
    .catch(err => { listed = null; throw err; });

/** Titles of announcements about shares that changed hands, or about the number of votes */
const CHANGES = 'voting rights|major holding|qualifying holding in (the )?issuer|kvalificiran\\w* delež|pomembn\\w* delež|glasovaln\\w* pravic';

/** The owners of a company, and what it announced about them after the day of the list. Null without a list. */
export const ownersOf = async (isin: string, language: Language) => {
    const company = (await readList()).get(isin);
    if (!company) return null;
    const { rows: later } = await pool.query(
        `SELECT published, title, url FROM announcements
         WHERE stock_isin = $1 AND published > $2 AND title ~* $3
           AND (language = $4 OR NOT EXISTS (SELECT 1 FROM announcements WHERE stock_isin = $1 AND language = $4))
         ORDER BY published DESC, id DESC LIMIT 5`, [isin, company.date, CHANGES, language]);
    return {
        date: company.date, source: company.source, holders: company.holders ?? null, note: company.note?.[language] ?? null, later,
        owners: company.owners.map(({ name, sl, kind, share }) => ({ name: language === 'sl' ? sl ?? name : name, kind, share })),
    };
};
