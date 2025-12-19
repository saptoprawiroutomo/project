const asyncHandler = require('express-async-handler');
const { v4: uuidv4 } = require('uuid');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const User = require('../models/User');
const midtransService = require('../services/midtransService');
const inventoryService = require('../services/inventoryService');
const { logger } = require('../utils/logger');
const { logSecurityEvent } = require('../utils/securityLogger');

// @desc    Create payment for order
// @route   POST /api/payments/create
// @access  Private
const createPayment = asyncHandler(async (req, res) => {
  const { orderId, paymentMethod, idempotencyKey } = req.body;

  // Check for existing payment with same idempotency key
  if (idempotencyKey) {
    const existingPayment = await Payment.findOne({ idempotencyKey });
    if (existingPayment) {
      return res.json({
        success: true,
        message: 'Payment already exists',
        data: existingPayment
      });
    }
  }

  // Get order with user details
  const order = await Order.findById(orderId)
    .populate('user', 'name email')
    .populate('orderItems.product', 'name');

  if (!order) {
    res.status(404);
    throw new Error('Order not found');
  }

  // Check if user owns the order
  if (order.user._id.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to create payment for this order');
  }

  // Check if order can be paid
  if (!['created', 'payment_pending'].includes(order.status)) {
    res.status(400);
    throw new Error(`Cannot create payment for order with status: ${order.status}`);
  }

  // Check if payment already exists for this order
  const existingPayment = await Payment.findOne({ 
    orderId: order._id,
    status: { $in: ['pending', 'processing', 'completed'] }
  });

  if (existingPayment) {
    res.status(400);
    throw new Error('Active payment already exists for this order');
  }

  try {
    // Generate unique payment ID
    const paymentId = uuidv4();

    // Create payment record
    const payment = new Payment({
      paymentId,
      orderId: order._id,
      userId: req.user._id,
      amount: order.totalPrice,
      currency: 'IDR',
      paymentType: paymentMethod,
      status: 'pending',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      idempotencyKey: idempotencyKey || uuidv4(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    });

    // Create Midtrans transaction
    let midtransResult;
    
    if (paymentMethod === 'snap' || !paymentMethod) {
      // Use Snap for general payment page
      midtransResult = await midtransService.createTransaction(order, { paymentMethod: 'snap' });
    } else {
      // Use Core API for specific payment methods
      midtransResult = await midtransService.createDirectPayment(order, paymentMethod);
    }

    // Update payment with Midtrans data
    payment.midtrans.transactionId = midtransResult.transactionId;
    
    if (midtransResult.token) {
      payment.metadata.snapToken = midtransResult.token;
      payment.metadata.redirectUrl = midtransResult.redirectUrl;
    }
    
    if (midtransResult.transaction) {
      payment.updateFromMidtrans(midtransResult.transaction);
    }

    await payment.save();

    // Update order status and link payment
    order.status = 'payment_pending';
    order.paymentId = payment._id;
    order.addStatusHistory('payment_pending', req.user._id, 'Payment created');
    await order.save();

    // Log payment creation
    logger.info('Payment created successfully', {
      paymentId: payment.paymentId,
      orderId: order._id,
      userId: req.user._id,
      amount: payment.amount,
      paymentMethod
    });

    res.status(201).json({
      success: true,
      message: 'Payment created successfully',
      data: {
        paymentId: payment.paymentId,
        transactionId: payment.midtrans.transactionId,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        paymentMethod: payment.paymentType,
        expiresAt: payment.expiresAt,
        snapToken: payment.metadata.snapToken,
        redirectUrl: payment.metadata.redirectUrl,
        paymentInstructions: getPaymentInstructions(paymentMethod, midtransResult.transaction)
      }
    });

  } catch (error) {
    logger.error('Payment creation failed', {
      orderId,
      userId: req.user._id,
      paymentMethod,
      error: error.message
    });

    res.status(500);
    throw new Error(`Failed to create payment: ${error.message}`);
  }
});

// @desc    Get payment status
// @route   GET /api/payments/:paymentId/status
// @access  Private
const getPaymentStatus = asyncHandler(async (req, res) => {
  const { paymentId } = req.params;

  const payment = await Payment.findOne({ paymentId })
    .populate('orderId', 'orderNumber status')
    .populate('userId', 'name email');

  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }

  // Check if user owns the payment or is admin
  if (payment.userId._id.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to view this payment');
  }

  // Get fresh status from Midtrans if payment is still pending
  if (['pending', 'processing'].includes(payment.status)) {
    try {
      const midtransStatus = await midtransService.getTransactionStatus(payment.midtrans.transactionId);
      
      // Update payment status if changed
      const oldStatus = payment.status;
      payment.updateFromMidtrans(midtransStatus);
      
      if (payment.status !== oldStatus) {
        await payment.save();
        
        // Update order status if payment completed
        if (payment.status === 'completed') {
          await updateOrderOnPaymentSuccess(payment);
        }
      }
    } catch (error) {
      logger.warn('Failed to get fresh payment status from Midtrans', {
        paymentId,
        error: error.message
      });
    }
  }

  res.json({
    success: true,
    data: {
      paymentId: payment.paymentId,
      orderId: payment.orderId._id,
      orderNumber: payment.orderId.orderNumber,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      paymentType: payment.paymentType,
      createdAt: payment.createdAt,
      expiresAt: payment.expiresAt,
      completedAt: payment.completedAt,
      midtrans: {
        transactionId: payment.midtrans.transactionId,
        transactionStatus: payment.midtrans.transactionStatus,
        fraudStatus: payment.midtrans.fraudStatus,
        paymentCode: payment.midtrans.paymentCode,
        vaNumber: payment.midtrans.vaNumber
      }
    }
  });
});

