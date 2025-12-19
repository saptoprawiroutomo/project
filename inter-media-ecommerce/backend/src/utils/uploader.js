const express = require('express');
const multer = require('multer');
const path = require('path');

const router = express.Router();

// ==========================
// Storage Config
// ==========================
const storage = multer.diskStorage({
  destination(req, file, cb) {
    cb(null, path.join(__dirname, '../../uploads'));
  },
  filename(req, file, cb) {
    cb(
      null,
      `${file.fieldname}-${Date.now()}${path.extname(file.originalname)}`
    );
  },
});

// ==========================
// File Filter
// ==========================
const checkFileType = (file, cb) => {
  const filetypes = /jpg|jpeg|png/;
  const extname = filetypes.test(
    path.extname(file.originalname).toLowerCase()
  );
  const mimetype = filetypes.test(file.mimetype);

  if (extname && mimetype) {
    cb(null, true);
  } else {
    cb(new Error('Images only (jpg, jpeg, png)'));
  }
};

// ==========================
// Multer Instance
// ==========================
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    checkFileType(file, cb);
  },
});

// ==========================
// Upload Endpoint
// POST /api/upload
// ==========================
router.post('/', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No file uploaded' });
  }

  res.status(201).json({
    message: 'Image uploaded successfully',
    image: `/uploads/${req.file.filename}`,
  });
});

module.exports = router;
