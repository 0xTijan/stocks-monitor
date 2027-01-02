// Finds which companies a text is about. Slovenian and Croatian names change their endings ("Krka, Krke, Krki"), and some
// are also a river, a mountain or an ordinary word. Those only count when the text has a word that fits the company.
type Rule = {
    /** Names that can only mean this company */
    sure?: string;
    /** Names with another meaning */
    maybe?: string;
    /** What must be somewhere in the text for `maybe`, in addition to or instead of BUSINESS */
    hint?: RegExp;
    /** With `maybe`, only `hint` counts */
    onlyHint?: boolean;
    /** Cut out of the text first */
    not?: string;
};

/** Any ending of a word */
const E = '\\p{L}{0,4}';
/** d. d. */
const DD = ',? ?d\\. ?d\\.';
const BUSINESS = /delnic|delničar|dionic|dioničar|\bshares?\b|dobič|\bdobit|profit|prihod|revenue|poslovan|nadzorn|skupščin|skupštin|dividend|prevzem|preuzim|akvizici|borz|burz|podjetj|tvrtk|kompanij|\bcompany\b|\bd\. ?d\./i;
const CLUBS = '(?:KK|RK|NK|OK|KD|MRK|ŽRK|HK|MNK|[Kk]lub\\p{L}*|[Kk]ošarkar\\p{L}*|[Rr]okomet\\p{L}*)';