// @desc    Cancel payment
// @route   POST /api/payments/:paymentId/cancel
// @access  Private
const cancelPayment = asyncHandler(async (req, res) => {
  const { paymentId } = req.params;
  const { reason } = req.body;

  const payment = await Payment.findOne({ paymentId }).populate('orderId');

  if (!payment) {
    res.status(404);
    throw new Error('Payment not found');
  }

  // Check if user owns the payment
  if (payment.userId.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to cancel this payment');
  }

  // Check if payment can be cancelled
  if (!payment.canBeCancelled) {
    res.status(400);
    throw new Error('Payment cannot be cancelled');
  }

  try {
    // Cancel in Midtrans
    await midtransService.cancelTransaction(payment.midtrans.transactionId);

    // Update payment status
    payment.status = 'cancelled';
    payment.cancelledAt = new Date();
    payment.addAttempt('cancelled', null, { reason, cancelledBy: req.user._id });
    await payment.save();

    // Update order status
    const order = payment.orderId;
    order.changeStatus('cancelled', req.user._id, reason || 'Payment cancelled by user');
    await order.save();

    logger.info('Payment cancelled successfully', {
      paymentId,
      orderId: order._id,
      userId: req.user._id,
      reason
    });

    res.json({
      success: true,
      message: 'Payment cancelled successfully',
      data: {
        paymentId: payment.paymentId,
        status: payment.status,
        cancelledAt: payment.cancelledAt
      }
    });

  } catch (error) {
    logger.error('Payment cancellation failed', {
      paymentId,
      error: error.message
    });

    res.status(500);
    throw new Error(`Failed to cancel payment: ${error.message}`);
  }
});

// @desc    Handle Midtrans webhook notification
// @route   POST /api/payments/webhook/midtrans
// @access  Public (but verified)
const handleMidtransWebhook = asyncHandler(async (req, res) => {
  const notification = req.body;

  logger.info('Received Midtrans webhook', {
    orderId: notification.order_id,
    transactionStatus: notification.transaction_status,
    fraudStatus: notification.fraud_status
  });

  try {
    // Process webhook notification
    const transactionStatus = await midtransService.processWebhookNotification(notification);

    // Find payment by transaction ID
    const payment = await Payment.findOne({
      'midtrans.transactionId': notification.order_id
    }).populate('orderId');

    if (!payment) {
      logger.warn('Payment not found for webhook notification', {
        transactionId: notification.order_id
      });
      return res.status(404).json({
        success: false,
        message: 'Payment not found'
      });
    }

    // Log webhook
    await payment.addWebhookLog('notification', notification, false);

    // Update payment status
    const oldStatus = payment.status;
    payment.updateFromMidtrans(transactionStatus);
    await payment.save();

    // Update order if payment status changed
    if (payment.status !== oldStatus) {
      await updateOrderOnPaymentStatusChange(payment, oldStatus);
    }

    // Mark webhook as processed
    const lastWebhookLog = payment.webhookLogs[payment.webhookLogs.length - 1];
    lastWebhookLog.processed = true;
    lastWebhookLog.processedAt = new Date();
    await payment.save();

    logger.info('Webhook processed successfully', {
      paymentId: payment.paymentId,
      oldStatus,
      newStatus: payment.status
    });

    res.json({
      success: true,
      message: 'Webhook processed successfully'
    });

  } catch (error) {
    logger.error('Webhook processing failed', {
      orderId: notification.order_id,
      error: error.message
    });

    // Log security event for failed webhook processing
    logSecurityEvent(req, 'webhook_processing_failed', {
      orderId: notification.order_id,
      error: error.message
    }, null, 'medium');

    res.status(500).json({
      success: false,
      message: 'Webhook processing failed'
    });
  }
});

