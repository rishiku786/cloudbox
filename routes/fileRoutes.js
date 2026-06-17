const express = require('express');
const router = express.Router();
const { createUploadMiddleware, validateFileType } = require('../middleware/upload');
const { protect } = require('../middleware/auth');
const { processUploadedImage } = require('../middleware/imageProcessor');
const {
  uploadFile,
  uploadMultipleFiles,
  getAllFiles,
  getFileById,
  downloadFile,
  renderFile,
  deleteFile,
} = require('../controllers/fileController');

// Create multer upload instance
const upload = createUploadMiddleware();

/**
 * @route   POST /api/upload
 * @desc    Upload a single file (protected + image compression + file validation)
 * @access  Private
 */
router.post(
  '/upload',
  protect,
  upload.single('file'),
  validateFileType,
  processUploadedImage,
  uploadFile
);

/**
 * @route   POST /api/upload/multiple
 * @desc    Upload multiple files (max 5) (protected + file validation)
 * @access  Private
 */
router.post(
  '/upload/multiple',
  protect,
  upload.array('files', 5),
  validateFileType,
  uploadMultipleFiles
);

/**
 * @route   GET /api/files
 * @desc    Get all uploaded files (supports search, filter, sort)
 * @access  Private
 */
router.get('/files', protect, getAllFiles);

/**
 * @route   GET /api/files/download/:id
 * @desc    Download a file by ID
 * @access  Private
 * @note    This route MUST be before /files/:id to avoid route conflict
 */
router.get('/files/download/:id', protect, downloadFile);

/**
 * @route   GET /api/files/render/:id
 * @desc    Render/display a file inline (images, PDFs)
 * @access  Private
 */
router.get('/files/render/:id', protect, renderFile);

/**
 * @route   GET /api/files/:id
 * @desc    Get single file info by ID
 * @access  Private
 */
router.get('/files/:id', protect, getFileById);

/**
 * @route   DELETE /api/files/:id
 * @desc    Delete a file by ID
 * @access  Private
 */
router.delete('/files/:id', protect, deleteFile);

module.exports = router;
