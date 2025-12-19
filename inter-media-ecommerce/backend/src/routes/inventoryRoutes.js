const express = require('express');
const router = express.Router();
const {
  getInventory,
  getInventorySummary,
  getLowStockAlerts,
  addStock,
  adjustStock,
  getStockMovements,
  updateInventorySettings,
  getInventoryReport,
  initializeInventory
} = require('../controllers/inventoryController');
const { protect, seller, admin } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const { customJoi, commonPatterns } = require('../middleware/validation');

// Apply input sanitization and authentication
router.use(sanitizeInput);
router.use(protect);
router.use(seller); // Require seller or admin role
router.use(apiLimiter);

// Validation schemas
const addStockSchema = customJoi.object({
  quantity: commonPatterns.quantity.required().min(1),
  reason: commonPatterns.text.required().max(500),
  unitCost: commonPatterns.price.optional(),
  type: customJoi.string().valid('restock', 'return', 'transfer_in', 'adjustment').default('restock')
});

const adjustStockSchema = customJoi.object({
  quantity: commonPatterns.quantity.required().min(0),
  reason: commonPatterns.text.required().max(500)
});

const inventorySettingsSchema = customJoi.object({
  lowStockThreshold: commonPatterns.quantity.optional().min(0),
  reorderPoint: commonPatterns.quantity.optional().min(0),
  reorderQuantity: commonPatterns.quantity.optional().min(1),
  trackingEnabled: customJoi.boolean().optional(),
  allowNegativeStock: customJoi.boolean().optional()
});

const initializeInventorySchema = customJoi.object({
  productId: commonPatterns.objectId.required(),
  initialStock: commonPatterns.quantity.default(0).min(0),
  unitCost: commonPatterns.price.default(0).min(0)
});

const inventoryQuerySchema = customJoi.object({
  page: customJoi.number().integer().min(1).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(20),
  sort: customJoi.string().valid('totalStock', 'availableStock', 'lastMovement', '-totalStock', '-availableStock', '-lastMovement').default('-lastMovement'),
  status: customJoi.string().valid('low_stock', 'out_of_stock').optional(),
  search: commonPatterns.text.max(100).optional()
});

const reportQuerySchema = customJoi.object({
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional(),
  type: customJoi.string().valid('restock', 'sale', 'reservation', 'release', 'adjustment', 'damage', 'return').optional()
});

// Inventory management routes
router.route('/')
  .get(validate(inventoryQuerySchema, 'query'), getInventory);

router.route('/summary')
  .get(getInventorySummary);

router.route('/alerts')
  .get(getLowStockAlerts);

router.route('/report')
  .get(validate(reportQuerySchema, 'query'), getInventoryReport);

router.route('/initialize')
  .post(validate(initializeInventorySchema), initializeInventory);

// Product-specific inventory routes
router.route('/:productId/add-stock')
  .post(
    validate(commonPatterns.objectId.required(), 'params'),
    validate(addStockSchema),
    addStock
  );

router.route('/:productId/adjust')
  .put(
    validate(commonPatterns.objectId.required(), 'params'),
    validate(adjustStockSchema),
    adjustStock
  );

router.route('/:productId/movements')
  .get(
    validate(commonPatterns.objectId.required(), 'params'),
    validate(inventoryQuerySchema, 'query'),
    getStockMovements
  );

router.route('/:productId/settings')
  .put(
    validate(commonPatterns.objectId.required(), 'params'),
    validate(inventorySettingsSchema),
    updateInventorySettings
  );

module.exports = router;
