const Joi = require('joi');
const validator = require('validator');
const createDOMPurify = require('dompurify');
const { JSDOM } = require('jsdom');

// Create DOMPurify instance for server-side
const window = new JSDOM('').window;
const DOMPurify = createDOMPurify(window);

// Custom Joi extensions
const customJoi = Joi.extend({
  type: 'string',
  base: Joi.string(),
  messages: {
    'string.sanitized': '{{#label}} contains potentially harmful content'
  },
  rules: {
    sanitize: {
      method() {
        return this.$_addRule('sanitize');
      },
      validate(value, helpers) {
        // Sanitize HTML and remove potentially dangerous content
        const sanitized = DOMPurify.sanitize(value, { 
          ALLOWED_TAGS: [],
          ALLOWED_ATTR: []
        });
        
        // Check if content was modified (potential XSS attempt)
        if (sanitized !== value) {
          return helpers.error('string.sanitized');
        }
        
        return sanitized;
      }
    }
  }
});

// Validation middleware factory
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
      convert: true
    });

    if (error) {
      const errorMessage = error.details
        .map(detail => detail.message)
        .join(', ');
      
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: error.details.map(detail => ({
          field: detail.path.join('.'),
          message: detail.message,
          value: detail.context.value
        }))
      });
    }

    // Replace the original data with validated and sanitized data
    req[property] = value;
    next();
  };
};

// Sanitization utilities
const sanitizeString = (str) => {
  if (typeof str !== 'string') return str;
  
  // Remove HTML tags and escape special characters
  let sanitized = DOMPurify.sanitize(str, { 
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: []
  });
  
  // Additional sanitization
  sanitized = validator.escape(sanitized);
  sanitized = sanitized.trim();
  
  return sanitized;
};

const sanitizeObject = (obj) => {
  if (!obj || typeof obj !== 'object') return obj;
  
  const sanitized = {};
  
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value);
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
};

// Global sanitization middleware
const sanitizeInput = (req, res, next) => {
  // Sanitize body
  if (req.body) {
    req.body = sanitizeObject(req.body);
  }
  
  // Sanitize query parameters
  if (req.query) {
    req.query = sanitizeObject(req.query);
  }
  
  // Sanitize URL parameters
  if (req.params) {
    req.params = sanitizeObject(req.params);
  }
  
  next();
};

// Common validation patterns
const commonPatterns = {
  objectId: customJoi.string().pattern(/^[0-9a-fA-F]{24}$/).message('Invalid ID format'),
  email: customJoi.string().email().lowercase().trim().max(255),
  password: customJoi.string().min(8).max(128).pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
    .message('Password must contain at least 8 characters with uppercase, lowercase, number and special character'),
  name: customJoi.string().trim().min(1).max(100).sanitize(),
  phone: customJoi.string().trim().pattern(/^[\+]?[1-9][\d]{0,15}$/).allow(''),
  url: customJoi.string().uri().allow(''),
  text: customJoi.string().trim().max(1000).sanitize(),
  longText: customJoi.string().trim().max(5000).sanitize(),
  price: customJoi.number().positive().precision(2).max(999999.99),
  quantity: customJoi.number().integer().min(0).max(999999),
  rating: customJoi.number().min(1).max(5),
  role: customJoi.string().valid('customer', 'seller', 'admin'),
  status: customJoi.string().trim().max(50),
  category: customJoi.string().trim().min(1).max(100).sanitize()
};

module.exports = {
  validate,
  sanitizeInput,
  sanitizeString,
  sanitizeObject,
  commonPatterns,
  customJoi
};
