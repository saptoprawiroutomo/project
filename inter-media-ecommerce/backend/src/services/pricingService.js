const Coupon = require('../models/Coupon');
const FlashSale = require('../models/FlashSale');
const PricingRule = require('../models/PricingRule');
const Product = require('../models/Product');
const mongoose = require('mongoose');

class PricingService {
  // Calculate final pricing for order
  async calculateOrderPricing(orderData) {
    const { items, userId, couponCode, shippingCost = 0 } = orderData;
    
    try {
      // Get base pricing
      const basePricing = await this.calculateBasePricing(items);
      
      // Apply flash sale discounts
      const flashSaleDiscounts = await this.applyFlashSaleDiscounts(items, userId);
      
      // Apply pricing rules
      const ruleDiscounts = await this.applyPricingRules({
        ...orderData,
        items: basePricing.items,
        totalAmount: basePricing.subtotal
      });
      
      // Apply coupon discount
      const couponDiscount = couponCode ? 
        await this.applyCouponDiscount(couponCode, userId, basePricing.subtotal) : 
        { discount: 0, coupon: null };
      
      // Calculate final totals
      const totalDiscount = flashSaleDiscounts.totalDiscount + 
                           ruleDiscounts.totalDiscount + 
                           couponDiscount.discount;
      
      const subtotalAfterDiscounts = basePricing.subtotal - totalDiscount;
      const finalShippingCost = this.calculateShippingCost(shippingCost, couponDiscount.coupon);
      const finalTotal = subtotalAfterDiscounts + finalShippingCost;
      
      return {
        items: basePricing.items,
        subtotal: basePricing.subtotal,
        discounts: {
          flashSale: flashSaleDiscounts,
          rules: ruleDiscounts,
          coupon: couponDiscount
        },
        totalDiscount,
        shippingCost: finalShippingCost,
        total: Math.max(0, finalTotal), // Ensure non-negative
        breakdown: {
          subtotal: basePricing.subtotal,
          discountAmount: totalDiscount,
          subtotalAfterDiscounts,
          shippingCost: finalShippingCost,
          finalTotal
        }
      };
    } catch (error) {
      throw new Error(`Pricing calculation failed: ${error.message}`);
    }
  }
  
  // Calculate base pricing without discounts
  async calculateBasePricing(items) {
    const pricedItems = [];
    let subtotal = 0;
    
    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) {
        throw new Error(`Product not found: ${item.productId}`);
      }
      
      const price = product.price;
      const itemTotal = price * item.quantity;
      
      pricedItems.push({
        ...item,
        price,
        itemTotal,
        originalPrice: price
      });
      
