import type { PoolClient } from 'pg';
import { pool } from '../config/db';

/** Does everything in `work` or, after a mistake, nothing of it */
export const inTransaction = async (work: (client: PoolClient) => Promise<void>) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await work(client);
        await client.query('COMMIT');
    } catch (err) {
        await client.query('ROLLBACK');
        throw err;
    } finally {
        client.release();
    }
};
