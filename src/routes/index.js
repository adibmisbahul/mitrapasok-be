const router = require('express').Router();
const { requireAuth, requireInternalKey } = require('../middlewares/auth');

router.use(require('./auth.routes')); // /login publik
router.use('/internal', requireInternalKey, require('./internal.routes')); // khusus Flask

router.use(requireAuth); // semua di bawah ini wajib token
router.use('/dashboard', require('./dashboard.routes'));
router.use(require('./master.routes'));
router.use('/agent', require('./agent.routes'));
router.use('/approvals', require('./approval.routes'));
router.use('/purchase-orders', require('./po.routes'));
router.use(require('./report.routes'));

module.exports = router;
