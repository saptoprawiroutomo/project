const express = require('express');
const router = express.Router();
const {
  createPayment,
  getPaymentStatus,
  cancelPayment,
  handleMidtransWebhook,
  getPaymentMethods
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, sensitiveOperationsLimiter } = require('../middleware/rateLimiter');

// Apply input sanitization to all routes except webhook
router.use('/webhook', express.raw({ type: 'application/json' })); // Raw body for webhook
router.use(sanitizeInput);

// Public routes
router.get('/methods', apiLimiter, getPaymentMethods);

// Webhook route (no authentication, but signature verified in controller)
router.post('/webhook/midtrans', handleMidtransWebhook);

// Protected routes
router.use(protect);
router.use(apiLimiter);

// Payment operations
router.post('/create', 
  validate({
    orderId: require('joi').string().required(),
    paymentMethod: require('joi').string().required(),
    idempotencyKey: require('joi').string().optional()
  }),
  createPayment
);

router.get('/:paymentId/status', 
  validate({
    paymentId: require('joi').string().required()
  }, 'params'),
  getPaymentStatus
);

router.post('/:paymentId/cancel',
  sensitiveOperationsLimiter,
  validate({
    paymentId: require('joi').string().required()
  }, 'params'),
  validate({
    reason: require('joi').string().max(500).optional()
  }),
  cancelPayment
);

module.exports = router;
