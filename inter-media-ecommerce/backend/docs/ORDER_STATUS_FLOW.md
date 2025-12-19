# Order Status Lifecycle Documentation

## Order Status Flow

This document describes the complete order status lifecycle and valid transitions in the Inter Medi-A E-Commerce system.

## Status Definitions

### 1. **created**
- **Description**: Order has been created but payment has not been initiated
- **Triggers**: Customer completes checkout process
- **Next States**: `payment_pending`, `cancelled`
- **Actions Available**: Cancel order, initiate payment

### 2. **payment_pending**
- **Description**: Payment has been initiated and is waiting for completion
- **Triggers**: Payment gateway transaction created
- **Next States**: `paid`, `cancelled`
- **Actions Available**: Cancel order, complete payment
- **Auto-Expiry**: 24 hours (configurable)

### 3. **paid**
- **Description**: Payment has been successfully completed
- **Triggers**: Payment gateway confirms successful payment
- **Next States**: `confirmed`, `refund_requested`, `cancelled`
- **Actions Available**: Confirm order (seller), request refund, cancel (admin only)

### 4. **confirmed**
- **Description**: Seller has confirmed the order and will process it
- **Triggers**: Seller confirms order or auto-confirmation after payment
- **Next States**: `processing`, `refund_requested`, `cancelled`
- **Actions Available**: Start processing, request refund, cancel (admin only)

### 5. **processing**
- **Description**: Order is being prepared/manufactured by seller
- **Triggers**: Seller starts order processing
- **Next States**: `shipped`, `refund_requested`, `cancelled`
- **Actions Available**: Ship order, request refund, cancel (admin only)

### 6. **shipped**
- **Description**: Order has been shipped to customer
- **Triggers**: Seller ships the order and provides tracking
- **Next States**: `delivered`, `refund_requested`
- **Actions Available**: Confirm delivery, request refund
- **Required Data**: Tracking number, shipping carrier

### 7. **delivered**
- **Description**: Order has been delivered to customer
- **Triggers**: Shipping carrier confirms delivery or customer confirms receipt
- **Next States**: `completed`, `refund_requested`
- **Actions Available**: Complete order, request refund, leave review

### 8. **completed**
- **Description**: Order is fully completed and closed
- **Triggers**: Auto-completion after delivery + grace period, or customer confirmation
- **Next States**: `refund_requested`
- **Actions Available**: Request refund (within refund window), leave review

### 9. **cancelled**
- **Description**: Order has been cancelled (terminal state)
- **Triggers**: Customer cancellation, admin cancellation, payment failure
- **Next States**: None (terminal)
- **Actions Available**: None
- **Effects**: Inventory restored, payment cancelled/refunded

### 10. **refund_requested**
- **Description**: Customer has requested a refund
- **Triggers**: Customer initiates refund request
- **Next States**: `refund_approved`, `paid` (if refund rejected)
- **Actions Available**: Approve/reject refund (seller/admin)

### 11. **refund_approved**
- **Description**: Refund has been approved and is being processed
- **Triggers**: Seller/admin approves refund request
- **Next States**: `refunded`
- **Actions Available**: Process refund payment

### 12. **refunded**
- **Description**: Refund has been completed (terminal state)
- **Triggers**: Payment gateway confirms refund completion
- **Next States**: None (terminal)
- **Actions Available**: None

### 13. **disputed**
- **Description**: Order is in dispute resolution
- **Triggers**: Escalated refund request or customer complaint
- **Next States**: `refund_approved`, `completed`
- **Actions Available**: Admin resolution, mediation

## Status Transition Matrix

