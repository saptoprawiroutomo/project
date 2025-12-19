# Promotions & Pricing Engine - Phase 4

## Overview
Phase 4 implements a comprehensive promotions and pricing engine with server-side validation, anti-abuse mechanisms, and complete audit trails. The system supports coupons, flash sales, and flexible pricing rules.

## Core Components

### 1. Coupon System

**Features:**
- Percentage, fixed amount, and free shipping discounts
- Usage limits (global and per-user)
- Time-based validity
- Order amount restrictions (min/max)
- Product/category targeting
- User eligibility rules
- New user exclusivity

**Coupon Types:**
```javascript
{
  percentage: "10% off",
  fixed_amount: "$50 off",
  free_shipping: "Free delivery"
}
```

**Usage Tracking:**
- Complete history of all coupon applications
- Per-user usage counting
- Automatic status updates (active → exhausted)
- Discount amount tracking per order

### 2. Flash Sale System

**Features:**
- Time-limited product discounts
- Stock limits per product and total
- Per-user quantity restrictions
- Real-time availability checking
- Automatic status management (scheduled → active → ended)

**Flash Sale Lifecycle:**
```
Scheduled → Active → Ended
           ↓
       Cancelled (manual)
```

**Purchase Tracking:**
- User purchase history per product
- Sold count tracking
- Automatic stock exhaustion detection

### 3. Pricing Rules Engine

**Rule Types:**

**a) Bulk Discount**
- Quantity-based discounts
- Min/max quantity thresholds
- Percentage or fixed amount off

**b) Buy X Get Y**
- "Buy 2 Get 1 Free" promotions
- Configurable quantities
- Discount percentage on free items

**c) Category Discount**
- Category-wide promotions
- Stackable with other discounts
- Flexible discount types

**d) User Tier Discount**
- Loyalty tier-based pricing
- Bronze, Silver, Gold, Platinum tiers
- Automatic application

**Priority & Stacking:**
- Rules have priority levels (higher = applied first)
- Stackable rules accumulate discounts
- Non-stackable rules take highest discount

### 4. Pricing Service

**Server-Side Calculation:**
All pricing is calculated server-side to prevent manipulation:

```javascript
const pricing = await pricingService.calculateOrderPricing({
  items: [...],
  userId,
  couponCode,
  shippingCost
});

// Returns:
{
  subtotal: 1000,
  discounts: {
    flashSale: { totalDiscount: 100, appliedSales: [...] },
    rules: { totalDiscount: 50, appliedRules: [...] },
    coupon: { discount: 100, coupon: {...} }
  },
  totalDiscount: 250,
  shippingCost: 50,
  total: 800,
  breakdown: {...}
}
```

**Discount Application Order:**
1. Flash sale prices (replaces base price)
2. Pricing rules (applied to flash sale or base price)
3. Coupon discount (applied to subtotal)
4. Shipping cost (free shipping coupons applied here)

## Anti-Abuse Mechanisms

### 1. Usage Limits
- **Global limits**: Maximum total uses per coupon/rule
- **Per-user limits**: Maximum uses per user
- **Time-based**: Validity periods prevent reuse

### 2. Validation Checks
```javascript
// Before order creation
const abuseCheck = await pricingService.validateOrderForAbuse(orderData, userId);

if (!abuseCheck.valid) {
  // Violations detected:
  // - Coupon usage limit exceeded
  // - Flash sale quantity limit exceeded
  // - Invalid pricing manipulation
}
```

### 3. Server-Side Enforcement
- All prices calculated server-side
- Client-submitted prices validated
- Discount eligibility verified
- Stock availability confirmed

### 4. Audit Logging
Every discount application is logged:
- User ID and order ID
- Discount amount
- Timestamp
- Promotion details

## API Endpoints

### Coupon Management

**Create Coupon** (Admin)
```
POST /api/promotions/coupons
{
  "code": "SAVE20",
  "name": "20% Off Sale",
  "type": "percentage",
  "value": 20,
  "startDate": "2025-01-01",
  "endDate": "2025-01-31",
  "minOrderAmount": 100,
  "userUsageLimit": 1
}
```

**Validate Coupon** (User)
```
POST /api/promotions/coupons/validate
{
  "code": "SAVE20",
  "orderAmount": 150
}

Response:
{
  "valid": true,
  "coupon": {
    "code": "SAVE20",
    "discount": 30
  }
}
```

**List Coupons** (Admin)
```
GET /api/promotions/coupons?status=active&page=1&limit=20
```

### Flash Sale Management

**Create Flash Sale** (Admin)
```
POST /api/promotions/flash-sales
{
  "name": "Weekend Flash Sale",
  "startDate": "2025-01-20T00:00:00Z",
  "endDate": "2025-01-21T23:59:59Z",
  "products": [
    {
      "productId": "...",
      "originalPrice": 100,
      "salePrice": 70,
      "stockLimit": 50
    }
  ],
  "maxQuantityPerUser": 2
}
```

**Get Active Flash Sales** (Public)
```
GET /api/promotions/flash-sales/active

Response:
[
  {
    "name": "Weekend Flash Sale",
    "products": [...],
    "endDate": "2025-01-21T23:59:59Z"
  }
]
```

### Pricing Rules