      subtotal += itemTotal;
    }
    
    return {
      items: pricedItems,
      subtotal: Math.round(subtotal * 100) / 100
    };
  }
  
  // Apply flash sale discounts
  async applyFlashSaleDiscounts(items, userId) {
    const discountedItems = [];
    let totalDiscount = 0;
    const appliedSales = [];
    
    for (const item of items) {
      const flashSale = await FlashSale.getActiveForProduct(item.productId);
      
      if (flashSale) {
        const canPurchase = flashSale.canUserPurchase(userId, item.productId, item.quantity);
        
        if (canPurchase.canPurchase) {
          const productSale = flashSale.getProductSale(item.productId);
          const discount = (item.price - productSale.salePrice) * item.quantity;
          
          discountedItems.push({
            ...item,
            salePrice: productSale.salePrice,
            discount,
            flashSaleId: flashSale._id
          });
          
          totalDiscount += discount;
          appliedSales.push({
            flashSaleId: flashSale._id,
            productId: item.productId,
            originalPrice: item.price,
            salePrice: productSale.salePrice,
            discount
          });
        } else {
          discountedItems.push({ ...item, discount: 0 });
        }
      } else {
        discountedItems.push({ ...item, discount: 0 });
      }
    }
    
    return {
      items: discountedItems,
      totalDiscount: Math.round(totalDiscount * 100) / 100,
      appliedSales
    };
  }
  
  // Apply pricing rules
  async applyPricingRules(orderData) {
    const applicableRules = await PricingRule.getApplicableRules(orderData);
    const appliedRules = [];
    let totalDiscount = 0;
    
    for (const rule of applicableRules) {
      const discount = rule.calculateDiscount(orderData);
      
      if (discount > 0) {
        appliedRules.push({
          ruleId: rule._id,
          name: rule.name,
          type: rule.type,
          discount
        });
        
        if (rule.stackable) {
          totalDiscount += discount;
        } else {
          // For non-stackable rules, take the highest discount
          totalDiscount = Math.max(totalDiscount, discount);
          break; // Stop after first non-stackable rule
        }
      }
    }
    
    return {
      appliedRules,
      totalDiscount: Math.round(totalDiscount * 100) / 100
    };
  }
  
  // Apply coupon discount
  async applyCouponDiscount(couponCode, userId, orderAmount) {
    try {
      const coupon = await Coupon.findValidCoupon(couponCode, userId);
      
      if (!coupon) {
        return { discount: 0, coupon: null, error: 'Invalid or expired coupon' };
      }
      
      const discount = coupon.calculateDiscount(orderAmount);
      
      return {
        discount: Math.round(discount * 100) / 100,
        coupon: {
          id: coupon._id,
          code: coupon.code,
          type: coupon.type,
          value: coupon.value
        }
      };
    } catch (error) {
      return { discount: 0, coupon: null, error: error.message };
    }
  }
  
  // Calculate shipping cost (considering free shipping coupons)
  calculateShippingCost(baseCost, coupon) {
    if (coupon && coupon.type === 'free_shipping') {
      return 0;
    }
    return baseCost;
  }
  
  // Validate coupon usage
  async validateCoupon(couponCode, userId, orderAmount) {
    try {
      const coupon = await Coupon.findValidCoupon(couponCode, userId);
      
      if (!coupon) {
        return { valid: false, message: 'Coupon not found or expired' };
      }
      
      if (!coupon.canUserUse(userId)) {
        return { valid: false, message: 'Coupon usage limit exceeded' };
      }
      
      if (orderAmount < coupon.minOrderAmount) {
        return { 
          valid: false, 
          message: `Minimum order amount is ${coupon.minOrderAmount}` 
        };
      }
      
      if (coupon.maxOrderAmount && orderAmount > coupon.maxOrderAmount) {
        return { 
          valid: false, 
          message: `Maximum order amount is ${coupon.maxOrderAmount}` 
        };
      }
      
      const discount = coupon.calculateDiscount(orderAmount);
      
      return {
        valid: true,
        coupon: {
          id: coupon._id,
          code: coupon.code,
          name: coupon.name,
          type: coupon.type,
          value: coupon.value,
          discount
        }
      };
    } catch (error) {
      return { valid: false, message: error.message };
    }
  }
  
  // Record discount usage after successful order
  async recordDiscountUsage(orderData, discounts, orderId) {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    try {
      // Record coupon usage
      if (discounts.coupon.coupon) {
        const coupon = await Coupon.findById(discounts.coupon.coupon.id).session(session);
        if (coupon) {
          coupon.recordUsage(orderData.userId, orderId, discounts.coupon.discount);
          await coupon.save({ session });
        }
      }
      
      // Record flash sale purchases
      if (discounts.flashSale.appliedSales.length > 0) {
        for (const sale of discounts.flashSale.appliedSales) {
          const flashSale = await FlashSale.findById(sale.flashSaleId).session(session);
          if (flashSale) {
            const item = orderData.items.find(i => i.productId.toString() === sale.productId.toString());
            flashSale.recordPurchase(orderData.userId, sale.productId, item.quantity, orderId);
            await flashSale.save({ session });
          }
        }
      }
      
      // Record pricing rule applications
      if (discounts.rules.appliedRules.length > 0) {
        for (const rule of discounts.rules.appliedRules) {
          const pricingRule = await PricingRule.findById(rule.ruleId).session(session);
          if (pricingRule) {
            pricingRule.recordApplication(orderId, orderData.userId, rule.discount);
            await pricingRule.save({ session });
          }
        }
      }
      
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }
  
  // Get product pricing with active discounts
  async getProductPricing(productId, userId = null, quantity = 1) {
    try {
      const product = await Product.findById(productId);
      if (!product) {
        throw new Error('Product not found');
      }
      
      const pricing = {
        originalPrice: product.price,
        currentPrice: product.price,
        discount: 0,
        discountPercentage: 0,
        hasDiscount: false
      };
      
      // Check flash sale
      const flashSale = await FlashSale.getActiveForProduct(productId);
      if (flashSale && (!userId || flashSale.canUserPurchase(userId, productId, quantity).canPurchase)) {
        const productSale = flashSale.getProductSale(productId);
        pricing.currentPrice = productSale.salePrice;
        pricing.discount = product.price - productSale.salePrice;
        pricing.discountPercentage = productSale.discountPercentage;
        pricing.hasDiscount = true;
        pricing.flashSale = {
          id: flashSale._id,
          name: flashSale.name,
          endDate: flashSale.endDate
        };
      }
      
      return pricing;
    } catch (error) {
      throw new Error(`Failed to get product pricing: ${error.message}`);
    }
  }
  
  // Anti-abuse validation
  async validateOrderForAbuse(orderData, userId) {
    const validations = [];
    
    // Check for excessive coupon usage
    if (orderData.couponCode) {
      const coupon = await Coupon.findOne({ code: orderData.couponCode.toUpperCase() });
      if (coupon) {
        const userUsage = coupon.usageHistory.filter(usage => 
          usage.userId.toString() === userId.toString()
        ).length;
        
        if (userUsage >= coupon.userUsageLimit) {
          validations.push({
            type: 'coupon_abuse',
            message: 'Coupon usage limit exceeded'
          });
        }
      }
    }
    
    // Check for flash sale abuse
    for (const item of orderData.items) {
      const flashSale = await FlashSale.getActiveForProduct(item.productId);
      if (flashSale) {
        const canPurchase = flashSale.canUserPurchase(userId, item.productId, item.quantity);
        if (!canPurchase.canPurchase) {
          validations.push({
            type: 'flash_sale_abuse',
            productId: item.productId,
            message: canPurchase.reason
          });
        }
      }
    }
    
    return {
      valid: validations.length === 0,
      violations: validations
    };
  }
}

module.exports = new PricingService();
