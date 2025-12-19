const SecurityLog = require('../models/SecurityLog');

// Extract IP address from request
const getClientIP = (req) => {
  return req.ip || 
         req.connection.remoteAddress || 
         req.socket.remoteAddress ||
         (req.connection.socket ? req.connection.socket.remoteAddress : null) ||
         req.headers['x-forwarded-for']?.split(',')[0] ||
         req.headers['x-real-ip'] ||
         '127.0.0.1';
};

// Log security events
const logSecurityEvent = async (req, event, details = {}, userId = null, riskLevel = 'low') => {
  try {
    const securityLog = new SecurityLog({
      userId: userId || (req.user ? req.user._id : null),
      ip: getClientIP(req),
      userAgent: req.headers['user-agent'] || 'Unknown',
      event,
      details,
      riskLevel,
    });

    await securityLog.save();
    
    // Log to console for immediate monitoring
    console.log(`[SECURITY] ${event.toUpperCase()} - IP: ${securityLog.ip} - Risk: ${riskLevel}`, details);
    
    return securityLog;
  } catch (error) {
    console.error('Failed to log security event:', error);
  }
};

// Specific logging functions
const logLoginSuccess = (req, userId) => {
  return logSecurityEvent(req, 'login_success', { 
    timestamp: new Date(),
    method: 'password'
  }, userId, 'low');
};

const logLoginFailed = (req, email, reason) => {
  return logSecurityEvent(req, 'login_failed', { 
    email,
    reason,
    timestamp: new Date()
  }, null, 'medium');
};

const logLogout = (req, userId) => {
  return logSecurityEvent(req, 'logout', { 
    timestamp: new Date()
  }, userId, 'low');
};

const logPasswordChange = (req, userId) => {
  return logSecurityEvent(req, 'password_change', { 
    timestamp: new Date()
  }, userId, 'medium');
};

const logPasswordResetRequest = (req, email) => {
  return logSecurityEvent(req, 'password_reset_request', { 
    email,
    timestamp: new Date()
  }, null, 'medium');
};

const logAccountLocked = (req, userId, attempts) => {
  return logSecurityEvent(req, 'account_locked', { 
    attempts,
    timestamp: new Date()
  }, userId, 'high');
};

const logSuspiciousActivity = (req, activity, userId = null) => {
  return logSecurityEvent(req, 'suspicious_activity', { 
    activity,
    timestamp: new Date()
  }, userId, 'high');
};

const logRateLimitExceeded = (req, endpoint) => {
  return logSecurityEvent(req, 'rate_limit_exceeded', { 
    endpoint,
    timestamp: new Date()
  }, null, 'medium');
};

const logInvalidToken = (req, tokenType = 'access') => {
  return logSecurityEvent(req, 'invalid_token', { 
    tokenType,
    timestamp: new Date()
  }, null, 'medium');
};

const logTokenRefresh = (req, userId) => {
  return logSecurityEvent(req, 'token_refresh', { 
    timestamp: new Date()
  }, userId, 'low');
};

module.exports = {
  logSecurityEvent,
  logLoginSuccess,
  logLoginFailed,
  logLogout,
  logPasswordChange,
  logPasswordResetRequest,
  logAccountLocked,
  logSuspiciousActivity,
  logRateLimitExceeded,
  logInvalidToken,
  logTokenRefresh,
  getClientIP
};
