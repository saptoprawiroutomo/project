const inventoryService = require('../services/inventoryService');
const ProductInventory = require('../models/ProductInventory');
const StockMovement = require('../models/StockMovement');
const { validationResult } = require('express-validator');

// @desc    Get inventory for seller's products
// @route   GET /api/inventory
// @access  Private/Seller
const getInventory = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, lowStock } = req.query;
    const sellerId = req.user._id;

    const filter = { sellerId };
    if (status) filter.status = status;
    if (lowStock === 'true') filter.isLowStock = true;

    const skip = (page - 1) * limit;

    const inventory = await ProductInventory.find(filter)
      .populate('productId', 'name sku images price')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await ProductInventory.countDocuments(filter);

    res.json({
      success: true,
      data: inventory,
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

// @desc    Get single inventory item
// @route   GET /api/inventory/:id
// @access  Private/Seller
const getInventoryById = async (req, res) => {
  try {
    const inventory = await ProductInventory.findOne({
      _id: req.params.id,
      sellerId: req.user._id
    }).populate('productId', 'name sku images price description');

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: 'Inventory not found'
      });
    }

    res.json({
      success: true,
      data: inventory
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Initialize inventory for product
// @route   POST /api/inventory/initialize
// @access  Private/Seller
const initializeInventory = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { productId, variantId, initialStock, sku, lowStockThreshold } = req.body;
    const sellerId = req.user._id;

    const inventory = await inventoryService.initializeInventory(
      productId, 
      variantId, 
      sellerId, 
      initialStock, 
      sku
    );

    if (lowStockThreshold) {
      inventory.lowStockThreshold = lowStockThreshold;
      await inventory.save();
    }

    res.status(201).json({
      success: true,
      data: inventory,
      message: 'Inventory initialized successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Add stock to inventory
// @route   POST /api/inventory/:id/add-stock
// @access  Private/Seller
const addStock = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { quantity, reason, cost } = req.body;
    const inventoryId = req.params.id;
    const userId = req.user._id;

    // Get inventory to extract productId and variantId
    const inventory = await ProductInventory.findOne({
      _id: inventoryId,
      sellerId: userId
    });

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: 'Inventory not found'
      });
    }

    const updatedInventory = await inventoryService.addStock(
      inventory.productId,
      inventory.variantId,
      quantity,
      userId,
      reason,
      cost
    );

    res.json({
      success: true,
      data: updatedInventory,
      message: 'Stock added successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Check stock availability
// @route   POST /api/inventory/check-availability
// @access  Private
const checkAvailability = async (req, res) => {
  try {
    const { productId, variantId, quantity } = req.body;

    const availability = await inventoryService.checkAvailability(
      productId,
      variantId,
      quantity
    );

    res.json({
      success: true,
      data: availability
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get low stock items
// @route   GET /api/inventory/low-stock
// @access  Private/Seller
const getLowStockItems = async (req, res) => {
  try {
    const sellerId = req.user._id;
    const lowStockItems = await inventoryService.getLowStockItems(sellerId);

    res.json({
      success: true,
      data: lowStockItems,
      count: lowStockItems.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get inventory analytics
// @route   GET /api/inventory/analytics
// @access  Private/Seller
const getAnalytics = async (req, res) => {
  try {
    const sellerId = req.user._id;
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    const analytics = await inventoryService.getAnalytics(sellerId, start, end);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get stock movement history
// @route   GET /api/inventory/:id/movements
// @access  Private/Seller
const getMovementHistory = async (req, res) => {
  try {
    const { page = 1, limit = 20, type } = req.query;
    const inventoryId = req.params.id;

    // Verify ownership
    const inventory = await ProductInventory.findOne({
      _id: inventoryId,
      sellerId: req.user._id
    });

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: 'Inventory not found'
      });
    }

    const filter = { inventoryId };
    if (type) filter.type = type;

    const movements = await inventoryService.getMovementHistory(filter, {
      page: parseInt(page),
      limit: parseInt(limit)
    });

    const total = await StockMovement.countDocuments(filter);

    res.json({
      success: true,
      data: movements,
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

// @desc    Update inventory settings
// @route   PUT /api/inventory/:id/settings
// @access  Private/Seller
const updateInventorySettings = async (req, res) => {
  try {
    const { lowStockThreshold, reorderPoint, status } = req.body;
    const inventoryId = req.params.id;

    const inventory = await ProductInventory.findOneAndUpdate(
      {
        _id: inventoryId,
        sellerId: req.user._id
      },
      {
        ...(lowStockThreshold !== undefined && { lowStockThreshold }),
        ...(reorderPoint !== undefined && { reorderPoint }),
        ...(status && { status })
      },
      { new: true, runValidators: true }
    );

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: 'Inventory not found'
      });
    }

    res.json({
      success: true,
      data: inventory,
      message: 'Inventory settings updated successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Bulk adjust stock
// @route   POST /api/inventory/bulk-adjust
// @access  Private/Seller
const bulkAdjustStock = async (req, res) => {
  try {
    const { adjustments, reason } = req.body;
    const userId = req.user._id;

    // Validate that all products belong to the seller
    const productIds = adjustments.map(adj => adj.productId);
    const inventories = await ProductInventory.find({
      productId: { $in: productIds },
      sellerId: userId
    });

    if (inventories.length !== adjustments.length) {
      return res.status(403).json({
        success: false,
        message: 'Some products do not belong to you'
      });
    }

    const results = await inventoryService.bulkAdjustStock(adjustments, userId, reason);

    res.json({
      success: true,
      data: results,
      message: 'Bulk stock adjustment completed'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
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
};
