const Shipping = require('../models/Shipping');
const Order = require('../models/Order');
const { logger } = require('../utils/logger');

class ShippingService {
  
  // Normalize address using various sources
  async normalizeAddress(address) {
    try {
      // This would integrate with address normalization APIs
      // For now, implement basic normalization
      const normalized = {
        address: this.cleanAddress(address.address),
        city: this.normalizeCity(address.city),
        province: this.normalizeProvince(address.province),
        postalCode: this.normalizePostalCode(address.postalCode),
        country: address.country || 'Indonesia'
      };
      
      return {
        original: address,
        normalized,
        confidence: 0.8, // Would be calculated by actual service
        source: 'internal'
      };
      
    } catch (error) {
      logger.error('Address normalization failed', {
        address,
        error: error.message
      });
      
      // Return original address with low confidence
      return {
        original: address,
        normalized: address,
        confidence: 0.3,
        source: 'manual'
      };
    }
  }
  
  // Clean and standardize address string
  cleanAddress(address) {
    if (!address) return '';
    
    return address
      .trim()
      .replace(/\s+/g, ' ') // Multiple spaces to single
      .replace(/[^\w\s\-\.,]/g, '') // Remove special chars except basic punctuation
      .toLowerCase()
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }
  
  // Normalize city names
  normalizeCity(city) {
    if (!city) return '';
    
    const cityMappings = {
      'jakarta': 'DKI Jakarta',
      'jkt': 'DKI Jakarta',
      'bandung': 'Bandung',
      'surabaya': 'Surabaya',
      'medan': 'Medan',
      'semarang': 'Semarang',
      'yogyakarta': 'Yogyakarta',
      'yogya': 'Yogyakarta',
      'solo': 'Surakarta',
      'surakarta': 'Surakarta'
    };
    
    const normalized = city.toLowerCase().trim();
    return cityMappings[normalized] || this.cleanAddress(city);
  }
  
  // Normalize province names
  normalizeProvince(province) {
    if (!province) return '';
    
    const provinceMappings = {
      'jakarta': 'DKI Jakarta',
      'jabar': 'Jawa Barat',
      'jawa barat': 'Jawa Barat',
      'jateng': 'Jawa Tengah',
      'jawa tengah': 'Jawa Tengah',
      'jatim': 'Jawa Timur',
      'jawa timur': 'Jawa Timur',
      'sumut': 'Sumatera Utara',
      'sumatera utara': 'Sumatera Utara',
      'sumbar': 'Sumatera Barat',
      'sumatera barat': 'Sumatera Barat'
    };
    
    const normalized = province.toLowerCase().trim();
    return provinceMappings[normalized] || this.cleanAddress(province);
  }
  
  // Normalize postal code
  normalizePostalCode(postalCode) {
    if (!postalCode) return '';
    
    // Remove non-digits and ensure 5 digits
    const digits = postalCode.replace(/\D/g, '');
    return digits.padStart(5, '0').slice(0, 5);
  }
  
  // Calculate shipping rates for multiple carriers
  async calculateShippingRates(origin, destination, weight, packageValue = 100000) {
    try {
      // Normalize addresses
      const normalizedOrigin = await this.normalizeAddress(origin);
      const normalizedDestination = await this.normalizeAddress(destination);
      
      // Get rates from different carriers and services
      const services = ['regular', 'express'];
      const allRates = [];
      
      for (const service of services) {
        const rates = await Shipping.getShippingRates(
          normalizedOrigin.normalized,
          normalizedDestination.normalized,
          weight,
          service
        );
        
        allRates.push(...rates);
      }
      
      // Sort by cost and add additional information
      return allRates
        .sort((a, b) => a.cost - b.cost)
        .map(rate => ({
          ...rate,
          insurance: packageValue > 100000 ? Math.max(packageValue * 0.005, 2000) : 0,
          totalCost: rate.cost + (packageValue > 100000 ? Math.max(packageValue * 0.005, 2000) : 0)
        }));
        
    } catch (error) {
      logger.error('Shipping rate calculation failed', {
        origin,
        destination,
        weight,
        error: error.message
      });
      throw error;
    }
  }
  
