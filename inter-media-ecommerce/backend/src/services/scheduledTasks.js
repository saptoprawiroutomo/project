const FlashSale = require('../models/FlashSale');
const Coupon = require('../models/Coupon');
const PricingRule = require('../models/PricingRule');
const { logger } = require('../utils/logger');

class ScheduledTaskService {
  // Update flash sale statuses
  static async updateFlashSaleStatuses() {
    try {
      await FlashSale.updateStatuses();
      logger.info('Flash sale statuses updated');
    } catch (error) {
      logger.error('Failed to update flash sale statuses', { error: error.message });
    }
  }

  // Update coupon statuses
  static async updateCouponStatuses() {
    try {
      const now = new Date();
      
      // Mark expired coupons
      await Coupon.updateMany(
        {
          status: 'active',
          endDate: { $lt: now }
        },
        { status: 'expired' }
      );

      logger.info('Coupon statuses updated');
    } catch (error) {
      logger.error('Failed to update coupon statuses', { error: error.message });
    }
  }

  // Update pricing rule statuses
  static async updatePricingRuleStatuses() {
    try {
      const now = new Date();
      
      // Mark expired rules
      await PricingRule.updateMany(
        {
          status: 'active',
          endDate: { $lt: now }
        },
        { status: 'expired' }
      );

      logger.info('Pricing rule statuses updated');
    } catch (error) {
      logger.error('Failed to update pricing rule statuses', { error: error.message });
    }
  }

  // Run all promotion status updates
  static async updatePromotionStatuses() {
    await Promise.all([
      this.updateFlashSaleStatuses(),
      this.updateCouponStatuses(),
      this.updatePricingRuleStatuses()
    ]);
  }

  // Initialize scheduled tasks
  static initializeScheduledTasks() {
    if (process.env.NODE_ENV === 'production') {
      // Update promotion statuses every 5 minutes
      setInterval(async () => {
        await this.updatePromotionStatuses();
      }, 5 * 60 * 1000);

      logger.info('Scheduled tasks initialized');
    }
  }
}

module.exports = ScheduledTaskService;
