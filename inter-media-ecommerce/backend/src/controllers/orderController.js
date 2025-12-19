const asyncHandler = require('express-async-handler');
const Order = require('../models/Order');

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
const addOrderItems = asyncHandler(async (req, res) => {
  const {
    orderItems,
    shippingAddress,
    paymentMethod,
    itemsPrice,
    taxPrice,
    shippingPrice,
    totalPrice,
  } = req.body;

  if (!orderItems || orderItems.length === 0) {
    res.status(400);
    throw new Error('No order items provided');
  }

  // Validate total price calculation
  const calculatedItemsPrice = orderItems.reduce(
    (acc, item) => acc + item.price * item.qty,
    0
  );

  // Allow small floating point differences
  if (Math.abs(calculatedItemsPrice - (itemsPrice || calculatedItemsPrice)) > 0.01) {
    res.status(400);
    throw new Error('Items price calculation mismatch');
  }

  const calculatedTotal = (itemsPrice || calculatedItemsPrice) + taxPrice + shippingPrice;
  if (Math.abs(calculatedTotal - totalPrice) > 0.01) {
    res.status(400);
    throw new Error('Total price calculation mismatch');
  }

  const order = new Order({
    orderItems: orderItems.map(item => ({
      ...item,
      product: item.product
    })),
    user: req.user._id,
    shippingAddress,
    paymentMethod,
    itemsPrice: itemsPrice || calculatedItemsPrice,
    taxPrice,
    shippingPrice,
    totalPrice,
  });

  const createdOrder = await order.save();

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    data: createdOrder
  });
});

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
const getOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name image');

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order or is admin
  if (req.user.role !== 'admin' && order.user._id.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to view this order');
  }

  res.json({
    success: true,
    data: order
  });
});

// @desc    Update order to paid
// @route   PUT /api/orders/:id/pay
// @access  Private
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

  order.isPaid = true;
  order.paidAt = Date.now();
  
  // Payment result from payment gateway
  order.paymentResult = {
    id: req.body.id,
    status: req.body.status,
    update_time: req.body.update_time,
    email_address: req.body.email_address,
  };

  const updatedOrder = await order.save();
  
  res.json({
    success: true,
    message: 'Order marked as paid',
    data: updatedOrder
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
    .populate('orderItems.product', 'name image');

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
    .populate('orderItems.product', 'name image');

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

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
const updateOrderStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  
  const order = await Order.findById(req.params.id);

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Update status
  order.status = status;
  
  // Update delivery status if delivered
  if (status === 'delivered') {
    order.isDelivered = true;
    order.deliveredAt = Date.now();
  }

  const updatedOrder = await order.save();
  
  res.json({
    success: true,
    message: 'Order status updated successfully',
    data: updatedOrder
  });
});

module.exports = {
  addOrderItems,
  getOrderById,
  updateOrderToPaid,
  getMyOrders,
  getAllOrders,
  updateOrderStatus,
};