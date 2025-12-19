const asyncHandler = require('express-async-handler');
const Chat = require('../models/Chat');

// @desc    Kirim pesan baru
// @route   POST /api/chat
// @access  Private
const sendMessage = asyncHandler(async (req, res) => {
  const { receiverId, message } = req.body;

  const chat = await Chat.create({
    sender: req.user._id,
    receiver: receiverId,
    message,
  });

  if (chat) {
    res.status(201).json(chat);
  } else {
    res.status(400);
    throw new Error('Gagal mengirim pesan');
  }
});

// @desc    Ambil riwayat chat dengan user tertentu
// @route   GET /api/chat/:userId
// @access  Private
const getChatHistory = asyncHandler(async (req, res) => {
  // (sender=saya & receiver=dia) OR (sender=dia & receiver=saya)
  const chats = await Chat.find({
    $or: [
      { sender: req.user._id, receiver: req.params.userId },
      { sender: req.params.userId, receiver: req.user._id },
    ],
  }).sort({ createdAt: 1 });

  res.json(chats);
});

// @desc    Ambil daftar orang yang pernah chat (sidebar dashboard)
// @route   GET /api/chat/conversations
// @access  Private
const getConversations = asyncHandler(async (req, res) => {
  const chats = await Chat.find({
    $or: [{ sender: req.user._id }, { receiver: req.user._id }],
  })
    .populate('sender', 'name avatar')
    .populate('receiver', 'name avatar');

  // FIX: harus array
  let conversations = [];
  const processedIds = new Set();

  chats.forEach((chat) => {
    const otherUser = chat.sender._id.equals(req.user._id)
      ? chat.receiver
      : chat.sender;

    if (!processedIds.has(otherUser._id.toString())) {
      processedIds.add(otherUser._id.toString());
      conversations.push(otherUser);
    }
  });

  res.json(conversations);
});

module.exports = { sendMessage, getChatHistory, getConversations };
