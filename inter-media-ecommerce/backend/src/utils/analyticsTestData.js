const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const FlashSale = require('../models/FlashSale');

// Generate sample analytics data for testing and demo
class AnalyticsTestDataGenerator {
  static async generateSampleData() {
    try {
      console.log('🔄 Generating sample analytics data...');

      // Generate sample orders with various statuses and dates
      await this.generateSampleOrders();
      
      // Generate sample promotions usage
      await this.generateSamplePromotions();
      
      console.log('✅ Sample analytics data generated successfully');
    } catch (error) {
      console.error('❌ Error generating sample data:', error);
    }
  }

  static async generateSampleOrders() {
    const orderStatuses = ['paid', 'confirmed', 'processing', 'shipped', 'delivered', 'completed', 'cancelled'];
    const sampleOrders = [];

    // Generate orders for the last 30 days
    for (let i = 0; i < 30; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);

      // Generate 10-50 orders per day
      const ordersPerDay = Math.floor(Math.random() * 40) + 10;

      for (let j = 0; j < ordersPerDay; j++) {
        const orderDate = new Date(date);
        orderDate.setHours(Math.floor(Math.random() * 24));
        orderDate.setMinutes(Math.floor(Math.random() * 60));

        const itemsPrice = Math.floor(Math.random() * 500) + 50;
        const discountAmount = Math.floor(Math.random() * 50);
        const shippingPrice = Math.floor(Math.random() * 20) + 5;
        const totalPrice = itemsPrice - discountAmount + shippingPrice;

        const order = {
          orderNumber: `ORD-${Date.now()}-${j}`,
          user: new mongoose.Types.ObjectId(),
          orderItems: [
            {
              name: `Sample Product ${j}`,
              qty: Math.floor(Math.random() * 3) + 1,
              image: '/images/sample.jpg',
              price: Math.floor(Math.random() * 100) + 20,
              product: new mongoose.Types.ObjectId(),
              seller: new mongoose.Types.ObjectId()
            }
          ],
          shippingAddress: {
            recipientName: `Customer ${j}`,
            phone: '081234567890',
            address: 'Sample Address',
            city: 'Jakarta',
            postalCode: '12345',
            country: 'Indonesia'
          },
          paymentMethod: 'credit_card',
          itemsPrice,
          taxPrice: 0,
          shippingPrice,
          discountAmount,
          totalPrice,
          status: orderStatuses[Math.floor(Math.random() * orderStatuses.length)],
          sellers: [{
            sellerId: new mongoose.Types.ObjectId(),
            items: [new mongoose.Types.ObjectId()],
            subtotal: itemsPrice,
            status: 'pending'
          }],
          createdAt: orderDate,
          updatedAt: orderDate
        };

        // Add promotion data randomly
        if (Math.random() > 0.7) {
          order.couponCode = 'SAVE20';
          order.appliedDiscounts = {
            coupon: {
              discount: discountAmount,
              coupon: {
                id: new mongoose.Types.ObjectId(),
                code: 'SAVE20',
                type: 'percentage',
                value: 20
              }
            },
            flashSale: { totalDiscount: 0, appliedSales: [] },
            rules: { totalDiscount: 0, appliedRules: [] }
          };
        }

        sampleOrders.push(order);
      }
    }

