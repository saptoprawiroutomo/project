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
const { protect, admin, seller } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  productIdParamSchema,
  createReviewSchema
} = require('../validation/productValidation');

// Apply input sanitization to all routes
router.use(sanitizeInput);

// Public Routes with API rate limiting
router.route('/')
  .get(
    apiLimiter,
    validate(productQuerySchema, 'query'), 
    getProducts
  );

router.route('/:id')
  .get(
    apiLimiter,
    validate(productIdParamSchema, 'params'), 
    getProductById
  );

// Protected Routes (Review) with API rate limiting
router.route('/:id/reviews')
  .post(
    protect,
    apiLimiter,
    validate(productIdParamSchema, 'params'),
    validate(createReviewSchema),
    createProductReview
  );

// Seller/Admin Routes (CRUD) with admin rate limiting
router.route('/')
  .post(
    protect,
    seller,
    adminLimiter,
    validate(createProductSchema),
    createProduct
  );

router.route('/:id')
  .delete(
    protect,
    admin,
    adminLimiter,
    validate(productIdParamSchema, 'params'),
    deleteProduct
  )
  .put(
    protect,
    seller,
    adminLimiter,
    validate(productIdParamSchema, 'params'),
    validate(updateProductSchema),
    updateProduct
  );

module.exports = router;