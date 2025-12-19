const express = require('express');
const router = express.Router();
const { protect, admin } = require('../middleware/auth');
const { adminLimiter } = require('../middleware/rateLimiter');
const rateLimitMonitor = require('../utils/rateLimitMonitor');
const SecurityLog = require('../models/SecurityLog');
const { runSecurityTests, getSecurityRecommendations } = require('../utils/securityTest');

// Apply middleware to all admin routes
router.use(protect);
router.use(admin);
router.use(adminLimiter);

// @desc    Get rate limiting statistics
// @route   GET /api/admin/rate-limit-stats
// @access  Private/Admin
router.get('/rate-limit-stats', async (req, res) => {
  try {
    const { timeframe = '1h' } = req.query;
    
    const stats = await rateLimitMonitor.getRateLimitStats(timeframe);
    const topIPs = await rateLimitMonitor.getTopRateLimitedIPs(10);
    const currentStats = rateLimitMonitor.getStats();
    
    res.json({
      success: true,
      data: {
        timeframe,
        database: stats,
        current: currentStats,
        topRateLimitedIPs: topIPs
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving rate limit statistics',
      error: error.message
    });
  }
});

// @desc    Get security logs
// @route   GET /api/admin/security-logs
// @access  Private/Admin
router.get('/security-logs', async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      event, 
      riskLevel, 
      startDate, 
      endDate 
    } = req.query;

    const filter = {};
    
    if (event) filter.event = event;
    if (riskLevel) filter.riskLevel = riskLevel;
    
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }

    const skip = (page - 1) * limit;
    
    const logs = await SecurityLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip(skip)
      .populate('userId', 'name email role');

    const total = await SecurityLog.countDocuments(filter);

    res.json({
      success: true,
      data: logs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving security logs',
      error: error.message
    });
  }
});

// @desc    Get security dashboard summary
// @route   GET /api/admin/security-dashboard
// @access  Private/Admin
router.get('/security-dashboard', async (req, res) => {
  try {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Get security event counts for last 24h
    const securityEvents24h = await SecurityLog.aggregate([
      {
        $match: {
          createdAt: { $gte: last24h }
        }
      },
      {
        $group: {
          _id: '$event',
          count: { $sum: 1 },
          riskLevels: { $push: '$riskLevel' }
        }
      }
    ]);

    // Get high-risk events for last 7 days
    const highRiskEvents = await SecurityLog.find({
      createdAt: { $gte: last7d },
      riskLevel: { $in: ['high', 'critical'] }
    }).sort({ createdAt: -1 }).limit(10);

    // Get rate limiting stats
    const rateLimitStats = await rateLimitMonitor.getRateLimitStats('24h');
    const topRateLimitedIPs = await rateLimitMonitor.getTopRateLimitedIPs(5);

    // Get unique IPs with suspicious activity
    const suspiciousIPs = await SecurityLog.distinct('ip', {
      createdAt: { $gte: last24h },
      riskLevel: { $in: ['high', 'critical'] }
    });

    res.json({
      success: true,
      data: {
        summary: {
          totalSecurityEvents24h: securityEvents24h.reduce((sum, event) => sum + event.count, 0),
          highRiskEvents24h: highRiskEvents.length,
          suspiciousIPs24h: suspiciousIPs.length,
          rateLimitHits24h: rateLimitStats.totalRequests || 0
        },
        securityEvents24h,
        highRiskEvents,
        topRateLimitedIPs,
        suspiciousIPs: suspiciousIPs.slice(0, 10)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving security dashboard',
      error: error.message
    });
  }
});

// @desc    Run security tests
// @route   GET /api/admin/security-test
// @access  Private/Admin
router.get('/security-test', (req, res) => {
  try {
    const testResults = runSecurityTests(req, res);
    const recommendations = getSecurityRecommendations(testResults);
    
    res.json({
      success: true,
      data: {
        ...testResults,
        recommendations,
        status: testResults.overallScore >= 80 ? 'good' : 'needs_improvement'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error running security tests',
      error: error.message
    });
  }
});

// @desc    Reset rate limit statistics
// @route   POST /api/admin/reset-rate-limit-stats
// @access  Private/Admin
router.post('/reset-rate-limit-stats', (req, res) => {
  try {
    rateLimitMonitor.resetStats();
    
    res.json({
      success: true,
      message: 'Rate limit statistics reset successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error resetting rate limit statistics',
      error: error.message
    });
  }
});

// @desc    Cleanup old rate limit records
// @route   POST /api/admin/cleanup-rate-limits
// @access  Private/Admin
router.post('/cleanup-rate-limits', async (req, res) => {
  try {
    const { days = 7 } = req.body;
    
    const deletedCount = await rateLimitMonitor.cleanupOldRecords(days);
    
    res.json({
      success: true,
      message: `Cleaned up ${deletedCount} old rate limit records`,
      deletedCount
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error cleaning up rate limit records',
      error: error.message
    });
  }
});

// @desc    Get system health and security status
// @route   GET /api/admin/system-health
// @access  Private/Admin
router.get('/system-health', async (req, res) => {
  try {
    const memoryUsage = process.memoryUsage();
    const uptime = process.uptime();
    
    // Run security tests
    const securityTests = runSecurityTests(req, res);
    
    // Get recent error logs
    const recentErrors = await SecurityLog.find({
      event: { $in: ['login_failed', 'invalid_token', 'suspicious_activity'] },
      createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) } // Last hour
    }).limit(10);

    res.json({
      success: true,
      data: {
        system: {
          uptime: Math.floor(uptime),
          memory: {
            used: Math.round(memoryUsage.heapUsed / 1024 / 1024),
            total: Math.round(memoryUsage.heapTotal / 1024 / 1024),
            external: Math.round(memoryUsage.external / 1024 / 1024)
          },
          nodeVersion: process.version,
          platform: process.platform,
          environment: process.env.NODE_ENV
        },
        security: {
          score: securityTests.overallScore,
          status: securityTests.overallScore >= 80 ? 'secure' : 'vulnerable',
          recentErrors: recentErrors.length,
          lastSecurityTest: securityTests.timestamp
        },
        database: {
          connected: true, // You can add actual DB health check here
          collections: ['users', 'products', 'orders', 'securitylogs']
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error retrieving system health',
      error: error.message
    });
  }
});

module.exports = router;