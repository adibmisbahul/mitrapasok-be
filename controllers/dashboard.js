const { db } = require("../config/db");

const AWAL_BULAN = "date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta'";

const getDashboard = async (req, res) => {
  const data = await db.task(async (t) => {
    const ringkasan = await t.one(`
      SELECT
        (SELECT saldo FROM v_saldo_akun WHERE kode = '1101') AS "saldoKas",
        (SELECT saldo FROM v_saldo_akun WHERE kode = '2101') AS "utang",
        (SELECT COALESCE(SUM(v.total), 0)::BIGINT
           FROM v_total_po v JOIN purchase_orders p ON p.id = v.id
          WHERE p.status = 'diterima' AND p.dibuat_pada >= ${AWAL_BULAN}) AS "pembelianBulanIni",
        (SELECT COUNT(*) FROM approvals WHERE status = 'menunggu') AS "jumlahMenunggu"
    `);

    const menunggu = await t.any(`
      SELECT a.id,
             CASE WHEN a.po_id IS NOT NULL THEN 'po' ELSE 'jurnal' END AS tipe,
             COALESCE(p.nomor, j.nomor) AS nomor,
             COALESCE(v.total,
               (SELECT SUM(debit) FROM journal_details WHERE journal_id = j.id), 0)::BIGINT AS total
        FROM approvals a
        LEFT JOIN purchase_orders p ON p.id = a.po_id
        LEFT JOIN v_total_po v ON v.id = p.id
        LEFT JOIN journals j ON j.id = a.journal_id
       WHERE a.status = 'menunggu'
       ORDER BY COALESCE(p.dibuat_pada, j.tanggal::timestamptz)
       LIMIT 5
    `);

    const poTerbaru = await t.any(`
      SELECT p.id, p.nomor, s.nama AS pemasok, v.total, p.status
        FROM purchase_orders p
        JOIN suppliers s ON s.id = p.supplier_id
        JOIN v_total_po v ON v.id = p.id
       ORDER BY p.dibuat_pada DESC
       LIMIT 5
    `);

    const stokMenipis = await t.any(`
      SELECT product_id AS id, nama, satuan, stok, stok_minimum AS "stokMinimum"
        FROM v_stok
       WHERE menipis AND stok_minimum > 0
       ORDER BY nama
    `);

    const aktivitas = await t.any(`
      SELECT id, waktu, pelaku, aksi
        FROM activity_logs
       ORDER BY waktu DESC
       LIMIT 5
    `);

    return { ...ringkasan, menunggu, poTerbaru, stokMenipis, aktivitas };
  });

  res.json(data);
};

module.exports = { getDashboard };
