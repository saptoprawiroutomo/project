const { customJoi } = require('../middleware/validation');

// File upload validation
const uploadFileSchema = customJoi.object({
  // File validation will be handled by multer middleware
  // This schema is for any additional data sent with file upload
  description: customJoi.string().trim().max(200).optional(),
  category: customJoi.string().trim().max(50).optional(),
  isPublic: customJoi.boolean().default(true)
});

// Multiple file upload validation
const uploadMultipleFilesSchema = customJoi.object({
  files: customJoi.array().min(1).max(10).required(),
  description: customJoi.string().trim().max(200).optional(),
  category: customJoi.string().trim().max(50).optional()
});

module.exports = {
  uploadFileSchema,
  uploadMultipleFilesSchema
};
