const db = require('../config/db');
const HttpError = require('../utils/httpError');
const log = require('../utils/activity');
const { z, uuid } = require('../utils/validate');

const getProducts = async (req, res) =>
  res.json(await db.any('SELECT id, nama, satuan, stok_minimum AS "stokMinimum" FROM products ORDER BY nama'));

const getSuppliers = async (req, res) =>
  res.json(await db.any('SELECT id, nama, kontak, aktif FROM suppliers ORDER BY nama'));

const getStock = async (req, res) =>
  res.json(await db.any(
    `SELECT product_id AS id, nama, satuan, stok, stok_minimum AS "stokMinimum",
            (menipis AND stok_minimum > 0) AS menipis FROM v_stok ORDER BY nama`
  ));

const addMovement = async (req, res) => {
  const data = z.object({
    productId: uuid,
    qty: z.number().int().min(-1000000).max(1000000).refine((n) => n !== 0, 'Tidak boleh 0'),
    keterangan: z.string().trim().min(1).max(200),
  }).parse(req.body);

  const result = await db.tx(async (t) => {
    const product = await t.oneOrNone('SELECT nama FROM products WHERE id = $1 FOR UPDATE', [data.productId]);
    if (!product) throw new HttpError(404, 'Produk tidak ditemukan');
    const { stok } = await t.one(
      'SELECT COALESCE(SUM(qty), 0)::INT AS stok FROM stock_movements WHERE product_id = $1', [data.productId]
    );
    if (stok + data.qty < 0) throw new HttpError(400, `Stok tidak cukup, tersisa ${stok}`);
    await t.none('INSERT INTO stock_movements (product_id, qty, keterangan) VALUES ($1, $2, $3)', [
      data.productId, data.qty, data.keterangan,
    ]);
    await log(t, 'pengguna', req.user.id, `Mencatat stok ${product.nama}: ${data.qty}`);
    return { productId: data.productId, stok: stok + data.qty };
  });
  res.status(201).json(result);
};

const getMovements = async (req, res) =>
  res.json(await db.any(
    `SELECT m.id, p.nama, p.satuan, m.qty, m.keterangan, m.waktu
     FROM stock_movements m JOIN products p ON p.id = m.product_id
     ORDER BY m.waktu DESC LIMIT 100`
  ));
module.exports = { getProducts, getSuppliers, getStock, addMovement, getMovements };
