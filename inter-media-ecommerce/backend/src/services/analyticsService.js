const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const FlashSale = require('../models/FlashSale');
const PricingRule = require('../models/PricingRule');
const ProductInventory = require('../models/ProductInventory');
const StockMovement = require('../models/StockMovement');

class AnalyticsService {
  // Sales Analytics
  async getSalesAnalytics(filters = {}) {
    const { startDate, endDate, sellerId, period = 'daily' } = filters;
    
    const matchStage = {
      status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
      createdAt: {
        $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: endDate || new Date()
      }
    };

    if (sellerId) {
      matchStage['sellers.sellerId'] = new mongoose.Types.ObjectId(sellerId);
    }

    const groupBy = this.getGroupByPeriod(period);

    const pipeline = [
      { $match: matchStage },
      {
        $group: {
          _id: groupBy,
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: '$totalPrice' },
          totalDiscount: { $sum: '$discountAmount' },
          averageOrderValue: { $avg: '$totalPrice' },
          totalItems: { $sum: { $sum: '$orderItems.qty' } },
          uniqueCustomers: { $addToSet: '$user' }
        }
      },
      {
        $addFields: {
          uniqueCustomerCount: { $size: '$uniqueCustomers' },
          discountRate: {
            $cond: [
              { $gt: ['$totalRevenue', 0] },
              { $multiply: [{ $divide: ['$totalDiscount', '$totalRevenue'] }, 100] },
              0
            ]
          }
        }
      },
      { $unset: 'uniqueCustomers' },
      { $sort: { '_id': 1 } }
    ];

    const results = await Order.aggregate(pipeline);

    // Calculate growth rates
    const analyticsWithGrowth = this.calculateGrowthRates(results);

