const HttpError = require('../utils/httpError');
const log = require('../utils/activity');
const db = require('../config/db');

// Harga selalu diambil dari database, bukan dari request
const insertItems = async (t, poId, supplierId, items) => {
  for (const item of items) {
    const sp = await t.oneOrNone(
      'SELECT harga, stok FROM supplier_products WHERE supplier_id = $1 AND product_id = $2',
      [supplierId, item.productId]
    );
    if (!sp) throw new HttpError(400, 'Pemasok tidak menjual produk tersebut');
    if (item.qty > sp.stok) throw new HttpError(400, `Stok pemasok hanya ${sp.stok}`);
    await t.none('INSERT INTO po_items (po_id, product_id, qty, harga) VALUES ($1, $2, $3, $4)', [
      poId, item.productId, item.qty, sp.harga,
    ]);
  }
};

const nextNumber = async (t, table, prefix) => {
  await t.one('SELECT pg_advisory_xact_lock(hashtext($1))', [prefix]); // cegah nomor kembar
  const { n } = await t.one(
    `SELECT COALESCE(MAX(substring(nomor FROM '[0-9]+$')::INT), 0) + 1 AS n FROM $1:name`, [table]
  );
  return `${prefix}-${String(n).padStart(3, '0')}`;
};

const createDraft = async (t, { taskId = null, supplierId, metodeBayar, alasan = null, items }) => {
  const nomor = await nextNumber(t, 'purchase_orders', 'PO');
  const po = await t.one(
    `INSERT INTO purchase_orders (nomor, task_id, supplier_id, metode_bayar, alasan)
     VALUES ($1, $2, $3, $4, $5) RETURNING id, nomor, status`,
    [nomor, taskId, supplierId, metodeBayar, alasan]
  );
  await insertItems(t, po.id, supplierId, items);
  await t.none('INSERT INTO approvals (po_id) VALUES ($1)', [po.id]);
  return po;
};

const callSupplier = async (po, items) => {
  if (!po.webhook_url) return 'simulasi'; // tanpa webhook = mode demo
  const res = await fetch(po.webhook_url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ nomor: po.nomor, metodeBayar: po.metode_bayar, items }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Webhook membalas ${res.status}`);
  return 'webhook';
};

// Baris PO dikunci selama pengiriman agar tidak terkirim dua kali
const send = async (poId, userId) => {
  try {
    return await db.tx(async (t) => {
      const po = await t.oneOrNone(
        `SELECT p.*, s.webhook_url FROM purchase_orders p JOIN suppliers s ON s.id = p.supplier_id
          WHERE p.id = $1 FOR UPDATE OF p`, [poId]
      );
      if (!po) throw new HttpError(404, 'PO tidak ditemukan');
      if (po.status !== 'disetujui') throw new HttpError(409, `PO berstatus ${po.status}, tidak bisa dikirim`);
      const items = await t.any(
        `SELECT pr.nama, pr.satuan, i.qty, i.harga FROM po_items i
           JOIN products pr ON pr.id = i.product_id WHERE i.po_id = $1`, [poId]
      );
      const mode = await callSupplier(po, items);
      await t.none("UPDATE purchase_orders SET status = 'dikirim' WHERE id = $1", [poId]);
      await log(t, 'sistem', userId, `Mengirim ${po.nomor}`, { mode });
      return { id: po.id, nomor: po.nomor, status: 'dikirim', mode };
    });
  } catch (err) {
    if (err.status) throw err;
    await log(db, 'sistem', userId, 'Gagal mengirim PO', { poId, error: err.message });
    throw new HttpError(502, 'Gagal mengirim ke pemasok, silakan kirim ulang');
  }
};

module.exports = { insertItems, createDraft, send, nextNumber };
