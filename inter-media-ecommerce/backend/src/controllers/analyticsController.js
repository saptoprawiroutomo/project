const analyticsService = require('../services/analyticsService');
const { validationResult } = require('express-validator');

// @desc    Get sales analytics
// @route   GET /api/analytics/sales
// @access  Private/Admin
const getSalesAnalytics = async (req, res) => {
  try {
    const { startDate, endDate, sellerId, period = 'daily' } = req.query;

    const filters = {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      sellerId,
      period
    };

    const analytics = await analyticsService.getSalesAnalytics(filters);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get promotion ROI analytics
// @route   GET /api/analytics/promotions
// @access  Private/Admin
const getPromotionAnalytics = async (req, res) => {
  try {
    const { startDate, endDate, promotionType } = req.query;

    const filters = {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      promotionType
    };

    const analytics = await analyticsService.getPromotionROI(filters);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get inventory analytics
// @route   GET /api/analytics/inventory
// @access  Private/Seller/Admin
const getInventoryAnalytics = async (req, res) => {
  try {
    const { startDate, endDate, category } = req.query;
    
    // For sellers, restrict to their own inventory
    const sellerId = req.user.role === 'seller' ? req.user._id : req.query.sellerId;

    const filters = {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      sellerId,
      category
    };

    const analytics = await analyticsService.getInventoryAnalytics(filters);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get seller performance metrics
// @route   GET /api/analytics/sellers
// @access  Private/Admin
const getSellerPerformance = async (req, res) => {
  try {
    const { startDate, endDate, sellerId } = req.query;

    const filters = {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      sellerId
    };

    const analytics = await analyticsService.getSellerPerformance(filters);

    res.json({
      success: true,
      data: analytics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get seller's own performance
// @route   GET /api/analytics/my-performance
// @access  Private/Seller
const getMyPerformance = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const filters = {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      sellerId: req.user._id
    };

    const analytics = await analyticsService.getSellerPerformance(filters);

    res.json({
      success: true,
      data: analytics.sellers[0] || null,
      summary: analytics.summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get admin dashboard overview
// @route   GET /api/analytics/dashboard
// @access  Private/Admin
const getDashboardOverview = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const filters = {
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined
    };

    const overview = await analyticsService.getDashboardOverview(filters);

    res.json({
      success: true,
      data: overview
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get top performing products
// @route   GET /api/analytics/products/top
// @access  Private/Admin/Seller
const getTopProducts = async (req, res) => {
  try {
    const { startDate, endDate, limit = 10 } = req.query;
    const sellerId = req.user.role === 'seller' ? req.user._id : req.query.sellerId;

    const matchStage = {
      status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
      createdAt: {
        $gte: startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: endDate ? new Date(endDate) : new Date()
      }
    };

    if (sellerId) {
      matchStage['orderItems.seller'] = new mongoose.Types.ObjectId(sellerId);
    }

    const pipeline = [
      { $match: matchStage },
      { $unwind: '$orderItems' },
      ...(sellerId ? [{ $match: { 'orderItems.seller': new mongoose.Types.ObjectId(sellerId) } }] : []),
      {
        $group: {
          _id: '$orderItems.product',
          productName: { $first: '$orderItems.name' },
          totalQuantitySold: { $sum: '$orderItems.qty' },
          totalRevenue: { $sum: { $multiply: ['$orderItems.price', '$orderItems.qty'] } },
          averagePrice: { $avg: '$orderItems.price' },
          orderCount: { $sum: 1 }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: parseInt(limit) }
    ];

    const topProducts = await Order.aggregate(pipeline);

    res.json({
      success: true,
      data: topProducts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get customer analytics
// @route   GET /api/analytics/customers
// @access  Private/Admin
const getCustomerAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const matchStage = {
      status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
      createdAt: {
        $gte: startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: endDate ? new Date(endDate) : new Date()
      }
    };

    const pipeline = [
      { $match: matchStage },
      {
        $group: {
          _id: '$user',
          totalOrders: { $sum: 1 },
          totalSpent: { $sum: '$totalPrice' },
          averageOrderValue: { $avg: '$totalPrice' },
          firstOrderDate: { $min: '$createdAt' },
          lastOrderDate: { $max: '$createdAt' }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'userInfo'
        }
      },
      { $unwind: '$userInfo' },
      {
        $addFields: {
          customerName: '$userInfo.name',
          customerEmail: '$userInfo.email',
          daysBetweenOrders: {
            $divide: [
              { $subtract: ['$lastOrderDate', '$firstOrderDate'] },
              1000 * 60 * 60 * 24
            ]
          },
          customerSegment: {
            $cond: [
              { $gte: ['$totalSpent', 1000] }, 'VIP',
              { $gte: ['$totalSpent', 500] }, 'Premium',
              { $gte: ['$totalSpent', 100] }, 'Regular',
              'New'
            ]
          }
        }
      },
      { $sort: { totalSpent: -1 } },
      { $limit: 100 }
    ];

    const customerData = await Order.aggregate(pipeline);

    // Customer segmentation summary
    const segmentSummary = customerData.reduce((acc, customer) => {
      acc[customer.customerSegment] = (acc[customer.customerSegment] || 0) + 1;
      return acc;
    }, {});

    res.json({
      success: true,
      data: {
        customers: customerData,
        segmentation: segmentSummary,
        summary: {
          totalCustomers: customerData.length,
          averageCustomerValue: customerData.reduce((sum, c) => sum + c.totalSpent, 0) / customerData.length,
          repeatCustomers: customerData.filter(c => c.totalOrders > 1).length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// @desc    Get real-time metrics
// @route   GET /api/analytics/realtime
// @access  Private/Admin
const getRealTimeMetrics = async (req, res) => {
  try {
    const last24Hours = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const lastHour = new Date(Date.now() - 60 * 60 * 1000);

    const [
      ordersLast24h,
      ordersLastHour,
      revenueLast24h,
      activeUsers
    ] = await Promise.all([
      Order.countDocuments({ createdAt: { $gte: last24Hours } }),
      Order.countDocuments({ createdAt: { $gte: lastHour } }),
      Order.aggregate([
        {
          $match: {
            status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
            createdAt: { $gte: last24Hours }
          }
        },
        { $group: { _id: null, total: { $sum: '$totalPrice' } } }
      ]),
      User.countDocuments({ lastLoginAt: { $gte: lastHour } })
    ]);

    res.json({
      success: true,
      data: {
        ordersLast24Hours: ordersLast24h,
        ordersLastHour: ordersLastHour,
        revenueLast24Hours: revenueLast24h[0]?.total || 0,
        activeUsersLastHour: activeUsers,
        timestamp: new Date()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

module.exports = {
  getSalesAnalytics,
  getPromotionAnalytics,
  getInventoryAnalytics,
  getSellerPerformance,
  getMyPerformance,
  getDashboardOverview,
  getTopProducts,
  getCustomerAnalytics,
  getRealTimeMetrics
};
