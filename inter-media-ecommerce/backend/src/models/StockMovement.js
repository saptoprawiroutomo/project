const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema({
  // Reference
  inventoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProductInventory',
    required: true
  },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  variantId: {
    type: String,
    default: null
  },
  
  // Movement details
  type: {
    type: String,
    enum: [
      'restock', 'sale', 'reservation', 'release', 
      'adjustment', 'damage', 'return', 'transfer'
    ],
    required: true
  },
  direction: {
    type: String,
    enum: ['in', 'out'],
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1
  },
  
  // Stock levels after movement
  stockAfter: {
    total: { type: Number, required: true },
    available: { type: Number, required: true },
    reserved: { type: Number, required: true }
  },
  
  // References
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Details
  reason: {
    type: String,
    required: true,
    maxlength: 500
  },
  notes: {
    type: String,
    maxlength: 1000
  },
  
  // Metadata
  batchNumber: String,
  expiryDate: Date,
  cost: {
    type: Number,
    min: 0
  },
  
  // System tracking
  source: {
    type: String,
    enum: ['manual', 'order', 'system', 'api'],
    default: 'system'
  },
  ipAddress: String,
  userAgent: String
}, {
  timestamps: true
});

// Indexes
stockMovementSchema.index({ inventoryId: 1, createdAt: -1 });
stockMovementSchema.index({ productId: 1, createdAt: -1 });
stockMovementSchema.index({ orderId: 1 });
stockMovementSchema.index({ type: 1, createdAt: -1 });
stockMovementSchema.index({ userId: 1, createdAt: -1 });

// Static method to log movement
stockMovementSchema.statics.logMovement = async function(data) {
  const movement = new this({
    inventoryId: data.inventoryId,
    productId: data.productId,
    variantId: data.variantId,
    type: data.type,
    direction: data.direction,
    quantity: data.quantity,
    stockAfter: data.stockAfter,
    orderId: data.orderId,
    userId: data.userId,
    reason: data.reason,
    notes: data.notes,
    source: data.source || 'system',
    ipAddress: data.ipAddress,
    userAgent: data.userAgent
  });
  
  return await movement.save();
};

// Static method to get movement history
stockMovementSchema.statics.getHistory = async function(filter, options = {}) {
  const {
    page = 1,
    limit = 20,
    sortBy = 'createdAt',
    sortOrder = -1
  } = options;
  
  const skip = (page - 1) * limit;
  
  return await this.find(filter)
    .populate('productId', 'name sku')
    .populate('userId', 'name email')
    .populate('orderId', 'orderNumber status')
    .sort({ [sortBy]: sortOrder })
    .skip(skip)
    .limit(limit);
};

module.exports = mongoose.model('StockMovement', stockMovementSchema);
