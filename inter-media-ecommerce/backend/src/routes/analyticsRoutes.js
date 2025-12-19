const express = require('express');
const router = express.Router();
const {
  getSalesAnalytics,
  getPromotionAnalytics,
  getInventoryAnalytics,
  getSellerPerformance,
  getMyPerformance,
  getDashboardOverview,
  getTopProducts,
  getCustomerAnalytics,
  getRealTimeMetrics
} = require('../controllers/analyticsController');
const { protect, admin, seller } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { adminLimiter, apiLimiter } = require('../middleware/rateLimiter');
const { customJoi, commonPatterns } = require('../middleware/validation');

// Apply input sanitization
router.use(sanitizeInput);

// Validation schemas
const dateRangeSchema = customJoi.object({
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional(),
  period: customJoi.string().valid('hourly', 'daily', 'weekly', 'monthly', 'yearly').default('daily')
});

const sellerFilterSchema = customJoi.object({
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional(),
  sellerId: commonPatterns.objectId.optional()
});

const inventoryFilterSchema = customJoi.object({
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional(),
  sellerId: commonPatterns.objectId.optional(),
  category: customJoi.string().optional()
});

const topProductsSchema = customJoi.object({
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional(),
  sellerId: commonPatterns.objectId.optional(),
  limit: customJoi.number().integer().min(1).max(100).default(10)
});

// Protected routes
router.use(protect);

// Seller routes (can access their own analytics)
router.get('/my-performance',
  seller,
  apiLimiter,
  validate(dateRangeSchema, 'query'),
  getMyPerformance
);

router.get('/inventory',
  apiLimiter,
  validate(inventoryFilterSchema, 'query'),
  getInventoryAnalytics
);

router.get('/products/top',
  apiLimiter,
  validate(topProductsSchema, 'query'),
  getTopProducts
);

// Admin routes
router.use(admin);
router.use(adminLimiter);

// Sales analytics
router.get('/sales',
  validate({
    ...dateRangeSchema.describe().keys,
    sellerId: commonPatterns.objectId.optional()
  }, 'query'),
  getSalesAnalytics
);

// Promotion analytics
router.get('/promotions',
  validate({
    startDate: customJoi.date().optional(),
    endDate: customJoi.date().optional(),
    promotionType: customJoi.string().valid('coupon', 'flash_sale', 'pricing_rule').optional()
  }, 'query'),
  getPromotionAnalytics
);

// Seller performance
router.get('/sellers',
  validate(sellerFilterSchema, 'query'),
  getSellerPerformance
);

// Dashboard overview
router.get('/dashboard',
  validate({
    startDate: customJoi.date().optional(),
    endDate: customJoi.date().optional()
  }, 'query'),
  getDashboardOverview
);

// Customer analytics
router.get('/customers',
  validate(dateRangeSchema, 'query'),
  getCustomerAnalytics
);

// Real-time metrics
router.get('/realtime',
  getRealTimeMetrics
);

module.exports = router;
