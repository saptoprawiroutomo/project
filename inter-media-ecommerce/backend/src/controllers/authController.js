const asyncHandler = require('express-async-handler');
const crypto = require('crypto');
const User = require('../models/User');
const { generateToken, generateRefreshToken, verifyToken } = require('../utils/token');
const {
  logLoginSuccess,
  logLoginFailed,
  logLogout,
  logPasswordChange,
  logPasswordResetRequest,
  logTokenRefresh,
  logAccountLocked
} = require('../utils/securityLogger');

// Password strength validation
const validatePassword = (password) => {
  const minLength = 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

  if (password.length < minLength) {
    return 'Password must be at least 8 characters long';
  }
  if (!hasUpperCase) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!hasLowerCase) {
    return 'Password must contain at least one lowercase letter';
  }
  if (!hasNumbers) {
    return 'Password must contain at least one number';
  }
  if (!hasSpecialChar) {
    return 'Password must contain at least one special character';
  }
  return null;
};

// Send token response
const sendTokenResponse = (user, statusCode, res, message = 'Success') => {
  const token = generateToken(user._id, user.role);
  const refreshToken = generateRefreshToken(user._id);

  const options = {
    expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict'
  };

  res
    .status(statusCode)
    .cookie('jwt', token, options)
    .cookie('refreshToken', refreshToken, { ...options, expires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) })
    .json({
      success: true,
      message,
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        emailVerified: user.emailVerified,
        token,
        refreshToken
      }
    });
};

/**
 * @desc    Register a new user
 * @route   POST /api/auth/register
 * @access  Public
 */
const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  // Validasi input
  if (!name || !email || !password) {
    res.status(400);
    throw new Error('Please provide name, email, and password');
  }

  // Validate password strength
  const passwordError = validatePassword(password);
  if (passwordError) {
    res.status(400);
    throw new Error(passwordError);
  }

  // Normalisasi email
  const normalizedEmail = email.toLowerCase().trim();

  // Cek apakah user sudah terdaftar
  const userExists = await User.findOne({ email: normalizedEmail });
  if (userExists) {
    res.status(400);
    throw new Error('User with this email already exists');
  }

  // Validasi role
  const allowedRoles = ['customer', 'seller'];
  const userRole = allowedRoles.includes(role) ? role : 'customer';

  // Buat user baru
  const user = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    password,
    role: userRole,
    isVerified: userRole === 'seller' ? false : true,
    emailVerified: false
  });

  if (!user) {
    res.status(400);
    throw new Error('Failed to create user');
  }

  // Generate email verification token
  const verificationToken = user.createEmailVerificationToken();
  await user.save({ validateBeforeSave: false });

  // Log successful registration
  await logLoginSuccess(req, user._id);

  // TODO: Send verification email
  // await sendVerificationEmail(user.email, verificationToken);

  sendTokenResponse(user, 201, res, 'Registration successful. Please check your email for verification.');
});

/**
 * @desc    Auth user & get token
 * @route   POST /api/auth/login
 * @access  Public
 */
const loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400);
    throw new Error('Please provide email and password');
  }

  const normalizedEmail = email.toLowerCase().trim();

  // Find user and include password for comparison
  const user = await User.findOne({ email: normalizedEmail }).select('+password');

  if (!user) {
    await logLoginFailed(req, normalizedEmail, 'User not found');
    res.status(401);
    throw new Error('Invalid credentials');
  }

  // Check if account is locked
  if (user.isLocked) {
    await logLoginFailed(req, normalizedEmail, 'Account locked');
    res.status(423);
    throw new Error('Account is temporarily locked due to too many failed login attempts. Please try again later.');
  }

  // Check if account is active
  if (!user.isActive) {
    await logLoginFailed(req, normalizedEmail, 'Account inactive');
    res.status(401);
    throw new Error('Your account has been deactivated. Please contact support.');
  }

  const isMatch = await user.matchPassword(password);

  if (!isMatch) {
    // Increment login attempts
    await user.incLoginAttempts();
    
    // Check if account should be locked
    if (user.loginAttempts + 1 >= 5) {
      await logAccountLocked(req, user._id, user.loginAttempts + 1);
    } else {
      await logLoginFailed(req, normalizedEmail, 'Invalid password');
    }
    
    res.status(401);
    throw new Error('Invalid credentials');
  }

  // Reset login attempts on successful login
  await user.resetLoginAttempts();
  
  // Log successful login
  await logLoginSuccess(req, user._id);

  sendTokenResponse(user, 200, res, 'Login successful');
});

/**
 * @desc    Logout user / clear cookie
 * @route   POST /api/auth/logout
 * @access  Private
 */
