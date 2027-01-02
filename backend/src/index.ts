import app from './app';
import { DB_NAME, DB_SERVER } from './config/db';
import { initDatabase } from './services/initDatabase';
import { syncLogos } from './services/logoService';
import { syncNews } from './services/news';
import { syncReported } from './services/syncReported';
import { syncPrices } from './services/syncPrices';

const PORT = Number(process.env.PORT) || 3001;
const HOST = '127.0.0.1'; // only reachable from this PC
const SYNC_INTERVAL_MS = 60 * 60 * 1000;

const sync = () => syncPrices().catch(err => console.error('Price download failed:', err)).then(() => Promise.all([syncNews(), syncReported()]));

const main = async () => {
    try {
        await initDatabase();
    } catch (err) {
        console.error(`Could not prepare the PostgreSQL database "${DB_NAME}" at ${DB_SERVER.host}:${DB_SERVER.port}.`);
        console.error('Is PostgreSQL running? If it needs a login, set DB_USER and DB_PASSWORD in backend/.env (see backend/.env.example).');
        console.error(err);
        process.exit(1);
    }

    app.listen(PORT, HOST, (err?: Error) => {
        if (err) {
            console.error(`Could not start on port ${PORT}:`, err.message);
            process.exit(1);
        }
        console.log(`Server listening on http://${HOST}:${PORT}`);
        sync();
        syncLogos();
        setInterval(sync, SYNC_INTERVAL_MS);
    });
};

main();
