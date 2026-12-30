require('dotenv').config();

for (const key of ['DATABASE_URL', 'JWT_SECRET', 'INTERNAL_API_KEY']) {
  if (!process.env[key]) throw new Error(`${key} wajib diisi di .env`);
}

const app = require('./app');

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API berjalan di http://localhost:${port}`));
