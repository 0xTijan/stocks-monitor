// The main numbers of a company, the same ones for all of them, out of its published statements
import { Numbers, readable, Statements } from './statements';

/** Banks and insurers have other statements: their debt is the money of their customers */
export type Kind = 'company' | 'bank' | 'insurer';
export const MAIN = [
    'revenue', 'operating_profit', 'depreciation', 'profit_before_tax', 'profit', 'owners_profit',
    'assets', 'current_assets', 'cash', 'equity', 'owners_equity', 'liabilities', 'current_liabilities', 'debt', 'leases',
    'operating_cash', 'investments', 'dividends_paid',
] as const;
export type Main = typeof MAIN[number];
/** Of one year, in the currency of the report. Missing when the report doesn't have it. */
export type MainNumbers = Partial<Record<Main, number>>;

export const kindOf = (numbers: Numbers): Kind => {
    const names = [...numbers.keys()].filter(n => !/^Adjustments|IncreaseDecrease/.test(n)).join(' ');
    if (/InsuranceRevenue|NetEarnedPremium|InsuranceContractsIssuedThatAreLiabilities|LiabilitiesUnderInsuranceContracts/.test(names)) return 'insurer';
    return /LoansAndAdvancesToCustomers|DepositsFromCustomers/.test(names) && /FeeAndCommission/.test(names) ? 'bank' : 'company';
};

const FIRST: Partial<Record<Main, string[]>> = {
    operating_profit: ['ProfitLossFromOperatingActivities'],
    profit_before_tax: ['ProfitLossBeforeTax', 'ProfitOrLossBeforeTaxFromContinuingOperations'],
    profit: ['ProfitLoss'],
    owners_profit: ['ProfitLossAttributableToOwnersOfParent'],
    assets: ['Assets', 'EquityAndLiabilities'],
    current_assets: ['CurrentAssets', 'CurrentAssetsOtherThanAssetsOrDisposalGroupsClassifiedAsHeldForSaleOrAsHeldForDistributionToOwners'],
    cash: ['CashAndCashEquivalents', 'CashAndBankBalancesAtCentralBanks'],
    equity: ['Equity'],
    owners_equity: ['EquityAttributableToOwnersOfParent'],
    liabilities: ['Liabilities'],
    current_liabilities: ['CurrentLiabilities'],
    operating_cash: ['CashFlowsFromUsedInOperatingActivities', 'CashFlowsFromUsedInOperatingActivitiesContinuingOperations', 'CashFlowsFromUsedInOperations'],
};
const REVENUE: Record<Kind, string[]> = {
    company: ['Revenue', 'RevenueFromContractsWithCustomers', 'RevenueFromSaleOfGoods', 'RevenueFromRenderingOfServices'],
    insurer: ['InsuranceRevenue', 'NetEarnedPremium', 'Revenue'],
    bank: ['Revenue'],
};

/** Money that was borrowed and costs interest. Names differ between companies, so the English label counts too. */
const DEBT = /borrowing|(?:bonds?|debentures?) (?:issued|payable)|loans? (?:received|payable|liabilit)|liabilities for loans|mezzanine|subordinated liab|financial liabilities/i;
/** The same said so vaguely that it is only a debt when it stands below the equity; above it, it is money lent to others */
const VAGUE = /\bbonds?\b|debenture|\bloans?\b/i;
const NO_DEBT = /nonfinancial|lease|receivables|granted|given|advances to|derivative|held for trading|fair value through profit|classified as held for sale|assets/i;
const isLease = (words: string) => /lease liabilit/i.test(words);
const CAPEX = /^Purchase(?:Of|s).*(?:PropertyPlant|Equipment|Intangible|InvestmentProperty)/;
const DIVIDENDS = /^DividendsPaid|^PaymentsOfDividends/;
const DEPRECIATION = ['DepreciationAndAmortisationExpense', 'DepreciationAmortisationAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss',
    'AdjustmentsForDepreciationAndAmortisationExpense', 'AdjustmentsForDepreciationAndAmortisationExpenseAndImpairmentLossReversalOfImpairmentLossRecognisedInProfitOrLoss'];
