const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const HttpError = require('../utils/httpError');
const { z } = require('../utils/validate');

const email = z.string().trim().toLowerCase().email('Format email salah');

const login = async (req, res) => {
  const data = z.object({ email, password: z.string().min(1, 'Wajib diisi') }).parse(req.body);
  const user = await db.oneOrNone(
    'SELECT id, nama, email, role, password_hash FROM users WHERE email = $1', [data.email]
  );
  if (!user || !(await bcrypt.compare(data.password, user.password_hash))) {
    throw new HttpError(401, 'Email atau password salah');
  }
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '8h' });
  const { password_hash, ...profil } = user;
  res.json({ token, user: profil });
};

const me = async (req, res) => {
  const user = await db.oneOrNone('SELECT id, nama, email, role FROM users WHERE id = $1', [req.user.id]);
  if (!user) throw new HttpError(404, 'Pengguna tidak ditemukan');
  res.json(user);
};

const register = async (req, res) => {
  const data = z.object({
    nama: z.string().trim().min(1).max(100),
    email,
    password: z.string().min(8, 'Minimal 8 karakter').max(72),
  }).parse(req.body);
  const user = await db.oneOrNone(
    `INSERT INTO users (nama, email, password_hash, role) VALUES ($1, $2, $3, 'staf')
     ON CONFLICT (email) DO NOTHING RETURNING id, nama, email, role`,
    [data.nama, data.email, await bcrypt.hash(data.password, 10)]
  );
  if (!user) throw new HttpError(409, 'Email sudah terdaftar');
  res.status(201).json({ user });
};

module.exports = { login, me, register };
