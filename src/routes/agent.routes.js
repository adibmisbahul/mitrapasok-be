const router = require('express').Router();
const c = require('../controllers/agent.controller');

router.post('/tasks', c.createTask);
router.get('/tasks/:id', c.getTask);

module.exports = router;
