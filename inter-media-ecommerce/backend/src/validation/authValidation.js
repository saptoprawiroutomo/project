const { customJoi, commonPatterns } = require('../middleware/validation');

// User registration validation
const registerSchema = customJoi.object({
  name: commonPatterns.name.required(),
  email: commonPatterns.email.required(),
  password: commonPatterns.password.required(),
  role: commonPatterns.role.default('customer'),
  phone: commonPatterns.phone.optional(),
  storeName: customJoi.when('role', {
    is: 'seller',
    then: commonPatterns.name.max(100),
    otherwise: customJoi.forbidden()
  })
});

// User login validation
const loginSchema = customJoi.object({
  email: commonPatterns.email.required(),
  password: customJoi.string().required().max(128)
});

// Profile update validation
const updateProfileSchema = customJoi.object({
  name: commonPatterns.name.optional(),
  phone: commonPatterns.phone.optional(),
  storeName: commonPatterns.name.max(100).optional(),
  address: customJoi.object({
    street: commonPatterns.text.max(200).allow('').optional(),
    city: commonPatterns.name.max(100).allow('').optional(),
    postalCode: customJoi.string().trim().max(20).allow('').optional(),
    country: commonPatterns.name.max(100).allow('').optional()
  }).optional()
});

// Password change validation
const changePasswordSchema = customJoi.object({
  currentPassword: customJoi.string().required().max(128),
  newPassword: commonPatterns.password.required()
});

// Forgot password validation
const forgotPasswordSchema = customJoi.object({
  email: commonPatterns.email.required()
});

// Reset password validation
const resetPasswordSchema = customJoi.object({
  password: commonPatterns.password.required()
});

// Refresh token validation
const refreshTokenSchema = customJoi.object({
  refreshToken: customJoi.string().optional()
});

// Password reset token param validation
const resetTokenParamSchema = customJoi.object({
  token: customJoi.string().required().min(10).max(200)
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  refreshTokenSchema,
  resetTokenParamSchema
};
