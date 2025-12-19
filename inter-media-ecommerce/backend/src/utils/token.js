const jwt = require('jsonwebtoken');
const crypto = require('crypto');

// Generate access token
const generateToken = (id, role = 'customer') => {
  return jwt.sign(
    { 
      id, 
      role,
      iat: Math.floor(Date.now() / 1000),
      jti: crypto.randomBytes(16).toString('hex') // JWT ID for token tracking
    }, 
    process.env.JWT_SECRET, 
    {
      expiresIn: process.env.JWT_EXPIRE || '30d',
      issuer: 'inter-media-ecommerce',
      audience: 'inter-media-users'
    }
  );
};

// Generate refresh token
const generateRefreshToken = (id) => {
  return jwt.sign(
    { 
      id,
      type: 'refresh',
      iat: Math.floor(Date.now() / 1000),
      jti: crypto.randomBytes(16).toString('hex')
    }, 
    process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, 
    {
      expiresIn: '7d',
      issuer: 'inter-media-ecommerce',
      audience: 'inter-media-users'
    }
  );
};

// Verify token
const verifyToken = (token, secret = process.env.JWT_SECRET) => {
  try {
    return jwt.verify(token, secret, {
      issuer: 'inter-media-ecommerce',
      audience: 'inter-media-users'
    });
  } catch (error) {
    throw new Error('Invalid token');
  }
};

// Decode token without verification (for expired token info)
const decodeToken = (token) => {
  return jwt.decode(token);
};

// Generate secure random token for password reset, etc.
const generateSecureToken = () => {
  return crypto.randomBytes(32).toString('hex');
};

module.exports = {
  generateToken,
  generateRefreshToken,
  verifyToken,
  decodeToken,
  generateSecureToken
};