const mongoose = require('mongoose');

// Shipping address normalization schema
const normalizedAddressSchema = mongoose.Schema({
  original: {
    address: String,
    city: String,
    postalCode: String,
    province: String,
    country: String
  },
  normalized: {
    address: String,
    city: String,
    postalCode: String,
    province: String,
    country: String,
    district: String,
    subDistrict: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1,
    default: 0
  },
  source: {
    type: String,
    enum: ['manual', 'google_maps', 'pos_indonesia', 'internal'],
    default: 'manual'
  }
}, {
  timestamps: true
});

// Shipping rate calculation schema
const shippingRateSchema = mongoose.Schema({
  origin: {
    city: String,
    province: String,
    postalCode: String
  },
  destination: {
    city: String,
    province: String,
    postalCode: String
  },
  service: {
    type: String,
    required: true,
    enum: ['regular', 'express', 'same_day', 'next_day', 'economy']
  },
  carrier: {
    type: String,
    required: true,
    enum: ['jne', 'pos', 'tiki', 'sicepat', 'jnt', 'anteraja', 'internal']
  },
  weight: {
    type: Number,
    required: true,
    min: 0
  },
  dimensions: {
    length: Number,
    width: Number,
    height: Number
  },
  cost: {
    type: Number,
    required: true,
    min: 0
  },
  estimatedDays: {
    min: Number,
    max: Number
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Main shipping schema
const shippingSchema = mongoose.Schema({
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'Order',
    unique: true,
    index: true
  },
  sellerId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    ref: 'User',
    index: true
  },
  
  // Shipping information
  trackingNumber: {
    type: String,
    unique: true,
    sparse: true,
    index: true
  },
  carrier: {
    type: String,
    required: true,
    enum: ['jne', 'pos', 'tiki', 'sicepat', 'jnt', 'anteraja', 'internal']
  },
  service: {
    type: String,
    required: true,
    enum: ['regular', 'express', 'same_day', 'next_day', 'economy']
  },
  
  // Addresses
  originAddress: {
    name: String,
    phone: String,
    address: String,
    city: String,
    province: String,
    postalCode: String,
    country: { type: String, default: 'Indonesia' }
  },
  destinationAddress: {
    name: String,
    phone: String,
    address: String,
    city: String,
    province: String,
    postalCode: String,
    country: { type: String, default: 'Indonesia' }
  },
  
  // Normalized addresses for better matching
  normalizedOrigin: normalizedAddressSchema,
  normalizedDestination: normalizedAddressSchema,
  
  // Package information
  package: {
    weight: {
      type: Number,
      required: true,
      min: 0
    },
    dimensions: {
      length: Number,
      width: Number,
      height: Number
    },
    value: {
      type: Number,
      required: true,
      min: 0
    },
    description: String,
    items: [{
      name: String,
      quantity: Number,
      weight: Number,
      value: Number
    }]
  },
  
  // Shipping costs
  cost: {
    baseCost: {
      type: Number,
      required: true,
      min: 0
    },
    insurance: {
      type: Number,
      default: 0,
      min: 0
    },
    additionalFees: {
      type: Number,
      default: 0,
      min: 0
    },
    totalCost: {
      type: Number,
      required: true,
      min: 0
    }
  },
  
  // Shipping status and tracking
  status: {
    type: String,
    required: true,
    enum: [
      'pending',        // Shipping label created, not yet picked up
      'picked_up',      // Package picked up by carrier
      'in_transit',     // Package in transit
      'out_for_delivery', // Package out for delivery
      'delivered',      // Package delivered
      'failed_delivery', // Delivery attempt failed
      'returned',       // Package returned to sender
      'cancelled'       // Shipping cancelled
    ],
    default: 'pending',
    index: true
  },
  
  // Status history
  statusHistory: [{
    status: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    location: String,
    description: String,
    updatedBy: {
      type: String,
      enum: ['system', 'carrier', 'manual']
    }
  }],
  
  // Estimated and actual dates
  estimatedPickup: Date,
  estimatedDelivery: Date,
  actualPickup: Date,
  actualDelivery: Date,
  
  // Delivery information
  deliveryInfo: {
    recipientName: String,
    deliveryDate: Date,
    deliveryTime: String,
    signature: String,
    photo: String,
    notes: String
  },
  
  // Return information
  returnInfo: {
    reason: String,
    returnDate: Date,
    returnTrackingNumber: String,
    returnStatus: String
  },
  
  // Integration data
  carrierData: {
    waybill: String,
    reference: String,
    barcode: String,
    qrCode: String,
    label: String, // URL to shipping label
    manifest: String // URL to manifest
  },
  
  // Special instructions
  instructions: {
    pickupInstructions: String,
    deliveryInstructions: String,
    fragile: { type: Boolean, default: false },
    requiresSignature: { type: Boolean, default: false },
    insuranceRequired: { type: Boolean, default: false }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for performance
shippingSchema.index({ sellerId: 1, status: 1 });
shippingSchema.index({ carrier: 1, status: 1 });
shippingSchema.index({ createdAt: -1 });
shippingSchema.index({ estimatedDelivery: 1 });
shippingSchema.index({ 'statusHistory.timestamp': -1 });

// Virtual for delivery time calculation
shippingSchema.virtual('deliveryTime').get(function() {
  if (this.actualDelivery && this.actualPickup) {
    return Math.ceil((this.actualDelivery - this.actualPickup) / (1000 * 60 * 60 * 24));
  }
  return null;
});

// Virtual for shipping duration
shippingSchema.virtual('shippingDuration').get(function() {
  if (this.actualDelivery && this.createdAt) {
    return Math.ceil((this.actualDelivery - this.createdAt) / (1000 * 60 * 60 * 24));
  }
  return null;
});

// Virtual for is delayed
shippingSchema.virtual('isDelayed').get(function() {
  if (this.estimatedDelivery && this.status !== 'delivered') {
    return new Date() > this.estimatedDelivery;
  }
  return false;
});

// Pre-save middleware
shippingSchema.pre('save', function(next) {
  // Calculate total cost
  this.cost.totalCost = this.cost.baseCost + this.cost.insurance + this.cost.additionalFees;
  
  // Update estimated delivery if not set
  if (!this.estimatedDelivery && this.estimatedPickup) {
    const estimatedDays = this.getEstimatedDays();
    this.estimatedDelivery = new Date(this.estimatedPickup.getTime() + estimatedDays * 24 * 60 * 60 * 1000);
  }
  
  next();
});

// Instance methods
shippingSchema.methods.updateStatus = function(newStatus, location = null, description = null, updatedBy = 'system') {
  // Validate status transition
  const validTransitions = this.getValidStatusTransitions();
  if (!validTransitions.includes(newStatus)) {
    throw new Error(`Invalid status transition from ${this.status} to ${newStatus}`);
  }
  
  // Add to status history
  this.statusHistory.push({
    status: newStatus,
    timestamp: new Date(),
    location,
    description,
    updatedBy
  });
  
  // Update main status
  this.status = newStatus;
  
  // Update timestamps based on status
  const now = new Date();
  switch (newStatus) {
    case 'picked_up':
      this.actualPickup = now;
      break;
    case 'delivered':
      this.actualDelivery = now;
      break;
  }
  
  return this;
};

// Get valid status transitions
shippingSchema.methods.getValidStatusTransitions = function() {
  const transitions = {
    'pending': ['picked_up', 'cancelled'],
    'picked_up': ['in_transit', 'returned', 'cancelled'],
    'in_transit': ['out_for_delivery', 'returned', 'failed_delivery'],
    'out_for_delivery': ['delivered', 'failed_delivery', 'returned'],
    'failed_delivery': ['out_for_delivery', 'returned'],
    'delivered': [], // Terminal state
    'returned': [], // Terminal state
    'cancelled': [] // Terminal state
  };
  
  return transitions[this.status] || [];
};

// Get estimated delivery days based on service
shippingSchema.methods.getEstimatedDays = function() {
  const serviceDays = {
    'same_day': 0,
    'next_day': 1,
    'express': 2,
    'regular': 3,
    'economy': 5
  };
  
  return serviceDays[this.service] || 3;
};

// Calculate shipping cost based on rules
shippingSchema.methods.calculateShippingCost = function() {
  const baseRates = {
    'jne': { regular: 9000, express: 15000 },
    'pos': { regular: 8000, express: 12000 },
    'tiki': { regular: 8500, express: 13000 },
    'sicepat': { regular: 7500, express: 11000 },
    'jnt': { regular: 7000, express: 10000 },
    'anteraja': { regular: 7500, express: 11500 },
    'internal': { regular: 5000, express: 8000 }
  };
  
  const carrierRates = baseRates[this.carrier] || baseRates['jne'];
  let baseCost = carrierRates[this.service] || carrierRates['regular'];
  
  // Weight-based pricing (per kg above 1kg)
  if (this.package.weight > 1) {
    const additionalWeight = Math.ceil(this.package.weight - 1);
    baseCost += additionalWeight * 2000; // 2000 per additional kg
  }
  
  // Distance-based pricing (simplified)
  if (this.normalizedOrigin && this.normalizedDestination) {
    const sameProvince = this.normalizedOrigin.normalized.province === 
                        this.normalizedDestination.normalized.province;
    if (!sameProvince) {
      baseCost *= 1.5; // 50% increase for inter-province
    }
  }
  
  // Insurance calculation (0.5% of package value, minimum 2000)
  let insurance = 0;
  if (this.instructions.insuranceRequired) {
    insurance = Math.max(this.package.value * 0.005, 2000);
  }
  
  this.cost.baseCost = baseCost;
  this.cost.insurance = insurance;
  this.cost.totalCost = baseCost + insurance + this.cost.additionalFees;
  
  return this.cost.totalCost;
};

// Generate tracking number
shippingSchema.methods.generateTrackingNumber = function() {
  const prefix = this.carrier.toUpperCase();
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
  
  this.trackingNumber = `${prefix}${timestamp}${random}`;
  return this.trackingNumber;
};

// Static methods
shippingSchema.statics.getShippingRates = function(origin, destination, weight, service = 'regular') {
  // This would integrate with actual shipping APIs
  // For now, return calculated rates based on rules
  const carriers = ['jne', 'pos', 'tiki', 'sicepat', 'jnt'];
  const rates = [];
  
  carriers.forEach(carrier => {
    const shipping = new this({
      carrier,
      service,
      package: { weight, value: 100000 },
      normalizedOrigin: { normalized: origin },
      normalizedDestination: { normalized: destination }
    });
    
    const cost = shipping.calculateShippingCost();
    const estimatedDays = shipping.getEstimatedDays();
    
    rates.push({
      carrier,
      service,
      cost,
      estimatedDays: `${estimatedDays}-${estimatedDays + 1} days`,
      available: true
    });
  });
  
  return rates.sort((a, b) => a.cost - b.cost);
};

shippingSchema.statics.getDelayedShipments = function(sellerId) {
  const now = new Date();
  return this.find({
    sellerId,
    estimatedDelivery: { $lt: now },
    status: { $nin: ['delivered', 'returned', 'cancelled'] }
  }).populate('orderId', 'orderNumber');
};

shippingSchema.statics.getShippingReport = function(sellerId, startDate, endDate) {
  const matchStage = { sellerId };
  
  if (startDate || endDate) {
    matchStage.createdAt = {};
    if (startDate) matchStage.createdAt.$gte = startDate;
    if (endDate) matchStage.createdAt.$lte = endDate;
  }
  
  return this.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: {
          carrier: '$carrier',
          status: '$status'
        },
        count: { $sum: 1 },
        totalCost: { $sum: '$cost.totalCost' },
        avgDeliveryTime: { $avg: '$deliveryTime' }
      }
    },
    { $sort: { '_id.carrier': 1, '_id.status': 1 } }
  ]);
};

const Shipping = mongoose.model('Shipping', shippingSchema);

module.exports = Shipping;
