const router = require('express').Router();
const c = require('../controllers/master.controller');

router.get('/products', c.getProducts);
router.get('/suppliers', c.getSuppliers);
router.get('/stock', c.getStock);
router.get('/stock/movements', c.getMovements);
router.post('/stock/movements', c.addMovement);

module.exports = router;
