// Kode error PostgreSQL -> status HTTP. P0001 = RAISE EXCEPTION dari trigger
const PG = { 23505: 409, 23503: 409, 23502: 400, 23514: 400, '22P02': 400, '22007': 400, P0001: 409 };

module.exports = (err, req, res, next) => {
  const status = err.status || PG[err.code] || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? 'Terjadi kesalahan server' : err.message });
};
