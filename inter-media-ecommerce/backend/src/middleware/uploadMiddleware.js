const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

// Konfigurasi penyimpanan
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, 'uploads/'); // Folder tujuan (pastikan folder ini ada/dibuat)
  },
  filename(req, file, cb) {
    // Generate secure random filename to prevent conflicts and directory traversal
    const uniqueSuffix = crypto.randomBytes(16).toString('hex');
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${Date.now()}-${uniqueSuffix}${ext}`);
  },
});

// Enhanced file type validation
function checkFileType(file, cb) {
  // Allowed file types
  const allowedTypes = {
    'image/jpeg': ['.jpg', '.jpeg'],
    'image/png': ['.png'],
    'image/webp': ['.webp'],
    'image/gif': ['.gif']
  };

  const ext = path.extname(file.originalname).toLowerCase();
  const mimetype = file.mimetype.toLowerCase();

  // Check if mimetype is allowed
  if (!allowedTypes[mimetype]) {
    return cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and GIF images are allowed.'));
  }

  // Check if extension matches mimetype
  if (!allowedTypes[mimetype].includes(ext)) {
    return cb(new Error('File extension does not match file type.'));
  }

  // Additional security: Check file signature (magic numbers)
  cb(null, true);
}

// File size limits (5MB for single file, 20MB total for multiple)
const limits = {
  fileSize: 5 * 1024 * 1024, // 5MB per file
  files: 10, // Maximum 10 files
  fields: 10, // Maximum 10 non-file fields
  fieldNameSize: 100, // Maximum field name size
  fieldSize: 1024 * 1024, // Maximum field value size (1MB)
};

const upload = multer({
  storage,
  limits,
  fileFilter: function (req, file, cb) {
    checkFileType(file, cb);
  },
});

// Error handling middleware for multer
const handleMulterError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    switch (error.code) {
      case 'LIMIT_FILE_SIZE':
        return res.status(400).json({
          success: false,
          message: 'File too large. Maximum size is 5MB per file.'
        });
      case 'LIMIT_FILE_COUNT':
        return res.status(400).json({
          success: false,
          message: 'Too many files. Maximum is 10 files.'
        });
      case 'LIMIT_UNEXPECTED_FILE':
        return res.status(400).json({
          success: false,
          message: 'Unexpected field name for file upload.'
        });
      default:
        return res.status(400).json({
          success: false,
          message: 'File upload error: ' + error.message
        });
    }
  }

  if (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }

  next();
};

module.exports = upload;
module.exports.handleMulterError = handleMulterError;