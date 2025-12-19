const express = require('express');
const router = express.Router();
const {
  registerUser,
  loginUser,
  logout,
  refreshToken,
  getUserProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const {
  authLimiter,
  sensitiveOperationsLimiter,
  loginBruteForceProtection,
  apiLimiter
} = require('../middleware/rateLimiter');
const {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  refreshTokenSchema,
  resetTokenParamSchema
} = require('../validation/authValidation');

// Apply input sanitization to all routes
router.use(sanitizeInput);

// Public routes with rate limiting
router.post('/register', 
  authLimiter,
  validate(registerSchema), 
  registerUser
);

router.post('/login', 
  loginBruteForceProtection,
  authLimiter,
  validate(loginSchema), 
  loginUser
);

router.post('/refresh-token', 
  authLimiter,
  validate(refreshTokenSchema), 
  refreshToken
);

router.post('/forgot-password', 
  sensitiveOperationsLimiter,
  validate(forgotPasswordSchema), 
  forgotPassword
);

router.put('/reset-password/:token', 
  sensitiveOperationsLimiter,
  validate(resetTokenParamSchema, 'params'),
  validate(resetPasswordSchema),
  resetPassword
);

// Protected routes with API rate limiting
router.use(protect); // All routes after this middleware are protected
router.use(apiLimiter); // Apply API rate limiting to protected routes

router.post('/logout', logout);

router.get('/profile', getUserProfile);

router.put('/profile', 
  validate(updateProfileSchema), 
  updateProfile
);

router.put('/change-password', 
  sensitiveOperationsLimiter,
  validate(changePasswordSchema), 
  changePassword
);

module.exports = router;