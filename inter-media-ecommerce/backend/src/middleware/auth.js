const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const { verifyToken } = require('../utils/token');

// Main authentication middleware
const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Check for token in Authorization header
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }
  // Check for token in cookies (for web sessions)
  else if (req.cookies && req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (!token) {
    res.status(401);
    throw new Error('Access denied. No token provided.');
  }

  try {
    // Verify token
    const decoded = verifyToken(token);

    // Check if user still exists
    const currentUser = await User.findById(decoded.id).select('+password');
    if (!currentUser) {
      res.status(401);
      throw new Error('The user belonging to this token no longer exists.');
    }

    // Check if user is active
    if (!currentUser.isActive) {
      res.status(401);
      throw new Error('Your account has been deactivated. Please contact support.');
    }

    // Check if account is locked
    if (currentUser.isLocked) {
      res.status(423);
      throw new Error('Account is temporarily locked due to too many failed login attempts.');
    }

    // Check if user changed password after token was issued
    if (currentUser.changedPasswordAfter(decoded.iat)) {
      res.status(401);
      throw new Error('User recently changed password. Please log in again.');
    }

    // Check if email is verified for sensitive operations
    if (!currentUser.emailVerified && req.path.includes('/admin')) {
      res.status(403);
      throw new Error('Please verify your email address to access this resource.');
    }

    // Grant access to protected route
    req.user = currentUser;
    req.token = token;
    next();
  } catch (error) {
    res.status(401);
    throw new Error('Invalid token. Please log in again.');
  }
});

// Optional authentication (doesn't throw error if no token)
const optionalAuth = asyncHandler(async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.cookies && req.cookies.jwt) {
    token = req.cookies.jwt;
  }

  if (token) {
    try {
      const decoded = verifyToken(token);
      const currentUser = await User.findById(decoded.id);
      
      if (currentUser && currentUser.isActive && !currentUser.isLocked) {
        req.user = currentUser;
      }
    } catch (error) {
      // Silently fail for optional auth
    }
  }

  next();
});

// Role-based authorization middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      res.status(401);
      throw new Error('Access denied. Please log in.');
    }

    if (!roles.includes(req.user.role)) {
      res.status(403);
      throw new Error(`Access denied. Required role: ${roles.join(' or ')}`);
    }

    next();
  };
};

// Middleware khusus Admin
const admin = authorize('admin');

// Middleware khusus Seller (includes admin)
const seller = authorize('seller', 'admin');

// Middleware untuk verified sellers only
const verifiedSeller = asyncHandler(async (req, res, next) => {
  if (!req.user) {
    res.status(401);
    throw new Error('Access denied. Please log in.');
  }

  if (req.user.role !== 'seller' && req.user.role !== 'admin') {
    res.status(403);
    throw new Error('Access denied. Seller access required.');
  }

  if (req.user.role === 'seller' && !req.user.isVerified) {
    res.status(403);
    throw new Error('Your seller account is pending verification. Please contact support.');
  }

  next();
});

// Resource ownership middleware
const checkOwnership = (resourceModel, resourceIdParam = 'id') => {
  return asyncHandler(async (req, res, next) => {
    const resource = await resourceModel.findById(req.params[resourceIdParam]);
    
    if (!resource) {
      res.status(404);
      throw new Error('Resource not found');
    }

    // Admin can access everything
    if (req.user.role === 'admin') {
      req.resource = resource;
      return next();
    }

    // Check if user owns the resource
    const userId = req.user._id.toString();
    const resourceUserId = resource.user ? resource.user.toString() : resource.userId?.toString();

    if (resourceUserId !== userId) {
      res.status(403);
      throw new Error('Access denied. You can only access your own resources.');
    }

    req.resource = resource;
    next();
  });
};

module.exports = { 
  protect, 
  optionalAuth,
  authorize,
  admin, 
  seller, 
  verifiedSeller,
  checkOwnership
};