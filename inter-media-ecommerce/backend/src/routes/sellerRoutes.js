const express = require('express');
const router = express.Router();

const {
  getSellerProducts,
  getSellerDashboard,
} = require('../controllers/sellerController');

const { protect, seller } = require('../middleware/auth');

// Seller Dashboard
router.get('/dashboard', protect, seller, getSellerDashboard);

// Seller Products
router.get('/products', protect, seller, getSellerProducts);

module.exports = router;
