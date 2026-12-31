const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as YYYY-MM-DD */
export const toIsoDate = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const isWeekday = (d: Date) => d.getDay() !== 0 && d.getDay() !== 6;

// Hours during which prices can still change, in the PC's local time.
// All tracked exchanges are in CET and close before 18:00.
const OPEN_HOUR = 9;
const CLOSE_HOUR = 18;
const REFRESH_WHILE_OPEN_MS = 60 * 60 * 1000;

/** Most recent moment at which a trading day was finished. */
export const lastClose = (now: Date) => {
    const close = new Date(now);
    close.setHours(CLOSE_HOUR, 0, 0, 0);
    while (close > now || !isWeekday(close)) close.setDate(close.getDate() - 1);
    return close;
};

/** Could the exchanges have new prices since we last checked? */
export const needsCheck = (checkedAt: number, now: Date) => {
    if (checkedAt < lastClose(now).getTime()) return true;
    const isOpen = isWeekday(now) && now.getHours() >= OPEN_HOUR && now.getHours() < CLOSE_HOUR;
    return isOpen && now.getTime() - checkedAt >= REFRESH_WHILE_OPEN_MS;
};
