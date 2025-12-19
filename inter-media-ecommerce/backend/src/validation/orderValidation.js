const { customJoi, commonPatterns } = require('../middleware/validation');

// Order item validation schema
const orderItemSchema = customJoi.object({
  name: commonPatterns.name.required().max(200),
  qty: commonPatterns.quantity.required().min(1),
  image: customJoi.string().uri().required(),
  price: commonPatterns.price.required(),
  product: commonPatterns.objectId.required()
});

// Shipping address validation schema
const shippingAddressSchema = customJoi.object({
  address: commonPatterns.text.required().max(300),
  city: commonPatterns.name.required().max(100),
  postalCode: customJoi.string().required().trim().max(20),
  country: commonPatterns.name.required().max(100)
});

// Create order validation
const createOrderSchema = customJoi.object({
  orderItems: customJoi.array().items(orderItemSchema).min(1).max(50).required(),
  shippingAddress: shippingAddressSchema.required(),
  paymentMethod: customJoi.string().required().valid('card', 'paypal', 'bank_transfer', 'cash_on_delivery').trim(),
  itemsPrice: commonPatterns.price.optional(),
  taxPrice: commonPatterns.price.default(0),
  shippingPrice: commonPatterns.price.default(0),
  totalPrice: commonPatterns.price.required()
});

// Update order status validation
const updateOrderStatusSchema = customJoi.object({
  status: customJoi.string().required().valid(
    'pending', 
    'confirmed', 
    'processing', 
    'shipped', 
    'delivered', 
    'cancelled', 
    'refunded'
  )
});

// Payment update validation
const updatePaymentSchema = customJoi.object({
  id: customJoi.string().required().max(200),
  status: customJoi.string().required().valid('completed', 'failed', 'pending'),
  update_time: customJoi.string().optional(),
  email_address: commonPatterns.email.optional()
});

// Order query validation
const orderQuerySchema = customJoi.object({
  status: customJoi.string().valid(
    'pending', 
    'confirmed', 
    'processing', 
    'shipped', 
    'delivered', 
    'cancelled', 
    'refunded'
  ).optional(),
  userId: commonPatterns.objectId.optional(),
  page: customJoi.number().integer().min(1).max(1000).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(10),
  sort: customJoi.string().valid('createdAt', 'totalPrice', 'status', '-createdAt', '-totalPrice', '-status').default('-createdAt'),
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional()
});

// Order ID param validation
const orderIdParamSchema = customJoi.object({
  id: commonPatterns.objectId.required()
});

// Order tracking validation
const trackingUpdateSchema = customJoi.object({
  trackingNumber: customJoi.string().required().trim().max(100),
  carrier: customJoi.string().required().trim().max(100),
  trackingUrl: customJoi.string().uri().optional()
});

// Order cancellation validation
const cancelOrderSchema = customJoi.object({
  reason: commonPatterns.text.required().max(500),
  refundRequested: customJoi.boolean().default(false)
});

module.exports = {
  createOrderSchema,
  updateOrderStatusSchema,
  updatePaymentSchema,
  orderQuerySchema,
  orderIdParamSchema,
  trackingUpdateSchema,
  cancelOrderSchema
};
