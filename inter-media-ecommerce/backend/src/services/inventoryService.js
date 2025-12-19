const ProductInventory = require('../models/ProductInventory');
const StockMovement = require('../models/StockMovement');
const Product = require('../models/Product');
const mongoose = require('mongoose');

class InventoryService {
  // Initialize inventory for product/variant
  async initializeInventory(productId, variantId, sellerId, initialStock = 0, sku) {
    try {
      const inventory = new ProductInventory({
        productId,
        variantId,
        sellerId,
        sku,
        totalStock: initialStock,
        availableStock: initialStock,
        reservedStock: 0
      });

      await inventory.save();

      if (initialStock > 0) {
        await StockMovement.logMovement({
          inventoryId: inventory._id,
          productId,
          variantId,
          type: 'restock',
          direction: 'in',
          quantity: initialStock,
          stockAfter: {
            total: initialStock,
            available: initialStock,
            reserved: 0
          },
          userId: sellerId,
          reason: 'Initial stock setup'
        });
      }

      return inventory;
    } catch (error) {
      throw new Error(`Failed to initialize inventory: ${error.message}`);
    }
  }

  // Check stock availability
  async checkAvailability(productId, variantId = null, quantity = 1) {
    try {
      const inventory = await ProductInventory.findOne({
        productId,
        variantId,
        status: 'active'
      });

      if (!inventory) {
        return {
          available: false,
          stock: 0,
          message: 'Product not found in inventory'
        };
      }

      return {
        available: inventory.availableStock >= quantity,
        stock: inventory.availableStock,
        reserved: inventory.reservedStock,
        total: inventory.totalStock,
        message: inventory.availableStock >= quantity ? 'Stock available' : 'Insufficient stock'
      };
    } catch (error) {
      throw new Error(`Stock check failed: ${error.message}`);
    }
  }

