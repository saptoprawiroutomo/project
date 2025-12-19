const asyncHandler = require('express-async-handler');
const Inventory = require('../models/Inventory');
const Product = require('../models/Product');
const inventoryService = require('../services/inventoryService');
const { logger } = require('../utils/logger');

// @desc    Get inventory for seller's products
// @route   GET /api/inventory
// @access  Private/Seller
const getInventory = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    sort = '-lastMovement',
    status,
    search
  } = req.query;

  // Build filter
  const filter = { sellerId: req.user._id };

  if (status === 'low_stock') {
    filter.isLowStock = true;
  } else if (status === 'out_of_stock') {
    filter.isOutOfStock = true;
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Build aggregation pipeline
  const pipeline = [
    { $match: filter },
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'product'
      }
    },
    { $unwind: '$product' }
  ];

  // Add search filter if provided
  if (search) {
    pipeline.push({
      $match: {
        'product.name': { $regex: search, $options: 'i' }
      }
    });
  }

  // Add sorting and pagination
  pipeline.push(
    { $sort: { [sort.replace('-', '')]: sort.startsWith('-') ? -1 : 1 } },
    { $skip: skip },
    { $limit: parseInt(limit) }
  );

  const inventory = await Inventory.aggregate(pipeline);

  // Get total count for pagination
  const totalPipeline = [...pipeline.slice(0, -2)];
  totalPipeline.push({ $count: 'total' });
  const totalResult = await Inventory.aggregate(totalPipeline);
  const total = totalResult[0]?.total || 0;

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
});

// @desc    Get inventory summary for seller
// @route   GET /api/inventory/summary
// @access  Private/Seller
const getInventorySummary = asyncHandler(async (req, res) => {
  try {
    const summary = await inventoryService.getInventorySummary(req.user._id);
    const alerts = await inventoryService.getLowStockAlerts(req.user._id);

    res.json({
      success: true,
      data: {
        ...summary,
        alerts: alerts.totalAlerts,
        lowStockItems: alerts.lowStock.length,
        outOfStockItems: alerts.outOfStock.length
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to get inventory summary: ${error.message}`);
  }
});

// @desc    Get low stock alerts
// @route   GET /api/inventory/alerts
// @access  Private/Seller
const getLowStockAlerts = asyncHandler(async (req, res) => {
  try {
    const alerts = await inventoryService.getLowStockAlerts(req.user._id);

    res.json({
      success: true,
      data: alerts
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to get low stock alerts: ${error.message}`);
  }
});

// @desc    Add stock to product
// @route   POST /api/inventory/:productId/add-stock
// @access  Private/Seller
const addStock = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { quantity, reason, unitCost, type = 'restock' } = req.body;

  // Verify product ownership
  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to manage inventory for this product');
  }

  try {
    const inventory = await inventoryService.addStock(
      productId,
      quantity,
      reason,
      req.user._id,
      { type, unitCost }
    );

    logger.info('Stock added successfully', {
      productId,
      quantity,
      userId: req.user._id,
      newTotalStock: inventory.totalStock
    });

    res.json({
      success: true,
      message: 'Stock added successfully',
      data: {
        productId: inventory.productId,
        totalStock: inventory.totalStock,
        availableStock: inventory.availableStock,
        reservedStock: inventory.reservedStock,
        lastMovement: inventory.movements[inventory.movements.length - 1]
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to add stock: ${error.message}`);
  }
});

// @desc    Adjust stock for product
// @route   PUT /api/inventory/:productId/adjust
// @access  Private/Seller
const adjustStock = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { quantity, reason } = req.body;

  // Verify product ownership
  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to manage inventory for this product');
  }

  try {
    const inventory = await inventoryService.adjustStock(
      productId,
      quantity,
      reason,
      req.user._id
    );

    logger.info('Stock adjusted successfully', {
      productId,
      newQuantity: quantity,
      userId: req.user._id
    });

    res.json({
      success: true,
      message: 'Stock adjusted successfully',
      data: {
        productId: inventory.productId,
        totalStock: inventory.totalStock,
        availableStock: inventory.availableStock,
        reservedStock: inventory.reservedStock,
        lastMovement: inventory.movements[inventory.movements.length - 1]
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to adjust stock: ${error.message}`);
  }
});

// @desc    Get stock movements for product
// @route   GET /api/inventory/:productId/movements
// @access  Private/Seller
const getStockMovements = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { page = 1, limit = 20, type } = req.query;

  // Verify product ownership
  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to view inventory for this product');
  }

  const inventory = await Inventory.findOne({ productId })
    .populate('movements.performedBy', 'name role');

  if (!inventory) {
    res.status(404);
    throw new Error('Inventory not found for this product');
  }

  // Filter movements by type if specified
  let movements = inventory.movements;
  if (type) {
    movements = movements.filter(m => m.type === type);
  }

  // Sort by date (newest first)
  movements.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  // Paginate
  const skip = (page - 1) * limit;
  const paginatedMovements = movements.slice(skip, skip + parseInt(limit));

  res.json({
    success: true,
    data: {
      productId: inventory.productId,
      currentStock: {
        total: inventory.totalStock,
        available: inventory.availableStock,
        reserved: inventory.reservedStock
      },
      movements: paginatedMovements,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: movements.length,
        pages: Math.ceil(movements.length / limit)
      }
    }
  });
});

