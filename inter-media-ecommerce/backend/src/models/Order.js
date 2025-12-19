const mongoose = require('mongoose');

const orderItemSchema = mongoose.Schema({
  name: { 
    type: String, 
    required: true 
  },
  qty: { 
    type: Number, 
    required: true,
    min: 1
  },
  image: { 
    type: String, 
    required: true 
  },
  price: { 
    type: Number, 
    required: true,
    min: 0
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Product',
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User'
  },
  // Item-level status for multi-vendor orders
  status: {
    type: String,
    enum: [
      'pending',
      'confirmed',
      'processing',
      'shipped',
      'delivered',
      'cancelled',
      'returned'
    ],
    default: 'pending'
  },
  trackingNumber: String,
  shippedAt: Date,
  deliveredAt: Date
});

const orderSchema = mongoose.Schema(
  {
    // Order identification
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
      index: true
    },

    // Order items with seller information
    orderItems: [orderItemSchema],

    // Shipping information
    shippingAddress: {
      recipientName: { 
        type: String, 
        required: true 
      },
      phone: { 
        type: String, 
        required: true 
      },
      address: { 
        type: String, 
        required: true 
      },
      city: { 
        type: String, 
        required: true 
      },
      postalCode: { 
        type: String, 
        required: true 
      },
      country: { 
        type: String, 
        required: true,
        default: 'Indonesia'
      },
      province: String,
      district: String,
      notes: String
    },

    // Payment information
    paymentMethod: {
      type: String,
      required: true,
      enum: [
        'credit_card',
        'bank_transfer',
        'echannel',
        'gopay',
        'shopeepay',
        'qris',
        'cstore',
        'akulaku'
      ]
    },

    // Order status with comprehensive lifecycle
    status: {
      type: String,
      required: true,
      enum: [
        'created',        // Order created, waiting for payment
        'payment_pending', // Payment initiated, waiting for completion
        'paid',           // Payment completed successfully
        'confirmed',      // Order confirmed by seller(s)
        'processing',     // Order being prepared
        'shipped',        // Order shipped
        'delivered',      // Order delivered to customer
        'completed',      // Order completed (after delivery confirmation)
        'cancelled',      // Order cancelled (before payment or by seller)
        'refund_requested', // Customer requested refund
        'refund_approved',  // Refund approved by seller/admin
        'refunded',       // Money refunded to customer
        'disputed'        // Order in dispute
      ],
      default: 'created',
      index: true
    },

    // Status history for tracking changes
    statusHistory: [{
      status: {
        type: String,
        required: true
      },
      changedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      changedAt: {
        type: Date,
        default: Date.now
      },
      reason: String,
      notes: String
    }],

    // Pricing breakdown
    itemsPrice: {
      type: Number,
      required: true,
      default: 0.0,
      min: 0
    },
    taxPrice: {
      type: Number,
      required: true,
      default: 0.0,
      min: 0
    },
    shippingPrice: {
      type: Number,
      required: true,
      default: 0.0,
      min: 0
    },
    discountAmount: {
      type: Number,
      default: 0.0,
      min: 0
    },
    totalPrice: {
      type: Number,
      required: true,
      default: 0.0,
      min: 0
    },

    // Promotion tracking
    couponCode: {
      type: String,
      uppercase: true
    },
    appliedDiscounts: {
      flashSale: {
        totalDiscount: { type: Number, default: 0 },
        appliedSales: [{
          flashSaleId: { type: mongoose.Schema.Types.ObjectId, ref: 'FlashSale' },
          productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
          originalPrice: Number,
          salePrice: Number,
          discount: Number
        }]
      },
      rules: {
        totalDiscount: { type: Number, default: 0 },
        appliedRules: [{
          ruleId: { type: mongoose.Schema.Types.ObjectId, ref: 'PricingRule' },
          name: String,
          type: String,
          discount: Number
        }]
      },
      coupon: {
        discount: { type: Number, default: 0 },
        coupon: {
          id: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon' },
          code: String,
          type: String,
          value: Number
        }
      }
    },

    // Payment tracking
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      index: true
    },
    isPaid: {
      type: Boolean,
      required: true,
      default: false,
      index: true
    },
    paidAt: Date,

    // Shipping tracking
    isShipped: {
      type: Boolean,
      default: false
    },
    shippedAt: Date,
    trackingNumber: String,
    shippingCarrier: String,

    // Delivery tracking
    isDelivered: {
      type: Boolean,
      required: true,
      default: false
    },
    deliveredAt: Date,
    deliveryConfirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },

    // Cancellation and refund
    cancellationReason: String,
    cancelledAt: Date,
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    
    refund: {
      requested: {
        type: Boolean,
        default: false
      },
      requestedAt: Date,
      requestedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      reason: String,
      amount: Number,
      status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'processed'],
        default: 'pending'
      },
      processedAt: Date,
      processedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    },

    // Customer feedback
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    review: String,
    reviewedAt: Date,

    // Order notes and special instructions
    customerNotes: String,
    adminNotes: String,
    
    // Timestamps for different stages
    confirmedAt: Date,
    processingStartedAt: Date,
    completedAt: Date,

    // Multi-vendor order support
    sellers: [{
      sellerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      items: [String], // Array of item IDs
      subtotal: Number,
      status: String,
      confirmedAt: Date
    }],

    // Order expiration (for unpaid orders)
    expiresAt: Date
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes for performance
orderSchema.index({ user: 1, status: 1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ paymentId: 1 });
orderSchema.index({ 'sellers.sellerId': 1 });
orderSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Virtual for order age
orderSchema.virtual('orderAge').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24)); // Days
});

