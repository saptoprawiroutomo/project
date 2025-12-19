const mongoose = require('mongoose');

const productInventorySchema = new mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  variantId: {
    type: String,
    default: null // null for main product, string for variants
  },
  sku: {
    type: String,
    required: true,
    unique: true
  },
  
  // Stock levels
  totalStock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  availableStock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  reservedStock: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  
  // Thresholds
  lowStockThreshold: {
    type: Number,
    required: true,
    min: 0,
    default: 10
  },
  reorderPoint: {
    type: Number,
    required: true,
    min: 0,
    default: 5
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'inactive', 'discontinued'],
    default: 'active'
  },
  isLowStock: {
    type: Boolean,
    default: false
  },
  
  // Metadata
  sellerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    warehouse: String,
    zone: String,
    shelf: String
  },
  
  // Tracking
  lastRestocked: Date,
  lastSold: Date,
  version: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Compound indexes
productInventorySchema.index({ productId: 1, variantId: 1 }, { unique: true });
productInventorySchema.index({ sellerId: 1, status: 1 });
productInventorySchema.index({ sku: 1 });
productInventorySchema.index({ isLowStock: 1, status: 1 });

// Virtual for stock validation
productInventorySchema.virtual('stockConsistency').get(function() {
  return this.totalStock === (this.availableStock + this.reservedStock);
});

// Pre-save middleware to update low stock status
productInventorySchema.pre('save', function(next) {
  this.isLowStock = this.availableStock <= this.lowStockThreshold;
  
  // Validate stock consistency
  if (this.totalStock !== (this.availableStock + this.reservedStock)) {
    return next(new Error('Stock levels are inconsistent'));
  }
  
  // Increment version for optimistic locking
  this.version += 1;
  next();
});

// Static methods for atomic operations
productInventorySchema.statics.reserveStock = async function(productId, variantId, quantity) {
  const filter = { productId, variantId, status: 'active' };
  const update = {
    $inc: { 
      availableStock: -quantity,
      reservedStock: quantity
    }
  };
  
  const result = await this.findOneAndUpdate(
    { ...filter, availableStock: { $gte: quantity } },
    update,
    { new: true, runValidators: true }
  );
  
  if (!result) {
    throw new Error('Insufficient stock available');
  }
  
  return result;
};

productInventorySchema.statics.releaseReservation = async function(productId, variantId, quantity) {
  const filter = { productId, variantId };
  const update = {
    $inc: { 
      availableStock: quantity,
      reservedStock: -quantity
    }
  };
  
  return await this.findOneAndUpdate(
    { ...filter, reservedStock: { $gte: quantity } },
    update,
    { new: true, runValidators: true }
  );
};

productInventorySchema.statics.confirmSale = async function(productId, variantId, quantity) {
  const filter = { productId, variantId };
  const update = {
    $inc: { 
      totalStock: -quantity,
      reservedStock: -quantity
    },
    $set: { lastSold: new Date() }
  };
  
  return await this.findOneAndUpdate(
    { ...filter, reservedStock: { $gte: quantity } },
    update,
    { new: true, runValidators: true }
  );
};

productInventorySchema.statics.addStock = async function(productId, variantId, quantity) {
  const filter = { productId, variantId };
  const update = {
    $inc: { 
      totalStock: quantity,
      availableStock: quantity
    },
    $set: { lastRestocked: new Date() }
  };
  
  return await this.findOneAndUpdate(
    filter,
    update,
    { new: true, runValidators: true, upsert: true }
  );
};

module.exports = mongoose.model('ProductInventory', productInventorySchema);
