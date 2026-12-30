const db = require('../config/db');
const log = require('../utils/activity');

// Dijalankan di latar belakang, tidak menunda respons ke pengguna
const runAgent = async (payload) => {
  try {
    const res = await fetch(`${process.env.AGENT_URL}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Key': process.env.INTERNAL_API_KEY },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`Agen membalas ${res.status}`);
  } catch (err) {
    await db.none("UPDATE agent_tasks SET status = 'gagal' WHERE id = $1 AND status = 'berjalan'", [payload.task_id]);
    await log(db, 'sistem', null, 'Agen tidak bisa dihubungi', { taskId: payload.task_id, error: err.message });
  }
};

module.exports = { runAgent };
