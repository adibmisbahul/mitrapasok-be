const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db.js");

const JWT_SECRET = process.env.JWT_SECRET || "ganti_dengan_secret_yang_aman";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const ALLOWED_ROLES = ["staf", "pemilik"];

const register = async (req, res) => {
  try {
    const { nama, username, email, password, role } = req.body;
    const displayName = (nama || username || "").trim();
    const normalizedEmail = email ? String(email).trim().toLowerCase() : "";

    if (!displayName || !normalizedEmail || !password) {
      return res.status(400).json({
        message: "nama, email, dan password wajib diisi",
      });
    }

    const normalizedRole = role ? String(role).trim().toLowerCase() : "pemilik";

    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        message: "role tidak valid. Hanya boleh 'staf' atau 'pemilik'",
      });
    }

    const existing = await db.oneOrNone(
      `SELECT id
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [normalizedEmail]
    );

    if (existing) {
      return res.status(409).json({
        message: "email sudah terdaftar",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await db.one(
      `INSERT INTO users (nama, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, nama, email, role, dibuat_pada`,
      [displayName, normalizedEmail, passwordHash, normalizedRole]
    );

    const token = jwt.sign(
      { user_id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      message: "Registrasi berhasil",
      token,
      user,
    });
  } catch (err) {
    if (err.code === "23505") {
      return res.status(409).json({ message: "email sudah terdaftar" });
    }
    if (err.code === "23514" || err.code === "22P02") {
      return res.status(400).json({ message: "Data atau nilai role tidak valid" });
    }
    console.error("Register error:", err);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

// POST /api/users/login
const login = async (req, res) => {
  try {
    const { identifier, email, password } = req.body;
    const loginEmail = String(identifier || email || "").trim().toLowerCase();

    if (!loginEmail || !password) {
      return res.status(400).json({
        message: "email dan password wajib diisi",
      });
    }

    const user = await db.oneOrNone(
      `SELECT id, nama, email, password_hash, role, dibuat_pada
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [loginEmail]
    );

    if (!user) {
      return res.status(401).json({ message: "Kredensial tidak valid" });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Kredensial tidak valid" });
    }

    const token = jwt.sign(
      { user_id: user.id, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(200).json({
      message: "Login berhasil",
      token,
      user: {
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
        dibuat_pada: user.dibuat_pada,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

module.exports = {
  register,
  login,
};