const RULES: Record<string, Rule> = {
    // Ljubljana
    CICG: { sure: `Cinkarn${E} Celje|Cinkarn(?:a|e|i|o)` },
    EQNX: { maybe: 'Equinox', hint: /nepremičnin|ljubljansk\p{L}* borz/iu, onlyHint: true },
    KRKG: { maybe: 'Krk(?:a|e|i|o)|Krkin\\p{L}*', hint: /zdravil|farmac|lijek|pharma|medicine|novomešk|Colarič/i, not: `${CLUBS} Krk\\p{L}+|(?:[Rr]ek|[Rr]ijek|[Dd]olin|[Pp]ark|[Ss]lap|[Ii]zvir)\\p{L}* Krk\\p{L}+` },
    LKPG: { sure: 'Luk(?:a|e|i|o) Koper|Port of Koper' },
    NLBR: { sure: `NLB(?:-\\p{L}+)?|Nov${E} Ljubljansk${E} bank${E}`, not: 'Lig\\p{L}+ NLB|NLB (?:[Ll]ig|[Mm]araton|[Šš]portn)\\p{L}*' },
    PETG: { sure: `Petrol${DD}|Petrol(?:a|u|om|ov\\p{L}*)|(?:[Dd]ružb|[Ss]kupin|[Tt]rgov|[Gg]rup)\\p{L}* Petrol`, maybe: 'Petrol', hint: /bencin|goriv|naft|energet|elektri|sončn|polniln|črpalk/i, not: '(?:Petrol )?Olimpij\\p{L}* ?(?:Petrol)?' },
    POSR: { sure: `Pozavarovalnic${E} Sava|Zavarovalnic${E} Sava|Sav(?:a|e|i|o) Re|Skupin${E} Sava Re` },
    SALR: { sure: `Salus${DD}|(?:[Dd]ružb|[Ss]kupin|[Vv]eletrgov)\\p{L}* Salus`, maybe: 'Salus(?:a|u|om)?', hint: /zdravil|farmac|lekarn|veledrog/i },
    TLSG: { sure: `Telekom(?:a|u|om)? Slovenije` },
    UKIG: { sure: `Unior(?:ja|ju|jem|jev${E})?` },
    VZZR: { maybe: `Vzajemn(?:a|e|i|o)`, hint: /zavaroval/i, onlyHint: true },
    ZVTG: { sure: `Zavarovalnic${E} Triglav|Skupin${E} Triglav|Triglav Sklad${E}`, maybe: 'Triglav(?:a|u|om)?', hint: /zavaroval|osiguranj|insur/i, onlyHint: true },
    // Zagreb
    ADPL: { sure: `AD Plastik${E}` },
    ADRS2: { sure: `Adris(?: [Gg]rup${E})?|Adris(?:a|u|om|ov${E})` },
    ARNT: { sure: 'Aren(?:a|e|i|u) Hospitality(?: Group)?' },
    ATGR: { sure: `Atlantic [Gg]rup${E}` },
    AUHR: { sure: `Auto Hrvatsk${E}` },
    BSQR: { sure: `Bosqar${E}` },
    DDJH: { sure: `Đur(?:o|e|i|u|om) Đaković${E} [Gg]rup${E}`, maybe: `Đur(?:o|e|i|u|om) Đaković${E}` },
    DLKV: { sure: `Dalekovod${E}${DD}`, maybe: `Dalekovod(?:a|u|om|ov${E})?` },
    ERNT: { sure: `Ericsson${E} Nikol(?:a|e|i|u|om) Tesl${E}` },
    GRNL: { sure: `Granoli${E}` },
    HPB: { sure: `HPB(?:-\\p{L}+)?|Hrvatsk${E} poštansk${E} bank${E}` },
    HT: { sure: `HT(?:-\\p{L}+)?|Hrvatsk${E} [Tt]elekom${E}` },
    IG: { sure: `I(?:ng|NG)-[Gg](?:rad|RAD)${E}|ING-GRAD` },
    IGH: { sure: `IGH(?:-\\p{L}+)?|Institut${E} IGH` },
    IKBA: { sure: `Istarsk${E} kreditn${E} bank${E}|IKB(?:-\\p{L}+)?(?: Umag)?` },
    INGR: { sure: `Ingra${DD}|INGRA`, maybe: 'Ingr(?:a|e|i|u|om)' },
    JDGT: { sure: `Jadroagent${E}` },
    JDPL: { sure: `Jadroplov${E}` },
    KODT: { sure: `Končar${E} ?(?:-|–)? ?(?:D&ST|D & ST|Distributivn${E} i specijaln${E} transformator${E})` },
    KOEI: { sure: `Končar${DD}|[Gg]rup${E} Končar|Končar(?:ov${E})? [Gg]rup${E}`, maybe: `Končar(?:a|u|om|ev${E}|ov${E})?`, hint: /transformator|elektro|energet|tramvaj|vlakov/i,
        not: `Končar${E} ?(?:-|–)? ?(?:D&ST|D & ST|Distributivn${E})|Rad(?:e|a|i) Končar${E}` },
    KRAS: { sure: `Kraš${DD}|Kraš Expres${E}`, maybe: `Kraš(?:a|u|em|ev${E})?`, hint: /čokolad|konditor|slastic|Bajadera/i, not: `Josip${E} Kraš${E}` },
    KTJV: { sure: `Kutjevo${DD}`, maybe: 'Kutjev(?:o|a|u|om)' },
    LKPC: { sure: 'Lu(?:ka|ke|ci|ku|kom) Ploče' },
    LKRI: { sure: 'Lu(?:ka|ke|ci|ku|kom) Rijeka' },
    MDKA: { sure: `Medika${DD}`, maybe: 'Medik(?:a|e|i|u|om)', hint: /veledrog|lijekov|farmac|ljekarn/i, onlyHint: true },
    MONP: { sure: `Mon Perin${E}` },
    PLAG: { sure: 'Plav(?:a|e|oj|u|om) [Ll]agun(?:a|e|i|u|om)' },
    PODR: { sure: 'Podravk(?:a|e|i|u|o|om)|Podravkin\\p{L}*' },
    RIVP: { sure: `Valamar${E}(?: Rivier${E})?` },
    SPAN: { sure: `Span${DD}`, maybe: 'Span(?:a|u|om|ov\\p{L}*)?', hint: /kiberneti|informati|\bIT\b|softver|cyber/ },
    ULPL: { sure: `Alph(?:a|e|i|u|om) Adriatic|Uljanik Plovidb${E}` },
    VLEN: { sure: `Viktor${E} Lenac${E}|Viktor${E} Lenc${E}` },
    ZABA: { sure: `Zagrebačk(?:a|e|oj|u|om) bank(?:a|e|i|u|om)|Zab(?:a|e|i|u|om)` },
    // the others forms are in every report about the prices of the day: "na Zagrebačkoj burzi"
    ZB: { sure: `Zagrebačk(?:a|e) burz(?:a|e)${DD}`, maybe: 'Zagrebačka burza', hint: /preuz|dionic\p{L}* ZSE|akvizici|prihod|dobit/iu, onlyHint: true },
};

const whole = (names: string) => new RegExp(`(?<![\\p{L}\\d])(?:${names})(?![\\p{L}\\d])`, 'u');
const cut = (names: string) => new RegExp(whole(names).source, 'gu');
/** A company that came later and has no rule is looked for by its exact name */
const byName = (name: string): Rule => ({ sure: name.replace(/,? ?d\. ?d\..*$/i, '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') });

export interface Named { isin: string; symbol: string; name: string }
export const companyFinder = (companies: Named[]) => {
    const all = companies.map(({ isin, symbol, name }) => {
        const rule = RULES[symbol] ?? byName(name);
        return { isin, ...rule, sure: rule.sure && whole(rule.sure), maybe: rule.maybe && whole(rule.maybe), not: rule.not && cut(rule.not) };
    });
    return (text: string) => all.filter(({ sure, maybe, hint, onlyHint, not }) => {
        const rest = not ? text.replace(not, ' ') : text;
        return (sure && sure.test(rest)) || (maybe && maybe.test(rest) && (hint?.test(rest) || (!onlyHint && BUSINESS.test(rest))));
    }).map(c => c.isin);
};
