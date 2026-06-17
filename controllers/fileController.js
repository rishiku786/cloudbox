const mongoose = require('mongoose');

/**
 * File Controller
 * Handles all business logic for file operations using GridFS
 */

// ─── Helper: Get GridFS Bucket ───
const getBucket = () => {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'uploads',
  });
};

// ─── Helper: Format file info for API response ───
const formatFileInfo = (file) => ({
  id: file._id,
  filename: file.filename,
  originalName: file.metadata?.originalName || file.filename,
  contentType: file.contentType || file.metadata?.mimetype || 'application/octet-stream',
  size: file.length,
  sizeFormatted: formatBytes(file.length),
  uploadDate: file.uploadDate,
  metadata: file.metadata || {},
});

// ─── Helper: Format bytes ───
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ─── Helper: Map type category to MIME prefixes ───
const TYPE_CATEGORIES = {
  image: ['image/'],
  document: [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml',
  ],
  text: ['text/plain', 'text/csv', 'text/html', 'text/css', 'application/json', 'application/javascript'],
  archive: ['application/zip', 'application/x-rar-compressed', 'application/gzip'],
};

/**
 * @route   POST /api/upload
 * @desc    Upload a single file
 */
const uploadFile = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'No file provided. Please select a file to upload.',
        },
      });
    }

    // req.file is populated by multer-gridfs-storage
    const bucket = getBucket();
    const files = await bucket
      .find({ filename: req.file.filename })
      .toArray();

    if (files.length === 0) {
      return res.status(500).json({
        success: false,
        error: {
          type: 'SERVER_ERROR',
          message: 'File upload failed. Please try again.',
        },
      });
    }

    const fileInfo = formatFileInfo(files[0]);

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully!',
      file: fileInfo,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   POST /api/upload/multiple
 * @desc    Upload multiple files (max 5)
 * @note    OPTIMIZED: Uses single batch query instead of N individual queries
 */
