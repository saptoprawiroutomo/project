const express = require('express');
const router = express.Router();
const {
  addOrderItems,
  getOrderById,
  updateOrderToPaid,
  updateOrderStatus,
  getMyOrders,
  getAllOrders,
  getSellerOrders,
  cancelOrder,
  requestRefund
} = require('../controllers/orderController');
const { protect, admin, seller } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const {
  createOrderSchema,
  updatePaymentSchema,
  orderQuerySchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
  cancelOrderSchema
} = require('../validation/orderValidation');

// Apply input sanitization and rate limiting
router.use(sanitizeInput);
router.use(protect); // All order routes require authentication
router.use(apiLimiter);

// Customer order routes
router.route('/')
  .post(validate(createOrderSchema), addOrderItems);

router.route('/myorders')
  .get(validate(orderQuerySchema, 'query'), getMyOrders);

router.route('/:id')
  .get(validate(orderIdParamSchema, 'params'), getOrderById);

// Order actions
router.route('/:id/cancel')
  .post(
    validate(orderIdParamSchema, 'params'),
    validate(cancelOrderSchema),
    cancelOrder
  );

router.route('/:id/refund')
  .post(
    validate(orderIdParamSchema, 'params'),
    validate(cancelOrderSchema), // Reuse cancel schema for refund reason
    requestRefund
  );

// Legacy payment update (kept for backward compatibility)
router.route('/:id/pay')
  .put(
    validate(orderIdParamSchema, 'params'),
    validate(updatePaymentSchema),
    updateOrderToPaid
  );

// Seller order routes
router.route('/seller/orders')
  .get(
    seller,
    validate(orderQuerySchema, 'query'),
    getSellerOrders
  );

// Admin order routes
router.use(admin);
router.use(adminLimiter);

router.route('/admin/all')
  .get(validate(orderQuerySchema, 'query'), getAllOrders);

router.route('/:id/status')
  .put(
    validate(orderIdParamSchema, 'params'),
    validate(updateOrderStatusSchema),
    updateOrderStatus
  );

module.exports = router;