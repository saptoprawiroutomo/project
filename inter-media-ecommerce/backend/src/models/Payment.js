const mongoose = require('mongoose');

const paymentSchema = mongoose.Schema(
  {
    // Payment identification
    paymentId: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'Order',
      index: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: 'User',
      index: true
    },

    // Payment details
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    currency: {
      type: String,
      required: true,
      default: 'IDR',
      enum: ['IDR', 'USD']
    },
    
    // Payment method information
    paymentType: {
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
    paymentMethod: {
      type: String, // Specific method like 'bca', 'mandiri', etc.
    },

    // Midtrans integration
    midtrans: {
      transactionId: {
        type: String,
        required: true,
        unique: true,
        index: true
      },
      transactionStatus: {
        type: String,
        enum: [
          'pending',
          'settlement',
          'capture',
          'deny',
          'cancel',
          'expire',
          'failure'
        ],
        default: 'pending'
      },
      fraudStatus: {
        type: String,
        enum: ['accept', 'deny', 'challenge'],
        default: 'accept'
      },
      statusCode: String,
      statusMessage: String,
      transactionTime: Date,
      settlementTime: Date,
      grossAmount: String,
      signatureKey: String,
      paymentCode: String, // For bank transfer, convenience store
      vaNumber: String, // Virtual account number
      billKey: String,
      billerCode: String
    },

    // Payment status
    status: {
      type: String,
      required: true,
      enum: [
        'pending',     // Payment created, waiting for user action
        'processing',  // Payment in progress
        'completed',   // Payment successful
        'failed',      // Payment failed
        'cancelled',   // Payment cancelled by user
        'expired',     // Payment expired
        'refunded',    // Payment refunded
        'partial_refund' // Partial refund
      ],
      default: 'pending',
      index: true
    },

    // Refund information
    refund: {
      amount: {
        type: Number,
        default: 0
      },
      reason: String,
      refundId: String,
      refundedAt: Date,
      refundStatus: {
        type: String,
        enum: ['pending', 'completed', 'failed'],
        default: 'pending'
      }
    },

    // Payment attempts and retries
    attempts: [{
      attemptedAt: {
        type: Date,
        default: Date.now
      },
      status: String,
      errorMessage: String,
      responseData: Object
    }],

    // Webhook and notification logs
    webhookLogs: [{
      receivedAt: {
        type: Date,
        default: Date.now
      },
      notificationType: String,
      rawData: Object,
      processed: {
        type: Boolean,
        default: false
      },
      processedAt: Date,
      errorMessage: String
    }],

    // Security and fraud prevention
    ipAddress: String,
    userAgent: String,
    fingerprint: String,
    
    // Timestamps
    expiresAt: Date,
    completedAt: Date,
    failedAt: Date,
    cancelledAt: Date,

    // Additional metadata
    metadata: {
      type: Object,
      default: {}
    },

    // Idempotency key for preventing duplicate payments
    idempotencyKey: {
      type: String,
      unique: true,
      sparse: true,
      index: true
    }
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Indexes for performance
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ 'midtrans.transactionId': 1 });
paymentSchema.index({ 'midtrans.transactionStatus': 1 });
paymentSchema.index({ userId: 1, status: 1 });
paymentSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Virtual for payment URL (if needed)
paymentSchema.virtual('paymentUrl').get(function() {
  if (this.status === 'pending' && this.midtrans.transactionId) {
    return `https://app.midtrans.com/snap/v1/transactions/${this.midtrans.transactionId}/pdf`;
  }
  return null;
});

// Check if payment is expired
paymentSchema.virtual('isExpired').get(function() {
  return this.expiresAt && new Date() > this.expiresAt;
});

// Check if payment can be cancelled
paymentSchema.virtual('canBeCancelled').get(function() {
  return ['pending', 'processing'].includes(this.status) && !this.isExpired;
});

// Check if payment can be refunded
paymentSchema.virtual('canBeRefunded').get(function() {
  return this.status === 'completed' && this.refund.amount < this.amount;
});

// Pre-save middleware
paymentSchema.pre('save', function(next) {
  // Set expiration time for pending payments (24 hours)
  if (this.isNew && this.status === 'pending' && !this.expiresAt) {
    this.expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  }

  // Update completion timestamp
  if (this.isModified('status')) {
    const now = new Date();
    switch (this.status) {
      case 'completed':
        this.completedAt = now;
        break;
      case 'failed':
        this.failedAt = now;
        break;
      case 'cancelled':
        this.cancelledAt = now;
        break;
    }
  }

  next();
});

// Instance methods
paymentSchema.methods.addWebhookLog = function(notificationType, rawData, processed = false) {
  this.webhookLogs.push({
    notificationType,
    rawData,
    processed,
    processedAt: processed ? new Date() : undefined
  });
  return this.save();
};

paymentSchema.methods.addAttempt = function(status, errorMessage = null, responseData = null) {
  this.attempts.push({
    status,
    errorMessage,
    responseData
  });
  return this.save();
};

paymentSchema.methods.updateFromMidtrans = function(midtransData) {
  // Update Midtrans specific fields
  Object.assign(this.midtrans, {
    transactionStatus: midtransData.transaction_status,
    fraudStatus: midtransData.fraud_status,
    statusCode: midtransData.status_code,
    statusMessage: midtransData.status_message,
    transactionTime: midtransData.transaction_time ? new Date(midtransData.transaction_time) : undefined,
    settlementTime: midtransData.settlement_time ? new Date(midtransData.settlement_time) : undefined,
    grossAmount: midtransData.gross_amount,
    signatureKey: midtransData.signature_key,
    paymentCode: midtransData.payment_code,
    vaNumber: midtransData.va_numbers?.[0]?.va_number,
    billKey: midtransData.bill_key,
    billerCode: midtransData.biller_code
  });

  // Map Midtrans status to our payment status
  this.status = this.mapMidtransStatus(midtransData.transaction_status, midtransData.fraud_status);
  
  return this;
};

paymentSchema.methods.mapMidtransStatus = function(transactionStatus, fraudStatus) {
  // Handle fraud status first
  if (fraudStatus === 'deny') {
    return 'failed';
  }

  // Map transaction status
  switch (transactionStatus) {
    case 'capture':
      return fraudStatus === 'challenge' ? 'processing' : 'completed';
    case 'settlement':
      return 'completed';
    case 'pending':
      return 'pending';
    case 'deny':
    case 'failure':
      return 'failed';
    case 'cancel':
      return 'cancelled';
    case 'expire':
      return 'expired';
    default:
      return 'pending';
  }
};

const Payment = mongoose.model('Payment', paymentSchema);

module.exports = Payment;
