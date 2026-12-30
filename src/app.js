const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const db = require('./config/db');
const { accessFile, consoleLog } = require('./config/logger');

const app = express();

app.use(accessFile);
app.use(consoleLog);
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

app.get('/health', async (req, res) => {
  await db.one('SELECT 1 AS ok');
  res.json({ status: 'ok', database: 'tersambung' });
});

app.use('/api', require('./routes'));
app.use((req, res) => res.status(404).json({ message: 'Endpoint tidak ditemukan' }));
app.use(require('./middlewares/errorHandler'));

module.exports = app;
