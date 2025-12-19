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
const {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  productIdParamSchema,
  createReviewSchema
} = require('../validation/productValidation');

// Apply input sanitization to all routes
router.use(sanitizeInput);

// Public Routes
router.route('/')
  .get(validate(productQuerySchema, 'query'), getProducts);

router.route('/:id')
  .get(validate(productIdParamSchema, 'params'), getProductById);

// Protected Routes (Review)
router.route('/:id/reviews')
  .post(
    protect,
    validate(productIdParamSchema, 'params'),
    validate(createReviewSchema),
    createProductReview
  );

// Seller/Admin Routes (CRUD)
router.route('/')
  .post(
    protect,
    seller,
    validate(createProductSchema),
    createProduct
  );

router.route('/:id')
  .delete(
    protect,
    admin,
    validate(productIdParamSchema, 'params'),
    deleteProduct
  )
  .put(
    protect,
    seller,
    validate(productIdParamSchema, 'params'),
    validate(updateProductSchema),
    updateProduct
  );

module.exports = router;