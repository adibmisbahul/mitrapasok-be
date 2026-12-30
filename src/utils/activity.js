// t = db atau transaksi
module.exports = (t, pelaku, userId, aksi, detail = null) =>
  t.none('INSERT INTO activity_logs (pelaku, user_id, aksi, detail) VALUES ($1, $2, $3, $4::jsonb)', [
    pelaku,
    userId,
    aksi,
    detail && JSON.stringify(detail),
  ]);
