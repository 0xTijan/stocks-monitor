import express from 'express';
import routes from './routes';
import bodyParser from 'body-parser';

const app = express();

// No CORS headers on purpose: the website reaches this API through its own address,
// and other websites should not be able to read or change local data.
app.use(bodyParser.json({ limit: '2mb' }));
app.use('/', routes);

export default app;
