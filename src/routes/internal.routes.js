const router = require('express').Router();
const c = require('../controllers/internal.controller');

router.get('/suppliers', c.findSuppliers);
router.get('/cash', c.cash);
router.post('/purchase-orders', c.createPO);
router.post('/tasks/:id/steps', c.saveStep);
router.patch('/tasks/:id', c.updateTask);

module.exports = router;
