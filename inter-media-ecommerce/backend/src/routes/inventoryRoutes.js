const express = require('express');
const router = express.Router();
const {
  getInventory,
  getInventoryById,
  initializeInventory,
  addStock,
  checkAvailability,
  getLowStockItems,
  getAnalytics,
  getMovementHistory,
  updateInventorySettings,
  bulkAdjustStock
} = require('../controllers/inventoryController');
const { protect, seller, admin } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const { customJoi, commonPatterns } = require('../middleware/validation');

// Apply input sanitization
router.use(sanitizeInput);

// Validation schemas
const initializeInventorySchema = customJoi.object({
  productId: commonPatterns.objectId.required(),
  variantId: customJoi.string().optional().allow(null),
  initialStock: customJoi.number().integer().min(0).default(0),
  sku: customJoi.string().required().max(50),
  lowStockThreshold: customJoi.number().integer().min(0).default(10)
});

const addStockSchema = customJoi.object({
  quantity: customJoi.number().integer().min(1).required(),
  reason: commonPatterns.text.required().max(500),
  cost: customJoi.number().min(0).optional()
});

const checkAvailabilitySchema = customJoi.object({
  productId: commonPatterns.objectId.required(),
  variantId: customJoi.string().optional().allow(null),
  quantity: customJoi.number().integer().min(1).default(1)
});

const inventoryQuerySchema = customJoi.object({
  page: customJoi.number().integer().min(1).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(20),
  status: customJoi.string().valid('active', 'inactive', 'discontinued').optional(),
  lowStock: customJoi.boolean().optional()
});

const updateSettingsSchema = customJoi.object({
  lowStockThreshold: customJoi.number().integer().min(0).optional(),
  reorderPoint: customJoi.number().integer().min(0).optional(),
  status: customJoi.string().valid('active', 'inactive', 'discontinued').optional()
});

const bulkAdjustSchema = customJoi.object({
  adjustments: customJoi.array().items(
    customJoi.object({
      productId: commonPatterns.objectId.required(),
      variantId: customJoi.string().optional().allow(null),
      quantity: customJoi.number().integer().required(), // Can be negative
      type: customJoi.string().valid('adjustment', 'damage', 'return', 'transfer').default('adjustment')
    })
  ).min(1).max(100).required(),
  reason: commonPatterns.text.required().max(500)
});

// Public routes (for checking availability)
router.post('/check-availability',
  apiLimiter,
  validate(checkAvailabilitySchema),
  checkAvailability
);

// Protected routes
router.use(protect);

// Seller routes
router.use(seller);

router.route('/')
  .get(validate(inventoryQuerySchema, 'query'), getInventory);

router.route('/initialize')
  .post(validate(initializeInventorySchema), initializeInventory);

router.route('/low-stock')
  .get(getLowStockItems);

router.route('/analytics')
  .get(
    validate({
      startDate: customJoi.date().optional(),
      endDate: customJoi.date().optional()
    }, 'query'),
    getAnalytics
  );

router.route('/bulk-adjust')
  .post(validate(bulkAdjustSchema), bulkAdjustStock);

// Individual inventory item routes
router.route('/:id')
  .get(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    getInventoryById
  );

router.route('/:id/add-stock')
  .post(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    validate(addStockSchema),
    addStock
  );

router.route('/:id/movements')
  .get(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    validate({
      page: customJoi.number().integer().min(1).default(1),
      limit: customJoi.number().integer().min(1).max(100).default(20),
      type: customJoi.string().valid(
        'restock', 'sale', 'reservation', 'release', 
        'adjustment', 'damage', 'return', 'transfer'
      ).optional()
    }, 'query'),
    getMovementHistory
  );

router.route('/:id/settings')
  .put(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    validate(updateSettingsSchema),
    updateInventorySettings
  );

module.exports = router;
