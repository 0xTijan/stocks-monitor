import { Request, Response } from 'express';
import { pool } from '../config/db';

export const getUserData = async (req: Request, res: Response) => {
    const { rows } = await pool.query('SELECT key, value FROM user_data');
    res.json(Object.fromEntries(rows.map(r => [r.key, r.value])));
};

export const putUserData = async (req: Request<{ key: string }>, res: Response) => {
    if (req.body?.value === undefined || req.body.value === null) {
        res.status(400).json({ error: 'value is missing' });
        return;
    }
    await pool.query(
        `INSERT INTO user_data (key, value) VALUES ($1, $2)
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [req.params.key, JSON.stringify(req.body.value)],
    );
    res.sendStatus(204);
};

export const deleteUserData = async (req: Request<{ key: string }>, res: Response) => {
    await pool.query('DELETE FROM user_data WHERE key = $1', [req.params.key]);
    res.sendStatus(204);
};
