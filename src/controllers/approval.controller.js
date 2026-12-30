const db = require('../config/db');
const HttpError = require('../utils/httpError');
const log = require('../utils/activity');
const poService = require('../services/po.service');
const { getCash } = require('../services/cash.service');
const { z, id } = require('../utils/validate');

const getApprovals = async (req, res) =>
  res.json(await db.any(`
    SELECT a.id, CASE WHEN a.po_id IS NOT NULL THEN 'po' ELSE 'jurnal' END AS tipe,
           COALESCE(a.po_id, a.journal_id) AS "refId", COALESCE(p.nomor, j.nomor) AS nomor,
           COALESCE(v.total, (SELECT SUM(debit) FROM journal_details WHERE journal_id = j.id), 0)::BIGINT AS total,
           s.nama AS pemasok, COALESCE(p.alasan, j.keterangan) AS keterangan
      FROM approvals a
      LEFT JOIN purchase_orders p ON p.id = a.po_id
      LEFT JOIN suppliers s ON s.id = p.supplier_id
      LEFT JOIN v_total_po v ON v.id = p.id
      LEFT JOIN journals j ON j.id = a.journal_id
     WHERE a.status = 'menunggu'
     ORDER BY nomor
  `));

const lockPending = async (t, approvalId) => {
  const approval = await t.oneOrNone('SELECT * FROM approvals WHERE id = $1 FOR UPDATE', [approvalId]);
  if (!approval) throw new HttpError(404, 'Persetujuan tidak ditemukan');
  if (approval.status !== 'menunggu') throw new HttpError(409, 'Sudah diputuskan');
  return approval;
};

const decide = (t, approvalId, status, userId, catatan = null) =>
  t.none(
    'UPDATE approvals SET status = $2, diputus_oleh = $3, diputus_pada = now(), catatan = $4 WHERE id = $1',
    [approvalId, status, userId, catatan]
  );

const approve = async (req, res) => {
  const approvalId = id(req);
  const result = await db.tx(async (t) => {
    const a = await lockPending(t, approvalId);

    if (a.journal_id) {
      await decide(t, a.id, 'disetujui', req.user.id);
      const j = await t.one("UPDATE journals SET status = 'diposting' WHERE id = $1 RETURNING nomor", [a.journal_id]);
      await log(t, 'pengguna', req.user.id, `Menyetujui dan memposting ${j.nomor}`);
      return { tipe: 'jurnal', nomor: j.nomor, status: 'diposting' };
    }

    await t.one("SELECT pg_advisory_xact_lock(hashtext('kas'))");
    const po = await t.one(
      `SELECT p.id, p.nomor, p.metode_bayar, v.total FROM purchase_orders p
         JOIN v_total_po v ON v.id = p.id WHERE p.id = $1`, [a.po_id]
    );
    if (po.metode_bayar === 'tunai') {
      const { tersedia } = await getCash(t);
      if (po.total > tersedia) throw new HttpError(409, 'Kas tidak cukup untuk PO ini');
    }
    await decide(t, a.id, 'disetujui', req.user.id);
    await t.none("UPDATE purchase_orders SET status = 'disetujui' WHERE id = $1", [po.id]);
    await log(t, 'pengguna', req.user.id, `Menyetujui ${po.nomor}`);
    return { tipe: 'po', poId: po.id, nomor: po.nomor, status: 'disetujui' };
  });

  // Kirim setelah transaksi selesai. Jika gagal, PO tetap disetujui
  if (result.tipe === 'po') {
    try {
      result.status = (await poService.send(result.poId, req.user.id)).status;
    } catch (err) {
      result.peringatan = err.message;
    }
  }
  res.json(result);
};

const reject = async (req, res) => {
  const approvalId = id(req);
  const { catatan } = z.object({ catatan: z.string().trim().min(1, 'Wajib diisi').max(500) }).parse(req.body);
  const result = await db.tx(async (t) => {
    const a = await lockPending(t, approvalId);
    await decide(t, a.id, 'ditolak', req.user.id, catatan);
    const table = a.po_id ? 'purchase_orders' : 'journals';
    const row = await t.one("UPDATE $1:name SET status = 'ditolak' WHERE id = $2 RETURNING *", [table, a.po_id || a.journal_id]);
    if (row.task_id) await t.none("UPDATE agent_tasks SET status = 'selesai' WHERE id = $1", [row.task_id]);
    await log(t, 'pengguna', req.user.id, `Menolak ${row.nomor}`, { catatan });
    return { nomor: row.nomor, status: 'ditolak' };
  });
  res.json(result);
};

module.exports = { getApprovals, approve, reject };
