const express = require('express');
const router = express.Router();
const {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  verifyUser,
  bulkUserOperations,
} = require('../controllers/userController');
const { protect, admin } = require('../middleware/auth');
const { validate, sanitizeInput } = require('../middleware/validation');
const { adminLimiter } = require('../middleware/rateLimiter');
const {
  userQuerySchema,
  userIdParamSchema,
  adminUpdateUserSchema,
  verifyUserSchema,
  bulkUserSchema
} = require('../validation/userValidation');

// Apply input sanitization and admin protection to all routes
router.use(sanitizeInput);
router.use(protect);
router.use(admin);
router.use(adminLimiter); // Apply admin rate limiting to all user management routes

// User management routes
router.route('/')
  .get(validate(userQuerySchema, 'query'), getUsers);

router.route('/bulk')
  .post(validate(bulkUserSchema), bulkUserOperations);

router.route('/:id')
  .get(validate(userIdParamSchema, 'params'), getUserById)
  .put(
    validate(userIdParamSchema, 'params'),
    validate(adminUpdateUserSchema),
    updateUser
  )
  .delete(validate(userIdParamSchema, 'params'), deleteUser);

router.route('/:id/verify')
  .put(
    validate(userIdParamSchema, 'params'),
    validate(verifyUserSchema),
    verifyUser
  );

module.exports = router;