| From Status | To Status | Trigger | Who Can Trigger |
|-------------|-----------|---------|-----------------|
| created | payment_pending | Payment initiated | Customer |
| created | cancelled | Order cancelled | Customer, Admin |
| payment_pending | paid | Payment success | Payment Gateway |
| payment_pending | cancelled | Payment failed/cancelled | Customer, System, Admin |
| paid | confirmed | Order confirmed | Seller, System (auto) |
| paid | refund_requested | Refund requested | Customer |
| paid | cancelled | Order cancelled | Admin only |
| confirmed | processing | Processing started | Seller |
| confirmed | refund_requested | Refund requested | Customer |
| confirmed | cancelled | Order cancelled | Admin only |
| processing | shipped | Order shipped | Seller |
| processing | refund_requested | Refund requested | Customer |
| processing | cancelled | Order cancelled | Admin only |
| shipped | delivered | Delivery confirmed | Carrier, Customer, System |
| shipped | refund_requested | Refund requested | Customer |
| delivered | completed | Order completed | Customer, System (auto) |
| delivered | refund_requested | Refund requested | Customer |
| completed | refund_requested | Refund requested | Customer (within window) |
| refund_requested | refund_approved | Refund approved | Seller, Admin |
| refund_requested | paid | Refund rejected | Seller, Admin |
| refund_approved | refunded | Refund processed | Payment Gateway |
| disputed | refund_approved | Dispute resolved (refund) | Admin |
| disputed | completed | Dispute resolved (no refund) | Admin |

## Business Rules

### Payment Rules
1. **Payment Expiry**: Unpaid orders expire after 24 hours
2. **Payment Methods**: Support multiple payment methods via Midtrans
3. **Idempotency**: Prevent duplicate payments using idempotency keys
4. **Webhook Security**: All payment webhooks must be signature-verified

### Inventory Rules
1. **Reservation**: Inventory is reserved when order is created
2. **Release**: Inventory is released when order is cancelled
3. **Confirmation**: Inventory reservation is confirmed when payment succeeds

### Refund Rules
1. **Refund Window**: Refunds can be requested within 7 days of delivery
2. **Partial Refunds**: Support for partial refunds on damaged items
3. **Refund Processing**: Refunds processed through original payment method
4. **Automatic Approval**: Small refunds may be auto-approved

### Multi-Vendor Rules
1. **Independent Processing**: Each seller can process their items independently
2. **Partial Shipping**: Orders can be partially shipped by different sellers
3. **Seller Confirmation**: Each seller must confirm their portion of the order

## Status History Tracking

Every status change is tracked with:
- **Previous Status**: What status the order was in
- **New Status**: What status the order changed to
- **Changed By**: User who triggered the change (customer, seller, admin, system)
- **Timestamp**: When the change occurred
- **Reason**: Why the change was made
- **Notes**: Additional context or comments

## Automated Transitions

### System-Triggered Transitions
1. **Payment Success**: `payment_pending` → `paid`
2. **Payment Failure**: `payment_pending` → `cancelled`
3. **Order Expiry**: `created` → `cancelled` (after 24 hours)
4. **Auto-Confirmation**: `paid` → `confirmed` (configurable delay)
5. **Auto-Completion**: `delivered` → `completed` (after 3 days)

### Webhook-Triggered Transitions
1. **Midtrans Notifications**: Payment status updates
2. **Shipping Webhooks**: Delivery confirmations
3. **Fraud Detection**: Automatic cancellations

## Error Handling

### Invalid Transitions
- Attempting invalid status transitions throws validation errors
- All transitions are validated before execution
- Status history maintains audit trail of all attempts

### Rollback Scenarios
- Payment failures trigger inventory release
- Cancelled orders restore inventory
- Failed refunds maintain original order status

## Integration Points

### Payment Gateway (Midtrans)
- Real-time payment status updates
- Webhook notifications for status changes
- Secure signature verification

### Inventory Management
- Automatic stock reservation and release
- Real-time stock level updates
- Low stock notifications

### Notification System
- Email notifications for status changes
- SMS notifications for critical updates
- Push notifications for mobile apps

## Performance Considerations

### Database Indexes
- Status + CreatedAt for efficient queries
- User + Status for customer order lists
- Seller + Status for seller dashboards

### Caching Strategy
- Cache order counts by status
- Cache recent orders for quick access
- Invalidate cache on status changes

### Monitoring
- Track status transition times
- Monitor stuck orders
- Alert on unusual patterns
