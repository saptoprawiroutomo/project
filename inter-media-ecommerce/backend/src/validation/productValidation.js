const { customJoi, commonPatterns } = require('../middleware/validation');

// Product creation validation
const createProductSchema = customJoi.object({
  name: commonPatterns.name.required().max(200),
  description: commonPatterns.longText.required(),
  price: commonPatterns.price.required(),
  brand: commonPatterns.name.required().max(100),
  category: commonPatterns.category.required(),
  countInStock: commonPatterns.quantity.required(),
  image: customJoi.string().uri().optional(),
  specs: customJoi.array().items(
    customJoi.object({
      label: commonPatterns.name.required().max(50),
      value: commonPatterns.text.required().max(200)
    })
  ).max(20).optional(),
  isNewProduct: customJoi.boolean().default(false)
});

// Product update validation
const updateProductSchema = customJoi.object({
  name: commonPatterns.name.max(200).optional(),
  description: commonPatterns.longText.optional(),
  price: commonPatterns.price.optional(),
  brand: commonPatterns.name.max(100).optional(),
  category: commonPatterns.category.optional(),
  countInStock: commonPatterns.quantity.optional(),
  image: customJoi.string().uri().optional(),
  specs: customJoi.array().items(
    customJoi.object({
      label: commonPatterns.name.required().max(50),
      value: commonPatterns.text.required().max(200)
    })
  ).max(20).optional(),
  isNewProduct: customJoi.boolean().optional()
});

// Product query validation
const productQuerySchema = customJoi.object({
  keyword: commonPatterns.text.max(100).optional(),
  category: commonPatterns.category.optional(),
  brand: commonPatterns.name.max(100).optional(),
  minPrice: commonPatterns.price.optional(),
  maxPrice: commonPatterns.price.optional(),
  page: customJoi.number().integer().min(1).max(1000).default(1),
  limit: customJoi.number().integer().min(1).max(100).default(10),
  sort: customJoi.string().valid('name', 'price', 'rating', 'createdAt', '-name', '-price', '-rating', '-createdAt').default('-createdAt')
});

// Product ID param validation
const productIdParamSchema = customJoi.object({
  id: commonPatterns.objectId.required()
});

// Product review validation
const createReviewSchema = customJoi.object({
  rating: commonPatterns.rating.required(),
  comment: commonPatterns.longText.required().max(1000)
});

// Bulk product operations validation
const bulkProductSchema = customJoi.object({
  productIds: customJoi.array().items(commonPatterns.objectId).min(1).max(100).required(),
  action: customJoi.string().valid('delete', 'activate', 'deactivate').required()
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  productQuerySchema,
  productIdParamSchema,
  createReviewSchema,
  bulkProductSchema
};
