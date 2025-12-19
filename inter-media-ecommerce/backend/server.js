const express = require('express');
const dotenv = require('dotenv');
const colors = require('colors');
const morgan = require('morgan');
const cors = require('cors');
const path = require('path');

// Config - Load environment variables first
dotenv.config();

// Database connection
const connectDB = require('./src/config/db');

// Security middleware
const { 
  securityHeaders, 
  additionalSecurity, 
  corsOptions, 
  securityLogger 
} = require('./src/middleware/security');

// Scheduled tasks
const ScheduledTaskService = require('./src/services/scheduledTasks');

// Analytics indexes
const { createAnalyticsIndexes } = require('./src/config/analyticsIndexes');

// Error handling middleware
const { errorHandler, notFound } = require('./src/middleware/errorHandler');

// Logging utilities
const { logger, requestLogger } = require('./src/utils/logger');

// Rate limiting middleware
const { 
  globalLimiter, 
  progressiveSlowDown, 
  suspiciousActivityDetector 
} = require('./src/middleware/rateLimiter');

// Connect Database
connectDB();

const app = express();

// Disable x-powered-by header
app.disable('x-powered-by');

// Trust proxy for accurate IP addresses (important for rate limiting and security)
app.set('trust proxy', 1);

// Security Middleware (applied first for maximum protection)
app.use(securityHeaders());
app.use(additionalSecurity);
app.use(securityLogger);

// CORS configuration with strict security
app.use(cors(corsOptions));

// Rate Limiting Middleware (applied early to prevent abuse)
app.use(suspiciousActivityDetector); // Detect suspicious activity first
app.use(globalLimiter); // Global rate limiting
app.use(progressiveSlowDown); // Progressive delay for high request rates

// Body parsing middleware with size limits
app.use(express.json({ 
  limit: '10mb',
  type: 'application/json'
}));
app.use(express.urlencoded({ 
  extended: true, 
  limit: '10mb',
  parameterLimit: 1000
}));

// Request logging middleware
if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
  app.use(requestLogger);
} else {
  app.use(morgan('combined'));
  app.use(requestLogger);
}

// Health check endpoint (excluded from rate limiting and logging)
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Server is healthy',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
    environment: process.env.NODE_ENV,
    version: '1.0.0'
  });
});

// Security headers test endpoint (development only)
if (process.env.NODE_ENV === 'development') {
  app.get('/security-test', (req, res) => {
    res.json({
      success: true,
      message: 'Security headers test endpoint',
      headers: {
        'Content-Security-Policy': res.get('Content-Security-Policy'),
        'X-Frame-Options': res.get('X-Frame-Options'),
        'X-Content-Type-Options': res.get('X-Content-Type-Options'),
        'X-XSS-Protection': res.get('X-XSS-Protection'),
        'Strict-Transport-Security': res.get('Strict-Transport-Security'),
        'Referrer-Policy': res.get('Referrer-Policy')
      }
    });
  });
}

// Routes Import
const authRoutes = require('./src/routes/authRoutes');
const productRoutes = require('./src/routes/productRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const inventoryRoutes = require('./src/routes/inventoryRoutes');
const shippingRoutes = require('./src/routes/shippingRoutes');
const promotionRoutes = require('./src/routes/promotionRoutes');
const analyticsRoutes = require('./src/routes/analyticsRoutes');
const uploadRoutes = require('./src/routes/uploadRoutes');
const userRoutes = require('./src/routes/userRoutes');
const adminRoutes = require('./src/routes/adminRoutes');

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/shipping', shippingRoutes);
app.use('/api/promotions', promotionRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/admin', adminRoutes);

// Static file serving with security headers
const __dirname_backend = path.resolve();
app.use('/uploads', 
  // Add security headers for static files
  (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400'); // 24 hours
    next();
  },
  express.static(path.join(__dirname_backend, '/uploads'), {
    maxAge: '1d',
    etag: true,
    lastModified: true,
    index: false, // Disable directory listing
    dotfiles: 'deny' // Deny access to dotfiles
  })
);

// Root Route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'Inter Medi-A E-Commerce API',
    version: '1.0.0',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
    status: 'operational'
  });
});

// API documentation route
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: 'Inter Medi-A E-Commerce API Documentation',
    version: '1.0.0',
    endpoints: {
      auth: {
        path: '/api/auth',
        description: 'Authentication and user management',
        methods: ['POST', 'GET', 'PUT']
      },
      products: {
        path: '/api/products',
        description: 'Product catalog and management',
        methods: ['GET', 'POST', 'PUT', 'DELETE']
      },
      orders: {
        path: '/api/orders',
        description: 'Order processing and management',
        methods: ['GET', 'POST', 'PUT']
      },
      users: {
        path: '/api/users',
        description: 'User management (Admin only)',
        methods: ['GET', 'PUT', 'DELETE']
      },
      upload: {
        path: '/api/upload',
        description: 'File upload services',
        methods: ['POST']
      },
      admin: {
        path: '/api/admin',
        description: 'Administrative functions and monitoring',
        methods: ['GET', 'POST']
      }
    },
    rateLimits: {
      global: '1000 requests per 15 minutes',
      auth: '10 requests per 15 minutes',
      sensitive: '3 requests per hour',
      api: '100 requests per 15 minutes',
      upload: '20 requests per hour',
      admin: '200 requests per 15 minutes'
    },
    security: {
      https: process.env.NODE_ENV === 'production',
      cors: 'Enabled with strict origin policy',
      headers: 'Comprehensive security headers applied',
      rateLimit: 'Multi-tier rate limiting active'
    }
  });
});

// Catch-all route for undefined API endpoints
app.all('/api/*', (req, res, next) => {
  logger.warn('API endpoint not found', {
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('User-Agent')
  });
  next();
});

// Error Handling Middleware (applied last)
app.use(notFound);
app.use(errorHandler);

// Graceful shutdown handling
const gracefulShutdown = (signal) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  // Close server
  server.close(() => {
    logger.info('HTTP server closed');
    
    // Close database connection
    process.exit(0);
  });

  // Force close after 30 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down');
    process.exit(1);
  }, 30000);
};

// Handle process signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  logger.info(`🚀 Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
  logger.info(`📊 Health check available at http://localhost:${PORT}/health`);
  logger.info(`🔒 Security headers and rate limiting enabled`);
  logger.info(`📝 Request logging active`);
  
  if (process.env.NODE_ENV === 'development') {
    logger.info(`🔧 Security test endpoint: http://localhost:${PORT}/security-test`);
  }

  // Initialize scheduled tasks for promotions
  ScheduledTaskService.initializeScheduledTasks();
  
  // Create analytics indexes for better performance
  createAnalyticsIndexes();
});