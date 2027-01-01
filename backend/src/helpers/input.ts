import type { NextFunction, Request, Response } from 'express';

/** A mistake in what the user typed; the message is shown on the website */
export class InvalidInput extends Error {}

export const isDate = (value: unknown): value is string =>
    typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

/** Tells the website about a mistake in what was typed */
export const explainMistakes = (err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof InvalidInput) res.status(400).json({ error: err.message });
    else next(err);
};
