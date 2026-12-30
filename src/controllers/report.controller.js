const db = require('../config/db');
const { z } = require('../utils/validate');

const getJournals = async (req, res) => {
  const { status } = z.object({ status: z.enum(['draf', 'diposting', 'ditolak']).optional() }).parse(req.query);
  res.json(await db.any(
    `SELECT j.id, j.nomor, j.tanggal::text AS tanggal, j.keterangan, j.jenis, j.status,
            json_agg(json_build_object('kode', a.kode, 'akun', a.nama, 'debit', d.debit, 'kredit', d.kredit)
                     ORDER BY d.debit DESC) AS detail
       FROM journals j
       JOIN journal_details d ON d.journal_id = j.id
       JOIN accounts a ON a.id = d.account_id
      WHERE $1 IS NULL OR j.status = $1
      GROUP BY j.id
      ORDER BY j.tanggal DESC, j.nomor DESC`,
    [status || null]
  ));
};

const getLogs = async (req, res) => {
  const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) }).parse(req.query);
  res.json(await db.any('SELECT id, waktu, pelaku, aksi, detail FROM activity_logs ORDER BY waktu DESC LIMIT $1', [limit]));
};

module.exports = { getJournals, getLogs };
