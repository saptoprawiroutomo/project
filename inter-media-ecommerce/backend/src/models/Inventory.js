const mongoose = require('mongoose');

const stockMovementSchema = mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: [
      'initial_stock',    // Initial inventory setup
      'restock',          // Inventory replenishment
      'sale',             // Stock sold (order placed)
      'reservation',      // Stock reserved for pending order
      'release',          // Reserved stock released (order cancelled)
      'adjustment',       // Manual stock adjustment
      'damage',           // Damaged goods removal
      'return',           // Customer return
      'transfer_in',      // Stock transfer in
      'transfer_out'      // Stock transfer out
    ]
  },
  quantity: {
    type: Number,
    required: true
  },
  reason: {
    type: String,
    required: true,
    maxlength: 500
  },
  reference: {
    type: String, // Order ID, Transfer ID, etc.
    index: true
  },
  referenceType: {
    type: String,
    enum: ['order', 'transfer', 'adjustment', 'return', 'manual']
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  balanceAfter: {
    type: Number,
    required: true,
    min: 0
  },
  reservedAfter: {
    type: Number,
    required: true,
    min: 0
  },
  availableAfter: {
    type: Number,
    required: true,
    min: 0
  },
  unitCost: {
    type: Number,
    min: 0
  },
  totalValue: {
    type: Number,
    min: 0
  },
  notes: String
}, {
  timestamps: true
});

