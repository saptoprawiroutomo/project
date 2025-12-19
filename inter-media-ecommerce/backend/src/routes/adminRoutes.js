const express = require('express');
const router = express.Router();
const { getUsers, verifySeller } = require('../controllers/adminController');
const { protect, admin } = require('../middleware/auth');

router.route('/users').get(protect, admin, getUsers);
router.route('/users/:id/verify').put(protect, admin, verifySeller);

module.exports = router;