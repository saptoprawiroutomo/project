const express = require('express');
const router = express.Router();
const {
  getShippingRates,
  trackShipment,
  getSellerShipments,
  updateShipmentStatus,
  getShipmentDetails,
  getDelayedShipments,
  getShippingAnalytics,
  normalizeAddress,
  createShippingLabel,
  bulkUpdateShipmentStatus
} = require('../controllers/shippingController');
const { protect, seller, admin } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const { customJoi, commonPatterns } = require('../middleware/validation');

// Apply input sanitization
router.use(sanitizeInput);

// Validation schemas
const shippingRatesSchema = customJoi.object({
  origin: customJoi.object({
    city: commonPatterns.name.required(),
    province: commonPatterns.name.optional(),
    postalCode: customJoi.string().required().max(10)
  }).required(),
  destination: customJoi.object({
    city: commonPatterns.name.required(),
    province: commonPatterns.name.optional(),
    postalCode: customJoi.string().required().max(10)
  }).required(),
  weight: customJoi.number().required().min(0.1).max(1000),
  packageValue: commonPatterns.price.default(100000)
});

const updateShipmentStatusSchema = customJoi.object({
  status: customJoi.string().required().valid(
    'pending', 'picked_up', 'in_transit', 'out_for_delivery', 
    'delivered', 'failed_delivery', 'returned', 'cancelled'
  ),
  location: commonPatterns.text.max(200).optional(),
  description: commonPatterns.text.max(500).optional()
});

const normalizeAddressSchema = customJoi.object({
  address: customJoi.object({
    address: commonPatterns.text.required().max(300),
    city: commonPatterns.name.required(),
    province: commonPatterns.name.optional(),
    postalCode: customJoi.string().required().max(10),
    country: commonPatterns.name.default('Indonesia')
  }).required()
});

const shippingQuerySchema = customJoi.object({
  page: customJoi.number().integer().min(1).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(20),
  status: customJoi.string().valid(
    'pending', 'picked_up', 'in_transit', 'out_for_delivery', 
    'delivered', 'failed_delivery', 'returned', 'cancelled'
  ).optional(),
  carrier: customJoi.string().valid('jne', 'pos', 'tiki', 'sicepat', 'jnt', 'anteraja', 'internal').optional(),
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional()
});

const bulkUpdateSchema = customJoi.object({
  shipmentIds: customJoi.array().items(commonPatterns.objectId).min(1).max(100).required(),
  status: customJoi.string().required().valid(
    'pending', 'picked_up', 'in_transit', 'out_for_delivery', 
    'delivered', 'failed_delivery', 'returned', 'cancelled'
  ),
  location: commonPatterns.text.max(200).optional(),
  description: commonPatterns.text.max(500).optional()
});

// Public routes
router.post('/rates', 
  apiLimiter,
  validate(shippingRatesSchema), 
  getShippingRates
);

router.get('/track/:trackingNumber', 
  apiLimiter,
  validate({ trackingNumber: customJoi.string().required().max(50) }, 'params'),
  trackShipment
);

router.post('/normalize-address',
  protect,
  apiLimiter,
  validate(normalizeAddressSchema),
  normalizeAddress
);

// Seller routes
router.use(protect);
router.use(seller);

router.route('/seller/shipments')
  .get(validate(shippingQuerySchema, 'query'), getSellerShipments);

router.route('/seller/delayed')
  .get(getDelayedShipments);

router.route('/seller/analytics')
  .get(
    validate({
      startDate: customJoi.date().optional(),
      endDate: customJoi.date().optional()
    }, 'query'),
    getShippingAnalytics
  );

// Individual shipment routes
router.route('/:id')
  .get(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    getShipmentDetails
  );

router.route('/:id/status')
  .put(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    validate(updateShipmentStatusSchema),
    updateShipmentStatus
  );

router.route('/:id/label')
  .post(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    createShippingLabel
  );

// Admin routes
router.use(admin);
router.use(adminLimiter);

router.route('/bulk-update')
  .put(validate(bulkUpdateSchema), bulkUpdateShipmentStatus);

module.exports = router;