const inventorySchema = mongoose.Schema({
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Product',
    unique: true,
    index: true
  },
  sellerId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  
  // Stock levels
  totalStock: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  reservedStock: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  availableStock: {
    type: Number,
    required: true,
    default: 0,
    min: 0
  },
  
  // Thresholds and alerts
  lowStockThreshold: {
    type: Number,
    required: true,
    default: 10,
    min: 0
  },
  reorderPoint: {
    type: Number,
    required: true,
    default: 5,
    min: 0
  },
  reorderQuantity: {
    type: Number,
    required: true,
    default: 50,
    min: 1
  },
  
  // Stock status
  isLowStock: {
    type: Boolean,
    default: false,
    index: true
  },
  isOutOfStock: {
    type: Boolean,
    default: false,
    index: true
  },
  
  // Costing information
  averageCost: {
    type: Number,
    default: 0,
    min: 0
  },
  lastCost: {
    type: Number,
    default: 0,
    min: 0
  },
  totalValue: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Stock movements history
  movements: [stockMovementSchema],
  
  // Tracking information
  lastRestocked: Date,
  lastSold: Date,
  lastMovement: Date,
  
  // Location and warehouse info
  location: {
    warehouse: String,
    zone: String,
    aisle: String,
    shelf: String,
    bin: String
  },
  
  // Stock tracking settings
  trackingEnabled: {
    type: Boolean,
    default: true
  },
  allowNegativeStock: {
    type: Boolean,
    default: false
  },
  
  // Reservations tracking
  activeReservations: [{
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    reservedAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: {
      type: Date,
      required: true
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'fulfilled', 'cancelled'],
      default: 'active'
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
inventorySchema.index({ sellerId: 1, isLowStock: 1 });
inventorySchema.index({ sellerId: 1, isOutOfStock: 1 });
inventorySchema.index({ productId: 1, sellerId: 1 });
inventorySchema.index({ 'movements.createdAt': -1 });
inventorySchema.index({ 'activeReservations.expiresAt': 1 });

// Virtual for stock status
inventorySchema.virtual('stockStatus').get(function() {
  if (this.isOutOfStock) return 'out_of_stock';
  if (this.isLowStock) return 'low_stock';
  return 'in_stock';
});

// Virtual for turnover rate (movements per day)
inventorySchema.virtual('turnoverRate').get(function() {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const recentMovements = this.movements.filter(m => 
    m.createdAt >= thirtyDaysAgo && ['sale', 'reservation'].includes(m.type)
  );
  return recentMovements.length / 30;
});

// Pre-save middleware to update calculated fields
inventorySchema.pre('save', function(next) {
  // Calculate available stock
  this.availableStock = Math.max(0, this.totalStock - this.reservedStock);
  
  // Update stock status flags
  this.isOutOfStock = this.availableStock === 0;
  this.isLowStock = this.availableStock <= this.lowStockThreshold && this.availableStock > 0;
  
  // Update last movement timestamp
  if (this.movements.length > 0) {
    this.lastMovement = this.movements[this.movements.length - 1].createdAt;
  }
  
  // Calculate total value
  this.totalValue = this.totalStock * this.averageCost;
  
  next();
});

// Instance methods for stock operations
inventorySchema.methods.addMovement = function(type, quantity, reason, performedBy, options = {}) {
  const movement = {
    type,
    quantity,
    reason,
    reference: options.reference,
    referenceType: options.referenceType,
    performedBy,
    unitCost: options.unitCost || this.lastCost,
    notes: options.notes
  };
  
  // Calculate new balances based on movement type
  let newTotalStock = this.totalStock;
  let newReservedStock = this.reservedStock;
  
  switch (type) {
    case 'initial_stock':
    case 'restock':
    case 'return':
    case 'transfer_in':
      newTotalStock += quantity;
      break;
      
    case 'sale':
    case 'damage':
    case 'transfer_out':
      newTotalStock -= quantity;
      break;
      
    case 'reservation':
      newReservedStock += quantity;
      break;
      
    case 'release':
      newReservedStock -= quantity;
      break;
      
    case 'adjustment':
      newTotalStock = quantity; // Adjustment sets absolute value
      break;
  }
  
  // Validate stock levels
  if (newTotalStock < 0 && !this.allowNegativeStock) {
    throw new Error(`Insufficient stock. Available: ${this.totalStock}, Required: ${Math.abs(quantity)}`);
  }
  
  if (newReservedStock < 0) {
    throw new Error(`Cannot release more than reserved. Reserved: ${this.reservedStock}, Release: ${quantity}`);
  }
  
  if (newReservedStock > newTotalStock) {
    throw new Error(`Cannot reserve more than total stock. Total: ${newTotalStock}, Reserved: ${newReservedStock}`);
  }
  
  // Update stock levels
  this.totalStock = Math.max(0, newTotalStock);
  this.reservedStock = Math.max(0, newReservedStock);
  
  // Update costing information
  if (['initial_stock', 'restock', 'transfer_in'].includes(type) && options.unitCost) {
    this.updateAverageCost(quantity, options.unitCost);
    this.lastCost = options.unitCost;
  }
  
  // Set movement balances
  movement.balanceAfter = this.totalStock;
  movement.reservedAfter = this.reservedStock;
  movement.availableAfter = this.totalStock - this.reservedStock;
  movement.totalValue = movement.quantity * movement.unitCost;
  
  // Add movement to history
  this.movements.push(movement);
  
  // Update timestamps
  if (['sale', 'reservation'].includes(type)) {
    this.lastSold = new Date();
  }
  if (['restock', 'initial_stock'].includes(type)) {
    this.lastRestocked = new Date();
  }
  
  return this;
};

// Update average cost using weighted average
inventorySchema.methods.updateAverageCost = function(quantity, unitCost) {
  const currentValue = this.totalStock * this.averageCost;
  const newValue = quantity * unitCost;
  const newTotalStock = this.totalStock + quantity;
  
  if (newTotalStock > 0) {
    this.averageCost = (currentValue + newValue) / newTotalStock;
  }
};

// Reserve stock for order
inventorySchema.methods.reserveStock = function(orderId, quantity, expiresAt) {
  if (this.availableStock < quantity) {
    throw new Error(`Insufficient available stock. Available: ${this.availableStock}, Required: ${quantity}`);
  }
  
  // Add reservation
  this.activeReservations.push({
    orderId,
    quantity,
    expiresAt: expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours default
  });
  
  // Add stock movement
  this.addMovement('reservation', quantity, `Reserved for order ${orderId}`, null, {
    reference: orderId.toString(),
    referenceType: 'order'
  });
  
  return this;
};

// Release reserved stock
inventorySchema.methods.releaseReservation = function(orderId, quantity) {
  const reservation = this.activeReservations.find(r => 
    r.orderId.toString() === orderId.toString() && r.status === 'active'
  );
  
  if (!reservation) {
    throw new Error(`No active reservation found for order ${orderId}`);
  }
  
  if (reservation.quantity < quantity) {
    throw new Error(`Cannot release more than reserved. Reserved: ${reservation.quantity}, Release: ${quantity}`);
  }
  
  // Update reservation
  if (reservation.quantity === quantity) {
    reservation.status = 'cancelled';
  } else {
    reservation.quantity -= quantity;
  }
  
  // Add stock movement
  this.addMovement('release', quantity, `Released reservation for order ${orderId}`, null, {
    reference: orderId.toString(),
    referenceType: 'order'
  });
  
  return this;
};

// Fulfill reservation (convert to sale)
inventorySchema.methods.fulfillReservation = function(orderId, quantity) {
  const reservation = this.activeReservations.find(r => 
    r.orderId.toString() === orderId.toString() && r.status === 'active'
  );
  
  if (!reservation) {
    throw new Error(`No active reservation found for order ${orderId}`);
  }
  
  if (reservation.quantity < quantity) {
    throw new Error(`Cannot fulfill more than reserved. Reserved: ${reservation.quantity}, Fulfill: ${quantity}`);
  }
  
  // Update reservation
  if (reservation.quantity === quantity) {
    reservation.status = 'fulfilled';
  } else {
    reservation.quantity -= quantity;
  }
  
  // Add stock movements: release reservation and record sale
  this.addMovement('release', quantity, `Fulfilled reservation for order ${orderId}`, null, {
    reference: orderId.toString(),
    referenceType: 'order'
  });
  
  this.addMovement('sale', quantity, `Sold via order ${orderId}`, null, {
    reference: orderId.toString(),
    referenceType: 'order'
  });
  
  return this;
};

// Clean up expired reservations
inventorySchema.methods.cleanupExpiredReservations = function() {
  const now = new Date();
  let totalReleased = 0;
  
  this.activeReservations.forEach(reservation => {
    if (reservation.status === 'active' && reservation.expiresAt < now) {
      reservation.status = 'expired';
      totalReleased += reservation.quantity;
      
      // Add release movement
      this.addMovement('release', reservation.quantity, 
        `Expired reservation for order ${reservation.orderId}`, null, {
        reference: reservation.orderId.toString(),
        referenceType: 'order'
      });
    }
  });
  
  return totalReleased;
};

// Get stock summary
inventorySchema.methods.getStockSummary = function() {
  return {
    productId: this.productId,
    totalStock: this.totalStock,
    reservedStock: this.reservedStock,
    availableStock: this.availableStock,
    stockStatus: this.stockStatus,
    lowStockThreshold: this.lowStockThreshold,
    reorderPoint: this.reorderPoint,
    averageCost: this.averageCost,
    totalValue: this.totalValue,
    lastMovement: this.lastMovement,
    turnoverRate: this.turnoverRate
  };
};

// Static methods
inventorySchema.statics.getLowStockItems = function(sellerId) {
  return this.find({
    sellerId,
    isLowStock: true,
    trackingEnabled: true
  }).populate('productId', 'name image');
};

inventorySchema.statics.getOutOfStockItems = function(sellerId) {
  return this.find({
    sellerId,
    isOutOfStock: true,
    trackingEnabled: true
  }).populate('productId', 'name image');
};

inventorySchema.statics.getInventoryReport = function(sellerId, startDate, endDate) {
  const matchStage = { sellerId };
  
  if (startDate || endDate) {
    matchStage['movements.createdAt'] = {};
    if (startDate) matchStage['movements.createdAt'].$gte = startDate;
    if (endDate) matchStage['movements.createdAt'].$lte = endDate;
  }
  
  return this.aggregate([
    { $match: matchStage },
    { $unwind: '$movements' },
    {
      $group: {
        _id: '$movements.type',
        totalQuantity: { $sum: '$movements.quantity' },
        totalValue: { $sum: '$movements.totalValue' },
        count: { $sum: 1 }
      }
    },
    { $sort: { totalQuantity: -1 } }
  ]);
};

const Inventory = mongoose.model('Inventory', inventorySchema);

module.exports = Inventory;
