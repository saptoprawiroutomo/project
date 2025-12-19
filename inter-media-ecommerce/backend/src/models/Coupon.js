const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true,
    trim: true,
    maxlength: 20
  },
  name: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  
  // Discount configuration
  type: {
    type: String,
    enum: ['percentage', 'fixed_amount', 'free_shipping'],
    required: true
  },
  value: {
    type: Number,
    required: true,
    min: 0
  },
  maxDiscount: {
    type: Number,
    min: 0 // For percentage coupons
  },
  
  // Usage limits
  usageLimit: {
    type: Number,
    min: 1,
    default: null // null = unlimited
  },
  usageCount: {
    type: Number,
    default: 0,
    min: 0
  },
  userUsageLimit: {
    type: Number,
    min: 1,
    default: 1 // Per user limit
  },
  
  // Validity period
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  
  // Conditions
  minOrderAmount: {
    type: Number,
    min: 0,
    default: 0
  },
  maxOrderAmount: {
    type: Number,
    min: 0
  },
  applicableProducts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  applicableCategories: [String],
  excludedProducts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  
  // User restrictions
  eligibleUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  newUsersOnly: {
    type: Boolean,
    default: false
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'inactive', 'expired', 'exhausted'],
    default: 'active'
  },
  
  // Metadata
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Usage tracking
  usageHistory: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    discountAmount: {
      type: Number,
      required: true
    },
    usedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Indexes
couponSchema.index({ code: 1 });
couponSchema.index({ status: 1, startDate: 1, endDate: 1 });
couponSchema.index({ createdBy: 1 });

// Validation
couponSchema.pre('save', function(next) {
  if (this.startDate >= this.endDate) {
    return next(new Error('End date must be after start date'));
  }
  
  if (this.type === 'percentage' && this.value > 100) {
    return next(new Error('Percentage discount cannot exceed 100%'));
  }
  
  if (this.maxOrderAmount && this.minOrderAmount >= this.maxOrderAmount) {
    return next(new Error('Max order amount must be greater than min order amount'));
  }
  
  next();
});

// Methods
couponSchema.methods.isValid = function() {
  const now = new Date();
  return this.status === 'active' && 
         this.startDate <= now && 
         this.endDate >= now &&
         (!this.usageLimit || this.usageCount < this.usageLimit);
};

couponSchema.methods.canUserUse = function(userId) {
  if (!this.isValid()) return false;
  
  // Check user eligibility
  if (this.eligibleUsers.length > 0 && !this.eligibleUsers.includes(userId)) {
    return false;
  }
  
  // Check user usage limit
  const userUsage = this.usageHistory.filter(usage => 
    usage.userId.toString() === userId.toString()
  ).length;
  
  return userUsage < this.userUsageLimit;
};

couponSchema.methods.calculateDiscount = function(orderAmount, applicableAmount = null) {
  const amount = applicableAmount || orderAmount;
  
  if (amount < this.minOrderAmount) return 0;
  if (this.maxOrderAmount && amount > this.maxOrderAmount) return 0;
  
  let discount = 0;
  
  switch (this.type) {
    case 'percentage':
      discount = (amount * this.value) / 100;
      if (this.maxDiscount) {
        discount = Math.min(discount, this.maxDiscount);
      }
      break;
    case 'fixed_amount':
      discount = Math.min(this.value, amount);
      break;
    case 'free_shipping':
      discount = 0; // Handled separately in shipping calculation
      break;
  }
  
  return Math.round(discount * 100) / 100; // Round to 2 decimal places
};

couponSchema.methods.recordUsage = function(userId, orderId, discountAmount) {
  this.usageHistory.push({
    userId,
    orderId,
    discountAmount,
    usedAt: new Date()
  });
  
  this.usageCount += 1;
  
  // Update status if exhausted
  if (this.usageLimit && this.usageCount >= this.usageLimit) {
    this.status = 'exhausted';
  }
};

// Static methods
couponSchema.statics.findValidCoupon = async function(code, userId = null) {
  const coupon = await this.findOne({ 
    code: code.toUpperCase(),
    status: 'active'
  });
  
  if (!coupon || !coupon.isValid()) return null;
  if (userId && !coupon.canUserUse(userId)) return null;
  
  return coupon;
};

module.exports = mongoose.model('Coupon', couponSchema);
