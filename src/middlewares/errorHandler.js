const { ZodError } = require('zod');
const { logError } = require('../config/logger');

module.exports = (err, req, res, next) => {
  if (err instanceof ZodError) {
    const message = err.issues.map((i) => `${i.path.join('.') || 'data'}: ${i.message}`).join(', ');
    return res.status(400).json({ message });
  }
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });
  if (err.code === 'P0001') return res.status(409).json({ message: err.message }); // aturan dari trigger
  if (err.code === '23505') return res.status(409).json({ message: 'Data sudah ada' });
  if (err.code === '23503') return res.status(400).json({ message: 'Data rujukan tidak ditemukan' });

  logError(req, err);
  console.error(err);
  res.status(500).json({ message: 'Terjadi kesalahan server' });
};
