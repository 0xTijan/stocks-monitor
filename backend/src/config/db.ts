import { Pool, types } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

// Return DATE columns as plain "YYYY-MM-DD". As JS Dates they would be
// converted from local time to UTC and shift back one day in Europe.
types.setTypeParser(types.builtins.DATE, value => value);
// BIGINT columns (share quantity, timestamps) fit safely in a JS number
types.setTypeParser(types.builtins.INT8, Number);

export const DB_NAME = process.env.DB_NAME || 'stocks_monitor';

// Anything left out falls back to PostgreSQL's own defaults (user = your system username)
export const DB_SERVER = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || undefined,
    password: process.env.DB_PASSWORD || undefined,
};

export const pool = new Pool({ ...DB_SERVER, database: DB_NAME });

// Without a listener, a dropped idle connection would crash the server
pool.on('error', err => console.warn('Database connection lost:', err.message));
