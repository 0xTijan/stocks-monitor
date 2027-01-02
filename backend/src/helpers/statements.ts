// The financial statements in a yearly report of the official European format (see esef.ts). Every number in it is marked
// with its meaning, its day or year and its currency. Other files in the zip say how the lines are called and ordered.

export type Part = 'income' | 'balance' | 'cash';
/** One line of a statement as the company published it. `values` are of the year of the report and of the one before. */
export interface Line { part: Part; name: string; label: string; depth: number; values: [number | null, number | null] }
export interface ReportText { /** Web pages with marked numbers */ pages: string[]; /** Files with the order and names of the lines */ links: string[] }
/** Numbers of one year by their official name, such as Assets */
export type Numbers = Map<string, number>;
export interface Statements { year: number; currency: string; numbers: Numbers; before: Numbers; lines: Line[]; labels: Map<string, string> }

const attribute = (tag: string, name: string) => tag.match(new RegExp(`(?:^|\\s)(?:\\w+:)?${name}="([^"]*)"`))?.[1];
const decode = (text: string) => text.replace(/<[^>]*>/g, '').replace(/&#x([\da-f]+);/gi, (_, c) => String.fromCodePoint(parseInt(c, 16))).replace(/&#(\d+);/g, (_, c) => String.fromCodePoint(Number(c)))
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** "1.234,56" or "1,234.56", depending on the format that the report names */
export const parseMarked = (text: string, tag: string): number | null => {
    const format = attribute(tag, 'format') ?? '';
    const digits = decode(text).replace(/[\s'’\u00a0()]/g, '');
    if (/zero|nocontent/i.test(format) || /^[-–—]+$/.test(digits)) return 0;
    const comma = /comma-?decimal/i.test(format) || (!/dot-?decimal/i.test(format) && /,\d+$/.test(digits) && !/,\d{3}$/.test(digits));
    const plain = comma ? digits.replace(/\./g, '').replace(',', '.') : digits.replace(/,/g, '');
    if (!/^\d+(\.\d+)?$/.test(plain)) return null;
    const value = Number(plain) * 10 ** Number(attribute(tag, 'scale') ?? 0);
    return Number(value.toPrecision(15)) * (attribute(tag, 'sign') === '-' ? -1 : 1);
};

/**
 * Which year each context stands for. Those for a part of the company are left out. Some reports have the numbers of the group
 * and of the company alone: the group is marked then, or only the company alone is.
 */
const yearsIn = (page: string) => {
    const years = new Map<string, number>();
    const group = new Map<string, number>();
    for (const [, id, body] of page.matchAll(/<(?:\w+:)?context\b[^>]*?\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:\w+:)?context>/g)) {
        const members = [...body.matchAll(/(?:explicit|typed)Member\b[^>]*>\s*(?:[\w-]+:)?(\w*)/g)].map(m => m[1]).filter(Boolean);
        if (members.some(m => m !== 'ConsolidatedMember')) continue;
        const day = (name: string) => body.match(new RegExp(`${name}>\\s*(\\d{4}-\\d\\d-\\d\\d)`))?.[1];
        const [start, end] = [day('startDate'), day('endDate') ?? day('instant')];
        if (end?.endsWith('-12-31') && (!start || start === `${end.slice(0, 4)}-01-01`)) (members.length > 0 ? group : years).set(id, Number(end.slice(0, 4)));
    }
    return group.size > 1 ? group : years;
};

/** The name of a line without its namespace: "ifrs-full:Assets", "ifrs-full_Assets" */
const bare = (name: string) => name.replace(/^.*[:#]/, '').replace(/^[^_]*_(?=[A-Z])/, '');

const PARTS: [Part, RegExp][] = [
    ['cash', /cash.?flow|\bCFS?\b|520000|510000/i],
    ['balance', /financial.?position|balance.?sheet|\bSO?FP\b|\bBS\b|210000|220000/i],
    ['income', /profit|income|comprehensive|\bPL\b|\bIS\b|\bSOCI\b|310000|320000|4[12]0000/i],
];

interface Arc { to: string; order: number; label?: string }
/** The lines of each statement in their order, with the kind of label that they have there */
const orderIn = (links: string[]) => {
    const lines: { part: Part; name: string; depth: number; role?: string }[] = [];
    for (const [, tag, body] of links.join('\n').matchAll(/<(?:\w+:)?presentationLink\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?presentationLink>/g)) {
        const role = (attribute(tag, 'role') ?? '').split('/').slice(-2).join(' ');
        if (/equity|notes|mandatory/i.test(role) && !/position/i.test(role)) continue;
        const names = new Map<string, string>();
        for (const [loc] of body.matchAll(/<(?:\w+:)?loc\b[^>]*>/g)) names.set(attribute(loc, 'label') ?? '', bare(attribute(loc, 'href') ?? ''));
        const below = new Map<string, Arc[]>();
        const inner = new Set<string>();
        for (const [arc] of body.matchAll(/<(?:\w+:)?presentationArc\b[^>]*>/g)) {
            if (attribute(arc, 'use') === 'prohibited') continue;
            const [from, to] = [attribute(arc, 'from') ?? '', attribute(arc, 'to') ?? ''];
            below.set(from, [...below.get(from) ?? [], { to, order: Number(attribute(arc, 'order') ?? 0), label: attribute(arc, 'preferredLabel') }]);
            inner.add(to);
        }
        const all = [...names.values()].join(' ');
        const part = PARTS.find(([, name]) => name.test(role))?.[0]
            ?? (/CashFlowsFromUsedInOperating/.test(all) ? 'cash' : /EquityAndLiabilities\b/.test(all) ? 'balance' : /ProfitLoss\b/.test(all) ? 'income' : null);
        if (!part) continue;
        const walk = (id: string, depth: number, label: string | undefined, above: string[]) => {
            if (above.includes(id)) return;
            lines.push({ part, name: names.get(id) ?? '', depth, role: label });
            for (const arc of [...below.get(id) ?? []].sort((a, b) => a.order - b.order)) walk(arc.to, depth + 1, arc.label, [...above, id]);
        };
        for (const id of names.keys()) if (!inner.has(id)) walk(id, 0, undefined, []);
    }
    return lines;
};

/** English names of the lines, by name and by kind of label */
const labelsIn = (links: string[]) => {
    const found = new Map<string, Map<string, string>>();
    for (const [, body] of links.join('\n').matchAll(/<(?:\w+:)?labelLink\b[^>]*>([\s\S]*?)<\/(?:\w+:)?labelLink>/g)) {
        const names = new Map([...body.matchAll(/<(?:\w+:)?loc\b[^>]*>/g)].map(([loc]) => [attribute(loc, 'label') ?? '', bare(attribute(loc, 'href') ?? '')]));
        const owners = new Map<string, string[]>();
        for (const [arc] of body.matchAll(/<(?:\w+:)?labelArc\b[^>]*>/g)) { const to = attribute(arc, 'to') ?? ''; owners.set(to, [...owners.get(to) ?? [], names.get(attribute(arc, 'from') ?? '') ?? '']); }
        for (const [, tag, text] of body.matchAll(/<(?:\w+:)?label\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?label>/g)) {
            if (!/^en/i.test(attribute(tag, 'lang') ?? 'en')) continue;
            const words = decode(text).replace(/\s*\[[a-z ]+\]$/i, '');
            for (const name of owners.get(attribute(tag, 'label') ?? '') ?? []) if (words) found.set(name, (found.get(name) ?? new Map()).set((attribute(tag, 'role') ?? '').split('/').pop() ?? '', words));
        }
    }
    return found;
};
/** "CurrentTaxLiabilities" as "Current tax liabilities", for lines without a label */
export const readable = (name: string) => name.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').replace(/ ([A-Z])(?=[a-z])/g, (_, c) => ` ${c.toLowerCase()}`);

/** Some reports in thousands forget to say so. Then the profit is a thousand times too small for the earnings per share. */
const fixScale = ({ numbers, before, lines }: Pick<Statements, 'numbers' | 'before' | 'lines'>, shares: number) => {
    const [eps, profit] = [numbers.get('BasicEarningsLossPerShare') ?? numbers.get('BasicAndDilutedEarningsLossPerShare'), numbers.get('ProfitLoss')];
    const ratio = eps && profit ? (eps * shares) / profit : 1;
    if (ratio < 600 || ratio > 1700 || Math.abs(eps!) > 5000) return;
    const money = (name: string) => !/PerShare$/.test(name);
    for (const all of [numbers, before]) for (const [name, v] of all) if (money(name)) all.set(name, v * 1000);
    for (const l of lines) if (money(l.name)) l.values = l.values.map(v => v && v * 1000) as Line['values'];
};

/** Reads the statements of a whole company, or null when there are none for that year */
export const readStatements = ({ pages, links }: ReportText, year: number, shares: number): Statements | null => {
    const found = new Map([[year, new Map<string, number>()], [year - 1, new Map<string, number>()]]);
    const currencies = new Map<string, number>();
    for (const page of pages) {
        const years = yearsIn(page);
        const units = new Map([...page.matchAll(/<(?:\w+:)?unit\b[^>]*?\bid="([^"]+)"[^>]*>([\s\S]*?)<\/(?:\w+:)?unit>/g)].map(([, id, body]) => [id, /divide/i.test(body) ? 'share' : body.match(/iso4217:(\w{3})/i)?.[1].toUpperCase() ?? '']));
        // one marked number can stand inside another with the same digits
        for (const m of page.matchAll(/<ix:nonFraction\b([^>]*[^>/])>/g)) {
            const numbers = found.get(years.get(attribute(m[1], 'contextRef') ?? '') ?? 0);
            const name = bare(attribute(m[1], 'name') ?? '');
            if (!numbers || !name || numbers.has(name)) continue;
            const from = m.index + m[0].length;
            const value = parseMarked(page.slice(from, page.indexOf('</ix:nonFraction>', from)), m[1]);
            if (value === null) continue;
            numbers.set(name, value);
            const unit = units.get(attribute(m[1], 'unitRef') ?? '');
            if (unit && unit !== 'share') currencies.set(unit, (currencies.get(unit) ?? 0) + 1);
        }
    }
    const [numbers, before] = [found.get(year)!, found.get(year - 1)!];
    if (!numbers.has('Assets') && !numbers.has('EquityAndLiabilities') && !numbers.has('ProfitLoss')) return null;
    const names = labelsIn(links);
    const labelOf = (name: string, role?: string) => {
        const own = names.get(name);
        return own?.get((role ?? '').split('/').pop() ?? '') ?? own?.get('label') ?? own?.values().next().value ?? readable(name);
    };
    const lines: Line[] = [];
    for (const { part, name, depth, role } of orderIn(links)) {
        // the cash at the start of the year is the one at the end of the year before
        if (/periodStart/i.test(role ?? '')) continue;
        // what the company itself prints with the opposite sign, such as costs
        const shown = (v: number | undefined) => (v === undefined ? null : v && /negated/i.test(role ?? '') ? -v : v);
        const values: Line['values'] = [shown(numbers.get(name)), shown(before.get(name))];
        if (values[0] === null && values[1] === null) continue;
        const last = lines.at(-1);
        if (last && last.part === part && last.name === name) continue;
        lines.push({ part, name, label: labelOf(name, role), depth, values });
    }
    fixScale({ numbers, before, lines }, shares);
    const said = [...currencies].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'EUR';
    const currency = said === 'HRK' && year >= 2023 ? 'EUR' : said; // the kuna ended with 2022, a few reports still name it
    return { year, currency, numbers, before, lines, labels: new Map([...numbers.keys()].map(n => [n, labelOf(n)])) };
};