    // Insert sample orders (skip if already exists)
    const existingCount = await Order.countDocuments();
    if (existingCount < 100) {
      await Order.insertMany(sampleOrders);
      console.log(`✅ Generated ${sampleOrders.length} sample orders`);
    }
  }

  static async generateSamplePromotions() {
    // Generate sample coupons
    const sampleCoupons = [
      {
        code: 'SAVE20',
        name: '20% Off Everything',
        description: 'Get 20% off on all products',
        type: 'percentage',
        value: 20,
        usageLimit: 1000,
        usageCount: Math.floor(Math.random() * 200),
        userUsageLimit: 1,
        startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        minOrderAmount: 100,
        status: 'active',
        createdBy: new mongoose.Types.ObjectId(),
        usageHistory: []
      },
      {
        code: 'FREESHIP',
        name: 'Free Shipping',
        description: 'Free shipping on orders over $50',
        type: 'free_shipping',
        value: 0,
        usageLimit: 500,
        usageCount: Math.floor(Math.random() * 100),
        userUsageLimit: 3,
        startDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
        minOrderAmount: 50,
        status: 'active',
        createdBy: new mongoose.Types.ObjectId(),
        usageHistory: []
      }
    ];

    // Add usage history to coupons
    sampleCoupons.forEach(coupon => {
      for (let i = 0; i < coupon.usageCount; i++) {
        const usageDate = new Date(Date.now() - Math.floor(Math.random() * 30 * 24 * 60 * 60 * 1000));
        coupon.usageHistory.push({
          userId: new mongoose.Types.ObjectId(),
          orderId: new mongoose.Types.ObjectId(),
          discountAmount: Math.floor(Math.random() * 50) + 10,
          usedAt: usageDate
        });
      }
    });

    const existingCoupons = await Coupon.countDocuments();
    if (existingCoupons === 0) {
      await Coupon.insertMany(sampleCoupons);
      console.log(`✅ Generated ${sampleCoupons.length} sample coupons`);
    }

    // Generate sample flash sales
    const sampleFlashSales = [
      {
        name: 'Weekend Flash Sale',
        description: 'Limited time offers on selected products',
        startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        endDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        products: [
          {
            productId: new mongoose.Types.ObjectId(),
            originalPrice: 100,
            salePrice: 70,
            discountPercentage: 30,
            stockLimit: 50,
            soldCount: Math.floor(Math.random() * 40)
          }
        ],
        maxQuantityPerUser: 2,
        totalStockLimit: 100,
        totalSoldCount: Math.floor(Math.random() * 80),
        status: 'ended',
        createdBy: new mongoose.Types.ObjectId(),
        purchases: []
      }
    ];

    const existingFlashSales = await FlashSale.countDocuments();
    if (existingFlashSales === 0) {
      await FlashSale.insertMany(sampleFlashSales);
      console.log(`✅ Generated ${sampleFlashSales.length} sample flash sales`);
    }
  }

  // Generate sample data for specific analytics testing
  static async generateAnalyticsTestScenarios() {
    console.log('🔄 Generating specific analytics test scenarios...');

    // Scenario 1: High-performing seller
    const highPerformingSeller = new mongoose.Types.ObjectId();
    await this.generateSellerOrders(highPerformingSeller, 100, 'high');

    // Scenario 2: Low-performing seller
    const lowPerformingSeller = new mongoose.Types.ObjectId();
    await this.generateSellerOrders(lowPerformingSeller, 20, 'low');

    // Scenario 3: Seasonal trends
    await this.generateSeasonalTrends();

    console.log('✅ Analytics test scenarios generated');
  }

  static async generateSellerOrders(sellerId, orderCount, performance) {
    const orders = [];
    const baseRevenue = performance === 'high' ? 200 : 50;
    const completionRate = performance === 'high' ? 0.95 : 0.75;

    for (let i = 0; i < orderCount; i++) {
      const date = new Date(Date.now() - Math.floor(Math.random() * 30 * 24 * 60 * 60 * 1000));
      const revenue = baseRevenue + Math.floor(Math.random() * 100);
      const isCompleted = Math.random() < completionRate;

      orders.push({
        orderNumber: `SELLER-${sellerId}-${i}`,
        user: new mongoose.Types.ObjectId(),
        orderItems: [{
          name: `Product ${i}`,
          qty: 1,
          image: '/images/sample.jpg',
          price: revenue,
          product: new mongoose.Types.ObjectId(),
          seller: sellerId
        }],
        shippingAddress: {
          recipientName: `Customer ${i}`,
          phone: '081234567890',
          address: 'Sample Address',
          city: 'Jakarta',
          postalCode: '12345',
          country: 'Indonesia'
        },
        paymentMethod: 'credit_card',
        itemsPrice: revenue,
        taxPrice: 0,
        shippingPrice: 10,
        discountAmount: 0,
        totalPrice: revenue + 10,
        status: isCompleted ? 'completed' : 'cancelled',
        sellers: [{
          sellerId,
          items: [new mongoose.Types.ObjectId()],
          subtotal: revenue,
          status: 'pending'
        }],
        createdAt: date,
        updatedAt: date
      });
    }

    await Order.insertMany(orders);
    console.log(`✅ Generated ${orderCount} orders for ${performance} performing seller`);
  }

  static async generateSeasonalTrends() {
    // Generate higher sales for recent days to show growth trend
    const recentOrders = [];
    
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      
      // Increasing trend (more recent = more orders)
      const ordersPerDay = 50 + (7 - i) * 10;
      
      for (let j = 0; j < ordersPerDay; j++) {
        const orderDate = new Date(date);
        orderDate.setHours(Math.floor(Math.random() * 24));
        
        recentOrders.push({
          orderNumber: `TREND-${i}-${j}`,
          user: new mongoose.Types.ObjectId(),
          orderItems: [{
            name: `Trending Product ${j}`,
            qty: 1,
            image: '/images/sample.jpg',
            price: 100,
            product: new mongoose.Types.ObjectId(),
            seller: new mongoose.Types.ObjectId()
          }],
          shippingAddress: {
            recipientName: `Customer ${j}`,
            phone: '081234567890',
            address: 'Sample Address',
            city: 'Jakarta',
            postalCode: '12345',
            country: 'Indonesia'
          },
          paymentMethod: 'credit_card',
          itemsPrice: 100,
          taxPrice: 0,
          shippingPrice: 10,
          discountAmount: 0,
          totalPrice: 110,
          status: 'completed',
          sellers: [{
            sellerId: new mongoose.Types.ObjectId(),
            items: [new mongoose.Types.ObjectId()],
            subtotal: 100,
            status: 'pending'
          }],
          createdAt: orderDate,
          updatedAt: orderDate
        });
      }
    }

    await Order.insertMany(recentOrders);
    console.log(`✅ Generated seasonal trend data with ${recentOrders.length} orders`);
  }
}

module.exports = AnalyticsTestDataGenerator;