const logout = asyncHandler(async (req, res) => {
  // Log logout event
  await logLogout(req, req.user._id);

  res.cookie('jwt', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true
  });
  
  res.cookie('refreshToken', 'loggedout', {
    expires: new Date(Date.now() + 10 * 1000),
    httpOnly: true
  });

  res.status(200).json({
    success: true,
    message: 'Logged out successfully'
  });
});

/**
 * @desc    Refresh access token
 * @route   POST /api/auth/refresh-token
 * @access  Public
 */
const refreshToken = asyncHandler(async (req, res) => {
  let refreshToken;

  if (req.cookies && req.cookies.refreshToken) {
    refreshToken = req.cookies.refreshToken;
  } else if (req.body.refreshToken) {
    refreshToken = req.body.refreshToken;
  }

  if (!refreshToken) {
    res.status(401);
    throw new Error('No refresh token provided');
  }

  try {
    const decoded = verifyToken(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET);
    
    if (decoded.type !== 'refresh') {
      res.status(401);
      throw new Error('Invalid token type');
    }

    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      res.status(401);
      throw new Error('User not found or inactive');
    }

    // Log token refresh
    await logTokenRefresh(req, user._id);

    sendTokenResponse(user, 200, res, 'Token refreshed successfully');
  } catch (error) {
    res.status(401);
    throw new Error('Invalid refresh token');
  }
});

/**
 * @desc    Get user profile
 * @route   GET /api/auth/profile
 * @access  Private
 */
const getUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      address: user.address,
      phone: user.phone,
      storeName: user.storeName,
      isVerified: user.isVerified,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      lastLogin: user.lastLogin,
      createdAt: user.createdAt
    }
  });
});

/**
 * @desc    Update user profile
 * @route   PUT /api/auth/profile
 * @access  Private
 */
const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }

  const { name, phone, address, storeName } = req.body;

  // Update allowed fields
  if (name) user.name = name.trim();
  if (phone) user.phone = phone.trim();
  if (address) user.address = { ...user.address, ...address };
  if (storeName && user.role === 'seller') user.storeName = storeName.trim();

  const updatedUser = await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      address: updatedUser.address,
      phone: updatedUser.phone,
      storeName: updatedUser.storeName,
      isVerified: updatedUser.isVerified
    }
  });
});

/**
 * @desc    Change password
 * @route   PUT /api/auth/change-password
 * @access  Private
 */
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    res.status(400);
    throw new Error('Please provide current and new password');
  }

  // Validate new password strength
  const passwordError = validatePassword(newPassword);
  if (passwordError) {
    res.status(400);
    throw new Error(passwordError);
  }

  const user = await User.findById(req.user._id).select('+password');

  // Check current password
  const isMatch = await user.matchPassword(currentPassword);
  if (!isMatch) {
    res.status(400);
    throw new Error('Current password is incorrect');
  }

  // Update password
  user.password = newPassword;
  await user.save();

  // Log password change
  await logPasswordChange(req, user._id);

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

/**
 * @desc    Forgot password
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    res.status(400);
    throw new Error('Please provide email address');
  }

  const normalizedEmail = email.toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail });

  if (!user) {
    res.status(404);
    throw new Error('No user found with that email address');
  }

  // Generate reset token
  const resetToken = user.createPasswordResetToken();
  await user.save({ validateBeforeSave: false });

  // Log password reset request
  await logPasswordResetRequest(req, normalizedEmail);

  // TODO: Send reset email
  // await sendPasswordResetEmail(user.email, resetToken);

  res.json({
    success: true,
    message: 'Password reset token sent to email'
  });
});

/**
 * @desc    Reset password
 * @route   PUT /api/auth/reset-password/:token
 * @access  Public
 */
const resetPassword = asyncHandler(async (req, res) => {
  // Get hashed token
  const hashedToken = crypto
    .createHash('sha256')
    .update(req.params.token)
    .digest('hex');

  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() }
  });

  if (!user) {
    res.status(400);
    throw new Error('Token is invalid or has expired');
  }

  const { password } = req.body;

  if (!password) {
    res.status(400);
    throw new Error('Please provide new password');
  }

  // Validate password strength
  const passwordError = validatePassword(password);
  if (passwordError) {
    res.status(400);
    throw new Error(passwordError);
  }

  // Set new password
  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  // Log successful password reset
  await logPasswordChange(req, user._id);

  sendTokenResponse(user, 200, res, 'Password reset successful');
});

module.exports = {
  registerUser,
  loginUser,
  logout,
  refreshToken,
  getUserProfile,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword
};
