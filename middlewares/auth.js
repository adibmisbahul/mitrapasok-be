const jwt = require('jsonwebtoken');
const httpError = require('../utils/httpError');

exports.auth = (req, res, next) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw httpError(401, 'Token tidak valid');
  }
  next();
};

exports.role = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw httpError(403, 'Akses ditolak');
  next();
};
