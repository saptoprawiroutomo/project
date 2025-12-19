const asyncHandler = require('express-async-handler');
const Product = require('../models/Product');

// @desc    Get seller products
// @route   GET /api/seller/products
// @access  Private/Seller
const getSellerProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ user: req.user._id });
  res.json(products);
});

// @desc    Get seller dashboard summary
// @route   GET /api/seller/dashboard
// @access  Private/Seller
const getSellerDashboard = asyncHandler(async (req, res) => {
  res.json({
    sellerId: req.user._id,
    name: req.user.name,
    message: 'Seller dashboard data loaded',
  });
});

module.exports = {
  getSellerProducts,
  getSellerDashboard,
};
