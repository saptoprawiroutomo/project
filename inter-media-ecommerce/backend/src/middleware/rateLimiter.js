const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');
const MongoStore = require('rate-limit-mongo');
const { logRateLimitExceeded, logSuspiciousActivity } = require('../utils/securityLogger');

// MongoDB store for rate limiting (distributed rate limiting)
const createMongoStore = () => {
  if (process.env.MONGO_URI) {
    return new MongoStore({
      uri: process.env.MONGO_URI,
      collectionName: 'rateLimits',
      expireTimeMs: 15 * 60 * 1000, // 15 minutes
    });
  }
  return undefined; // Falls back to memory store
};

// Standard rate limit response
const standardLimitResponse = (req, res) => {
  // Log rate limit exceeded
  logRateLimitExceeded(req, req.route?.path || req.path);

  res.status(429).json({
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    error: 'RATE_LIMIT_EXCEEDED',
    retryAfter: Math.round(req.rateLimit.resetTime / 1000),
    limit: req.rateLimit.limit,
    remaining: req.rateLimit.remaining
  });
};

// Suspicious activity response (for very high request rates)
const suspiciousActivityResponse = (req, res) => {
  // Log suspicious activity
  logSuspiciousActivity(req, 'Excessive request rate detected');

  res.status(429).json({
    success: false,
    message: 'Suspicious activity detected. Access temporarily restricted.',
    error: 'SUSPICIOUS_ACTIVITY',
    retryAfter: 3600 // 1 hour
  });
};

// Global rate limiter - applies to all requests
const globalLimiter = rateLimit({
  store: createMongoStore(),
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1000, // 1000 requests per window
  message: standardLimitResponse,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Use IP address as key, but consider X-Forwarded-For for proxies
    return req.ip || req.connection.remoteAddress || 'unknown';
  },
  skip: (req) => {
    // Skip rate limiting for health checks and static files
    return req.path === '/health' || req.path.startsWith('/uploads/');
  }
});

// Strict rate limiter for authentication endpoints
const authLimiter = rateLimit({
  store: createMongoStore(),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 attempts per window
  message: standardLimitResponse,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    // Combine IP and email for more granular limiting
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const email = req.body?.email || '';
    return `auth:${ip}:${email}`;
  }
});

// Very strict limiter for password reset and sensitive operations
const sensitiveOperationsLimiter = rateLimit({
  store: createMongoStore(),
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 attempts per hour
  message: standardLimitResponse,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const email = req.body?.email || '';
    return `sensitive:${ip}:${email}`;
  }
});

// Brute force protection for login attempts
const loginBruteForceProtection = rateLimit({
  store: createMongoStore(),
  windowMs: 30 * 60 * 1000, // 30 minutes
  max: 5, // 5 failed login attempts
  message: (req, res) => {
    logSuspiciousActivity(req, 'Brute force login attempt detected');
    
    res.status(429).json({
      success: false,
      message: 'Too many failed login attempts. Account temporarily locked.',
      error: 'BRUTE_FORCE_PROTECTION',
      retryAfter: 1800, // 30 minutes
      lockoutDuration: '30 minutes'
    });
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const email = req.body?.email || '';
    return `login:${ip}:${email}`;
  },
  // Only count failed login attempts
  skip: (req, res) => {
    return res.statusCode < 400;
  }
});

// API rate limiter for general API endpoints
const apiLimiter = rateLimit({
  store: createMongoStore(),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: standardLimitResponse,
  standardHeaders: true,
  legacyHeaders: false
});

// File upload rate limiter
const uploadLimiter = rateLimit({
  store: createMongoStore(),
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 20, // 20 uploads per hour
  message: standardLimitResponse,
  standardHeaders: true,
  legacyHeaders: false
});

// Admin operations rate limiter
const adminLimiter = rateLimit({
  store: createMongoStore(),
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // Higher limit for admin operations
  message: standardLimitResponse,
  standardHeaders: true,
  legacyHeaders: false
});

// Slow down middleware for progressive delays
const progressiveSlowDown = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // Allow 50 requests per window at full speed
  delayMs: 500, // Add 500ms delay per request after delayAfter
  maxDelayMs: 20000, // Maximum delay of 20 seconds
  keyGenerator: (req) => {
    return req.ip || req.connection.remoteAddress || 'unknown';
  }
});

// Suspicious activity detector
const suspiciousActivityDetector = rateLimit({
  store: createMongoStore(),
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 200, // 200 requests in 5 minutes triggers suspicious activity
  message: suspiciousActivityResponse,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return `suspicious:${req.ip || req.connection.remoteAddress || 'unknown'}`;
  }
});

// Create custom rate limiter
const createCustomLimiter = (options) => {
  return rateLimit({
    store: createMongoStore(),
    message: standardLimitResponse,
    standardHeaders: true,
    legacyHeaders: false,
    ...options
  });
};

module.exports = {
  globalLimiter,
  authLimiter,
  sensitiveOperationsLimiter,
  loginBruteForceProtection,
  apiLimiter,
  uploadLimiter,
  adminLimiter,
  progressiveSlowDown,
  suspiciousActivityDetector,
  createCustomLimiter
};
