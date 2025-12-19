const helmet = require('helmet');

// Comprehensive security headers configuration
const securityHeaders = () => {
  return helmet({
    // Content Security Policy
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        styleSrc: [
          "'self'", 
          "'unsafe-inline'", // Allow inline styles for development
          "https://fonts.googleapis.com",
          "https://cdn.jsdelivr.net"
        ],
        scriptSrc: [
          "'self'",
          // Add trusted script sources here
          "https://cdn.jsdelivr.net"
        ],
        imgSrc: [
          "'self'", 
          "data:", 
          "https:", 
          "http://localhost:*", // Allow localhost images in development
          "blob:"
        ],
        fontSrc: [
          "'self'",
          "https://fonts.gstatic.com",
          "https://cdn.jsdelivr.net"
        ],
        connectSrc: [
          "'self'",
          "https://api.stripe.com", // Payment gateway
          "https://api.paypal.com", // Payment gateway
          process.env.NODE_ENV === 'development' ? "http://localhost:*" : ""
        ].filter(Boolean),
        frameSrc: [
          "'self'",
          "https://js.stripe.com", // Stripe iframe
          "https://www.paypal.com" // PayPal iframe
        ],
        objectSrc: ["'none'"],
        mediaSrc: ["'self'"],
        manifestSrc: ["'self'"],
        workerSrc: ["'self'", "blob:"],
        upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
      },
      reportOnly: process.env.NODE_ENV === 'development' // Report only in development
    },

    // Cross-Origin Resource Policy
    crossOriginResourcePolicy: { 
      policy: process.env.NODE_ENV === 'production' ? 'same-origin' : 'cross-origin'
    },

    // Cross-Origin Opener Policy
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },

    // Cross-Origin Embedder Policy
    crossOriginEmbedderPolicy: false, // Disable for compatibility

    // DNS Prefetch Control
    dnsPrefetchControl: { allow: false },

    // Expect-CT (Certificate Transparency)
    expectCt: {
      enforce: process.env.NODE_ENV === 'production',
      maxAge: 86400, // 24 hours
      reportUri: process.env.EXPECT_CT_REPORT_URI || undefined
    },

    // Feature Policy / Permissions Policy
    permissionsPolicy: {
      features: {
        camera: ['self'],
        microphone: ['self'],
        geolocation: ['self'],
        payment: ['self'],
        usb: ['none'],
        magnetometer: ['none'],
        gyroscope: ['none'],
        accelerometer: ['none']
      }
    },

    // Frame Options (X-Frame-Options)
    frameguard: { action: 'deny' },

    // Hide X-Powered-By header
    hidePoweredBy: true,

    // HTTP Strict Transport Security (HSTS)
    hsts: {
      maxAge: 31536000, // 1 year
      includeSubDomains: true,
      preload: true
    },

    // IE No Open
    ieNoOpen: true,

    // No Sniff (X-Content-Type-Options)
    noSniff: true,

    // Origin Agent Cluster
    originAgentCluster: true,

    // Referrer Policy
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },

    // XSS Filter (X-XSS-Protection)
    xssFilter: true
  });
};

// Additional security middleware
const additionalSecurity = (req, res, next) => {
  // Remove server information
  res.removeHeader('X-Powered-By');
  res.removeHeader('Server');

  // Add custom security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  
  // Cache control for sensitive endpoints
  if (req.path.includes('/api/auth') || req.path.includes('/api/admin')) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }

  // Prevent MIME type sniffing
  res.setHeader('X-Download-Options', 'noopen');
  
  // Prevent Adobe Flash and PDF files from including your site
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');

  next();
};

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);

    const allowedOrigins = process.env.NODE_ENV === 'production'
      ? (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean)
      : [
          'http://localhost:3000',
          'http://localhost:5173',
          'http://127.0.0.1:3000',
          'http://127.0.0.1:5173'
        ];

    if (allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}`);
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: [
    'Origin',
    'X-Requested-With',
    'Content-Type',
    'Accept',
    'Authorization',
    'Cache-Control',
    'Pragma'
  ],
  exposedHeaders: [
    'X-RateLimit-Limit',
    'X-RateLimit-Remaining',
    'X-RateLimit-Reset'
  ],
  maxAge: 86400, // 24 hours
  optionsSuccessStatus: 200 // Some legacy browsers choke on 204
};

// Security logging middleware
const securityLogger = (req, res, next) => {
  // Log security-relevant headers
  const securityHeaders = {
    'user-agent': req.get('User-Agent'),
    'x-forwarded-for': req.get('X-Forwarded-For'),
    'x-real-ip': req.get('X-Real-IP'),
    'referer': req.get('Referer'),
    'origin': req.get('Origin')
  };

  // Detect potential security threats
  const userAgent = req.get('User-Agent') || '';
  const suspiciousPatterns = [
    /sqlmap/i,
    /nmap/i,
    /nikto/i,
    /burp/i,
    /owasp/i,
    /acunetix/i,
    /nessus/i
  ];

  if (suspiciousPatterns.some(pattern => pattern.test(userAgent))) {
    console.warn(`🚨 Suspicious User-Agent detected: ${userAgent} from IP: ${req.ip}`);
    // You could implement automatic blocking here
  }

  // Log unusual request patterns
  if (req.path.includes('..') || req.path.includes('%2e%2e')) {
    console.warn(`🚨 Directory traversal attempt detected: ${req.path} from IP: ${req.ip}`);
  }

  next();
};

module.exports = {
  securityHeaders,
  additionalSecurity,
  corsOptions,
  securityLogger
};
