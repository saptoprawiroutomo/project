const asyncHandler = require('express-async-handler');
const User = require('../models/User');

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin
const getUsers = asyncHandler(async (req, res) => {
  const { 
    role, 
    isActive, 
    isVerified, 
    emailVerified,
    search,
    page = 1, 
    limit = 10, 
    sort = '-createdAt' 
  } = req.query;

  // Build filter
  const filter = {};

  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (isVerified !== undefined) filter.isVerified = isVerified === 'true';
  if (emailVerified !== undefined) filter.emailVerified = emailVerified === 'true';

  // Search filter
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { storeName: { $regex: search, $options: 'i' } }
    ];
  }

  // Calculate pagination
  const skip = (page - 1) * limit;

  // Execute query
  const users = await User.find(filter)
    .select('-password -passwordResetToken -emailVerificationToken')
    .sort(sort)
    .limit(limit * 1)
    .skip(skip);

  // Get total count
  const total = await User.countDocuments(filter);

  res.json({
    success: true,
    data: users,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

// @desc    Get user by ID
// @route   GET /api/users/:id
// @access  Private/Admin
const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id)
    .select('-password -passwordResetToken -emailVerificationToken');

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.json({
    success: true,
    data: user
  });
});

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private/Admin
const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Update only provided fields
  const updateFields = {};
  const allowedFields = [
    'name', 'email', 'role', 'isActive', 'isVerified', 
    'emailVerified', 'phone', 'storeName', 'address'
  ];

  allowedFields.forEach(field => {
    if (req.body[field] !== undefined) {
      updateFields[field] = req.body[field];
    }
  });

  const updatedUser = await User.findByIdAndUpdate(
    req.params.id,
    updateFields,
    { new: true, runValidators: true }
  ).select('-password -passwordResetToken -emailVerificationToken');

  res.json({
    success: true,
    message: 'User updated successfully',
    data: updatedUser
  });
});

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private/Admin
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  // Prevent admin from deleting themselves
  if (user._id.toString() === req.user._id.toString()) {
    res.status(400);
    throw new Error('Cannot delete your own account');
  }

  await User.deleteOne({ _id: user._id });

  res.json({
    success: true,
    message: 'User deleted successfully'
  });
});

// @desc    Verify/Unverify user (for sellers)
// @route   PUT /api/users/:id/verify
// @access  Private/Admin
const verifyUser = asyncHandler(async (req, res) => {
  const { isVerified, verificationNotes } = req.body;
  
  const user = await User.findById(req.params.id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  user.isVerified = isVerified;
  if (verificationNotes) {
    user.verificationNotes = verificationNotes;
  }

  await user.save();

  res.json({
    success: true,
    message: `User ${isVerified ? 'verified' : 'unverified'} successfully`,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: user.isVerified
    }
  });
});

// @desc    Bulk user operations
// @route   POST /api/users/bulk
// @access  Private/Admin
const bulkUserOperations = asyncHandler(async (req, res) => {
  const { userIds, action } = req.body;

  if (!userIds || userIds.length === 0) {
    res.status(400);
    throw new Error('No user IDs provided');
  }

  // Prevent admin from performing bulk operations on themselves
  if (userIds.includes(req.user._id.toString())) {
    res.status(400);
    throw new Error('Cannot perform bulk operations on your own account');
  }

  let updateData = {};
  let message = '';

  switch (action) {
    case 'activate':
      updateData = { isActive: true };
      message = 'Users activated successfully';
      break;
    case 'deactivate':
      updateData = { isActive: false };
      message = 'Users deactivated successfully';
      break;
    case 'verify':
      updateData = { isVerified: true };
      message = 'Users verified successfully';
      break;
    case 'unverify':
      updateData = { isVerified: false };
      message = 'Users unverified successfully';
      break;
    case 'delete':
      await User.deleteMany({ _id: { $in: userIds } });
      return res.json({
        success: true,
        message: 'Users deleted successfully'
      });
    default:
      res.status(400);
      throw new Error('Invalid action');
  }

  const result = await User.updateMany(
    { _id: { $in: userIds } },
    updateData
  );

  res.json({
    success: true,
    message,
    modifiedCount: result.modifiedCount
  });
});

module.exports = {
  getUsers,
  getUserById,
  updateUser,
  deleteUser,
  verifyUser,
  bulkUserOperations,
};
