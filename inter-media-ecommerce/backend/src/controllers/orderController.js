const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Product = require('../models/Product');
const inventoryService = require('../services/inventoryService');
const shippingService = require('../services/shippingService');
const pricingService = require('../services/pricingService');
const { logger } = require('../utils/logger');

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
const addOrderItems = asyncHandler(async (req, res) => {
  const {
    orderItems,
    shippingAddress,
    paymentMethod,
    couponCode,
    customerNotes
  } = req.body;

  if (!orderItems || orderItems.length === 0) {
    res.status(400);
    throw new Error('No order items provided');
  }

  // Validate and enrich order items with seller information
  const enrichedOrderItems = [];
  const sellers = new Map();

  for (const item of orderItems) {
    const product = await Product.findById(item.product).populate('user', '_id name storeName');
    
    if (!product) {
      res.status(404);
      throw new Error(`Product not found: ${item.product}`);
    }

    if (product.countInStock < item.qty) {
      res.status(400);
      throw new Error(`Insufficient stock for product: ${product.name}`);
    }

    const enrichedItem = {
      name: item.name || product.name,
      qty: item.qty,
      image: item.image || product.image,
      price: item.price || product.price,
      product: item.product,
      seller: product.user._id,
      status: 'pending'
    };

    enrichedOrderItems.push(enrichedItem);

    // Track sellers and their items
    const sellerId = product.user._id.toString();
    if (!sellers.has(sellerId)) {
      sellers.set(sellerId, {
        sellerId: product.user._id,
        items: [],
        subtotal: 0,
        status: 'pending'
      });
    }
    
    const sellerData = sellers.get(sellerId);
    sellerData.items.push(enrichedItem.product.toString());
    sellerData.subtotal += enrichedItem.price * enrichedItem.qty;
  });

  // Calculate pricing with promotions using pricing service
  const orderData = {
    items: enrichedOrderItems.map(item => ({
      productId: item.product,
      quantity: item.qty,
      price: item.price,
      category: item.category // Add if available
    })),
    userId: req.user._id,
    couponCode,
    shippingCost: 0 // Will be calculated by shipping service
  };

  // Anti-abuse validation
  const abuseCheck = await pricingService.validateOrderForAbuse(orderData, req.user._id);
  if (!abuseCheck.valid) {
    res.status(400);
    throw new Error(`Order validation failed: ${abuseCheck.violations.map(v => v.message).join(', ')}`);
  }

  // Calculate final pricing
  const pricing = await pricingService.calculateOrderPricing(orderData);

  // Create order with calculated pricing
  const order = new Order({
    user: req.user._id,
    orderItems: enrichedOrderItems,
    shippingAddress: {
      recipientName: shippingAddress.recipientName || req.user.name,
      phone: shippingAddress.phone,
      address: shippingAddress.address,
      city: shippingAddress.city,
      postalCode: shippingAddress.postalCode,
      country: shippingAddress.country || 'Indonesia',
      province: shippingAddress.province,
      district: shippingAddress.district,
      notes: shippingAddress.notes
    },
    paymentMethod,
    itemsPrice: pricing.subtotal,
    taxPrice: 0, // Add tax calculation if needed
    shippingPrice: pricing.shippingCost,
    totalPrice: pricing.total,
    discountAmount: pricing.totalDiscount,
    couponCode: couponCode,
    appliedDiscounts: {
      flashSale: pricing.discounts.flashSale,
      rules: pricing.discounts.rules,
      coupon: pricing.discounts.coupon
    },
    customerNotes,
    sellers: Array.from(sellers.values()),
    status: 'created'
  });

  const createdOrder = await order.save();

  // Reserve inventory for order items using inventory service
  try {
    const inventoryItems = enrichedOrderItems.map(item => ({
      productId: item.product,
      variantId: item.variantId || null,
      quantity: item.qty
    }));
    
    await inventoryService.reserveStock(inventoryItems, createdOrder._id, req.user._id);
  } catch (error) {
    // Rollback order creation if inventory reservation fails
    await Order.findByIdAndDelete(createdOrder._id);
    res.status(500);
    throw new Error(`Failed to reserve inventory: ${error.message}`);
  }

  // Record discount usage
  try {
    await pricingService.recordDiscountUsage(orderData, pricing.discounts, createdOrder._id);
  } catch (error) {
    logger.warn('Failed to record discount usage', {
      orderId: createdOrder._id,
      error: error.message
    });
  }

  logger.info('Order created successfully', {
    orderId: createdOrder._id,
    orderNumber: createdOrder.orderNumber,
    userId: req.user._id,
    totalPrice: createdOrder.totalPrice,
    discountAmount: pricing.totalDiscount,
    itemCount: enrichedOrderItems.length
  });

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    data: {
      ...createdOrder.toObject(),
      pricingBreakdown: pricing.breakdown
    }
  });
});

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name image')
    .populate('orderItems.seller', 'name storeName')
    .populate('paymentId')
    .populate('statusHistory.changedBy', 'name role');

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order or is admin/seller
  const canView = 
    order.user._id.toString() === req.user._id.toString() ||
    req.user.role === 'admin' ||
    (req.user.role === 'seller' && order.sellers.some(s => s.sellerId.toString() === req.user._id.toString()));

  if (!canView) {
    res.status(403);
    throw new Error('Not authorized to view this order');
  }

  res.json({
    success: true,
    data: order
  });
});

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private (Admin/Seller)
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status, reason, notes } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check authorization
  const canUpdate = 
    req.user.role === 'admin' ||
    (req.user.role === 'seller' && order.sellers.some(s => s.sellerId.toString() === req.user._id.toString()));

  if (!canUpdate) {
    res.status(403);
    throw new Error('Not authorized to update this order');
  }

  // Validate status transition
  if (!order.canTransitionTo(status)) {
    res.status(400);
    throw new Error(`Invalid status transition from ${order.status} to ${status}`);
  }

  // Update order status
  order.changeStatus(status, req.user._id, reason, notes);
  await order.save();

  logger.info('Order status updated', {
    orderId: order._id,
    orderNumber: order.orderNumber,
    oldStatus: order.statusHistory[order.statusHistory.length - 2]?.status,
    newStatus: status,
    updatedBy: req.user._id,
    reason
  });

  res.json({
    success: true,
    message: 'Order status updated successfully',
    data: {
      orderId: order._id,
      orderNumber: order.orderNumber,
      status: order.status,
      updatedAt: new Date(),
      updatedBy: req.user.name
    }
  });
});