const uploadMultipleFiles = async (req, res, next) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'No files provided. Please select files to upload.',
        },
      });
    }

    const bucket = getBucket();

    // OPTIMIZATION: Single batch query instead of N individual queries
    const filenames = req.files.map((f) => f.filename);
    const files = await bucket
      .find({ filename: { $in: filenames } })
      .toArray();

    const uploadedFiles = files.map(formatFileInfo);

    res.status(201).json({
      success: true,
      message: `${uploadedFiles.length} file(s) uploaded successfully!`,
      count: uploadedFiles.length,
      files: uploadedFiles,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/files
 * @desc    Get all uploaded files with search, filter, and sort support
 *
 * Query Parameters:
 *   ?search=filename   — Search by filename (case-insensitive regex match)
 *   ?type=image|document|text|archive — Filter by file category
 *   ?sortBy=date|size|name — Sort field (default: date)
 *   ?order=asc|desc — Sort order (default: desc)
 */
const getAllFiles = async (req, res, next) => {
  try {
    const bucket = getBucket();
    const { search, type, sortBy, order } = req.query;

    // Build GridFS filter
    const filter = {};

    // Filter by user ID (ownership check)
    if (req.user) {
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: [
          { 'metadata.userId': req.user._id.toString() },
          {
            $and: [
              { 'metadata.userId': { $exists: false } },
              { 'metadata.uploadedBy': req.user.name }
            ]
          }
        ]
      });
    }

    // Search by filename (case-insensitive regex)
    if (search) {
      filter.$or = [
        { filename: { $regex: search, $options: 'i' } },
        { 'metadata.originalName': { $regex: search, $options: 'i' } },
      ];
    }

    // Filter by type category
    if (type && TYPE_CATEGORIES[type]) {
      const mimePatterns = TYPE_CATEGORIES[type];
      filter.$and = filter.$and || [];
      filter.$and.push({
        $or: mimePatterns.map((pattern) => {
          if (pattern.endsWith('/')) {
            // Prefix match (e.g., 'image/')
            return { contentType: { $regex: `^${pattern}`, $options: 'i' } };
          }
          // Exact or starts-with match
          return { contentType: { $regex: `^${pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, $options: 'i' } };
        }),
      });
    }

    // Build sort options
    let sortOptions = {};
    const sortOrder = order === 'asc' ? 1 : -1;

    switch (sortBy) {
      case 'name':
        sortOptions = { filename: sortOrder };
        break;
      case 'size':
        sortOptions = { length: sortOrder };
        break;
      case 'date':
      default:
        sortOptions = { uploadDate: sortOrder };
        break;
    }

    const files = await bucket
      .find(filter)
      .sort(sortOptions)
      .toArray();

    if (files.length === 0) {
      return res.status(200).json({
        success: true,
        message: search || type ? 'No files match your search criteria.' : 'No files found.',
        count: 0,
        files: [],
      });
    }

    const formattedFiles = files.map(formatFileInfo);

    res.status(200).json({
      success: true,
      count: formattedFiles.length,
      files: formattedFiles,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/files/:id
 * @desc    Get single file info by ID
 */
const getFileById = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'Invalid file ID format.',
        },
      });
    }

    const bucket = getBucket();
    const files = await bucket
      .find({ _id: new mongoose.Types.ObjectId(req.params.id) })
      .toArray();

    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          type: 'NOT_FOUND',
          message: 'File not found.',
        },
      });
    }

    const file = files[0];

    // Verify ownership
    const isOwner = req.user && (
      (file.metadata?.userId && file.metadata.userId === req.user._id.toString()) ||
      (!file.metadata?.userId && file.metadata?.uploadedBy === req.user.name)
    );

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        error: {
          type: 'AUTH_ERROR',
          message: 'Access denied. You do not have permission to access this file.',
        },
      });
    }

    res.status(200).json({
      success: true,
      file: formatFileInfo(file),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/files/download/:id
 * @desc    Download / stream file by ID
 */
const downloadFile = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'Invalid file ID format.',
        },
      });
    }

    const bucket = getBucket();
    const files = await bucket
      .find({ _id: new mongoose.Types.ObjectId(req.params.id) })
      .toArray();

    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          type: 'NOT_FOUND',
          message: 'File not found.',
        },
      });
    }

    const file = files[0];

    // Verify ownership
    const isOwner = req.user && (
      (file.metadata?.userId && file.metadata.userId === req.user._id.toString()) ||
      (!file.metadata?.userId && file.metadata?.uploadedBy === req.user.name)
    );

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        error: {
          type: 'AUTH_ERROR',
          message: 'Access denied. You do not have permission to access this file.',
        },
      });
    }

    const contentType = file.contentType || file.metadata?.mimetype || 'application/octet-stream';
    const originalName = file.metadata?.originalName || file.filename;

    // Set response headers
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${encodeURIComponent(originalName)}"`,
      'Content-Length': file.length,
    });

    // Stream the file from GridFS
    const downloadStream = bucket.openDownloadStream(
      new mongoose.Types.ObjectId(req.params.id)
    );

    downloadStream.on('error', (error) => {
      console.error('Download stream error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: { type: 'SERVER_ERROR', message: 'Error streaming file.' },
        });
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    next(error);
  }
};

/**
 * @route   GET /api/files/render/:id
 * @desc    Render/display file inline (for images, PDFs)
 */
const renderFile = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'Invalid file ID format.',
        },
      });
    }

    const bucket = getBucket();
    const files = await bucket
      .find({ _id: new mongoose.Types.ObjectId(req.params.id) })
      .toArray();

    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          type: 'NOT_FOUND',
          message: 'File not found.',
        },
      });
    }

    const file = files[0];

    // Verify ownership
    const isOwner = req.user && (
      (file.metadata?.userId && file.metadata.userId === req.user._id.toString()) ||
      (!file.metadata?.userId && file.metadata?.uploadedBy === req.user.name)
    );

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        error: {
          type: 'AUTH_ERROR',
          message: 'Access denied. You do not have permission to access this file.',
        },
      });
    }

    const contentType = file.contentType || file.metadata?.mimetype || 'application/octet-stream';

    // Set inline disposition for rendering in browser
    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `inline; filename="${encodeURIComponent(file.metadata?.originalName || file.filename)}"`,
    });

    const downloadStream = bucket.openDownloadStream(
      new mongoose.Types.ObjectId(req.params.id)
    );

    downloadStream.on('error', (error) => {
      console.error('Render stream error:', error);
      if (!res.headersSent) {
        res.status(500).json({
          success: false,
          error: { type: 'SERVER_ERROR', message: 'Error rendering file.' },
        });
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    next(error);
  }
};

/**
 * @route   DELETE /api/files/:id
 * @desc    Delete file from GridFS
 */
const deleteFile = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: {
          type: 'VALIDATION_ERROR',
          message: 'Invalid file ID format.',
        },
      });
    }

    const bucket = getBucket();
    const files = await bucket
      .find({ _id: new mongoose.Types.ObjectId(req.params.id) })
      .toArray();

    if (files.length === 0) {
      return res.status(404).json({
        success: false,
        error: {
          type: 'NOT_FOUND',
          message: 'File not found.',
        },
      });
    }

    const file = files[0];

    // Verify ownership
    const isOwner = req.user && (
      (file.metadata?.userId && file.metadata.userId === req.user._id.toString()) ||
      (!file.metadata?.userId && file.metadata?.uploadedBy === req.user.name)
    );

    if (!isOwner) {
      return res.status(403).json({
        success: false,
        error: {
          type: 'AUTH_ERROR',
          message: 'Access denied. You do not have permission to delete this file.',
        },
      });
    }

    const deletedFile = formatFileInfo(file);

    // Delete from GridFS (removes both .files and .chunks entries)
    await bucket.delete(new mongoose.Types.ObjectId(req.params.id));

    res.status(200).json({
      success: true,
      message: 'File deleted successfully!',
      file: deletedFile,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadFile,
  uploadMultipleFiles,
  getAllFiles,
  getFileById,
  downloadFile,
  renderFile,
  deleteFile,
};
