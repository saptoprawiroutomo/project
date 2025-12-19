const mongoose = require('mongoose');

const securityLogSchema = mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false, // Some events might not have a user (e.g., failed login attempts)
    },
    ip: {
      type: String,
      required: true,
    },
    userAgent: {
      type: String,
      required: true,
    },
    event: {
      type: String,
      required: true,
      enum: [
        'login_success',
        'login_failed',
        'logout',
        'password_change',
        'password_reset_request',
        'password_reset_success',
        'account_locked',
        'account_unlocked',
        'email_verification',
        'profile_update',
        'suspicious_activity',
        'rate_limit_exceeded',
        'invalid_token',
        'token_refresh'
      ],
    },
    details: {
      type: Object,
      default: {},
    },
    riskLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'low',
    },
    blocked: {
      type: Boolean,
      default: false,
    },
    location: {
      country: String,
      city: String,
      coordinates: {
        lat: Number,
        lng: Number,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for performance
securityLogSchema.index({ userId: 1, createdAt: -1 });
securityLogSchema.index({ ip: 1, createdAt: -1 });
securityLogSchema.index({ event: 1, createdAt: -1 });
securityLogSchema.index({ riskLevel: 1, createdAt: -1 });

// TTL index to automatically delete logs after 90 days
securityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 }); // 90 days

const SecurityLog = mongoose.model('SecurityLog', securityLogSchema);

module.exports = SecurityLog;