  // Create shipping record for order
  async createShipping(orderId, shippingData) {
    try {
      const order = await Order.findById(orderId)
        .populate('user', 'name email')
        .populate('orderItems.seller', 'name storeName address');
      
      if (!order) {
        throw new Error('Order not found');
      }
      
      // Get seller address (first seller for now, multi-vendor shipping TBD)
      const seller = order.orderItems[0].seller;
      const originAddress = {
        name: seller.storeName || seller.name,
        phone: seller.phone || '',
        address: seller.address?.street || '',
        city: seller.address?.city || '',
        province: seller.address?.province || '',
        postalCode: seller.address?.postalCode || '',
        country: seller.address?.country || 'Indonesia'
      };
      
      const destinationAddress = {
        name: order.shippingAddress.recipientName,
        phone: order.shippingAddress.phone,
        address: order.shippingAddress.address,
        city: order.shippingAddress.city,
        province: order.shippingAddress.province || '',
        postalCode: order.shippingAddress.postalCode,
        country: order.shippingAddress.country
      };
      
      // Normalize addresses
      const normalizedOrigin = await this.normalizeAddress(originAddress);
      const normalizedDestination = await this.normalizeAddress(destinationAddress);
      
      // Calculate package details
      const packageDetails = this.calculatePackageDetails(order.orderItems);
      
      // Create shipping record
      const shipping = new Shipping({
        orderId: order._id,
        sellerId: seller._id,
        carrier: shippingData.carrier,
        service: shippingData.service,
        originAddress,
        destinationAddress,
        normalizedOrigin,
        normalizedDestination,
        package: {
          weight: packageDetails.weight,
          dimensions: packageDetails.dimensions,
          value: order.totalPrice,
          description: packageDetails.description,
          items: packageDetails.items
        },
        cost: {
          baseCost: shippingData.baseCost || 0,
          insurance: shippingData.insurance || 0,
          additionalFees: shippingData.additionalFees || 0
        },
        instructions: shippingData.instructions || {},
        estimatedPickup: shippingData.estimatedPickup || new Date(Date.now() + 24 * 60 * 60 * 1000)
      });
      
      // Calculate shipping cost if not provided
      if (!shippingData.baseCost) {
        shipping.calculateShippingCost();
      }
      
      // Generate tracking number
      shipping.generateTrackingNumber();
      
      await shipping.save();
      
      logger.info('Shipping created successfully', {
        orderId,
        shippingId: shipping._id,
        trackingNumber: shipping.trackingNumber,
        carrier: shipping.carrier,
        totalCost: shipping.cost.totalCost
      });
      
      return shipping;
      
    } catch (error) {
      logger.error('Failed to create shipping', {
        orderId,
        error: error.message
      });
      throw error;
    }
  }
  
  // Calculate package details from order items
  calculatePackageDetails(orderItems) {
    let totalWeight = 0;
    let totalValue = 0;
    const items = [];
    const descriptions = [];
    
    orderItems.forEach(item => {
      // Estimate weight if not provided (500g per item default)
      const itemWeight = item.weight || 0.5;
      const itemTotalWeight = itemWeight * item.qty;
      
      totalWeight += itemTotalWeight;
      totalValue += item.price * item.qty;
      
      items.push({
        name: item.name,
        quantity: item.qty,
        weight: itemTotalWeight,
        value: item.price * item.qty
      });
      
      descriptions.push(`${item.qty}x ${item.name}`);
    });
    
    // Estimate dimensions based on weight (very rough estimation)
    const estimatedVolume = totalWeight * 1000; // cm³ per kg
    const dimensions = {
      length: Math.ceil(Math.cbrt(estimatedVolume) * 1.5),
      width: Math.ceil(Math.cbrt(estimatedVolume)),
      height: Math.ceil(Math.cbrt(estimatedVolume) * 0.8)
    };
    
    return {
      weight: Math.max(totalWeight, 0.1), // Minimum 100g
      dimensions,
      value: totalValue,
      description: descriptions.join(', ').substring(0, 100),
      items
    };
  }
  
  // Update shipping status
  async updateShippingStatus(trackingNumber, newStatus, location = null, description = null) {
    try {
      const shipping = await Shipping.findOne({ trackingNumber });
      
      if (!shipping) {
        throw new Error('Shipping not found');
      }
      
      // Update status
      shipping.updateStatus(newStatus, location, description, 'system');
      await shipping.save();
      
      // Update related order status if needed
      await this.syncOrderStatus(shipping);
      
      logger.info('Shipping status updated', {
        trackingNumber,
        orderId: shipping.orderId,
        oldStatus: shipping.statusHistory[shipping.statusHistory.length - 2]?.status,
        newStatus,
        location
      });
      
      return shipping;
      
    } catch (error) {
      logger.error('Failed to update shipping status', {
        trackingNumber,
        newStatus,
        error: error.message
      });
      throw error;
    }
  }
  
