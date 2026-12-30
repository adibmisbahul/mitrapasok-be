const router = require('express').Router();
const c = require('../controllers/po.controller');
const { requireRole } = require('../middlewares/auth');

router.get('/', c.getAll);
router.get('/:id', c.getOne);
router.put('/:id', requireRole('pemilik'), c.update);
router.post('/:id/send', requireRole('pemilik'), c.send);
router.post('/:id/receive', c.receive);
router.post('/:id/journal', c.recreateJournal);

module.exports = router;
