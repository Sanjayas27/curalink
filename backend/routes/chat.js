const express = require('express');
const router = express.Router();
const { sendMessage, getHistory, newSession } = require('../controllers/chatController');

router.post('/message', sendMessage);
router.get('/history/:sessionId', getHistory);
router.post('/new', newSession);

module.exports = router;
