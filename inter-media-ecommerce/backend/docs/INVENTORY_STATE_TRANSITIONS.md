# Inventory State Transitions - Phase 3B

## Overview
Phase 3B implements a comprehensive inventory management system with atomic stock operations, preventing overselling and maintaining data consistency throughout the order lifecycle.

## Core Models

### ProductInventory Schema
- **totalStock**: Total physical inventory
- **availableStock**: Stock available for new orders
- **reservedStock**: Stock reserved for pending orders
- **Constraint**: `totalStock = availableStock + reservedStock` (always maintained)

### StockMovement Schema
- Complete audit trail of all stock changes
- Links to orders, users, and inventory records
- Tracks stock levels after each movement

## State Transition Flow

### 1. Order Creation → Stock Reservation
```
BEFORE: totalStock=100, availableStock=100, reservedStock=0
ORDER: Customer orders 5 units
AFTER:  totalStock=100, availableStock=95,  reservedStock=5

Movement Log:
- Type: reservation
- Direction: out
- Quantity: 5
- Reason: "Stock reserved for order {orderId}"
```

**Atomic Operation**: `ProductInventory.reserveStock()`
- Checks availability before reservation
- Updates both availableStock and reservedStock
- Fails if insufficient stock available
- All-or-nothing for multi-item orders

### 2. Order Cancellation → Stock Release
```
BEFORE: totalStock=100, availableStock=95,  reservedStock=5
CANCEL: Order cancelled
AFTER:  totalStock=100, availableStock=100, reservedStock=0

Movement Log:
- Type: release
- Direction: in
- Quantity: 5
- Reason: "Order cancelled"
```

**Atomic Operation**: `ProductInventory.releaseReservation()`
- Returns reserved stock to available pool
- Maintains stock level consistency

### 3. Payment Confirmation → Sale Confirmation
```
BEFORE: totalStock=100, availableStock=95,  reservedStock=5
PAID:   Payment confirmed
AFTER:  totalStock=95,  availableStock=95,  reservedStock=0

Movement Log:
- Type: sale
- Direction: out
- Quantity: 5
- Reason: "Sale confirmed for order {orderId}"
```

**Atomic Operation**: `ProductInventory.confirmSale()`
- Deducts from both totalStock and reservedStock
- Physical inventory is now reduced
- Triggers low stock alerts if threshold reached

### 4. Restocking → Stock Addition
```
BEFORE: totalStock=95,  availableStock=95,  reservedStock=0
RESTOCK: Add 50 units
AFTER:  totalStock=145, availableStock=145, reservedStock=0

Movement Log:
- Type: restock
- Direction: in
- Quantity: 50
- Reason: "Inventory replenishment"
```

**Atomic Operation**: `ProductInventory.addStock()`
- Increases both totalStock and availableStock
- Updates lastRestocked timestamp

## Inventory State Validation

### Pre-save Middleware
```javascript
// Validates stock consistency before saving
if (this.totalStock !== (this.availableStock + this.reservedStock)) {
  throw new Error('Stock levels are inconsistent');
}

// Updates low stock status
this.isLowStock = this.availableStock <= this.lowStockThreshold;
```

### Optimistic Locking
- Version field incremented on each update
- Prevents concurrent modification issues
- Ensures data integrity in high-traffic scenarios

## Integration Points

### Order Controller Integration
```javascript
// Order Creation
const inventoryItems = orderItems.map(item => ({
  productId: item.product,
  variantId: item.variantId || null,
  quantity: item.qty
}));
await inventoryService.reserveStock(inventoryItems, orderId, userId);

// Order Cancellation
await inventoryService.releaseReservation(inventoryItems, orderId, userId, reason);
```

### Payment Controller Integration
```javascript
// Payment Success
const inventoryItems = order.orderItems.map(item => ({
  productId: item.product,
  variantId: item.variantId || null,
  quantity: item.qty
}));
await inventoryService.confirmSale(inventoryItems, orderId, userId);
```

## Error Handling & Rollback

### Transaction Safety
- All multi-step operations use MongoDB transactions
- Automatic rollback on any step failure
- Maintains data consistency across collections

### Stock Availability Checks
```javascript
// Before reservation
const availability = await inventoryService.checkAvailability(productId, variantId, quantity);
if (!availability.available) {
  throw new Error('Insufficient stock available');
}
```

### Overselling Prevention
- Atomic operations prevent race conditions
- Stock checks happen at database level
- Reservation fails if insufficient stock

## Low Stock Management

### Automatic Alerts
- `isLowStock` flag updated on each stock change
- Triggers when `availableStock <= lowStockThreshold`
- Configurable threshold per product/variant

### Alert System
```javascript
// Triggered after sale confirmation
if (inventory.isLowStock) {
  await this.triggerLowStockAlert(inventory);
}
```

## Analytics & Reporting

### Movement History
- Complete audit trail of all stock changes
- Filterable by type, date range, product
- Links to orders and users for full traceability

### Inventory Analytics
```javascript
const analytics = await inventoryService.getAnalytics(sellerId, startDate, endDate);
// Returns: totalProducts, totalStock, availableStock, reservedStock, lowStockCount
// Plus: movement analytics by type
```

## API Endpoints

### Inventory Management
- `GET /api/inventory` - List inventory items
- `POST /api/inventory/initialize` - Initialize product inventory
- `POST /api/inventory/:id/add-stock` - Add stock
- `GET /api/inventory/low-stock` - Get low stock alerts
- `GET /api/inventory/analytics` - Get analytics

### Stock Operations
- `POST /api/inventory/check-availability` - Check stock availability
- `GET /api/inventory/:id/movements` - Get movement history
- `PUT /api/inventory/:id/settings` - Update thresholds
- `POST /api/inventory/bulk-adjust` - Bulk stock adjustments

## Key Benefits

1. **Prevents Overselling**: Atomic operations ensure stock availability
2. **Data Consistency**: Transaction-based operations maintain integrity
3. **Complete Audit Trail**: Every stock movement is logged
4. **Automatic Alerts**: Low stock notifications prevent stockouts
5. **Scalable Design**: Optimistic locking handles concurrent access
6. **Flexible Variants**: Supports product variants with separate inventory
7. **Analytics Ready**: Rich data for reporting and insights

## Migration from Phase 3

The new system maintains backward compatibility while providing enhanced features:
- Existing inventory data can be migrated to new schema
- API endpoints remain consistent with enhanced functionality
- Order flow integration is seamless with improved reliability
