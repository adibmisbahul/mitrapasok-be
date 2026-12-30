const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/auth.controller');
const { requireAuth, requireRole } = require('../middlewares/auth');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });

router.post('/login', limiter, c.login);
router.get('/me', requireAuth, c.me);
router.post('/register', requireAuth, requireRole('pemilik'), c.register);

module.exports = router;
