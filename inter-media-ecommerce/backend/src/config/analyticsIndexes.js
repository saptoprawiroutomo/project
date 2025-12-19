const mongoose = require('mongoose');

// Analytics-optimized indexes for better query performance
const createAnalyticsIndexes = async () => {
  try {
    const db = mongoose.connection.db;

    // Order collection indexes for analytics
    await db.collection('orders').createIndexes([
      // Sales analytics - compound index for date range and status queries
      { 
        key: { status: 1, createdAt: -1 },
        name: 'analytics_status_date'
      },
      // Seller performance analytics
      { 
        key: { 'sellers.sellerId': 1, status: 1, createdAt: -1 },
        name: 'analytics_seller_performance'
      },
      // Revenue analytics by date
      { 
        key: { createdAt: -1, totalPrice: 1, status: 1 },
        name: 'analytics_revenue_date'
      },
      // Customer analytics
      { 
        key: { user: 1, status: 1, createdAt: -1 },
        name: 'analytics_customer_orders'
      },
      // Promotion analytics
      { 
        key: { discountAmount: 1, createdAt: -1, status: 1 },
        name: 'analytics_promotions'
      },
      // Order items analytics
      { 
        key: { 'orderItems.product': 1, status: 1, createdAt: -1 },
        name: 'analytics_product_sales'
      }
    ]);

    // Product collection indexes
    await db.collection('products').createIndexes([
      // Product analytics by category and date
      { 
        key: { category: 1, createdAt: -1 },
        name: 'analytics_product_category'
      },
      // Product performance by seller
      { 
        key: { user: 1, category: 1, createdAt: -1 },
        name: 'analytics_product_seller'
      }
    ]);

    // User collection indexes
    await db.collection('users').createIndexes([
      // User analytics by registration date and role
      { 
        key: { role: 1, createdAt: -1 },
        name: 'analytics_user_role_date'
      },
      // Active users tracking
      { 
        key: { lastLoginAt: -1, role: 1 },
        name: 'analytics_active_users'
      }
    ]);

    // ProductInventory collection indexes
    await db.collection('productinventories').createIndexes([
      // Inventory analytics by seller and status
      { 
        key: { sellerId: 1, status: 1, isLowStock: 1 },
        name: 'analytics_inventory_seller'
      },
      // Inventory turnover analytics
      { 
        key: { productId: 1, lastSold: -1 },
        name: 'analytics_inventory_turnover'
      }
    ]);

    // StockMovement collection indexes
    await db.collection('stockmovements').createIndexes([
      // Stock movement analytics by product and date
      { 
        key: { productId: 1, type: 1, createdAt: -1 },
        name: 'analytics_stock_movement'
      },
      // Inventory analytics by seller
      { 
        key: { userId: 1, type: 1, createdAt: -1 },
        name: 'analytics_stock_seller'
      }
    ]);

    // Coupon collection indexes
    await db.collection('coupons').createIndexes([
      // Coupon usage analytics
      { 
        key: { 'usageHistory.usedAt': -1, status: 1 },
        name: 'analytics_coupon_usage'
      },
      // Coupon performance by type
      { 
        key: { type: 1, status: 1, createdAt: -1 },
        name: 'analytics_coupon_type'
      }
    ]);

    // FlashSale collection indexes
    await db.collection('flashsales').createIndexes([
      // Flash sale analytics by date and status
      { 
        key: { status: 1, startDate: -1, endDate: -1 },
        name: 'analytics_flashsale_period'
      },
      // Flash sale product performance
      { 
        key: { 'products.productId': 1, status: 1 },
        name: 'analytics_flashsale_products'
      }
    ]);

    // PricingRule collection indexes
    await db.collection('pricingrules').createIndexes([
      // Pricing rule analytics
      { 
        key: { type: 1, status: 1, createdAt: -1 },
        name: 'analytics_pricing_rules'
      },
      // Rule application analytics
      { 
        key: { 'applications.appliedAt': -1, status: 1 },
        name: 'analytics_rule_applications'
      }
    ]);

    console.log('✅ Analytics indexes created successfully');
  } catch (error) {
    console.error('❌ Error creating analytics indexes:', error);
  }
};

// Index maintenance utilities
const getIndexStats = async () => {
  try {
    const db = mongoose.connection.db;
    const collections = ['orders', 'products', 'users', 'productinventories', 'stockmovements', 'coupons', 'flashsales', 'pricingrules'];
    
    const stats = {};
    
    for (const collectionName of collections) {
      const collection = db.collection(collectionName);
      const indexStats = await collection.indexStats();
      stats[collectionName] = indexStats;
    }
    
    return stats;
  } catch (error) {
    console.error('Error getting index stats:', error);
    return null;
  }
};

const optimizeIndexes = async () => {
  try {
    const db = mongoose.connection.db;
    const collections = ['orders', 'products', 'users', 'productinventories', 'stockmovements', 'coupons', 'flashsales', 'pricingrules'];
    
    for (const collectionName of collections) {
      const collection = db.collection(collectionName);
      await collection.reIndex();
      console.log(`✅ Reindexed ${collectionName}`);
    }
    
    console.log('✅ All indexes optimized');
  } catch (error) {
    console.error('❌ Error optimizing indexes:', error);
  }
};

module.exports = {
  createAnalyticsIndexes,
  getIndexStats,
  optimizeIndexes
};
