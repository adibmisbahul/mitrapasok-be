const router = require('express').Router();
const c = require('../controllers/approval.controller');
const { requireRole } = require('../middlewares/auth');

router.get('/', c.getApprovals);
router.post('/:id/approve', requireRole('pemilik'), c.approve);
router.post('/:id/reject', requireRole('pemilik'), c.reject);

module.exports = router;
