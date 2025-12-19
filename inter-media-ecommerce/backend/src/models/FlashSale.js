const mongoose = require('mongoose');

const flashSaleSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    maxlength: 100
  },
  description: {
    type: String,
    maxlength: 500
  },
  
  // Timing
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  
  // Products and pricing
  products: [{
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    originalPrice: {
      type: Number,
      required: true,
      min: 0
    },
    salePrice: {
      type: Number,
      required: true,
      min: 0
    },
    discountPercentage: {
      type: Number,
      min: 0,
      max: 100
    },
    stockLimit: {
      type: Number,
      min: 0,
      default: null // null = no limit
    },
    soldCount: {
      type: Number,
      default: 0,
      min: 0
    }
  }],
  
  // Limits
  maxQuantityPerUser: {
    type: Number,
    min: 1,
    default: 1
  },
  totalStockLimit: {
    type: Number,
    min: 0,
    default: null
  },
  totalSoldCount: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Status
  status: {
    type: String,
    enum: ['scheduled', 'active', 'ended', 'cancelled'],
    default: 'scheduled'
  },
  
  // Metadata
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Purchase tracking
  purchases: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true
    },
    purchasedAt: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Indexes
flashSaleSchema.index({ status: 1, startDate: 1, endDate: 1 });
flashSaleSchema.index({ 'products.productId': 1 });
flashSaleSchema.index({ createdBy: 1 });

// Validation
flashSaleSchema.pre('save', function(next) {
  if (this.startDate >= this.endDate) {
    return next(new Error('End date must be after start date'));
  }
  
  // Calculate discount percentages
  this.products.forEach(product => {
    if (product.originalPrice > 0) {
      product.discountPercentage = Math.round(
        ((product.originalPrice - product.salePrice) / product.originalPrice) * 100
      );
    }
  });
  
  next();
});

// Methods
flashSaleSchema.methods.isActive = function() {
  const now = new Date();
  return this.status === 'active' && 
         this.startDate <= now && 
         this.endDate >= now;
};

flashSaleSchema.methods.getProductSale = function(productId) {
  return this.products.find(p => p.productId.toString() === productId.toString());
};

flashSaleSchema.methods.canUserPurchase = function(userId, productId, quantity) {
  if (!this.isActive()) return { canPurchase: false, reason: 'Sale not active' };
  
  const productSale = this.getProductSale(productId);
  if (!productSale) return { canPurchase: false, reason: 'Product not in sale' };
  
  // Check stock limit
  if (productSale.stockLimit && 
      productSale.soldCount + quantity > productSale.stockLimit) {
    return { canPurchase: false, reason: 'Insufficient stock' };
  }
  
  // Check total stock limit
  if (this.totalStockLimit && 
      this.totalSoldCount + quantity > this.totalStockLimit) {
    return { canPurchase: false, reason: 'Sale stock exhausted' };
  }
  
  // Check user quantity limit
  const userPurchases = this.purchases.filter(p => 
    p.userId.toString() === userId.toString() && 
    p.productId.toString() === productId.toString()
  );
  
  const userQuantity = userPurchases.reduce((sum, p) => sum + p.quantity, 0);
  
  if (userQuantity + quantity > this.maxQuantityPerUser) {
    return { 
      canPurchase: false, 
      reason: `Maximum ${this.maxQuantityPerUser} per user` 
    };
  }
  
  return { canPurchase: true };
};

flashSaleSchema.methods.recordPurchase = function(userId, productId, quantity, orderId) {
  const productSale = this.getProductSale(productId);
  if (!productSale) throw new Error('Product not in sale');
  
  // Update counts
  productSale.soldCount += quantity;
  this.totalSoldCount += quantity;
  
  // Record purchase
  this.purchases.push({
    userId,
    productId,
    quantity,
    orderId,
    purchasedAt: new Date()
  });
  
  // Check if sale should end
  if (this.totalStockLimit && this.totalSoldCount >= this.totalStockLimit) {
    this.status = 'ended';
  }
};

flashSaleSchema.methods.updateStatus = function() {
  const now = new Date();
  
  if (this.status === 'scheduled' && now >= this.startDate) {
    this.status = 'active';
  } else if (this.status === 'active' && now >= this.endDate) {
    this.status = 'ended';
  }
  
  return this.status;
};

// Static methods
flashSaleSchema.statics.getActiveForProduct = async function(productId) {
  const now = new Date();
  
  return await this.findOne({
    status: 'active',
    startDate: { $lte: now },
    endDate: { $gte: now },
    'products.productId': productId
  });
};

flashSaleSchema.statics.updateStatuses = async function() {
  const now = new Date();
  
  // Start scheduled sales
  await this.updateMany(
    { 
      status: 'scheduled',
      startDate: { $lte: now }
    },
    { status: 'active' }
  );
  
  // End active sales
  await this.updateMany(
    {
      status: 'active',
      endDate: { $lte: now }
    },
    { status: 'ended' }
  );
};

module.exports = mongoose.model('FlashSale', flashSaleSchema);
