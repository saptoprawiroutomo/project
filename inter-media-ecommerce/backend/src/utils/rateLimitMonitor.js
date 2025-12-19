const mongoose = require('mongoose');

// Rate limit monitoring and analytics
class RateLimitMonitor {
  constructor() {
    this.stats = {
      totalRequests: 0,
      blockedRequests: 0,
      suspiciousIPs: new Set(),
      topEndpoints: new Map(),
      hourlyStats: new Map()
    };
  }

  // Log rate limit hit
  logRateLimitHit(ip, endpoint, userAgent) {
    this.stats.blockedRequests++;
    this.stats.suspiciousIPs.add(ip);
    
    // Track endpoint usage
    const endpointCount = this.stats.topEndpoints.get(endpoint) || 0;
    this.stats.topEndpoints.set(endpoint, endpointCount + 1);
    
    // Log to console for immediate monitoring
    console.warn(`🚫 Rate limit exceeded - IP: ${ip}, Endpoint: ${endpoint}`.red);
  }

  // Log suspicious activity
  logSuspiciousActivity(ip, activity, userAgent) {
    this.stats.suspiciousIPs.add(ip);
    
    console.warn(`⚠️  Suspicious activity detected - IP: ${ip}, Activity: ${activity}`.yellow);
    
    // In production, you might want to:
    // 1. Send alerts to monitoring systems
    // 2. Automatically block IPs
    // 3. Trigger security incident response
  }

  // Get current statistics
  getStats() {
    return {
      ...this.stats,
      suspiciousIPs: Array.from(this.stats.suspiciousIPs),
      topEndpoints: Object.fromEntries(this.stats.topEndpoints),
      timestamp: new Date().toISOString()
    };
  }

  // Reset statistics (useful for periodic reporting)
  resetStats() {
    this.stats = {
      totalRequests: 0,
      blockedRequests: 0,
      suspiciousIPs: new Set(),
      topEndpoints: new Map(),
      hourlyStats: new Map()
    };
  }

  // Get rate limit statistics from MongoDB
  async getRateLimitStats(timeframe = '1h') {
    try {
      const db = mongoose.connection.db;
      const collection = db.collection('rateLimits');
      
      const now = new Date();
      let startTime;
      
      switch (timeframe) {
        case '1h':
          startTime = new Date(now.getTime() - 60 * 60 * 1000);
          break;
        case '24h':
          startTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case '7d':
          startTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        default:
          startTime = new Date(now.getTime() - 60 * 60 * 1000);
      }

      const pipeline = [
        {
          $match: {
            createdAt: { $gte: startTime }
          }
        },
        {
          $group: {
            _id: '$_id',
            totalHits: { $sum: '$totalHits' },
            uniqueIPs: { $addToSet: '$_id' }
          }
        },
        {
          $group: {
            _id: null,
            totalRequests: { $sum: '$totalHits' },
            uniqueIPs: { $sum: { $size: '$uniqueIPs' } }
          }
        }
      ];

      const result = await collection.aggregate(pipeline).toArray();
      
      return result[0] || { totalRequests: 0, uniqueIPs: 0 };
    } catch (error) {
      console.error('Error getting rate limit stats:', error);
      return { totalRequests: 0, uniqueIPs: 0 };
    }
  }

  // Get top rate-limited IPs
  async getTopRateLimitedIPs(limit = 10) {
    try {
      const db = mongoose.connection.db;
      const collection = db.collection('rateLimits');
      
      const pipeline = [
        {
          $group: {
            _id: '$_id',
            totalHits: { $sum: '$totalHits' },
            lastHit: { $max: '$createdAt' }
          }
        },
        {
          $sort: { totalHits: -1 }
        },
        {
          $limit: limit
        }
      ];

      return await collection.aggregate(pipeline).toArray();
    } catch (error) {
      console.error('Error getting top rate limited IPs:', error);
      return [];
    }
  }

  // Clean up old rate limit records
  async cleanupOldRecords(olderThanDays = 7) {
    try {
      const db = mongoose.connection.db;
      const collection = db.collection('rateLimits');
      
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);
      
      const result = await collection.deleteMany({
        createdAt: { $lt: cutoffDate }
      });
      
      console.log(`🧹 Cleaned up ${result.deletedCount} old rate limit records`.green);
      return result.deletedCount;
    } catch (error) {
      console.error('Error cleaning up old records:', error);
      return 0;
    }
  }
}

// Create singleton instance
const rateLimitMonitor = new RateLimitMonitor();

// Periodic cleanup (run every 24 hours)
if (process.env.NODE_ENV === 'production') {
  setInterval(() => {
    rateLimitMonitor.cleanupOldRecords();
  }, 24 * 60 * 60 * 1000); // 24 hours
}

module.exports = rateLimitMonitor;
