const Coupon = require('../models/Coupon');
const FlashSale = require('../models/FlashSale');
const PricingRule = require('../models/PricingRule');
const pricingService = require('../services/pricingService');
const { validationResult } = require('express-validator');

// COUPON MANAGEMENT

// @desc    Create coupon
// @route   POST /api/promotions/coupons
// @access  Private/Admin
const createCoupon = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const coupon = new Coupon({
      ...req.body,
      createdBy: req.user._id
    });

    await coupon.save();

    res.status(201).json({
      success: true,
      data: coupon,
      message: 'Coupon created successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get all coupons
// @route   GET /api/promotions/coupons
// @access  Private/Admin
const getCoupons = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, type } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};
    if (status) filter.status = status;
    if (type) filter.type = type;

    const coupons = await Coupon.find(filter)
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Coupon.countDocuments(filter);

    res.json({
      success: true,
      data: coupons,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Validate coupon
// @route   POST /api/promotions/coupons/validate
// @access  Private
const validateCoupon = async (req, res) => {
  try {
    const { code, orderAmount } = req.body;
    const userId = req.user._id;

    const validation = await pricingService.validateCoupon(code, userId, orderAmount);

    res.json({
      success: true,
      data: validation
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Update coupon
// @route   PUT /api/promotions/coupons/:id
// @access  Private/Admin
const updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!coupon) {
      return res.status(404).json({
        success: false,
        message: 'Coupon not found'
      });
    }

    res.json({
      success: true,
      data: coupon,
      message: 'Coupon updated successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// FLASH SALE MANAGEMENT

// @desc    Create flash sale
// @route   POST /api/promotions/flash-sales
// @access  Private/Admin
const createFlashSale = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const flashSale = new FlashSale({
      ...req.body,
      createdBy: req.user._id
    });

    await flashSale.save();

    res.status(201).json({
      success: true,
      data: flashSale,
      message: 'Flash sale created successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get flash sales
// @route   GET /api/promotions/flash-sales
// @access  Private/Admin
const getFlashSales = async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};
    if (status) filter.status = status;

    const flashSales = await FlashSale.find(filter)
      .populate('products.productId', 'name sku images')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await FlashSale.countDocuments(filter);

    res.json({
      success: true,
      data: flashSales,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get active flash sales
// @route   GET /api/promotions/flash-sales/active
// @access  Public
const getActiveFlashSales = async (req, res) => {
  try {
    const now = new Date();
    
    const flashSales = await FlashSale.find({
      status: 'active',
      startDate: { $lte: now },
      endDate: { $gte: now }
    })
    .populate('products.productId', 'name sku images category')
    .sort({ endDate: 1 });

    res.json({
      success: true,
      data: flashSales
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// PRICING RULE MANAGEMENT

// @desc    Create pricing rule
// @route   POST /api/promotions/pricing-rules
// @access  Private/Admin
const createPricingRule = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const pricingRule = new PricingRule({
      ...req.body,
      createdBy: req.user._id
    });

    await pricingRule.save();

    res.status(201).json({
      success: true,
      data: pricingRule,
      message: 'Pricing rule created successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get pricing rules
// @route   GET /api/promotions/pricing-rules
// @access  Private/Admin
const getPricingRules = async (req, res) => {
  try {
    const { page = 1, limit = 20, type, status } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};
    if (type) filter.type = type;
    if (status) filter.status = status;

    const rules = await PricingRule.find(filter)
      .populate('createdBy', 'name email')
      .sort({ priority: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await PricingRule.countDocuments(filter);

    res.json({
      success: true,
      data: rules,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// PRICING CALCULATION

// @desc    Calculate order pricing
// @route   POST /api/promotions/calculate-pricing
// @access  Private
const calculateOrderPricing = async (req, res) => {
  try {
    const orderData = {
      ...req.body,
      userId: req.user._id
    };

    const pricing = await pricingService.calculateOrderPricing(orderData);

    res.json({
      success: true,
      data: pricing
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get product pricing
// @route   GET /api/promotions/products/:id/pricing
// @access  Public
const getProductPricing = async (req, res) => {
  try {
    const { quantity = 1 } = req.query;
    const userId = req.user ? req.user._id : null;

    const pricing = await pricingService.getProductPricing(
      req.params.id,
      userId,
      parseInt(quantity)
    );

    res.json({
      success: true,
      data: pricing
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ANALYTICS

// @desc    Get promotion analytics
// @route   GET /api/promotions/analytics
// @access  Private/Admin
const getPromotionAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    // Coupon analytics
    const couponStats = await Coupon.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalUsage: { $sum: '$usageCount' },
          totalDiscount: { $sum: { $sum: '$usageHistory.discountAmount' } }
        }
      }
    ]);

    // Flash sale analytics
    const flashSaleStats = await FlashSale.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalSold: { $sum: '$totalSoldCount' }
        }
      }
    ]);

    // Pricing rule analytics
    const ruleStats = await PricingRule.aggregate([
      {
        $match: {
          createdAt: { $gte: start, $lte: end }
        }
      },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          totalApplications: { $sum: '$usageCount' },
          totalDiscount: { $sum: { $sum: '$applications.discountAmount' } }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        coupons: couponStats,
        flashSales: flashSaleStats,
        pricingRules: ruleStats,
        period: { start, end }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  // Coupons
  createCoupon,
  getCoupons,
  validateCoupon,
  updateCoupon,
  
  // Flash Sales
  createFlashSale,
  getFlashSales,
  getActiveFlashSales,
  
  // Pricing Rules
  createPricingRule,
  getPricingRules,
  
  // Pricing
  calculateOrderPricing,
  getProductPricing,
  
  // Analytics
  getPromotionAnalytics
};
