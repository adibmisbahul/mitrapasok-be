const HttpError = require('../utils/httpError');
const { nextNumber } = require('./po.service');

const createReceiptJournal = async (t, po) => {
  const { total } = await t.one('SELECT total FROM v_total_po WHERE id = $1', [po.id]);
  const nomor = await nextNumber(t, 'journals', 'JU');
  const journal = await t.one(
    `INSERT INTO journals (nomor, tanggal, keterangan, jenis, po_id)
     VALUES ($1, (now() AT TIME ZONE 'Asia/Jakarta')::date, $2, 'penerimaan', $3)
     RETURNING id, nomor, status`,
    [nomor, `Penerimaan barang ${po.nomor}`, po.id]
  );
  const kredit = po.metode_bayar === 'tunai' ? '1101' : '2101';
  for (const [kode, d, k] of [['1201', total, 0], [kredit, 0, total]]) {
    const account = await t.oneOrNone('SELECT id FROM accounts WHERE kode = $1', [kode]);
    if (!account) throw new HttpError(409, `Akun ${kode} belum ada, jalankan sql/akun.sql`);
    await t.none(
      'INSERT INTO journal_details (journal_id, account_id, debit, kredit) VALUES ($1, $2, $3, $4)',
      [journal.id, account.id, d, k]
    );
  }
  await t.none('INSERT INTO approvals (journal_id) VALUES ($1)', [journal.id]);
  return { ...journal, total };
};

module.exports = { createReceiptJournal };