const total = (lines: { value: number }[]) => (lines.length > 0 ? lines.reduce((sum, l) => sum + Math.abs(l.value), 0) : undefined);

export const mainNumbers = ({ numbers, lines }: Pick<Statements, 'numbers' | 'lines'>, kind: Kind): MainNumbers => {
    const first = (names: string[]) => names.map(n => numbers.get(n)).find(v => v !== undefined);
    const main: MainNumbers = {};
    const set = (key: Main, value: number | undefined) => { if (value !== undefined) main[key] = value; };
    for (const [key, names] of Object.entries(FIRST)) set(key as Main, first(names));

    // every line once, also when a statement repeats it
    const all = [...new Map(lines.map(l => [`${l.part} ${l.name}`, { ...l, value: l.values[0] ?? 0, words: `${readable(l.name)} ${l.label}` }])).values()];
    const balance = all.filter(l => l.part === 'balance');
    const cash = all.filter(l => l.part === 'cash');

    if (kind === 'bank') {
        const [interest, fees] = [first(['InterestRevenueExpense']), first(['FeeAndCommissionIncomeExpense'])];
        if (interest !== undefined && fees !== undefined) main.revenue = interest + fees;
    } else set('revenue', first(REVENUE[kind]));
    const both = (names: string[]) => total(names.flatMap(n => numbers.get(n) ?? []).map(value => ({ value })));
    const spent = first(DEPRECIATION) ?? both(['DepreciationExpense', 'AmortisationExpense'])
        ?? both(['AdjustmentsForDepreciationExpense', 'AdjustmentsForAmortisationExpense']);
    if (spent !== undefined) main.depreciation = Math.abs(spent);
    if (kind === 'company' && balance.length > 0) {
        // new loans without a line for them: the report says too little to call the company free of debt
        const borrowed = Math.abs(numbers.get('ProceedsFromBorrowingsClassifiedAsFinancingActivities') ?? 0) > (main.assets ?? 0) * 0.01;
        set('debt', total(debtLines(balance)) ?? (borrowed ? undefined : 0));
        set('leases', total(balance.filter(l => isLease(l.words)))); // many count them with other liabilities, so none is not zero
    }
    set('investments', total(cash.filter(l => CAPEX.test(l.name))));
    if (cash.length > 0) main.dividends_paid = total(cash.filter(l => DIVIDENDS.test(l.name))) ?? 0;

    // what follows from the others, when a report leaves it out
    if (kind !== 'bank') set('operating_profit', main.operating_profit ?? all.find(l => l.part === 'income' && /\bebit\b|operating profit|profit from operations/i.test(l.words) && !/before (?:deprec|amort|interest, tax)/i.test(l.words))?.value);
    if (main.liabilities === undefined && main.assets !== undefined && main.equity !== undefined) main.liabilities = main.assets - main.equity;
    const others = (names: string[]) => names.reduce((sum, n) => sum + (numbers.get(n) ?? 0), 0);
    if (main.owners_profit === undefined && main.profit !== undefined) main.owners_profit = main.profit - others(['ProfitLossAttributableToNoncontrollingInterests']);
    if (main.owners_equity === undefined && main.equity !== undefined) main.owners_equity = main.equity - others(['NoncontrollingInterests']);
    return main;
};
export const debtLines = <T extends { name: string; words: string; value: number }>(balance: T[]) => {
    const equity = balance.findIndex(l => /^Equity/.test(l.name));
    const found = balance.filter((l, i) => !NO_DEBT.test(l.words) && (DEBT.test(l.words) || (VAGUE.test(l.words) && equity >= 0 && i > equity)));
    // a sum of the loans and leases that stand there one by one must not count twice
    return found.filter(sum => {
        const time = sum.name.match(/^(Noncurrent|Current)FinancialLiabilities$/)?.[1];
        const isSame = (name: string) => /^(Other)?(Noncurrent|Long-?term)/i.test(name) === (time === 'Noncurrent');
        const parts = time ? [...new Set([...found, ...balance.filter(l => isLease(l.words))])].filter(l => l !== sum && isSame(l.name)) : [];
        return !parts.length || Math.abs(parts.reduce((all, l) => all + l.value, 0) - sum.value) > Math.abs(sum.value) * 0.02;
    });
};
