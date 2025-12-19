const express = require('express');
const router = express.Router();
const path = require('path');
const { protect } = require('../middleware/auth');
const { sanitizeInput } = require('../middleware/validation');
const { uploadLimiter } = require('../middleware/rateLimiter');
const upload = require('../middleware/uploadMiddleware');
const { handleMulterError } = require('../middleware/uploadMiddleware');

// Apply input sanitization and upload rate limiting
router.use(sanitizeInput);
router.use(protect);
router.use(uploadLimiter); // Apply upload rate limiting to all upload routes

// @desc    Upload single image
// @route   POST /api/upload
// @access  Private
router.post('/', (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    handleMulterError(err, req, res, () => {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'No file uploaded'
        });
      }

      res.status(201).json({
        success: true,
        message: 'File uploaded successfully',
        data: {
          filename: req.file.filename,
          originalName: req.file.originalname,
          size: req.file.size,
          mimetype: req.file.mimetype,
          path: `/${req.file.path}`,
          url: `/uploads/${req.file.filename}`
        }
      });
    });
  });
});

// @desc    Upload multiple images
// @route   POST /api/upload/multiple
// @access  Private
router.post('/multiple', (req, res, next) => {
  upload.array('images', 5)(req, res, (err) => {
    handleMulterError(err, req, res, () => {
      if (!req.files || req.files.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'No files uploaded'
        });
      }

      const uploadedFiles = req.files.map(file => ({
        filename: file.filename,
        originalName: file.originalname,
        size: file.size,
        mimetype: file.mimetype,
        path: `/${file.path}`,
        url: `/uploads/${file.filename}`
      }));

      res.status(201).json({
        success: true,
        message: `${req.files.length} files uploaded successfully`,
        data: uploadedFiles
      });
    });
  });
});

module.exports = router;
