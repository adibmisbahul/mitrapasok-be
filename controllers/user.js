const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db.js");

const JWT_SECRET = process.env.JWT_SECRET || "ganti_dengan_secret_yang_aman";
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";
const ALLOWED_ROLES = ["staf", "pemilik"];

// POST /api/users/register
const register = async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        message: "username dan password wajib diisi",
      });
    }

    const normalizedUsername = username.trim();
    const normalizedEmail = email ? email.trim().toLowerCase() : null;
    const normalizedRole = role ? String(role).trim().toLowerCase() : "staf";

    if (!ALLOWED_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        message: "role tidak valid. Hanya boleh 'staf' atau 'pemilik'",
      });
    }

    const existing = await db.oneOrNone(
      `SELECT user_id
       FROM users
       WHERE LOWER(username) = LOWER($1)
          OR ($2::varchar IS NOT NULL AND LOWER(email) = LOWER($2))
       LIMIT 1`,
      [normalizedUsername, normalizedEmail]
    );

    if (existing) {
      return res.status(409).json({
        message: "username atau email sudah terdaftar",
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await db.one(
      `INSERT INTO users (username, password_hash, email, role)
       VALUES ($1, $2, $3, $4::role)
       RETURNING user_id, username, email, role, created_at`,
      [normalizedUsername, passwordHash, normalizedEmail, normalizedRole]
    );

    const token = jwt.sign(
      { user_id: user.user_id, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(201).json({
      message: "Registrasi berhasil",
      token,
      user,
    });
  } catch (err) {
    if (err.code === "22P02") {
      return res.status(400).json({ message: "Nilai role tidak valid" });
    }
    console.error("Register error:", err);
    return res.status(500).json({ message: "Terjadi kesalahan pada server" });
  }
};

// POST /api/users/login
const login = async (req, res) => {
  try {
    const { identifier, username, email, password } = req.body;
    const loginKey = (identifier || username || email || "").trim();

    if (!loginKey || !password) {
      return res.status(400).json({
        message: "username/email dan password wajib diisi",
      });
    }

    const user = await db.oneOrNone(
      `SELECT user_id, username, password_hash, email, role, created_at
       FROM users
       WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
       LIMIT 1`,
      [loginKey]
    );

    if (!user) {
      return res.status(401).json({ message: "Kredensial tidak valid" });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Kredensial tidak valid" });
    }

    const token = jwt.sign(
      { user_id: user.user_id, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    return res.status(200).json({
      message: "Login berhasil",
      token,
      user: {
        user_id: user.user_id,
        username: user.username,
        email: user.email,
        role: user.role,
        created_at: user.created_at,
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
