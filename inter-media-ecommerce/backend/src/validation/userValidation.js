const { customJoi, commonPatterns } = require('../middleware/validation');

// User query validation (for admin)
const userQuerySchema = customJoi.object({
  role: commonPatterns.role.optional(),
  isActive: customJoi.boolean().optional(),
  isVerified: customJoi.boolean().optional(),
  emailVerified: customJoi.boolean().optional(),
  search: commonPatterns.text.max(100).optional(),
  page: customJoi.number().integer().min(1).max(1000).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(10),
  sort: customJoi.string().valid('name', 'email', 'createdAt', 'lastLogin', '-name', '-email', '-createdAt', '-lastLogin').default('-createdAt')
});

// User ID param validation
const userIdParamSchema = customJoi.object({
  id: commonPatterns.objectId.required()
});

// Admin user update validation
const adminUpdateUserSchema = customJoi.object({
  name: commonPatterns.name.optional(),
  email: commonPatterns.email.optional(),
  role: commonPatterns.role.optional(),
  isActive: customJoi.boolean().optional(),
  isVerified: customJoi.boolean().optional(),
  emailVerified: customJoi.boolean().optional(),
  phone: commonPatterns.phone.optional(),
  storeName: commonPatterns.name.max(100).optional(),
  address: customJoi.object({
    street: commonPatterns.text.max(200).allow('').optional(),
    city: commonPatterns.name.max(100).allow('').optional(),
    postalCode: customJoi.string().trim().max(20).allow('').optional(),
    country: commonPatterns.name.max(100).allow('').optional()
  }).optional()
});

// User verification validation
const verifyUserSchema = customJoi.object({
  isVerified: customJoi.boolean().required(),
  verificationNotes: commonPatterns.text.max(500).optional()
});

// Bulk user operations validation
const bulkUserSchema = customJoi.object({
  userIds: customJoi.array().items(commonPatterns.objectId).min(1).max(100).required(),
  action: customJoi.string().valid('activate', 'deactivate', 'verify', 'unverify', 'delete').required()
});

// User activity query validation
const userActivityQuerySchema = customJoi.object({
  userId: commonPatterns.objectId.optional(),
  startDate: customJoi.date().optional(),
  endDate: customJoi.date().optional(),
  page: customJoi.number().integer().min(1).max(1000).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(10)
});

module.exports = {
  userQuerySchema,
  userIdParamSchema,
  adminUpdateUserSchema,
  verifyUserSchema,
  bulkUserSchema,
  userActivityQuerySchema
};
