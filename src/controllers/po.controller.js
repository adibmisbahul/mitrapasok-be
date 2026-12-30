const db = require('../config/db');
const HttpError = require('../utils/httpError');
const log = require('../utils/activity');
const poService = require('../services/po.service');
const { createReceiptJournal } = require('../services/journal.service');
const { z, id, metodeBayar, items } = require('../utils/validate');

const getAll = async (req, res) => {
  const { status } = z.object({
    status: z.enum(['draf', 'disetujui', 'dikirim', 'diterima', 'ditolak']).optional(),
  }).parse(req.query);
  res.json(await db.any(
    `SELECT p.id, p.nomor, s.nama AS pemasok, p.metode_bayar AS "metodeBayar", p.status, v.total, p.dibuat_pada
       FROM purchase_orders p
       JOIN suppliers s ON s.id = p.supplier_id
       JOIN v_total_po v ON v.id = p.id
      WHERE $1 IS NULL OR p.status = $1
      ORDER BY p.dibuat_pada DESC`,
    [status || null]
  ));
};

const getOne = async (req, res) => {
  const poId = id(req);
  const po = await db.oneOrNone(
    `SELECT p.id, p.nomor, p.supplier_id AS "supplierId", s.nama AS pemasok,
            p.metode_bayar AS "metodeBayar", p.alasan, p.status, v.total, p.dibuat_pada
       FROM purchase_orders p
       JOIN suppliers s ON s.id = p.supplier_id
       JOIN v_total_po v ON v.id = p.id
      WHERE p.id = $1`, [poId]
  );
  if (!po) throw new HttpError(404, 'PO tidak ditemukan');
  po.items = await db.any(
    `SELECT i.id, i.product_id AS "productId", pr.nama, pr.satuan, i.qty, i.harga, i.qty * i.harga AS subtotal
       FROM po_items i JOIN products pr ON pr.id = i.product_id WHERE i.po_id = $1`, [poId]
  );
  res.json(po);
};

const update = async (req, res) => {
  const poId = id(req);
  const data = z.object({ metodeBayar: metodeBayar.optional(), items }).parse(req.body);
  const result = await db.tx(async (t) => {
    const po = await t.oneOrNone('SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE', [poId]);
    if (!po) throw new HttpError(404, 'PO tidak ditemukan');
    if (po.status !== 'draf') throw new HttpError(409, 'Hanya PO draf yang bisa diubah');
    await t.none('DELETE FROM po_items WHERE po_id = $1', [poId]);
    await poService.insertItems(t, poId, po.supplier_id, data.items);
    await t.none('UPDATE purchase_orders SET metode_bayar = $2 WHERE id = $1', [poId, data.metodeBayar || po.metode_bayar]);
    await log(t, 'pengguna', req.user.id, `Mengubah ${po.nomor}`);
    return t.one('SELECT id, nomor, status, total FROM v_total_po WHERE id = $1', [poId]);
  });
  res.json(result);
};

const send = async (req, res) => res.json(await poService.send(id(req), req.user.id));

const receive = async (req, res) => {
  const poId = id(req);
  const result = await db.tx(async (t) => {
    const po = await t.oneOrNone('SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE', [poId]);
    if (!po) throw new HttpError(404, 'PO tidak ditemukan');
    if (po.status !== 'dikirim') throw new HttpError(409, `PO berstatus ${po.status}, tidak bisa diterima`);
    await t.none("UPDATE purchase_orders SET status = 'diterima' WHERE id = $1", [poId]);
    await t.none(
      `INSERT INTO stock_movements (product_id, po_item_id, qty, keterangan)
       SELECT product_id, id, qty, $2 FROM po_items WHERE po_id = $1`, [poId, `Terima ${po.nomor}`]
    );
    const jurnal = await createReceiptJournal(t, po);
    await log(t, 'pengguna', req.user.id, `Menerima barang ${po.nomor}`);
    return { nomor: po.nomor, status: 'diterima', jurnal };
  });
  res.json(result);
};

// Buat ulang draf jurnal jika jurnal sebelumnya ditolak
const recreateJournal = async (req, res) => {
  const poId = id(req);
  const jurnal = await db.tx(async (t) => {
    const po = await t.oneOrNone('SELECT * FROM purchase_orders WHERE id = $1 FOR UPDATE', [poId]);
    if (!po) throw new HttpError(404, 'PO tidak ditemukan');
    if (po.status !== 'diterima') throw new HttpError(409, 'Barang belum diterima');
    const row = await createReceiptJournal(t, po);
    await log(t, 'pengguna', req.user.id, `Membuat ulang jurnal ${po.nomor}`);
    return row;
  });
  res.status(201).json(jurnal);
};

module.exports = { getAll, getOne, update, send, receive, recreateJournal };