  // Reserve stock for order (atomic)
  async reserveStock(items, orderId, userId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const reservations = [];

      for (const item of items) {
        const { productId, variantId, quantity } = item;
        
        // Atomic reservation
        const inventory = await ProductInventory.reserveStock(productId, variantId, quantity);
        
        // Log movement
        await StockMovement.logMovement({
          inventoryId: inventory._id,
          productId,
          variantId,
          type: 'reservation',
          direction: 'out',
          quantity,
          stockAfter: {
            total: inventory.totalStock,
            available: inventory.availableStock,
            reserved: inventory.reservedStock
          },
          orderId,
          userId,
          reason: `Stock reserved for order ${orderId}`
        });

        reservations.push({
          productId,
          variantId,
          quantity,
          inventoryId: inventory._id
        });
      }

      await session.commitTransaction();
      return reservations;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  // Release reserved stock (atomic)
  async releaseReservation(items, orderId, userId, reason = 'Order cancelled') {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      for (const item of items) {
        const { productId, variantId, quantity } = item;
        
        const inventory = await ProductInventory.releaseReservation(productId, variantId, quantity);
        
        if (inventory) {
          await StockMovement.logMovement({
            inventoryId: inventory._id,
            productId,
            variantId,
            type: 'release',
            direction: 'in',
            quantity,
            stockAfter: {
              total: inventory.totalStock,
              available: inventory.availableStock,
              reserved: inventory.reservedStock
            },
            orderId,
            userId,
            reason
          });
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

  // Confirm sale (deduct from total stock)
  async confirmSale(items, orderId, userId) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      for (const item of items) {
        const { productId, variantId, quantity } = item;
        
        const inventory = await ProductInventory.confirmSale(productId, variantId, quantity);
        
        if (!inventory) {
          throw new Error(`Cannot confirm sale for product ${productId}`);
        }

        await StockMovement.logMovement({
          inventoryId: inventory._id,
          productId,
          variantId,
          type: 'sale',
          direction: 'out',
          quantity,
          stockAfter: {
            total: inventory.totalStock,
            available: inventory.availableStock,
            reserved: inventory.reservedStock
          },
          orderId,
          userId,
          reason: `Sale confirmed for order ${orderId}`
        });

        // Check for low stock alert
        if (inventory.isLowStock) {
          await this.triggerLowStockAlert(inventory);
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

  // Add stock (restock)
  async addStock(productId, variantId, quantity, userId, reason = 'Restock', cost = null) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const inventory = await ProductInventory.addStock(productId, variantId, quantity);

      await StockMovement.logMovement({
        inventoryId: inventory._id,
        productId,
        variantId,
        type: 'restock',
        direction: 'in',
        quantity,
        stockAfter: {
          total: inventory.totalStock,
          available: inventory.availableStock,
          reserved: inventory.reservedStock
        },
        userId,
        reason,
        cost
      });

      await session.commitTransaction();
      return inventory;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }

  // Get low stock items
  async getLowStockItems(sellerId) {
    try {
      return await ProductInventory.find({
        sellerId,
        status: 'active',
        isLowStock: true
      }).populate('productId', 'name sku images');
    } catch (error) {
      throw new Error(`Failed to get low stock items: ${error.message}`);
    }
  }

  // Get inventory analytics
  async getAnalytics(sellerId, startDate, endDate) {
    try {
      const matchStage = { sellerId, status: 'active' };

      const analytics = await ProductInventory.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            totalStock: { $sum: '$totalStock' },
            availableStock: { $sum: '$availableStock' },
            reservedStock: { $sum: '$reservedStock' },
            lowStockCount: { $sum: { $cond: ['$isLowStock', 1, 0] } }
          }
        }
      ]);

      // Get movement analytics
      const movementAnalytics = await StockMovement.aggregate([
        {
          $match: {
            userId: new mongoose.Types.ObjectId(sellerId),
            createdAt: {
              $gte: new Date(startDate),
              $lte: new Date(endDate)
            }
          }
        },
        {
          $group: {
            _id: '$type',
            count: { $sum: 1 },
            totalQuantity: { $sum: '$quantity' }
          }
        }
      ]);

      return {
        inventory: analytics[0] || {
          totalProducts: 0,
          totalStock: 0,
          availableStock: 0,
          reservedStock: 0,
          lowStockCount: 0
        },
        movements: movementAnalytics
      };
    } catch (error) {
      throw new Error(`Failed to get analytics: ${error.message}`);
    }
  }

  // Trigger low stock alert
  async triggerLowStockAlert(inventory) {
    console.log(`Low stock alert for product ${inventory.productId}: ${inventory.availableStock} remaining (threshold: ${inventory.lowStockThreshold})`);
    // TODO: Implement email/notification system
  }

  // Get movement history
  async getMovementHistory(filter, options = {}) {
    try {
      return await StockMovement.getHistory(filter, options);
    } catch (error) {
      throw new Error(`Failed to get movement history: ${error.message}`);
    }
  }

  // Bulk stock adjustment
  async bulkAdjustStock(adjustments, userId, reason = 'Bulk adjustment') {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const results = [];

      for (const adj of adjustments) {
        const { productId, variantId, quantity, type = 'adjustment' } = adj;
        
        const inventory = await ProductInventory.findOne({ productId, variantId });
        if (!inventory) continue;

        const direction = quantity > 0 ? 'in' : 'out';
        const absQuantity = Math.abs(quantity);

        await ProductInventory.findByIdAndUpdate(
          inventory._id,
          {
            $inc: { 
              totalStock: quantity,
              availableStock: quantity
            }
          }
        );

        const updatedInventory = await ProductInventory.findById(inventory._id);

        await StockMovement.logMovement({
          inventoryId: inventory._id,
          productId,
          variantId,
          type,
          direction,
          quantity: absQuantity,
          stockAfter: {
            total: updatedInventory.totalStock,
            available: updatedInventory.availableStock,
            reserved: updatedInventory.reservedStock
          },
          userId,
          reason
        });

        results.push(updatedInventory);
      }

      await session.commitTransaction();
      return results;
    } catch (error) {
      await session.abortTransaction();
      throw error;
    } finally {
      session.endSession();
    }
  }
}

module.exports = new InventoryService();
