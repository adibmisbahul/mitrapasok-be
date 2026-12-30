const router = require('express').Router();
const c = require('../controllers/report.controller');

router.get('/journals', c.getJournals);
router.get('/logs', c.getLogs);

module.exports = router;
