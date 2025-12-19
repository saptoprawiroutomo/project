const express = require('express');
const router = express.Router();
const {
  createCoupon,
  getCoupons,
  validateCoupon,
  updateCoupon,
  createFlashSale,
  getFlashSales,
  getActiveFlashSales,
  createPricingRule,
  getPricingRules,
  calculateOrderPricing,
  getProductPricing,
  getPromotionAnalytics
} = require('../controllers/promotionController');
const { protect, admin } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { apiLimiter, adminLimiter } = require('../middleware/rateLimiter');
const { customJoi, commonPatterns } = require('../middleware/validation');

// Apply input sanitization
router.use(sanitizeInput);

// Validation schemas
const couponSchema = customJoi.object({
  code: customJoi.string().required().max(20).uppercase(),
  name: commonPatterns.name.required().max(100),
  description: commonPatterns.text.optional().max(500),
  type: customJoi.string().required().valid('percentage', 'fixed_amount', 'free_shipping'),
  value: customJoi.number().required().min(0),
  maxDiscount: customJoi.number().min(0).optional(),
  usageLimit: customJoi.number().integer().min(1).optional(),
  userUsageLimit: customJoi.number().integer().min(1).default(1),
  startDate: customJoi.date().required(),
  endDate: customJoi.date().required(),
  minOrderAmount: customJoi.number().min(0).default(0),
  maxOrderAmount: customJoi.number().min(0).optional(),
  applicableProducts: customJoi.array().items(commonPatterns.objectId).optional(),
  applicableCategories: customJoi.array().items(customJoi.string()).optional(),
  excludedProducts: customJoi.array().items(commonPatterns.objectId).optional(),
  eligibleUsers: customJoi.array().items(commonPatterns.objectId).optional(),
  newUsersOnly: customJoi.boolean().default(false)
});

const flashSaleSchema = customJoi.object({
  name: commonPatterns.name.required().max(100),
  description: commonPatterns.text.optional().max(500),
  startDate: customJoi.date().required(),
  endDate: customJoi.date().required(),
  products: customJoi.array().items(
    customJoi.object({
      productId: commonPatterns.objectId.required(),
      originalPrice: customJoi.number().required().min(0),
      salePrice: customJoi.number().required().min(0),
      stockLimit: customJoi.number().integer().min(0).optional()
    })
  ).min(1).required(),
  maxQuantityPerUser: customJoi.number().integer().min(1).default(1),
  totalStockLimit: customJoi.number().integer().min(0).optional()
});

const pricingRuleSchema = customJoi.object({
  name: commonPatterns.name.required().max(100),
  description: commonPatterns.text.optional().max(500),
  type: customJoi.string().required().valid('bulk_discount', 'buy_x_get_y', 'category_discount', 'user_tier_discount'),
  conditions: customJoi.object({
    minQuantity: customJoi.number().integer().min(1).optional(),
    maxQuantity: customJoi.number().integer().min(1).optional(),
    buyQuantity: customJoi.number().integer().min(1).optional(),
    getQuantity: customJoi.number().integer().min(1).optional(),
    getDiscountPercentage: customJoi.number().min(0).max(100).optional(),
    categories: customJoi.array().items(customJoi.string()).optional(),
    userTiers: customJoi.array().items(customJoi.string().valid('bronze', 'silver', 'gold', 'platinum')).optional(),
    minOrderAmount: customJoi.number().min(0).optional(),
    maxOrderAmount: customJoi.number().min(0).optional()
  }).required(),
  discount: customJoi.object({
    type: customJoi.string().required().valid('percentage', 'fixed_amount'),
    value: customJoi.number().required().min(0),
    maxDiscount: customJoi.number().min(0).optional()
  }).required(),
  applicableProducts: customJoi.array().items(commonPatterns.objectId).optional(),
  excludedProducts: customJoi.array().items(commonPatterns.objectId).optional(),
  startDate: customJoi.date().required(),
  endDate: customJoi.date().required(),
  priority: customJoi.number().integer().default(0),
  stackable: customJoi.boolean().default(false),
  usageLimit: customJoi.number().integer().min(1).optional()
});

const validateCouponSchema = customJoi.object({
  code: customJoi.string().required().max(20),
  orderAmount: customJoi.number().required().min(0)
});

const calculatePricingSchema = customJoi.object({
  items: customJoi.array().items(
    customJoi.object({
      productId: commonPatterns.objectId.required(),
      quantity: customJoi.number().integer().min(1).required()
    })
  ).min(1).required(),
  couponCode: customJoi.string().optional().max(20),
  shippingCost: customJoi.number().min(0).default(0)
});

// Public routes
router.get('/flash-sales/active', 
  apiLimiter,
  getActiveFlashSales
);

router.get('/products/:id/pricing',
  apiLimiter,
  validate({ id: commonPatterns.objectId.required() }, 'params'),
  validate({
    quantity: customJoi.number().integer().min(1).default(1)
  }, 'query'),
  getProductPricing
);

// Protected routes
router.use(protect);

router.post('/coupons/validate',
  apiLimiter,
  validate(validateCouponSchema),
  validateCoupon
);

router.post('/calculate-pricing',
  apiLimiter,
  validate(calculatePricingSchema),
  calculateOrderPricing
);

// Admin routes
router.use(admin);
router.use(adminLimiter);

// Coupon management
router.route('/coupons')
  .get(
    validate({
      page: customJoi.number().integer().min(1).default(1),
      limit: customJoi.number().integer().min(1).max(100).default(20),
      status: customJoi.string().valid('active', 'inactive', 'expired', 'exhausted').optional(),
      type: customJoi.string().valid('percentage', 'fixed_amount', 'free_shipping').optional()
    }, 'query'),
    getCoupons
  )
  .post(validate(couponSchema), createCoupon);

router.route('/coupons/:id')
  .put(
    validate({ id: commonPatterns.objectId.required() }, 'params'),
    validate(couponSchema),
    updateCoupon
  );

// Flash sale management
router.route('/flash-sales')
  .get(
    validate({
      page: customJoi.number().integer().min(1).default(1),
      limit: customJoi.number().integer().min(1).max(100).default(20),
      status: customJoi.string().valid('scheduled', 'active', 'ended', 'cancelled').optional()
    }, 'query'),
    getFlashSales
  )
  .post(validate(flashSaleSchema), createFlashSale);

// Pricing rule management
router.route('/pricing-rules')
  .get(
    validate({
      page: customJoi.number().integer().min(1).default(1),
      limit: customJoi.number().integer().min(1).max(100).default(20),
      type: customJoi.string().valid('bulk_discount', 'buy_x_get_y', 'category_discount', 'user_tier_discount').optional(),
      status: customJoi.string().valid('active', 'inactive', 'expired').optional()
    }, 'query'),
    getPricingRules
  )
  .post(validate(pricingRuleSchema), createPricingRule);

// Analytics
router.get('/analytics',
  validate({
    startDate: customJoi.date().optional(),
    endDate: customJoi.date().optional()
  }, 'query'),
  getPromotionAnalytics
);

module.exports = router;