    return {
      period,
      data: analyticsWithGrowth,
      summary: this.calculateSummary(analyticsWithGrowth)
    };
  }

  // Promotion ROI Analytics
  async getPromotionROI(filters = {}) {
    const { startDate, endDate, promotionType } = filters;
    
    const matchStage = {
      status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
      createdAt: {
        $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: endDate || new Date()
      },
      discountAmount: { $gt: 0 }
    };

    const pipeline = [
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalOrdersWithDiscount: { $sum: 1 },
          totalRevenue: { $sum: '$totalPrice' },
          totalDiscount: { $sum: '$discountAmount' },
          revenueWithoutDiscount: { $sum: { $add: ['$totalPrice', '$discountAmount'] } },
          
          // Coupon analytics
          couponOrders: {
            $sum: { $cond: [{ $ne: ['$couponCode', null] }, 1, 0] }
          },
          couponDiscount: {
            $sum: { $ifNull: ['$appliedDiscounts.coupon.discount', 0] }
          },
          
          // Flash sale analytics
          flashSaleDiscount: {
            $sum: { $ifNull: ['$appliedDiscounts.flashSale.totalDiscount', 0] }
          },
          
          // Pricing rule analytics
          ruleDiscount: {
            $sum: { $ifNull: ['$appliedDiscounts.rules.totalDiscount', 0] }
          }
        }
      },
      {
        $addFields: {
          discountRate: {
            $multiply: [
              { $divide: ['$totalDiscount', '$revenueWithoutDiscount'] }, 100
            ]
          },
          roi: {
            $multiply: [
              { $divide: [
                { $subtract: ['$totalRevenue', '$totalDiscount'] },
                '$totalDiscount'
              ]}, 100
            ]
          },
          averageDiscountPerOrder: { $divide: ['$totalDiscount', '$totalOrdersWithDiscount'] }
        }
      }
    ];

    const [result] = await Order.aggregate(pipeline);

    // Get detailed promotion breakdown
    const promotionBreakdown = await this.getPromotionBreakdown(filters);

    return {
      summary: result || {},
      breakdown: promotionBreakdown
    };
  }

  // Inventory Turnover Analytics
  async getInventoryAnalytics(filters = {}) {
    const { startDate, endDate, sellerId, category } = filters;
    
    const matchStage = {
      createdAt: {
        $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: endDate || new Date()
      }
    };

    if (sellerId) {
      matchStage.sellerId = new mongoose.Types.ObjectId(sellerId);
    }

    // Inventory turnover calculation
    const turnoverPipeline = [
      { $match: matchStage },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      ...(category ? [{ $match: { 'product.category': category } }] : []),
      {
        $group: {
          _id: '$productId',
          productName: { $first: '$product.name' },
          category: { $first: '$product.category' },
          currentStock: { $first: '$totalStock' },
          averageStock: { $avg: '$totalStock' },
          totalSold: {
            $sum: {
              $cond: [
                { $eq: ['$type', 'sale'] },
                '$quantity',
                0
              ]
            }
          },
          restockCount: {
            $sum: {
              $cond: [
                { $eq: ['$type', 'restock'] },
                1,
                0
              ]
            }
          },
          lastSaleDate: {
            $max: {
              $cond: [
                { $eq: ['$type', 'sale'] },
                '$createdAt',
                null
              ]
            }
          }
        }
      },
      {
        $addFields: {
          turnoverRate: {
            $cond: [
              { $gt: ['$averageStock', 0] },
              { $divide: ['$totalSold', '$averageStock'] },
              0
            ]
          },
          daysSinceLastSale: {
            $cond: [
              { $ne: ['$lastSaleDate', null] },
              { $divide: [
                { $subtract: [new Date(), '$lastSaleDate'] },
                1000 * 60 * 60 * 24
              ]},
              null
            ]
          },
          stockStatus: {
            $cond: [
              { $eq: ['$currentStock', 0] }, 'out_of_stock',
              { $lt: ['$currentStock', 10] }, 'low_stock',
              'in_stock'
            ]
          }
        }
      },
      { $sort: { turnoverRate: -1 } }
    ];

    const inventoryData = await StockMovement.aggregate(turnoverPipeline);

    // Category-wise summary
    const categorySummary = await this.getCategoryInventorySummary(filters);

    return {
      products: inventoryData,
      categorySummary,
      summary: {
        totalProducts: inventoryData.length,
        averageTurnoverRate: inventoryData.reduce((sum, item) => sum + item.turnoverRate, 0) / inventoryData.length,
        outOfStockCount: inventoryData.filter(item => item.stockStatus === 'out_of_stock').length,
        lowStockCount: inventoryData.filter(item => item.stockStatus === 'low_stock').length
      }
    };
  }

  // Seller Performance Metrics
  async getSellerPerformance(filters = {}) {
    const { startDate, endDate, sellerId } = filters;
    
    const matchStage = {
      status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
      createdAt: {
        $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        $lte: endDate || new Date()
      }
    };

    if (sellerId) {
      matchStage['sellers.sellerId'] = new mongoose.Types.ObjectId(sellerId);
    }

    const pipeline = [
      { $match: matchStage },
      { $unwind: '$sellers' },
      ...(sellerId ? [{ $match: { 'sellers.sellerId': new mongoose.Types.ObjectId(sellerId) } }] : []),
      {
        $lookup: {
          from: 'users',
          localField: 'sellers.sellerId',
          foreignField: '_id',
          as: 'sellerInfo'
        }
      },
      { $unwind: '$sellerInfo' },
      {
        $group: {
          _id: '$sellers.sellerId',
          sellerName: { $first: '$sellerInfo.name' },
          storeName: { $first: '$sellerInfo.storeName' },
          totalOrders: { $sum: 1 },
          totalRevenue: { $sum: '$sellers.subtotal' },
          averageOrderValue: { $avg: '$sellers.subtotal' },
          totalProducts: { $addToSet: '$orderItems.product' },
          uniqueCustomers: { $addToSet: '$user' },
          
          // Performance metrics
          completedOrders: {
            $sum: { $cond: [{ $in: ['$status', ['delivered', 'completed']] }, 1, 0] }
          },
          cancelledOrders: {
            $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
          },
          
          // Time metrics
          firstOrderDate: { $min: '$createdAt' },
          lastOrderDate: { $max: '$createdAt' }
        }
      },
      {
        $addFields: {
          totalProductCount: { $size: '$totalProducts' },
          uniqueCustomerCount: { $size: '$uniqueCustomers' },
          completionRate: {
            $multiply: [
              { $divide: ['$completedOrders', '$totalOrders'] }, 100
            ]
          },
          cancellationRate: {
            $multiply: [
              { $divide: ['$cancelledOrders', '$totalOrders'] }, 100
            ]
          },
          daysSinceFirstOrder: {
            $divide: [
              { $subtract: [new Date(), '$firstOrderDate'] },
              1000 * 60 * 60 * 24
            ]
          }
        }
      },
      { $unset: ['totalProducts', 'uniqueCustomers'] },
      { $sort: { totalRevenue: -1 } }
    ];

    const sellerData = await Order.aggregate(pipeline);

    // Get seller ratings and reviews if available
    const sellersWithRatings = await this.enrichSellerDataWithRatings(sellerData);

    return {
      sellers: sellersWithRatings,
      summary: {
        totalSellers: sellerData.length,
        totalRevenue: sellerData.reduce((sum, seller) => sum + seller.totalRevenue, 0),
        averageRevenuePerSeller: sellerData.reduce((sum, seller) => sum + seller.totalRevenue, 0) / sellerData.length,
        topPerformers: sellerData.slice(0, 5)
      }
    };
  }

  // Admin Dashboard Overview
  async getDashboardOverview(filters = {}) {
    const { startDate, endDate } = filters;
    
    const dateRange = {
      $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      $lte: endDate || new Date()
    };

    // Parallel execution of multiple analytics
    const [
      salesSummary,
      userMetrics,
      productMetrics,
      orderMetrics,
      revenueMetrics
    ] = await Promise.all([
      this.getDashboardSales(dateRange),
      this.getDashboardUsers(dateRange),
      this.getDashboardProducts(dateRange),
      this.getDashboardOrders(dateRange),
      this.getDashboardRevenue(dateRange)
    ]);

    return {
      period: { startDate: dateRange.$gte, endDate: dateRange.$lte },
      sales: salesSummary,
      users: userMetrics,
      products: productMetrics,
      orders: orderMetrics,
      revenue: revenueMetrics,
      lastUpdated: new Date()
    };
  }

  // Helper Methods

  getGroupByPeriod(period) {
    switch (period) {
      case 'hourly':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' },
          hour: { $hour: '$createdAt' }
        };
      case 'daily':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
      case 'weekly':
        return {
          year: { $year: '$createdAt' },
          week: { $week: '$createdAt' }
        };
      case 'monthly':
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        };
      case 'yearly':
        return { year: { $year: '$createdAt' } };
      default:
        return {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' },
          day: { $dayOfMonth: '$createdAt' }
        };
    }
  }

  calculateGrowthRates(data) {
    return data.map((current, index) => {
      if (index === 0) {
        return { ...current, growthRate: 0 };
      }
      
      const previous = data[index - 1];
      const growthRate = previous.totalRevenue > 0 
        ? ((current.totalRevenue - previous.totalRevenue) / previous.totalRevenue) * 100
        : 0;
      
      return { ...current, growthRate: Math.round(growthRate * 100) / 100 };
    });
  }

  calculateSummary(data) {
    if (!data.length) return {};
    
    return {
      totalOrders: data.reduce((sum, item) => sum + item.totalOrders, 0),
      totalRevenue: data.reduce((sum, item) => sum + item.totalRevenue, 0),
      totalDiscount: data.reduce((sum, item) => sum + item.totalDiscount, 0),
      averageOrderValue: data.reduce((sum, item) => sum + item.averageOrderValue, 0) / data.length,
      averageGrowthRate: data.reduce((sum, item) => sum + (item.growthRate || 0), 0) / data.length
    };
  }

  async getPromotionBreakdown(filters) {
    const { startDate, endDate } = filters;
    
    // Coupon breakdown
    const couponBreakdown = await Coupon.aggregate([
      {
        $match: {
          'usageHistory.usedAt': {
            $gte: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            $lte: endDate || new Date()
          }
        }
      },
      { $unwind: '$usageHistory' },
      {
        $group: {
          _id: '$_id',
          code: { $first: '$code' },
          name: { $first: '$name' },
          type: { $first: '$type' },
          usageCount: { $sum: 1 },
          totalDiscount: { $sum: '$usageHistory.discountAmount' }
        }
      },
      { $sort: { totalDiscount: -1 } }
    ]);

    return { coupons: couponBreakdown };
  }

  async getCategoryInventorySummary(filters) {
    const { sellerId } = filters;
    
    const matchStage = {};
    if (sellerId) {
      matchStage.sellerId = new mongoose.Types.ObjectId(sellerId);
    }

    return await ProductInventory.aggregate([
      { $match: matchStage },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product'
        }
      },
      { $unwind: '$product' },
      {
        $group: {
          _id: '$product.category',
          totalProducts: { $sum: 1 },
          totalStock: { $sum: '$totalStock' },
          lowStockCount: { $sum: { $cond: ['$isLowStock', 1, 0] } },
          averageStock: { $avg: '$totalStock' }
        }
      },
      { $sort: { totalStock: -1 } }
    ]);
  }

  async enrichSellerDataWithRatings(sellerData) {
    // Placeholder for rating enrichment
    return sellerData.map(seller => ({
      ...seller,
      averageRating: 4.5, // Would come from reviews collection
      totalReviews: 150   // Would come from reviews collection
    }));
  }

  // Dashboard helper methods
  async getDashboardSales(dateRange) {
    const [result] = await Order.aggregate([
      {
        $match: {
          status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
          createdAt: dateRange
        }
      },
      {
        $group: {
          _id: null,
          totalSales: { $sum: '$totalPrice' },
          totalOrders: { $sum: 1 },
          averageOrderValue: { $avg: '$totalPrice' }
        }
      }
    ]);

    return result || { totalSales: 0, totalOrders: 0, averageOrderValue: 0 };
  }

  async getDashboardUsers(dateRange) {
    const [result] = await User.aggregate([
      {
        $facet: {
          newUsers: [
            { $match: { createdAt: dateRange } },
            { $count: 'count' }
          ],
          totalUsers: [
            { $count: 'count' }
          ],
          activeUsers: [
            {
              $lookup: {
                from: 'orders',
                localField: '_id',
                foreignField: 'user',
                as: 'orders'
              }
            },
            {
              $match: {
                'orders.createdAt': dateRange
              }
            },
            { $count: 'count' }
          ]
        }
      }
    ]);

    return {
      newUsers: result[0].newUsers[0]?.count || 0,
      totalUsers: result[0].totalUsers[0]?.count || 0,
      activeUsers: result[0].activeUsers[0]?.count || 0
    };
  }

  async getDashboardProducts(dateRange) {
    const [result] = await Product.aggregate([
      {
        $facet: {
          newProducts: [
            { $match: { createdAt: dateRange } },
            { $count: 'count' }
          ],
          totalProducts: [
            { $count: 'count' }
          ],
          lowStockProducts: [
            {
              $lookup: {
                from: 'productinventories',
                localField: '_id',
                foreignField: 'productId',
                as: 'inventory'
              }
            },
            { $unwind: '$inventory' },
            { $match: { 'inventory.isLowStock': true } },
            { $count: 'count' }
          ]
        }
      }
    ]);

    return {
      newProducts: result[0].newProducts[0]?.count || 0,
      totalProducts: result[0].totalProducts[0]?.count || 0,
      lowStockProducts: result[0].lowStockProducts[0]?.count || 0
    };
  }

  async getDashboardOrders(dateRange) {
    const [result] = await Order.aggregate([
      {
        $match: { createdAt: dateRange }
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const statusCounts = {};
    result.forEach(item => {
      statusCounts[item._id] = item.count;
    });

    return {
      total: result.reduce((sum, item) => sum + item.count, 0),
      pending: statusCounts.created || 0,
      paid: statusCounts.paid || 0,
      shipped: statusCounts.shipped || 0,
      delivered: statusCounts.delivered || 0,
      cancelled: statusCounts.cancelled || 0
    };
  }

  async getDashboardRevenue(dateRange) {
    const [result] = await Order.aggregate([
      {
        $match: {
          status: { $in: ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed'] },
          createdAt: dateRange
        }
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$totalPrice' },
          totalDiscount: { $sum: '$discountAmount' },
          netRevenue: { $sum: { $subtract: ['$totalPrice', '$discountAmount'] } }
        }
      }
    ]);

    return result[0] || { totalRevenue: 0, totalDiscount: 0, netRevenue: 0 };
  }
}

module.exports = new AnalyticsService();