// Virtual for can be cancelled
orderSchema.virtual('canBeCancelled').get(function() {
  return ['created', 'payment_pending', 'paid', 'confirmed'].includes(this.status);
});

// Virtual for can request refund
orderSchema.virtual('canRequestRefund').get(function() {
  return ['delivered', 'completed'].includes(this.status) && !this.refund.requested;
});

// Virtual for is refundable
orderSchema.virtual('isRefundable').get(function() {
  const refundableStatuses = ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'];
  return refundableStatuses.includes(this.status) && this.isPaid;
});

// Pre-save middleware
orderSchema.pre('save', function(next) {
  // Generate order number if new
  if (this.isNew && !this.orderNumber) {
    this.orderNumber = this.generateOrderNumber();
  }

  // Set expiration for unpaid orders (24 hours)
  if (this.isNew && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  }

  // Track status changes
  if (this.isModified('status')) {
    this.addStatusHistory(this.status);
    this.updateTimestamps();
  }

  // Calculate totals
  if (this.isModified('orderItems') || this.isModified('shippingPrice') || this.isModified('taxPrice')) {
    this.calculateTotals();
  }

  next();
});

// Generate unique order number
orderSchema.methods.generateOrderNumber = function() {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const day = date.getDate().toString().padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  
  return `ORD${year}${month}${day}${random}`;
};

// Add status to history
orderSchema.methods.addStatusHistory = function(status, changedBy = null, reason = null, notes = null) {
  this.statusHistory.push({
    status,
    changedBy,
    reason,
    notes,
    changedAt: new Date()
  });
};

// Update timestamps based on status
orderSchema.methods.updateTimestamps = function() {
  const now = new Date();
  
  switch (this.status) {
    case 'paid':
      this.isPaid = true;
      this.paidAt = now;
      break;
    case 'confirmed':
      this.confirmedAt = now;
      break;
    case 'processing':
      this.processingStartedAt = now;
      break;
    case 'shipped':
      this.isShipped = true;
      this.shippedAt = now;
      break;
    case 'delivered':
      this.isDelivered = true;
      this.deliveredAt = now;
      break;
    case 'completed':
      this.completedAt = now;
      break;
    case 'cancelled':
      this.cancelledAt = now;
      break;
  }
};

// Calculate order totals
orderSchema.methods.calculateTotals = function() {
  this.itemsPrice = this.orderItems.reduce((total, item) => {
    return total + (item.price * item.qty);
  }, 0);
  
  this.totalPrice = this.itemsPrice + this.taxPrice + this.shippingPrice - this.discountAmount;
};

// Change order status with validation
orderSchema.methods.changeStatus = function(newStatus, changedBy = null, reason = null, notes = null) {
  const validTransitions = this.getValidStatusTransitions();
  
  if (!validTransitions.includes(newStatus)) {
    throw new Error(`Invalid status transition from ${this.status} to ${newStatus}`);
  }
  
  this.status = newStatus;
  this.addStatusHistory(newStatus, changedBy, reason, notes);
  this.updateTimestamps();
  
  return this;
};

// Get valid status transitions from current status
orderSchema.methods.getValidStatusTransitions = function() {
  const transitions = {
    'created': ['payment_pending', 'cancelled'],
    'payment_pending': ['paid', 'cancelled'],
    'paid': ['confirmed', 'refund_requested', 'cancelled'],
    'confirmed': ['processing', 'refund_requested', 'cancelled'],
    'processing': ['shipped', 'refund_requested', 'cancelled'],
    'shipped': ['delivered', 'refund_requested'],
    'delivered': ['completed', 'refund_requested'],
    'completed': ['refund_requested'],
    'cancelled': [], // Terminal state
    'refund_requested': ['refund_approved', 'paid'], // Can reject refund
    'refund_approved': ['refunded'],
    'refunded': [], // Terminal state
    'disputed': ['refund_approved', 'completed'] // Admin resolution
  };
  
  return transitions[this.status] || [];
};

// Check if order can transition to specific status
orderSchema.methods.canTransitionTo = function(newStatus) {
  return this.getValidStatusTransitions().includes(newStatus);
};

// Request refund
orderSchema.methods.requestRefund = function(reason, requestedBy) {
  if (!this.canRequestRefund) {
    throw new Error('Refund cannot be requested for this order');
  }
  
  this.refund.requested = true;
  this.refund.requestedAt = new Date();
  this.refund.requestedBy = requestedBy;
  this.refund.reason = reason;
  this.refund.amount = this.totalPrice;
  
  this.changeStatus('refund_requested', requestedBy, 'Customer requested refund');
  
  return this;
};

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;