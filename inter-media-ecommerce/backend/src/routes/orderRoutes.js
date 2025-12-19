const express = require('express');
const router = express.Router();
const {
  addOrderItems,
  getOrderById,
  updateOrderToPaid,
  getMyOrders,
} = require('../controllers/orderController');
const { protect, admin } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const {
  createOrderSchema,
  updatePaymentSchema,
  orderQuerySchema,
  orderIdParamSchema
} = require('../validation/orderValidation');

// Apply input sanitization to all routes
router.use(sanitizeInput);

// Protected routes with rate limiting
router.use(protect);
router.use(apiLimiter); // Apply API rate limiting to all order routes

router.route('/')
  .post(validate(createOrderSchema), addOrderItems);

router.route('/myorders')
  .get(validate(orderQuerySchema, 'query'), getMyOrders);

router.route('/:id')
  .get(validate(orderIdParamSchema, 'params'), getOrderById);

router.route('/:id/pay')
  .put(
    validate(orderIdParamSchema, 'params'),
    validate(updatePaymentSchema),
    updateOrderToPaid
  );

module.exports = router;