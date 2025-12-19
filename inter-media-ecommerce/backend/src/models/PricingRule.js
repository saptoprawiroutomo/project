const mongoose = require('mongoose');

const pricingRuleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  
  // Rule type
  type: {
    type: String,
    enum: ['bulk_discount', 'buy_x_get_y', 'category_discount', 'user_tier_discount'],
    required: true
  },
  
  // Conditions
  conditions: {
    // For bulk discount
    minQuantity: {
      type: Number,
      min: 1
    },
    maxQuantity: {
      type: Number,
      min: 1
    },
    
    // For buy X get Y
    buyQuantity: {
      type: Number,
      min: 1
    },
    getQuantity: {
      type: Number,
      min: 1
    },
    getDiscountPercentage: {
      type: Number,
      min: 0,
      max: 100
    },
    
    // For category discount
    categories: [String],
    
    // For user tier discount
    userTiers: [{
      type: String,
      enum: ['bronze', 'silver', 'gold', 'platinum']
    }],
    
    // General conditions
    minOrderAmount: {
      type: Number,
      min: 0
    },
    maxOrderAmount: {
      type: Number,
      min: 0
    }
  },
  
  // Discount configuration
  discount: {
    type: {
      type: String,
      enum: ['percentage', 'fixed_amount'],
      required: true
    },
    value: {
      type: Number,
      required: true,
      min: 0
    },
    maxDiscount: {
      type: Number,
      min: 0
    }
  },
  
  // Applicable products
  applicableProducts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  excludedProducts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  
  // Validity
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  
  // Priority and stacking
  priority: {
    type: Number,
    default: 0 // Higher number = higher priority
  },
  stackable: {
    type: Boolean,
    default: false
  },
  
  // Usage limits
  usageLimit: {
    type: Number,
    min: 1,
    default: null
  },
  usageCount: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'inactive', 'expired'],
    default: 'active'
  },
  
  // Metadata
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Usage tracking
  applications: [{
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    discountAmount: {
      type: Number,
      required: true
    },
    appliedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Indexes
pricingRuleSchema.index({ type: 1, status: 1 });
pricingRuleSchema.index({ startDate: 1, endDate: 1 });
pricingRuleSchema.index({ priority: -1 });
pricingRuleSchema.index({ createdBy: 1 });

// Validation
pricingRuleSchema.pre('save', function(next) {
  if (this.startDate >= this.endDate) {
    return next(new Error('End date must be after start date'));
  }
  
  if (this.discount.type === 'percentage' && this.discount.value > 100) {
    return next(new Error('Percentage discount cannot exceed 100%'));
  }
  
  next();
});

// Methods
pricingRuleSchema.methods.isValid = function() {
  const now = new Date();
  return this.status === 'active' && 
         this.startDate <= now && 
         this.endDate >= now &&
         (!this.usageLimit || this.usageCount < this.usageLimit);
};

pricingRuleSchema.methods.isApplicable = function(orderData) {
  if (!this.isValid()) return false;
  
  const { items, user, totalAmount } = orderData;
  
  // Check order amount conditions
  if (this.conditions.minOrderAmount && totalAmount < this.conditions.minOrderAmount) {
    return false;
  }
  
  if (this.conditions.maxOrderAmount && totalAmount > this.conditions.maxOrderAmount) {
    return false;
  }
  
  // Check user tier conditions
  if (this.conditions.userTiers && this.conditions.userTiers.length > 0) {
    if (!user.tier || !this.conditions.userTiers.includes(user.tier)) {
      return false;
    }
  }
  
  // Check product conditions
  if (this.applicableProducts.length > 0) {
    const hasApplicableProduct = items.some(item => 
      this.applicableProducts.includes(item.productId)
    );
    if (!hasApplicableProduct) return false;
  }
  
  // Check excluded products
  if (this.excludedProducts.length > 0) {
    const hasExcludedProduct = items.some(item => 
      this.excludedProducts.includes(item.productId)
    );
    if (hasExcludedProduct) return false;
  }
  
  return true;
};

pricingRuleSchema.methods.calculateDiscount = function(orderData) {
  if (!this.isApplicable(orderData)) return 0;
  
  const { items, totalAmount } = orderData;
  let discount = 0;
  
  switch (this.type) {
    case 'bulk_discount':
      discount = this.calculateBulkDiscount(items);
      break;
    case 'buy_x_get_y':
      discount = this.calculateBuyXGetYDiscount(items);
      break;
    case 'category_discount':
      discount = this.calculateCategoryDiscount(items);
      break;
    case 'user_tier_discount':
      discount = this.calculateTierDiscount(totalAmount);
      break;
  }
  
  // Apply max discount limit
  if (this.discount.maxDiscount) {
    discount = Math.min(discount, this.discount.maxDiscount);
  }
  
  return Math.round(discount * 100) / 100;
};

pricingRuleSchema.methods.calculateBulkDiscount = function(items) {
  let discount = 0;
  
  items.forEach(item => {
    if (this.conditions.minQuantity && item.quantity >= this.conditions.minQuantity) {
      if (!this.conditions.maxQuantity || item.quantity <= this.conditions.maxQuantity) {
        const itemTotal = item.price * item.quantity;
        
        if (this.discount.type === 'percentage') {
          discount += (itemTotal * this.discount.value) / 100;
        } else {
          discount += this.discount.value * item.quantity;
        }
      }
    }
  });
  
  return discount;
};

pricingRuleSchema.methods.calculateBuyXGetYDiscount = function(items) {
  let discount = 0;
  
  items.forEach(item => {
    if (item.quantity >= this.conditions.buyQuantity) {
      const freeItems = Math.floor(item.quantity / this.conditions.buyQuantity) * this.conditions.getQuantity;
      const discountPerItem = (item.price * this.conditions.getDiscountPercentage) / 100;
      discount += freeItems * discountPerItem;
    }
  });
  
  return discount;
};

pricingRuleSchema.methods.calculateCategoryDiscount = function(items) {
  let discount = 0;
  
  items.forEach(item => {
    if (this.conditions.categories.includes(item.category)) {
      const itemTotal = item.price * item.quantity;
      
      if (this.discount.type === 'percentage') {
        discount += (itemTotal * this.discount.value) / 100;
      } else {
        discount += this.discount.value;
      }
    }
  });
  
  return discount;
};

pricingRuleSchema.methods.calculateTierDiscount = function(totalAmount) {
  if (this.discount.type === 'percentage') {
    return (totalAmount * this.discount.value) / 100;
  } else {
    return this.discount.value;
  }
};

pricingRuleSchema.methods.recordApplication = function(orderId, userId, discountAmount) {
  this.applications.push({
    orderId,
    userId,
    discountAmount,
    appliedAt: new Date()
  });
  
  this.usageCount += 1;
  
  if (this.usageLimit && this.usageCount >= this.usageLimit) {
    this.status = 'expired';
  }
};

// Static methods
pricingRuleSchema.statics.getApplicableRules = async function(orderData) {
  const now = new Date();
  
  const rules = await this.find({
    status: 'active',
    startDate: { $lte: now },
    endDate: { $gte: now }
  }).sort({ priority: -1 });
  
  return rules.filter(rule => rule.isApplicable(orderData));
};

module.exports = mongoose.model('PricingRule', pricingRuleSchema);
