const asyncHandler = require('express-async-handler');
const User = require('../models/User');

// @desc    Get all users
// @route   GET /api/admin/users
// @access  Private/Admin
const getUsers = asyncHandler(async (req, res) => {
  const users = await User.find({});
  res.json(users);
});

// @desc    Verify Seller Status
// @route   PUT /api/admin/users/:id/verify
// @access  Private/Admin
const verifySeller = asyncHandler(async (req, res) => {
    const user = await User.findById(req.params.id);

    if(user) {
        user.isSellerVerified = true;
        const updatedUser = await user.save();
        res.json({
            _id: updatedUser._id,
            name: updatedUser.name,
            email: updatedUser.email,
            isSellerVerified: updatedUser.isSellerVerified
        });
    } else {
        res.status(404);
        throw new Error('User not found');
    }
});

module.exports = { getUsers, verifySeller };