const express = require('express');
const router = express.Router();
const {
  getProducts,
  getProductById,
  deleteProduct,
  updateProduct,
  createProduct,
  createProductReview,
} = require('../controllers/productController');
const { protect, admin } = require('../middleware/auth');

// Public Routes
router.route('/').get(getProducts);
router.route('/:id').get(getProductById);

// Protected Routes (Review)
router.route('/:id/reviews').post(protect, createProductReview);

// Admin Routes (CRUD)
router.route('/').post(protect, admin, createProduct);
router.route('/:id')
    .delete(protect, admin, deleteProduct)
    .put(protect, admin, updateProduct);

module.exports = router;