  // Sync order status with shipping status
  async syncOrderStatus(shipping) {
    try {
      const order = await Order.findById(shipping.orderId);
      if (!order) return;
      
      let newOrderStatus = null;
      
      switch (shipping.status) {
        case 'picked_up':
          if (order.status === 'processing') {
            newOrderStatus = 'shipped';
          }
          break;
          
        case 'delivered':
          if (['shipped', 'processing'].includes(order.status)) {
            newOrderStatus = 'delivered';
          }
          break;
          
        case 'returned':
          if (!['cancelled', 'refunded'].includes(order.status)) {
            newOrderStatus = 'refund_requested';
          }
          break;
      }
      
      if (newOrderStatus && order.canTransitionTo(newOrderStatus)) {
        order.changeStatus(newOrderStatus, null, `Shipping status: ${shipping.status}`);
        
        // Update shipping-related fields
        if (newOrderStatus === 'shipped') {
          order.isShipped = true;
          order.shippedAt = new Date();
          order.trackingNumber = shipping.trackingNumber;
          order.shippingCarrier = shipping.carrier;
        } else if (newOrderStatus === 'delivered') {
          order.isDelivered = true;
          order.deliveredAt = shipping.actualDelivery || new Date();
        }
        
        await order.save();
        
        logger.info('Order status synced with shipping', {
          orderId: order._id,
          orderStatus: newOrderStatus,
          shippingStatus: shipping.status
        });
      }
      
    } catch (error) {
      logger.error('Failed to sync order status', {
        shippingId: shipping._id,
        orderId: shipping.orderId,
        error: error.message
      });
    }
  }
  
  // Track shipment (would integrate with carrier APIs)
  async trackShipment(trackingNumber) {
    try {
      const shipping = await Shipping.findOne({ trackingNumber })
        .populate('orderId', 'orderNumber user')
        .populate('sellerId', 'name storeName');
      
      if (!shipping) {
        throw new Error('Shipment not found');
      }
      
      // In a real implementation, this would call carrier APIs
      // For now, return current status and history
      return {
        trackingNumber: shipping.trackingNumber,
        carrier: shipping.carrier,
        service: shipping.service,
        status: shipping.status,
        estimatedDelivery: shipping.estimatedDelivery,
        actualDelivery: shipping.actualDelivery,
        statusHistory: shipping.statusHistory,
        originAddress: shipping.originAddress,
        destinationAddress: shipping.destinationAddress,
        package: shipping.package,
        isDelayed: shipping.isDelayed
      };
      
    } catch (error) {
      logger.error('Failed to track shipment', {
        trackingNumber,
        error: error.message
      });
      throw error;
    }
  }
  
  // Get shipping analytics for seller
  async getShippingAnalytics(sellerId, startDate, endDate) {
    try {
      const report = await Shipping.getShippingReport(sellerId, startDate, endDate);
      const delayedShipments = await Shipping.getDelayedShipments(sellerId);
      
      // Calculate performance metrics
      const totalShipments = report.reduce((sum, item) => sum + item.count, 0);
      const deliveredShipments = report
        .filter(item => item._id.status === 'delivered')
        .reduce((sum, item) => sum + item.count, 0);
      
      const deliveryRate = totalShipments > 0 ? (deliveredShipments / totalShipments) * 100 : 0;
      
      return {
        summary: {
          totalShipments,
          deliveredShipments,
          delayedShipments: delayedShipments.length,
          deliveryRate: Math.round(deliveryRate * 100) / 100
        },
        byCarrier: report,
        delayedShipments: delayedShipments.map(s => ({
          trackingNumber: s.trackingNumber,
          orderId: s.orderId._id,
          orderNumber: s.orderId.orderNumber,
          estimatedDelivery: s.estimatedDelivery,
          daysDelayed: Math.ceil((new Date() - s.estimatedDelivery) / (1000 * 60 * 60 * 24))
        }))
      };
      
    } catch (error) {
      logger.error('Failed to get shipping analytics', {
        sellerId,
        error: error.message
      });
      throw error;
    }
  }
  
  // Bulk create shipping for multiple orders
  async bulkCreateShipping(orders, defaultShippingData) {
    const results = [];
    
    for (const order of orders) {
      try {
        const shipping = await this.createShipping(order._id, {
          ...defaultShippingData,
          carrier: order.preferredCarrier || defaultShippingData.carrier,
          service: order.preferredService || defaultShippingData.service
        });
        
        results.push({
          orderId: order._id,
          success: true,
          shipping: shipping
        });
        
      } catch (error) {
        results.push({
          orderId: order._id,
          success: false,
          error: error.message
        });
        
        logger.error('Bulk shipping creation failed for order', {
          orderId: order._id,
          error: error.message
        });
      }
    }
    
    logger.info('Bulk shipping creation completed', {
      total: orders.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    });
    
    return results;
  }
}

module.exports = new ShippingService();
