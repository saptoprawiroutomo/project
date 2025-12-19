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

// Public routes
router.post('/register', validate(registerSchema), registerUser);
router.post('/login', validate(loginSchema), loginUser);
router.post('/refresh-token', validate(refreshTokenSchema), refreshToken);
router.post('/forgot-password', validate(forgotPasswordSchema), forgotPassword);
router.put('/reset-password/:token', 
  validate(resetTokenParamSchema, 'params'),
  validate(resetPasswordSchema),
  resetPassword
);

// Protected routes
router.use(protect); // All routes after this middleware are protected

router.post('/logout', logout);
router.get('/profile', getUserProfile);
router.put('/profile', validate(updateProfileSchema), updateProfile);
router.put('/change-password', validate(changePasswordSchema), changePassword);

module.exports = router;