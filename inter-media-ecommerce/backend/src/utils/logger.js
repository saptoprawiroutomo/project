const fs = require('fs');
const path = require('path');

// Ensure logs directory exists
const logsDir = path.join(__dirname, '../../logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Log levels
const LOG_LEVELS = {
  ERROR: 'ERROR',
  WARN: 'WARN',
  INFO: 'INFO',
  DEBUG: 'DEBUG'
};

// Logger class
class Logger {
  constructor() {
    this.logToFile = process.env.NODE_ENV === 'production';
    this.logToConsole = true;
  }

  // Format log message
  formatMessage(level, message, meta = {}) {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...meta,
      pid: process.pid,
      environment: process.env.NODE_ENV
    };

    return JSON.stringify(logEntry);
  }

  // Write to file
  writeToFile(filename, message) {
    if (!this.logToFile) return;

    const logFile = path.join(logsDir, filename);
    const logMessage = message + '\n';

    fs.appendFile(logFile, logMessage, (err) => {
      if (err) {
        console.error('Failed to write to log file:', err);
      }
    });
  }

  // Write to console with colors
  writeToConsole(level, message) {
    if (!this.logToConsole) return;

    const colors = {
      ERROR: '\x1b[31m', // Red
      WARN: '\x1b[33m',  // Yellow
      INFO: '\x1b[36m',  // Cyan
      DEBUG: '\x1b[35m'  // Magenta
    };

    const reset = '\x1b[0m';
    const color = colors[level] || '';
    
    console.log(`${color}[${level}]${reset} ${message}`);
  }

  // Generic log method
  log(level, message, meta = {}) {
    const formattedMessage = this.formatMessage(level, message, meta);
    
    this.writeToConsole(level, formattedMessage);
    
    // Write to appropriate log file
    const date = new Date().toISOString().split('T')[0];
    this.writeToFile(`${level.toLowerCase()}-${date}.log`, formattedMessage);
    this.writeToFile(`combined-${date}.log`, formattedMessage);
  }

  // Convenience methods
  error(message, meta = {}) {
    this.log(LOG_LEVELS.ERROR, message, meta);
  }

  warn(message, meta = {}) {
    this.log(LOG_LEVELS.WARN, message, meta);
  }

  info(message, meta = {}) {
    this.log(LOG_LEVELS.INFO, message, meta);
  }

  debug(message, meta = {}) {
    if (process.env.NODE_ENV === 'development') {
      this.log(LOG_LEVELS.DEBUG, message, meta);
    }
  }

  // HTTP request logging
  logRequest(req, res, responseTime) {
    const logData = {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      responseTime: `${responseTime}ms`,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?._id,
      contentLength: res.get('Content-Length')
    };

    if (res.statusCode >= 400) {
      this.error('HTTP Error Response', logData);
    } else {
      this.info('HTTP Request', logData);
    }
  }

  // Security event logging
  logSecurityEvent(event, details = {}) {
    this.warn('Security Event', {
      event,
      ...details,
      severity: 'security'
    });

    // Write to security-specific log
    const date = new Date().toISOString().split('T')[0];
    const securityMessage = this.formatMessage('SECURITY', event, details);
    this.writeToFile(`security-${date}.log`, securityMessage);
  }

  // Application error logging
  logError(error, req = null) {
    const errorData = {
      name: error.name,
      message: error.message,
      stack: error.stack,
      statusCode: error.statusCode,
      isOperational: error.isOperational
    };

    if (req) {
      errorData.request = {
        method: req.method,
        url: req.originalUrl,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?._id
      };
    }

    this.error('Application Error', errorData);
  }

  // Performance logging
  logPerformance(operation, duration, details = {}) {
    this.info('Performance Metric', {
      operation,
      duration: `${duration}ms`,
      ...details
    });
  }

  // Database operation logging
  logDatabase(operation, collection, duration, details = {}) {
    this.debug('Database Operation', {
      operation,
      collection,
      duration: `${duration}ms`,
      ...details
    });
  }
}

// Create singleton instance
const logger = new Logger();

// Express middleware for request logging
const requestLogger = (req, res, next) => {
  const start = Date.now();

  // Override res.end to capture response time
  const originalEnd = res.end;
  res.end = function(...args) {
    const responseTime = Date.now() - start;
    logger.logRequest(req, res, responseTime);
    originalEnd.apply(this, args);
  };

  next();
};

// Log rotation utility
const rotateLog = (filename, maxSize = 10 * 1024 * 1024) => { // 10MB default
  const logFile = path.join(logsDir, filename);
  
  if (fs.existsSync(logFile)) {
    const stats = fs.statSync(logFile);
    
    if (stats.size > maxSize) {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const rotatedFile = path.join(logsDir, `${filename}.${timestamp}`);
      
      fs.renameSync(logFile, rotatedFile);
      logger.info('Log file rotated', { original: filename, rotated: rotatedFile });
    }
  }
};

// Cleanup old log files (older than 30 days)
const cleanupOldLogs = () => {
  const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
  
  fs.readdir(logsDir, (err, files) => {
    if (err) return;
    
    files.forEach(file => {
      const filePath = path.join(logsDir, file);
      
      fs.stat(filePath, (err, stats) => {
        if (err) return;
        
        if (stats.mtime.getTime() < thirtyDaysAgo) {
          fs.unlink(filePath, (err) => {
            if (!err) {
              logger.info('Old log file deleted', { file });
            }
          });
        }
      });
    });
  });
};

// Schedule log rotation and cleanup (run daily in production)
if (process.env.NODE_ENV === 'production') {
  setInterval(() => {
    const date = new Date().toISOString().split('T')[0];
    rotateLog(`combined-${date}.log`);
    rotateLog(`error-${date}.log`);
    rotateLog(`security-${date}.log`);
    cleanupOldLogs();
  }, 24 * 60 * 60 * 1000); // 24 hours
}

module.exports = {
  logger,
  requestLogger,
  LOG_LEVELS
};