// @desc    Get available payment methods
// @route   GET /api/payments/methods
// @access  Public
const getPaymentMethods = asyncHandler(async (req, res) => {
  const methods = midtransService.getAvailablePaymentMethods();

  res.json({
    success: true,
    data: methods
  });
});

// Helper function to update order on payment success
const updateOrderOnPaymentSuccess = async (payment) => {
  const order = await Order.findById(payment.orderId);
  if (order && order.status === 'payment_pending') {
    // Confirm sale in inventory (deduct from total stock)
    try {
      const inventoryItems = order.orderItems.map(item => ({
        productId: item.product,
        variantId: item.variantId || null,
        quantity: item.qty
      }));
      
      await inventoryService.confirmSale(inventoryItems, order._id, order.user);
      
      logger.info('Inventory sale confirmed for order', {
        orderId: order._id,
        paymentId: payment.paymentId
      });
    } catch (error) {
      logger.error('Failed to confirm inventory sale', {
        orderId: order._id,
        paymentId: payment.paymentId,
        error: error.message
      });
      // Continue with order update even if inventory fails
    }

    order.changeStatus('paid', null, 'Payment completed successfully');
    order.isPaid = true;
    order.paidAt = new Date();
    await order.save();

    logger.info('Order updated on payment success', {
      orderId: order._id,
      paymentId: payment.paymentId
    });
  }
};

// Helper function to update order on payment status change
const updateOrderOnPaymentStatusChange = async (payment, oldStatus) => {
  const order = await Order.findById(payment.orderId);
  if (!order) return;

  switch (payment.status) {
    case 'completed':
      if (order.status === 'payment_pending') {
        await updateOrderOnPaymentSuccess(payment);
      }
      break;
    
    case 'failed':
    case 'cancelled':
    case 'expired':
      if (['created', 'payment_pending'].includes(order.status)) {
        order.changeStatus('cancelled', null, `Payment ${payment.status}`);
        await order.save();
      }
      break;
  }
};

// Helper function to get payment instructions
const getPaymentInstructions = (paymentMethod, transactionData) => {
  if (!transactionData) return null;

  const instructions = {
    bank_transfer: {
      type: 'Bank Transfer',
      steps: [
        'Transfer to the provided virtual account number',
        'Use the exact amount shown',
        'Payment will be confirmed automatically'
      ],
      vaNumber: transactionData.va_numbers?.[0]?.va_number,
      bank: transactionData.va_numbers?.[0]?.bank
    },
    echannel: {
      type: 'Mandiri Bill Payment',
      steps: [
        'Login to Mandiri Internet Banking',
        'Select Bill Payment',
        'Enter company code and bill key'
      ],
      companyCode: transactionData.biller_code,
      billKey: transactionData.bill_key
    },
    cstore: {
      type: 'Convenience Store',
      steps: [
        'Visit the nearest convenience store',
        'Provide the payment code to cashier',
        'Pay the exact amount'
      ],
      paymentCode: transactionData.payment_code,
      store: 'Indomaret/Alfamart'
    }
  };

  return instructions[paymentMethod] || null;
};

module.exports = {
  createPayment,
  getPaymentStatus,
  cancelPayment,
  handleMidtransWebhook,
  getPaymentMethods
};
