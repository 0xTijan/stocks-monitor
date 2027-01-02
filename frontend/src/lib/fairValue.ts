// What a share is worth today if its earnings grow as the user thinks. Dividends are left out.
export interface Guess { eps: number; /** In percent a year */ growth: number; years: number; /** P/E in the last year */ pe: number; /** In percent a year */ wanted: number }

export const futureEps = ({ eps, growth, years }: Guess) => eps * (1 + growth / 100) ** years;
export const futurePrice = (g: Guess) => futureEps(g) * g.pe;
export const fairValue = (g: Guess) => futurePrice(g) / (1 + g.wanted / 100) ** g.years;
/** The growth that makes the price of today the fair one, in percent a year */
export const expectedGrowth = (g: Guess, price: number) => ((price / (g.eps * g.pe)) ** (1 / g.years) * (1 + g.wanted / 100) - 1) * 100;
/** What a buyer of today would get, in percent a year */
export const expectedReturn = (g: Guess, price: number) => ((futurePrice(g) / price) ** (1 / g.years) - 1) * 100;
