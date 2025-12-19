const express = require('express');
const router = express.Router();
const { sendMessage, getChatHistory, getConversations } = require('../controllers/chatController');
const { protect } = require('../middleware/auth');

router.route('/').post(protect, sendMessage);
router.route('/conversations').get(protect, getConversations);
router.route('/:userId').get(protect, getChatHistory);

module.exports = router;