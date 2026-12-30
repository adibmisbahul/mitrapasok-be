const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const requireAuth = (req, res, next) => {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) return res.status(401).json({ message: 'Silakan login' });
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    next();
  } catch {
    res.status(401).json({ message: 'Sesi tidak valid, silakan login ulang' });
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) return res.status(403).json({ message: 'Anda tidak punya akses' });
  next();
};

// Khusus agen Flask
const requireInternalKey = (req, res, next) => {
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  if (!crypto.timingSafeEqual(hash(req.headers['x-internal-key']), hash(process.env.INTERNAL_API_KEY))) {
    return res.status(401).json({ message: 'Akses ditolak' });
  }
  next();
};

module.exports = { requireAuth, requireRole, requireInternalKey };
