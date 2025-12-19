const asyncHandler = require('express-async-handler');
const Shipping = require('../models/Shipping');
const Order = require('../models/Order');
const shippingService = require('../services/shippingService');
const { logger } = require('../utils/logger');

// @desc    Get shipping rates
// @route   POST /api/shipping/rates
// @access  Public
const getShippingRates = asyncHandler(async (req, res) => {
  const { origin, destination, weight, packageValue = 100000 } = req.body;

  if (!origin || !destination || !weight) {
    res.status(400);
    throw new Error('Origin, destination, and weight are required');
  }

  try {
    const rates = await shippingService.calculateShippingRates(
      origin,
      destination,
      weight,
      packageValue
    );

    res.json({
      success: true,
      data: {
        origin,
        destination,
        weight,
        packageValue,
        rates
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to calculate shipping rates: ${error.message}`);
  }
});

// @desc    Track shipment
// @route   GET /api/shipping/track/:trackingNumber
// @access  Public
const trackShipment = asyncHandler(async (req, res) => {
  const { trackingNumber } = req.params;

  try {
    const trackingInfo = await shippingService.trackShipment(trackingNumber);

    res.json({
      success: true,
      data: trackingInfo
    });

  } catch (error) {
    res.status(404);
    throw new Error(`Shipment not found: ${error.message}`);
  }
});

// @desc    Get seller's shipments
// @route   GET /api/shipping/seller/shipments
// @access  Private/Seller
const getSellerShipments = asyncHandler(async (req, res) => {
  const { 
    page = 1, 
    limit = 20, 
    status,
    carrier,
    startDate,
    endDate
  } = req.query;

  // Build filter
  const filter = { sellerId: req.user._id };

  if (status) filter.status = status;
  if (carrier) filter.carrier = carrier;

  // Date range filter
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Execute query
  const shipments = await Shipping.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit * 1)
    .skip(skip)
    .populate('orderId', 'orderNumber user')
    .populate('orderId.user', 'name email');

  // Get total count
  const total = await Shipping.countDocuments(filter);

  res.json({
    success: true,
    data: shipments,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Update shipment status
// @route   PUT /api/shipping/:id/status
// @access  Private/Seller
const updateShipmentStatus = asyncHandler(async (req, res) => {
  const { status, location, description } = req.body;

  const shipping = await Shipping.findById(req.params.id);

  if (!shipping) {
    res.status(404);
    throw new Error('Shipment not found');
  }

  // Check if user is authorized to update this shipment
  if (shipping.sellerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to update this shipment');
  }

  try {
    // Update status using shipping service
    await shippingService.updateShippingStatus(
      shipping.trackingNumber,
      status,
      location,
      description
    );

    const updatedShipping = await Shipping.findById(req.params.id);

    logger.info('Shipment status updated', {
      shippingId: shipping._id,
      trackingNumber: shipping.trackingNumber,
      oldStatus: shipping.status,
      newStatus: status,
      updatedBy: req.user._id
    });

    res.json({
      success: true,
      message: 'Shipment status updated successfully',
      data: {
        trackingNumber: updatedShipping.trackingNumber,
        status: updatedShipping.status,
        location,
        description,
        updatedAt: new Date()
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to update shipment status: ${error.message}`);
  }
});

// @desc    Get shipment details
// @route   GET /api/shipping/:id
// @access  Private
const getShipmentDetails = asyncHandler(async (req, res) => {
  const shipping = await Shipping.findById(req.params.id)
    .populate('orderId', 'orderNumber user')
    .populate('sellerId', 'name storeName');

  if (!shipping) {
    res.status(404);
    throw new Error('Shipment not found');
  }

  // Check authorization
  const canView = 
    shipping.sellerId._id.toString() === req.user._id.toString() ||
    shipping.orderId.user.toString() === req.user._id.toString() ||
    req.user.role === 'admin';

  if (!canView) {
    res.status(403);
    throw new Error('Not authorized to view this shipment');
  }

  res.json({
    success: true,
    data: shipping
  });
});

// @desc    Get delayed shipments
// @route   GET /api/shipping/seller/delayed
// @access  Private/Seller
const getDelayedShipments = asyncHandler(async (req, res) => {
  try {
    const delayedShipments = await Shipping.getDelayedShipments(req.user._id);

    const enrichedShipments = delayedShipments.map(shipping => ({
      _id: shipping._id,
      trackingNumber: shipping.trackingNumber,
      orderId: shipping.orderId._id,
      orderNumber: shipping.orderId.orderNumber,
      carrier: shipping.carrier,
      service: shipping.service,
      status: shipping.status,
      estimatedDelivery: shipping.estimatedDelivery,
      daysDelayed: Math.ceil((new Date() - shipping.estimatedDelivery) / (1000 * 60 * 60 * 24)),
      destinationCity: shipping.destinationAddress.city
    }));

    res.json({
      success: true,
      data: enrichedShipments,
      count: enrichedShipments.length
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to get delayed shipments: ${error.message}`);
  }
});

// @desc    Get shipping analytics
// @route   GET /api/shipping/seller/analytics
// @access  Private/Seller
const getShippingAnalytics = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  try {
    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate) : new Date();

    const analytics = await shippingService.getShippingAnalytics(req.user._id, start, end);

    res.json({
      success: true,
      data: {
        period: {
          startDate: start,
          endDate: end
        },
        ...analytics
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to get shipping analytics: ${error.message}`);
  }
});

// @desc    Normalize address
// @route   POST /api/shipping/normalize-address
// @access  Private
const normalizeAddress = asyncHandler(async (req, res) => {
  const { address } = req.body;

  if (!address) {
    res.status(400);
    throw new Error('Address is required');
  }

  try {
    const normalizedAddress = await shippingService.normalizeAddress(address);

    res.json({
      success: true,
      data: normalizedAddress
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to normalize address: ${error.message}`);
  }
});

// @desc    Create shipping label
// @route   POST /api/shipping/:id/label
// @access  Private/Seller
const createShippingLabel = asyncHandler(async (req, res) => {
  const shipping = await Shipping.findById(req.params.id);

  if (!shipping) {
    res.status(404);
    throw new Error('Shipment not found');
  }

  // Check if user is authorized
  if (shipping.sellerId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Not authorized to create label for this shipment');
  }

  // Check if shipment is in correct status
  if (shipping.status !== 'pending') {
    res.status(400);
    throw new Error('Shipping label can only be created for pending shipments');
  }

  try {
    // In a real implementation, this would integrate with carrier APIs
    // For now, simulate label creation
    const labelUrl = `https://labels.example.com/${shipping.trackingNumber}.pdf`;
    
    shipping.carrierData.label = labelUrl;
    shipping.updateStatus('picked_up', 'Warehouse', 'Label created and package ready for pickup', 'manual');
    
    await shipping.save();

    logger.info('Shipping label created', {
      shippingId: shipping._id,
      trackingNumber: shipping.trackingNumber,
      sellerId: req.user._id
    });

    res.json({
      success: true,
      message: 'Shipping label created successfully',
      data: {
        trackingNumber: shipping.trackingNumber,
        labelUrl: labelUrl,
        status: shipping.status
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Failed to create shipping label: ${error.message}`);
  }
});

// @desc    Bulk update shipment status
// @route   PUT /api/shipping/bulk-update
// @access  Private/Admin
const bulkUpdateShipmentStatus = asyncHandler(async (req, res) => {
  const { shipmentIds, status, location, description } = req.body;

  if (!shipmentIds || !Array.isArray(shipmentIds) || shipmentIds.length === 0) {
    res.status(400);
    throw new Error('Shipment IDs array is required');
  }

  if (!status) {
    res.status(400);
    throw new Error('Status is required');
  }

  try {
    const results = [];

    for (const shipmentId of shipmentIds) {
      try {
        const shipping = await Shipping.findById(shipmentId);
        
        if (shipping) {
          await shippingService.updateShippingStatus(
            shipping.trackingNumber,
            status,
            location,
            description
          );
          
          results.push({
            shipmentId,
            trackingNumber: shipping.trackingNumber,
            success: true
          });
        } else {
          results.push({
            shipmentId,
            success: false,
            error: 'Shipment not found'
          });
        }
      } catch (error) {
        results.push({
          shipmentId,
          success: false,
          error: error.message
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failureCount = results.filter(r => !r.success).length;

    logger.info('Bulk shipment status update completed', {
      total: shipmentIds.length,
      successful: successCount,
      failed: failureCount,
      status,
      updatedBy: req.user._id
    });

    res.json({
      success: true,
      message: `Bulk update completed: ${successCount} successful, ${failureCount} failed`,
      data: {
        results,
        summary: {
          total: shipmentIds.length,
          successful: successCount,
          failed: failureCount
        }
      }
    });

  } catch (error) {
    res.status(500);
    throw new Error(`Bulk update failed: ${error.message}`);
  }
});

module.exports = {
  getShippingRates,
  trackShipment,
  getSellerShipments,
  updateShipmentStatus,
  getShipmentDetails,
  getDelayedShipments,
  getShippingAnalytics,
  normalizeAddress,
  createShippingLabel,
  bulkUpdateShipmentStatus
};
