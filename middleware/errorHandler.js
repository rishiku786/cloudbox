const multer = require('multer');

/**
 * Global Error Handler Middleware
 * Handles Multer errors, MongoDB errors, and generic errors
 * Returns consistent JSON error responses
 */
const errorHandler = (err, req, res, next) => {
  console.error('❌ Error:', err.message);

  // ─── Multer-specific Errors ───
  if (err instanceof multer.MulterError) {
    const multerErrors = {
      LIMIT_FILE_SIZE: {
        status: 413,
        message: `File too large. Maximum allowed size is ${formatBytes(
          parseInt(process.env.MAX_FILE_SIZE) || 10485760
        )}.`,
      },
      LIMIT_FILE_COUNT: {
        status: 400,
        message: 'Too many files. Maximum 5 files allowed per upload.',
      },
      LIMIT_UNEXPECTED_FILE: {
        status: 415,
        message:
          'Unsupported file type. Allowed: images, PDFs, documents, text, and archives.',
      },
      LIMIT_PART_COUNT: {
        status: 400,
        message: 'Too many form fields.',
      },
      LIMIT_FIELD_KEY: {
        status: 400,
        message: 'Field name too long.',
      },
      LIMIT_FIELD_VALUE: {
        status: 400,
        message: 'Field value too long.',
      },
      LIMIT_FIELD_COUNT: {
        status: 400,
        message: 'Too many fields.',
      },
    };

    const errorInfo = multerErrors[err.code] || {
      status: 400,
      message: err.message,
    };

    return res.status(errorInfo.status).json({
      success: false,
      error: {
        type: 'UPLOAD_ERROR',
        code: err.code,
        message: errorInfo.message,
      },
    });
  }

  // ─── MongoDB / Mongoose Errors ───
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    return res.status(400).json({
      success: false,
      error: {
        type: 'VALIDATION_ERROR',
        message: 'Invalid file ID format. Please provide a valid ID.',
      },
    });
  }

  if (err.name === 'MongoServerError' || err.name === 'MongoError') {
    return res.status(500).json({
      success: false,
      error: {
        type: 'DATABASE_ERROR',
        message: 'A database error occurred. Please try again later.',
      },
    });
  }

  // ─── Custom Validation Errors ───
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      error: {
        type: 'VALIDATION_ERROR',
        message: err.message,
      },
    });
  }

  // ─── Generic Error ───
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    error: {
      type: 'SERVER_ERROR',
      message:
        process.env.NODE_ENV === 'production'
          ? 'Internal server error.'
          : err.message,
    },
  });
};

/**
 * 404 Not Found Handler
 */
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      type: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  });
};

/**
 * Format bytes to human-readable string
 */
function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

module.exports = { errorHandler, notFoundHandler };