// @desc    Get logged in user orders
// @route   GET /api/orders/myorders
// @access  Private
const getMyOrders = asyncHandler(async (req, res) => {
  const { 
    status, 
    page = 1, 
    limit = 10, 
    sort = '-createdAt',
    startDate,
    endDate
  } = req.query;

  // Build filter
  const filter = { user: req.user._id };

  if (status) {
    filter.status = status;
  }

  // Date range filter
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Execute query
  const orders = await Order.find(filter)
    .sort(sort)
    .limit(limit * 1)
    .skip(skip)
    .populate('orderItems.product', 'name image')
    .populate('paymentId', 'status paymentType');

  // Get total count
  const total = await Order.countDocuments(filter);

  res.json({
    success: true,
    data: orders,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Get all orders (Admin only)
// @route   GET /api/orders/admin/all
// @access  Private/Admin
const getAllOrders = asyncHandler(async (req, res) => {
  const { 
    status, 
    userId,
    sellerId,
    page = 1, 
    limit = 10, 
    sort = '-createdAt',
    startDate,
    endDate
  } = req.query;

  // Build filter
  const filter = {};

  if (status) filter.status = status;
  if (userId) filter.user = userId;
  if (sellerId) filter['sellers.sellerId'] = sellerId;

  // Date range filter
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Execute query
  const orders = await Order.find(filter)
    .sort(sort)
    .limit(limit * 1)
    .skip(skip)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name image')
    .populate('orderItems.seller', 'name storeName')
    .populate('paymentId', 'status paymentType amount');

  // Get total count
  const total = await Order.countDocuments(filter);

  res.json({
    success: true,
    data: orders,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Get seller orders
// @route   GET /api/orders/seller/orders
// @access  Private/Seller
const getSellerOrders = asyncHandler(async (req, res) => {
  const { 
    status, 
    page = 1, 
    limit = 10, 
    sort = '-createdAt',
    startDate,
    endDate
  } = req.query;

  // Build filter for orders containing seller's products
  const filter = {
    'sellers.sellerId': req.user._id
  };

  if (status) {
    filter.status = status;
  }

  // Date range filter
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Execute query
  const orders = await Order.find(filter)
    .sort(sort)
    .limit(limit * 1)
    .skip(skip)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name image')
    .populate('paymentId', 'status paymentType amount');

  // Filter order items to show only seller's products
  const filteredOrders = orders.map(order => {
    const orderObj = order.toObject();
    orderObj.orderItems = orderObj.orderItems.filter(
      item => item.seller.toString() === req.user._id.toString()
    );
    return orderObj;
  });

  // Get total count
  const total = await Order.countDocuments(filter);

  res.json({
    success: true,
    data: filteredOrders,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Cancel order
// @route   POST /api/orders/:id/cancel
// @access  Private
const cancelOrder = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  const order = await Order.findById(req.params.id).populate('paymentId');

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order
  if (order.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to cancel this order');
  }

  // Check if order can be cancelled
  if (!order.canBeCancelled) {
    res.status(400);
    throw new Error(`Order cannot be cancelled. Current status: ${order.status}`);
  }

  // Cancel payment if exists and is active
  if (order.paymentId && ['pending', 'processing'].includes(order.paymentId.status)) {
    try {
      const midtransService = require('../services/midtransService');
      await midtransService.cancelTransaction(order.paymentId.midtrans.transactionId);
      
      order.paymentId.status = 'cancelled';
      await order.paymentId.save();
    } catch (error) {
      logger.warn('Failed to cancel payment during order cancellation', {
        orderId: order._id,
        paymentId: order.paymentId._id,
        error: error.message
      });
    }
  }

  // Release inventory reservations using inventory service
  try {
    const inventoryItems = order.orderItems.map(item => ({
      productId: item.product,
      variantId: item.variantId || null,
      quantity: item.qty
    }));
    
    await inventoryService.releaseReservation(inventoryItems, order._id, req.user._id, reason || 'Order cancelled');
  } catch (error) {
    logger.warn('Failed to release inventory reservations during cancellation', {
      orderId: order._id,
      error: error.message
    });
  }

  // Update order status
  order.changeStatus('cancelled', req.user._id, reason || 'Cancelled by customer');
  order.cancellationReason = reason;
  order.cancelledBy = req.user._id;
  await order.save();

  logger.info('Order cancelled successfully', {
    orderId: order._id,
    orderNumber: order.orderNumber,
    userId: req.user._id,
    reason
  });

  res.json({
    success: true,
    message: 'Order cancelled successfully',
    data: {
      orderId: order._id,
      orderNumber: order.orderNumber,
      status: order.status,
      cancelledAt: order.cancelledAt,
      reason: order.cancellationReason
    }
  });
});

// @desc    Request refund
// @route   POST /api/orders/:id/refund
// @access  Private
const requestRefund = asyncHandler(async (req, res) => {
  const { reason } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order
  if (order.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to request refund for this order');
  }

  // Check if refund can be requested
  if (!order.canRequestRefund) {
    res.status(400);
    throw new Error('Refund cannot be requested for this order');
  }

  // Request refund
  order.requestRefund(reason, req.user._id);
  await order.save();

  logger.info('Refund requested', {
    orderId: order._id,
    orderNumber: order.orderNumber,
    userId: req.user._id,
    reason,
    amount: order.refund.amount
  });

  res.json({
    success: true,
    message: 'Refund requested successfully',
    data: {
      orderId: order._id,
      orderNumber: order.orderNumber,
      refundAmount: order.refund.amount,
      refundReason: order.refund.reason,
      requestedAt: order.refund.requestedAt
    }
  });
});

// Legacy method for backward compatibility
const updateOrderToPaid = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order or is admin
  if (req.user.role !== 'admin' && order.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to update this order');
  }

  // Check if order is already paid
  if (order.isPaid) {
    res.status(400);
    throw new Error('Order is already paid');
  }

  order.changeStatus('paid', req.user._id, 'Manual payment confirmation');
  order.isPaid = true;
  order.paidAt = Date.now();
  
  const updatedOrder = await order.save();
  
  res.json({
    success: true,
    message: 'Order marked as paid',
    data: updatedOrder
  });
});

// @desc    Create shipping for order
// @route   POST /api/orders/:id/shipping
// @access  Private/Seller
const createOrderShipping = asyncHandler(async (req, res) => {
  const { carrier, service, estimatedPickup } = req.body;

  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user is seller for this order or admin
  const canCreateShipping = 
    req.user.role === 'admin' ||
    (req.user.role === 'seller' && order.sellers.some(s => s.sellerId.toString() === req.user._id.toString()));

  if (!canCreateShipping) {
    res.status(403);
    throw new Error('Not authorized to create shipping for this order');
  }

  // Check if order can be shipped
  if (!['confirmed', 'processing'].includes(order.status)) {
    res.status(400);
    throw new Error(`Cannot create shipping for order with status: ${order.status}`);
  }

  try {
    // Create shipping using shipping service
    const shipping = await shippingService.createShipping(order._id, {
      carrier,
      service,
      estimatedPickup: estimatedPickup ? new Date(estimatedPickup) : undefined
    });

    // Update order status to processing if not already
    if (order.status === 'confirmed') {
      order.changeStatus('processing', req.user._id, 'Shipping created');
      await order.save();
    }

    logger.info('Shipping created for order', {
      orderId: order._id,
      shippingId: shipping._id,
      trackingNumber: shipping.trackingNumber,
      carrier: shipping.carrier
    });

    res.status(201).json({
      success: true,
      message: 'Shipping created successfully',
      data: {
        shippingId: shipping._id,
        trackingNumber: shipping.trackingNumber,
        carrier: shipping.carrier,
        service: shipping.service,
        estimatedDelivery: shipping.estimatedDelivery,
        cost: shipping.cost.totalCost
      }
    });

  } catch (error) {
    logger.error('Failed to create shipping for order', {
      orderId: order._id,
      error: error.message
    });

    res.status(500);
    throw new Error(`Failed to create shipping: ${error.message}`);
  }
});

// @desc    Get shipping rates for order
// @route   GET /api/orders/:id/shipping-rates
// @access  Private
const getOrderShippingRates = asyncHandler(async (req, res) => {
  const { weight } = req.query;

  const order = await Order.findById(req.params.id)
    .populate('orderItems.seller', 'address');

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order or is seller/admin
  const canViewRates = 
    order.user.toString() === req.user._id.toString() ||
    req.user.role === 'admin' ||
    (req.user.role === 'seller' && order.sellers.some(s => s.sellerId.toString() === req.user._id.toString()));

  if (!canViewRates) {
    res.status(403);
    throw new Error('Not authorized to view shipping rates for this order');
  }

  try {
    // Get seller address (first seller for now)
    const seller = order.orderItems[0].seller;
    const origin = {
      city: seller.address?.city || '',
      province: seller.address?.province || '',
      postalCode: seller.address?.postalCode || ''
    };

    const destination = {
      city: order.shippingAddress.city,
      province: order.shippingAddress.province || '',
      postalCode: order.shippingAddress.postalCode
    };

    // Calculate package weight (use provided weight or estimate)
    const packageWeight = weight ? parseFloat(weight) : order.orderItems.length * 0.5; // 500g per item default

    // Get shipping rates
    const rates = await shippingService.calculateShippingRates(
      origin,
      destination,
      packageWeight,
      order.totalPrice
    );

    res.json({
      success: true,
      data: {
        origin,
        destination,
        weight: packageWeight,
        rates
      }
    });

  } catch (error) {
    logger.error('Failed to get shipping rates', {
      orderId: order._id,
      error: error.message
    });

    res.status(500);
    throw new Error(`Failed to get shipping rates: ${error.message}`);
  }
});

module.exports = {
  addOrderItems,
  getOrderById,
  updateOrderStatus,
  getMyOrders,
  getAllOrders,
  getSellerOrders,
  cancelOrder,
  requestRefund,
  updateOrderToPaid, // Keep for backward compatibility
  createOrderShipping,
  getOrderShippingRates
};