// @desc    Update inventory settings
// @route   PUT /api/inventory/:productId/settings
// @access  Private/Seller
const updateInventorySettings = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { 
    lowStockThreshold, 
    reorderPoint, 
    reorderQuantity,
    trackingEnabled,
    allowNegativeStock
  } = req.body;

  // Verify product ownership
  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to manage inventory for this product');
  }

  const inventory = await Inventory.findOne({ productId });
  if (!inventory) {
    res.status(404);
    throw new Error('Inventory not found for this product');
  }

  // Update settings
  if (lowStockThreshold !== undefined) inventory.lowStockThreshold = lowStockThreshold;
  if (reorderPoint !== undefined) inventory.reorderPoint = reorderPoint;
  if (reorderQuantity !== undefined) inventory.reorderQuantity = reorderQuantity;
  if (trackingEnabled !== undefined) inventory.trackingEnabled = trackingEnabled;
  if (allowNegativeStock !== undefined) inventory.allowNegativeStock = allowNegativeStock;

  await inventory.save();

  logger.info('Inventory settings updated', {
    productId,
    userId: req.user._id,
    settings: { lowStockThreshold, reorderPoint, reorderQuantity, trackingEnabled, allowNegativeStock }
  });

  res.json({
    success: true,
    message: 'Inventory settings updated successfully',
    data: {
      productId: inventory.productId,
      lowStockThreshold: inventory.lowStockThreshold,
      reorderPoint: inventory.reorderPoint,
      reorderQuantity: inventory.reorderQuantity,
      trackingEnabled: inventory.trackingEnabled,
      allowNegativeStock: inventory.allowNegativeStock
    }
  });
});

// @desc    Get inventory report
// @route   GET /api/inventory/report
// @access  Private/Seller
const getInventoryReport = asyncHandler(async (req, res) => {
  const { startDate, endDate, type } = req.query;

  try {
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    const report = await Inventory.getInventoryReport(req.user._id, start, end);

    // Filter by movement type if specified
    const filteredReport = type ? report.filter(r => r._id === type) : report;

    res.json({
      success: true,
      data: {
        period: {
          startDate: start,
          endDate: end
        },
        movements: filteredReport,
        summary: {
          totalMovements: filteredReport.reduce((sum, r) => sum + r.count, 0),
          totalQuantity: filteredReport.reduce((sum, r) => sum + Math.abs(r.totalQuantity), 0),
          totalValue: filteredReport.reduce((sum, r) => sum + (r.totalValue || 0), 0)
        }
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to generate inventory report: ${error.message}`);
  }
});

// @desc    Initialize inventory for new product (Admin/Seller)
// @route   POST /api/inventory/initialize
// @access  Private/Seller
const initializeInventory = asyncHandler(async (req, res) => {
  const { productId, initialStock = 0, unitCost = 0 } = req.body;

  // Verify product ownership
  const product = await Product.findById(productId);
  if (!product) {
    res.status(404);
    throw new Error('Product not found');
  }

  if (product.user.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to initialize inventory for this product');
  }

  try {
    const inventory = await inventoryService.initializeInventory(
      productId,
      req.user._id,
      initialStock,
      unitCost,
      req.user._id
    );

    logger.info('Inventory initialized', {
      productId,
      initialStock,
      unitCost,
      userId: req.user._id
    });

    res.status(201).json({
      success: true,
      message: 'Inventory initialized successfully',
      data: inventory.getStockSummary()
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to initialize inventory: ${error.message}`);
  }
});

module.exports = {
  getInventory,
  getInventorySummary,
  getLowStockAlerts,
  addStock,
  adjustStock,
  getStockMovements,
  updateInventorySettings,
  getInventoryReport,
  initializeInventory
};
