const db = require('../config/db');
const HttpError = require('../utils/httpError');
const log = require('../utils/activity');
const { runAgent } = require('../services/agent.service');
const { z, id, metodeBayar } = require('../utils/validate');

const createTask = async (req, res) => {
  const data = z.object({
    perintah: z.string().trim().min(5).max(1000),
    metodeBayar: metodeBayar.default('tunai'),
  }).parse(req.body);
  const task = await db.tx(async (t) => {
    const row = await t.one(
      'INSERT INTO agent_tasks (user_id, perintah) VALUES ($1, $2) RETURNING id', [req.user.id, data.perintah]
    );
    await log(t, 'pengguna', req.user.id, 'Memberi perintah ke agen', { taskId: row.id });
    return row;
  });
  res.status(202).json({ task_id: task.id });
  runAgent({ task_id: task.id, perintah: data.perintah, metode_bayar: data.metodeBayar }).catch(console.error);
};

const getTask = async (req, res) => {
  const taskId = id(req);
  const task = await db.oneOrNone('SELECT id, perintah, status, dibuat_pada FROM agent_tasks WHERE id = $1', [taskId]);
  if (!task) throw new HttpError(404, 'Task tidak ditemukan');
  task.langkah = await db.any(
    'SELECT urutan, judul, tool, status, hasil FROM agent_steps WHERE task_id = $1 ORDER BY urutan', [taskId]
  );
  task.purchaseOrders = await db.any(
    `SELECT v.id, v.nomor, v.status, v.total, p.alasan FROM v_total_po v
       JOIN purchase_orders p ON p.id = v.id WHERE p.task_id = $1`, [taskId]
  );
  res.json(task);
};

module.exports = { createTask, getTask };
