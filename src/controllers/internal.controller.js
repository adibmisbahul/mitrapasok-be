const db = require('../config/db');
const HttpError = require('../utils/httpError');
const log = require('../utils/activity');
const poService = require('../services/po.service');
const { getCash } = require('../services/cash.service');
const { z, id, uuid, metodeBayar, items } = require('../utils/validate');

const findSuppliers = async (req, res) => {
  const { produk } = z.object({ produk: z.string().trim().min(1).max(100) }).parse(req.query);
  res.json(await db.any(
    `SELECT s.id AS "supplierId", s.nama AS pemasok, p.id AS "productId", p.nama AS produk, p.satuan,
            sp.harga, sp.stok, sp.lama_kirim AS "lamaKirim"
       FROM supplier_products sp
       JOIN suppliers s ON s.id = sp.supplier_id AND s.aktif
       JOIN products p ON p.id = sp.product_id
      WHERE strpos(lower(p.nama), lower($1)) > 0
      ORDER BY sp.harga`, [produk]
  ));
};

const cash = async (req, res) => res.json(await getCash(db));

const createPO = async (req, res) => {
  const data = z.object({
    task_id: uuid, supplierId: uuid, metodeBayar, alasan: z.string().max(1000).optional(), items,
  }).parse(req.body);
  const po = await db.tx(async (t) => {
    const task = await t.oneOrNone('SELECT id FROM agent_tasks WHERE id = $1 FOR UPDATE', [data.task_id]);
    if (!task) throw new HttpError(404, 'Task tidak ditemukan');
    const draft = await poService.createDraft(t, { ...data, taskId: data.task_id });
    await t.none("UPDATE agent_tasks SET status = 'menunggu_persetujuan' WHERE id = $1", [data.task_id]);
    await log(t, 'agen', null, `Membuat draf ${draft.nomor}`, { taskId: data.task_id });
    return draft;
  });
  res.status(201).json(po);
};

const saveStep = async (req, res) => {
  const taskId = id(req);
  const s = z.object({
    urutan: z.number().int().min(1).max(100),
    judul: z.string().min(1).max(200),
    tool: z.string().max(100).optional(),
    status: z.enum(['menunggu', 'berjalan', 'selesai', 'gagal', 'dilewati']),
    input: z.any().optional(),
    hasil: z.any().optional(),
  }).parse(req.body);
  const json = (v) => (v === undefined ? null : JSON.stringify(v));
  await db.none(
    `INSERT INTO agent_steps (task_id, urutan, judul, tool, status, input, hasil)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
     ON CONFLICT (task_id, urutan) DO UPDATE
        SET judul = EXCLUDED.judul, tool = EXCLUDED.tool, status = EXCLUDED.status,
            input = COALESCE(EXCLUDED.input, agent_steps.input), hasil = COALESCE(EXCLUDED.hasil, agent_steps.hasil)`,
    [taskId, s.urutan, s.judul, s.tool || null, s.status, json(s.input), json(s.hasil)]
  );
  res.json({ ok: true });
};

const updateTask = async (req, res) => {
  const taskId = id(req);
  const { status } = z.object({ status: z.enum(['berjalan', 'selesai', 'gagal']) }).parse(req.body);
  const row = await db.oneOrNone('UPDATE agent_tasks SET status = $2 WHERE id = $1 RETURNING id, status', [taskId, status]);
  if (!row) throw new HttpError(404, 'Task tidak ditemukan');
  res.json(row);
};

module.exports = { findSuppliers, cash, createPO, saveStep, updateTask };
