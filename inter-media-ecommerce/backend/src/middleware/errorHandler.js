const { logSecurityEvent } = require('../utils/securityLogger');

// Custom error class for application errors
class AppError extends Error {
  constructor(message, statusCode, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';

    Error.captureStackTrace(this, this.constructor);
  }
}

// Handle different types of errors
const handleCastErrorDB = (err) => {
  const message = `Invalid ${err.path}: ${err.value}`;
  return new AppError(message, 400);
};

const handleDuplicateFieldsDB = (err) => {
  const value = err.errmsg?.match(/(["'])(\\?.)*?\1/)?.[0];
  const message = `Duplicate field value: ${value}. Please use another value!`;
  return new AppError(message, 400);
};

const handleValidationErrorDB = (err) => {
  const errors = Object.values(err.errors).map(el => el.message);
  const message = `Invalid input data. ${errors.join('. ')}`;
  return new AppError(message, 400);
};

const handleJWTError = () =>
  new AppError('Invalid token. Please log in again!', 401);

const handleJWTExpiredError = () =>
  new AppError('Your token has expired! Please log in again.', 401);

const handleMulterError = (err) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return new AppError('File too large. Maximum size is 5MB.', 400);
  }
  if (err.code === 'LIMIT_FILE_COUNT') {
    return new AppError('Too many files. Maximum is 10 files.', 400);
  }
  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    return new AppError('Unexpected field name for file upload.', 400);
  }
  return new AppError('File upload error.', 400);
};

// Send error response for development
const sendErrorDev = (err, req, res) => {
  // Log error for debugging
  console.error('ERROR 💥', err);

  // API errors
  if (req.originalUrl.startsWith('/api')) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.status,
      message: err.message,
      stack: err.stack,
      details: {
        name: err.name,
        statusCode: err.statusCode,
        isOperational: err.isOperational
      }
    });
  }

  // Rendered website errors (if any)
  res.status(err.statusCode).json({
    success: false,
    message: err.message,
    stack: err.stack
  });
};

// Send error response for production
const sendErrorProd = (err, req, res) => {
  // Log error for monitoring
  console.error('ERROR 💥', {
    message: err.message,
    statusCode: err.statusCode,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });

  // Log security-related errors
  if (err.statusCode === 401 || err.statusCode === 403 || err.statusCode === 429) {
    logSecurityEvent(req, 'error_response', {
      statusCode: err.statusCode,
      message: err.message,
      isOperational: err.isOperational
    }, req.user?._id, 'medium');
  }

  // API errors
  if (req.originalUrl.startsWith('/api')) {
    // Operational, trusted error: send message to client
    if (err.isOperational) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
        error: err.status || 'error'
      });
    }

    // Programming or other unknown error: don't leak error details
    return res.status(500).json({
      success: false,
      message: 'Something went wrong on our end. Please try again later.',
      error: 'error'
    });
  }

  // Rendered website errors (if any)
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message
    });
  }

  // Programming or other unknown error
  res.status(500).json({
    success: false,
    message: 'Something went wrong!'
  });
};

// Global error handling middleware
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || 500;

  // Mongoose bad ObjectId
  if (err.name === 'CastError') error = handleCastErrorDB(error);

  // Mongoose duplicate key
  if (err.code === 11000) error = handleDuplicateFieldsDB(error);

  // Mongoose validation error
  if (err.name === 'ValidationError') error = handleValidationErrorDB(error);

  // JWT errors
  if (err.name === 'JsonWebTokenError') error = handleJWTError();
  if (err.name === 'TokenExpiredError') error = handleJWTExpiredError();

  // Multer errors
  if (err.name === 'MulterError') error = handleMulterError(error);

  // Send error response
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, req, res);
  } else {
    sendErrorProd(error, req, res);
  }
};

// 404 Not Found handler
const notFound = (req, res, next) => {
  const message = `Route ${req.originalUrl} not found`;
  
  // Log 404 attempts for potential security monitoring
  if (req.originalUrl.includes('admin') || req.originalUrl.includes('config')) {
    logSecurityEvent(req, 'suspicious_activity', {
      type: '404_suspicious_path',
      path: req.originalUrl
    }, null, 'medium');
  }

  const error = new AppError(message, 404);
  next(error);
};

// Async error handler wrapper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Unhandled promise rejection handler
process.on('unhandledRejection', (err, promise) => {
  console.error('Unhandled Promise Rejection:', err.message);
  console.error('Shutting down the server due to unhandled promise rejection');
  
  // Close server gracefully
  process.exit(1);
});

// Uncaught exception handler
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
  console.error('Shutting down the server due to uncaught exception');
  
  // Exit immediately
  process.exit(1);
});

module.exports = { 
  errorHandler, 
  notFound, 
  AppError, 
  asyncHandler 
};