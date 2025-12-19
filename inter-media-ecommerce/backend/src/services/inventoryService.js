const mongoose = require('mongoose');
const Inventory = require('../models/Inventory');
const Product = require('../models/Product');
const { logger } = require('../utils/logger');

class InventoryService {
  
  // Initialize inventory for a new product
  async initializeInventory(productId, sellerId, initialStock = 0, unitCost = 0, performedBy) {
    const session = await mongoose.startSession();
    
    try {
      await session.withTransaction(async () => {
        // Check if inventory already exists
        const existingInventory = await Inventory.findOne({ productId }).session(session);
        if (existingInventory) {
          throw new Error('Inventory already exists for this product');
        }
        
        // Create new inventory record
        const inventory = new Inventory({
          productId,
          sellerId,
          totalStock: initialStock,
          reservedStock: 0,
          availableStock: initialStock,
          averageCost: unitCost,
          lastCost: unitCost,
          trackingEnabled: true
        });
        
        // Add initial stock movement if stock > 0
        if (initialStock > 0) {
          inventory.addMovement(
            'initial_stock',
            initialStock,
            'Initial inventory setup',
            performedBy,
            { unitCost }
          );
        }
        
        await inventory.save({ session });
        
        // Update product stock count
        await Product.findByIdAndUpdate(
          productId,
          { countInStock: initialStock },
          { session }
        );
        
        logger.info('Inventory initialized', {
          productId,
          sellerId,
          initialStock,
          unitCost
        });
        
        return inventory;
      });
      
      return await Inventory.findOne({ productId }).populate('productId', 'name');
      
    } catch (error) {
      logger.error('Failed to initialize inventory', {
        productId,
        sellerId,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Add stock (restock, returns, etc.)
  async addStock(productId, quantity, reason, performedBy, options = {}) {
    const session = await mongoose.startSession();
    
    try {
      let inventory;
      
      await session.withTransaction(async () => {
        inventory = await Inventory.findOne({ productId }).session(session);
        if (!inventory) {
          throw new Error('Inventory not found for this product');
        }
        
        // Add stock movement
        inventory.addMovement(
          options.type || 'restock',
          quantity,
          reason,
          performedBy,
          options
        );
        
        await inventory.save({ session });
        
        // Update product stock count
        await Product.findByIdAndUpdate(
          productId,
          { countInStock: inventory.availableStock },
          { session }
        );
      });
      
      logger.info('Stock added successfully', {
        productId,
        quantity,
        newTotalStock: inventory.totalStock,
        newAvailableStock: inventory.availableStock
      });
      
      return inventory;
      
    } catch (error) {
      logger.error('Failed to add stock', {
        productId,
        quantity,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Reserve stock for order
  async reserveStock(productId, orderId, quantity, expiresAt) {
    const session = await mongoose.startSession();
    
    try {
      let inventory;
      
      await session.withTransaction(async () => {
        inventory = await Inventory.findOne({ productId }).session(session);
        if (!inventory) {
          throw new Error('Inventory not found for this product');
        }
        
        // Reserve stock
        inventory.reserveStock(orderId, quantity, expiresAt);
        await inventory.save({ session });
        
        // Update product available stock
        await Product.findByIdAndUpdate(
          productId,
          { countInStock: inventory.availableStock },
          { session }
        );
      });
      
      logger.info('Stock reserved successfully', {
        productId,
        orderId,
        quantity,
        newAvailableStock: inventory.availableStock
      });
      
      return inventory;
      
    } catch (error) {
      logger.error('Failed to reserve stock', {
        productId,
        orderId,
        quantity,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Release reserved stock (order cancelled)
  async releaseReservation(productId, orderId, quantity) {
    const session = await mongoose.startSession();
    
    try {
      let inventory;
      
      await session.withTransaction(async () => {
        inventory = await Inventory.findOne({ productId }).session(session);
        if (!inventory) {
          throw new Error('Inventory not found for this product');
        }
        
        // Release reservation
        inventory.releaseReservation(orderId, quantity);
        await inventory.save({ session });
        
        // Update product available stock
        await Product.findByIdAndUpdate(
          productId,
          { countInStock: inventory.availableStock },
          { session }
        );
      });
      
      logger.info('Stock reservation released', {
        productId,
        orderId,
        quantity,
        newAvailableStock: inventory.availableStock
      });
      
      return inventory;
      
    } catch (error) {
      logger.error('Failed to release reservation', {
        productId,
        orderId,
        quantity,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Fulfill reservation (order paid/shipped)
  async fulfillReservation(productId, orderId, quantity) {
    const session = await mongoose.startSession();
    
    try {
      let inventory;
      
      await session.withTransaction(async () => {
        inventory = await Inventory.findOne({ productId }).session(session);
        if (!inventory) {
          throw new Error('Inventory not found for this product');
        }
        
        // Fulfill reservation
        inventory.fulfillReservation(orderId, quantity);
        await inventory.save({ session });
        
        // Update product stock count (both total and available reduced)
        await Product.findByIdAndUpdate(
          productId,
          { countInStock: inventory.availableStock },
          { session }
        );
      });
      
      logger.info('Stock reservation fulfilled', {
        productId,
        orderId,
        quantity,
        newTotalStock: inventory.totalStock,
        newAvailableStock: inventory.availableStock
      });
      
      return inventory;
      
    } catch (error) {
      logger.error('Failed to fulfill reservation', {
        productId,
        orderId,
        quantity,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Adjust stock (manual correction)
  async adjustStock(productId, newQuantity, reason, performedBy) {
    const session = await mongoose.startSession();
    
    try {
      let inventory;
      
      await session.withTransaction(async () => {
        inventory = await Inventory.findOne({ productId }).session(session);
        if (!inventory) {
          throw new Error('Inventory not found for this product');
        }
        
        // Add adjustment movement
        inventory.addMovement(
          'adjustment',
          newQuantity,
          reason,
          performedBy
        );
        
        await inventory.save({ session });
        
        // Update product stock count
        await Product.findByIdAndUpdate(
          productId,
          { countInStock: inventory.availableStock },
          { session }
        );
      });
      
      logger.info('Stock adjusted', {
        productId,
        newQuantity,
        reason,
        performedBy
      });
      
      return inventory;
      
    } catch (error) {
      logger.error('Failed to adjust stock', {
        productId,
        newQuantity,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Bulk reserve stock for multiple products in an order
  async bulkReserveStock(orderItems, orderId, expiresAt) {
    const session = await mongoose.startSession();
    
    try {
      const results = [];
      
      await session.withTransaction(async () => {
        for (const item of orderItems) {
          const inventory = await Inventory.findOne({ 
            productId: item.product 
          }).session(session);
          
          if (!inventory) {
            throw new Error(`Inventory not found for product ${item.product}`);
          }
          
          // Check availability
          if (inventory.availableStock < item.qty) {
            throw new Error(
              `Insufficient stock for product ${item.name}. ` +
              `Available: ${inventory.availableStock}, Required: ${item.qty}`
            );
          }
          
          // Reserve stock
          inventory.reserveStock(orderId, item.qty, expiresAt);
          await inventory.save({ session });
          
          // Update product stock
          await Product.findByIdAndUpdate(
            item.product,
            { countInStock: inventory.availableStock },
            { session }
          );
          
          results.push({
            productId: item.product,
            reserved: item.qty,
            availableAfter: inventory.availableStock
          });
        }
      });
      
      logger.info('Bulk stock reservation completed', {
        orderId,
        itemCount: orderItems.length,
        results
      });
      
      return results;
      
    } catch (error) {
      logger.error('Bulk stock reservation failed', {
        orderId,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Bulk release reservations for cancelled order
  async bulkReleaseReservations(orderItems, orderId) {
    const session = await mongoose.startSession();
    
    try {
      const results = [];
      
      await session.withTransaction(async () => {
        for (const item of orderItems) {
          const inventory = await Inventory.findOne({ 
            productId: item.product 
          }).session(session);
          
          if (inventory) {
            try {
              inventory.releaseReservation(orderId, item.qty);
              await inventory.save({ session });
              
              // Update product stock
              await Product.findByIdAndUpdate(
                item.product,
                { countInStock: inventory.availableStock },
                { session }
              );
              
              results.push({
                productId: item.product,
                released: item.qty,
                availableAfter: inventory.availableStock
              });
            } catch (error) {
              // Log but don't fail the entire operation for individual items
              logger.warn('Failed to release reservation for item', {
                productId: item.product,
                orderId,
                error: error.message
              });
            }
          }
        }
      });
      
      logger.info('Bulk reservation release completed', {
        orderId,
        itemCount: orderItems.length,
        results
      });
      
      return results;
      
    } catch (error) {
      logger.error('Bulk reservation release failed', {
        orderId,
        error: error.message
      });
      throw error;
    } finally {
      await session.endSession();
    }
  }
  
  // Clean up expired reservations across all products
  async cleanupExpiredReservations() {
    try {
      const inventories = await Inventory.find({
        'activeReservations.status': 'active',
        'activeReservations.expiresAt': { $lt: new Date() }
      });
      
      let totalCleaned = 0;
      
      for (const inventory of inventories) {
        const released = inventory.cleanupExpiredReservations();
        if (released > 0) {
          await inventory.save();
          
          // Update product stock
          await Product.findByIdAndUpdate(
            inventory.productId,
            { countInStock: inventory.availableStock }
          );
          
          totalCleaned += released;
        }
      }
      
      if (totalCleaned > 0) {
        logger.info('Expired reservations cleaned up', {
          totalCleaned,
          inventoriesAffected: inventories.length
        });
      }
      
      return totalCleaned;
      
    } catch (error) {
      logger.error('Failed to cleanup expired reservations', {
        error: error.message
      });
      throw error;
    }
  }
  
  // Get low stock alerts for seller
  async getLowStockAlerts(sellerId) {
    try {
      const lowStockItems = await Inventory.getLowStockItems(sellerId);
      const outOfStockItems = await Inventory.getOutOfStockItems(sellerId);
      
      return {
        lowStock: lowStockItems,
        outOfStock: outOfStockItems,
        totalAlerts: lowStockItems.length + outOfStockItems.length
      };
      
    } catch (error) {
      logger.error('Failed to get low stock alerts', {
        sellerId,
        error: error.message
      });
      throw error;
    }
  }
  
  // Get inventory summary for seller
  async getInventorySummary(sellerId) {
    try {
      const summary = await Inventory.aggregate([
        { $match: { sellerId: new mongoose.Types.ObjectId(sellerId) } },
        {
          $group: {
            _id: null,
            totalProducts: { $sum: 1 },
            totalStock: { $sum: '$totalStock' },
            totalReserved: { $sum: '$reservedStock' },
            totalAvailable: { $sum: '$availableStock' },
            totalValue: { $sum: '$totalValue' },
            lowStockCount: {
              $sum: { $cond: ['$isLowStock', 1, 0] }
            },
            outOfStockCount: {
              $sum: { $cond: ['$isOutOfStock', 1, 0] }
            }
          }
        }
      ]);
      
      return summary[0] || {
        totalProducts: 0,
        totalStock: 0,
        totalReserved: 0,
        totalAvailable: 0,
        totalValue: 0,
        lowStockCount: 0,
        outOfStockCount: 0
      };
      
    } catch (error) {
      logger.error('Failed to get inventory summary', {
        sellerId,
        error: error.message
      });
      throw error;
    }
  }
}

// Schedule cleanup of expired reservations (run every hour)
if (process.env.NODE_ENV === 'production') {
  const inventoryService = new InventoryService();
  
  setInterval(async () => {
    try {
      await inventoryService.cleanupExpiredReservations();
    } catch (error) {
      logger.error('Scheduled reservation cleanup failed', {
        error: error.message
      });
    }
  }, 60 * 60 * 1000); // 1 hour
}

module.exports = new InventoryService();