**Create Pricing Rule** (Admin)
```
POST /api/promotions/pricing-rules
{
  "name": "Bulk Discount",
  "type": "bulk_discount",
  "conditions": {
    "minQuantity": 5
  },
  "discount": {
    "type": "percentage",
    "value": 15
  },
  "startDate": "2025-01-01",
  "endDate": "2025-12-31",
  "stackable": true
}
```

### Pricing Calculation

**Calculate Order Pricing** (User)
```
POST /api/promotions/calculate-pricing
{
  "items": [
    { "productId": "...", "quantity": 2 }
  ],
  "couponCode": "SAVE20",
  "shippingCost": 50
}

Response:
{
  "subtotal": 200,
  "totalDiscount": 40,
  "shippingCost": 50,
  "total": 210,
  "breakdown": {...}
}
```

**Get Product Pricing** (Public)
```
GET /api/promotions/products/:id/pricing?quantity=1

Response:
{
  "originalPrice": 100,
  "currentPrice": 70,
  "discount": 30,
  "discountPercentage": 30,
  "hasDiscount": true,
  "flashSale": {
    "name": "Weekend Sale",
    "endDate": "..."
  }
}
```

### Analytics

**Get Promotion Analytics** (Admin)
```
GET /api/promotions/analytics?startDate=2025-01-01&endDate=2025-01-31

Response:
{
  "coupons": [
    { "_id": "active", "count": 10, "totalUsage": 150, "totalDiscount": 5000 }
  ],
  "flashSales": [
    { "_id": "ended", "count": 5, "totalSold": 500 }
  ],
  "pricingRules": [
    { "_id": "bulk_discount", "count": 3, "totalApplications": 200 }
  ]
}
```

## Integration with Order Flow

### Order Creation
```javascript
// 1. User submits order with optional coupon
const orderData = {
  items: [...],
  couponCode: "SAVE20"
};

// 2. Server validates and calculates pricing
const pricing = await pricingService.calculateOrderPricing(orderData);

// 3. Anti-abuse validation
const abuseCheck = await pricingService.validateOrderForAbuse(orderData, userId);

// 4. Create order with calculated pricing
const order = new Order({
  ...orderData,
  itemsPrice: pricing.subtotal,
  discountAmount: pricing.totalDiscount,
  totalPrice: pricing.total,
  appliedDiscounts: pricing.discounts
});

// 5. Record discount usage
await pricingService.recordDiscountUsage(orderData, pricing.discounts, order._id);
```

### Order Model Updates
```javascript
{
  couponCode: "SAVE20",
  discountAmount: 250,
  appliedDiscounts: {
    flashSale: {
      totalDiscount: 100,
      appliedSales: [...]
    },
    rules: {
      totalDiscount: 50,
      appliedRules: [...]
    },
    coupon: {
      discount: 100,
      coupon: {...}
    }
  }
}
```

## Scheduled Tasks

**Automatic Status Updates:**
- Flash sales: scheduled → active → ended (every 5 minutes)
- Coupons: active → expired (every 5 minutes)
- Pricing rules: active → expired (every 5 minutes)

**Implementation:**
```javascript
// In server.js
ScheduledTaskService.initializeScheduledTasks();

// Runs every 5 minutes in production
```

## Security Features

### 1. Server-Side Validation
- All discounts calculated server-side
- Client prices ignored/validated
- Eligibility checked before application

### 2. Usage Tracking
- Complete audit trail
- Per-user usage limits enforced
- Automatic exhaustion detection

### 3. Anti-Manipulation
- Coupon codes case-insensitive but stored uppercase
- Discount amounts rounded to 2 decimals
- Negative discounts prevented
- Total price cannot be negative

### 4. Rate Limiting
- API endpoints protected
- Admin endpoints have stricter limits
- Prevents brute-force coupon guessing

## Best Practices

### Creating Effective Promotions

**Coupons:**
- Use clear, memorable codes
- Set appropriate usage limits
- Define minimum order amounts
- Set realistic validity periods

**Flash Sales:**
- Limit stock to create urgency
- Set per-user limits to prevent hoarding
- Schedule during peak traffic times
- Monitor sold counts in real-time

**Pricing Rules:**
- Use priority for rule ordering
- Enable stacking carefully
- Set max discount limits
- Test rule combinations

### Monitoring & Analytics

**Key Metrics:**
- Coupon redemption rates
- Flash sale conversion rates
- Average discount per order
- Revenue impact analysis

**Regular Reviews:**
- Expired promotion cleanup
- Usage pattern analysis
- Abuse detection
- ROI calculation

## Migration & Compatibility

**Backward Compatibility:**
- Existing orders without promotions work unchanged
- Optional coupon field in order creation
- Pricing service handles missing discount data
- Default values for all promotion fields

**Data Migration:**
- No migration needed for existing orders
- New fields have sensible defaults
- Promotion data stored separately

## Performance Considerations

**Optimization:**
- Indexed queries for active promotions
- Cached product pricing where appropriate
- Batch status updates
- Efficient discount calculations

**Scalability:**
- Promotion lookups optimized
- Usage tracking uses embedded documents
- Scheduled tasks run in background
- Database indexes on key fields

## Testing Recommendations

**Unit Tests:**
- Discount calculation accuracy
- Usage limit enforcement
- Eligibility validation
- Anti-abuse detection

**Integration Tests:**
- Order creation with coupons
- Flash sale purchase flow
- Pricing rule application
- Status update scheduling

**Load Tests:**
- Flash sale concurrent purchases
- Coupon validation under load
- Pricing calculation performance
- Database query optimization
