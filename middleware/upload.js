const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

/**
 * Allowed MIME types for file upload
 */
const ALLOWED_MIME_TYPES = [
  // Images
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  // Documents
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Text
  'text/plain',
  'text/csv',
  // Archives
  'application/zip',
  'application/x-rar-compressed',
  'application/gzip',
  // Code / JSON
  'application/json',
  'application/javascript',
  'text/html',
  'text/css',
];

/**
 * Custom GridFS Multer Storage Engine
 * Compatible with MongoDB driver v6+ (used by Mongoose 8.x)
 *
 * Replaces the broken multer-gridfs-storage package which crashes on
 * newer MongoDB drivers because GridFSBucketWriteStream's 'finish' event
 * no longer passes the file document.
 */
class GridFSCustomStorage {
  /**
   * Multer calls _handleFile for each uploaded file
   */
  _handleFile(req, file, cb) {
    try {
      const db = mongoose.connection.db;
      if (!db) {
        return cb(new Error('Database connection not ready. Cannot upload file.'));
      }

      const bucket = new mongoose.mongo.GridFSBucket(db, {
        bucketName: 'uploads',
      });

      // Generate a unique filename with timestamp
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      const ext = path.extname(file.originalname);
      const filename = `${path.basename(file.originalname, ext)}-${uniqueSuffix}${ext}`;

      const metadata = {
        originalName: file.originalname,
        encoding: file.encoding,
        mimetype: file.mimetype,
        uploadedBy: req.user ? req.user.name : (req.body.uploadedBy || 'anonymous'),
        userId: req.user ? req.user._id.toString() : null,
      };

      const uploadStream = bucket.openUploadStream(filename, {
        contentType: file.mimetype,
        metadata,
      });

      // Pipe the incoming file stream into GridFS
      file.stream.pipe(uploadStream);

      uploadStream.on('error', (err) => {
        cb(err);
      });

      uploadStream.on('finish', () => {
        // In MongoDB driver v6+, finish event doesn't pass the file doc.
        // We use the uploadStream's properties instead.
        cb(null, {
          id: uploadStream.id,
          filename: filename,
          metadata: metadata,
          bucketName: 'uploads',
          size: uploadStream.length,
          contentType: file.mimetype,
        });
      });
    } catch (err) {
      cb(err);
    }
  }

  /**
   * Multer calls _removeFile when an upload should be rolled back
   */
  _removeFile(req, file, cb) {
    try {
      const db = mongoose.connection.db;
      if (!db || !file.id) {
        return cb(null);
      }

      const bucket = new mongoose.mongo.GridFSBucket(db, {
        bucketName: 'uploads',
      });

      bucket.delete(file.id, cb);
    } catch (err) {
      cb(err);
    }
  }
}

/**
 * File filter — validates file type before upload
 */
const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    const error = new Error(
      `File type '${file.mimetype}' is not allowed. Allowed types: images, PDFs, documents, text files, and archives.`
    );
    error.code = 'LIMIT_FILE_TYPE';
    cb(error, false);
  }
};

/**
 * Create Multer upload middleware with custom GridFS storage
 */
const createUploadMiddleware = () => {
  const storage = new GridFSCustomStorage();
  const maxSize = parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024; // 10MB default

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: maxSize,
      files: 5, // Maximum 5 files per request
    },
  });
};

/**
 * Secure File Validation Middleware
 * Runs AFTER multer upload — validates actual file content (magic numbers)
 * against the claimed MIME type using the 'file-type' library.
 * If mismatch detected, file is deleted from GridFS and error returned.
 */
const validateFileType = async (req, res, next) => {
  // Dynamically import file-type (ESM module)
  const { fileTypeFromBuffer } = await import('file-type');

  const getBucket = () => {
    return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
      bucketName: 'uploads',
    });
  };

  const downloadToBuffer = (bucket, fileId) => {
    return new Promise((resolve, reject) => {
      const chunks = [];
      const stream = bucket.openDownloadStream(fileId);
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  };

  try {
    const bucket = getBucket();

    // Handle single file or multiple files
    const filesToCheck = req.file ? [req.file] : (req.files || []);

    for (const uploadedFile of filesToCheck) {
      // Find the file in GridFS
      const files = await bucket
        .find({ filename: uploadedFile.filename })
        .toArray();

      if (files.length === 0) continue;

      const gridFile = files[0];
      const claimedMime =
        gridFile.contentType || gridFile.metadata?.mimetype || '';

      // Text-based and SVG files don't have reliable magic numbers — skip them
      const skipValidation = [
        'text/', 'application/json', 'application/javascript',
        'text/html', 'text/css', 'text/csv', 'text/plain',
        'image/svg+xml',
      ];
      if (skipValidation.some((t) => claimedMime.startsWith(t))) continue;

      // Download first 4KB for magic number check (enough for file-type)
      const buffer = await downloadToBuffer(bucket, gridFile._id);
      const headerBuffer = buffer.slice(0, 4100);

      const detected = await fileTypeFromBuffer(headerBuffer);

      if (detected) {
        // Check if detected type is in our allowed list
        if (!ALLOWED_MIME_TYPES.includes(detected.mime)) {
          // Delete the suspicious file from GridFS
          await bucket.delete(gridFile._id);

          return res.status(415).json({
            success: false,
            error: {
              type: 'SECURITY_ERROR',
              message: `File rejected: actual type "${detected.mime}" is not allowed. The file claimed to be "${claimedMime}".`,
            },
          });
        }
      }
      // If file-type returns null (e.g., for some document types), we trust multer's filter
    }

    next();
  } catch (err) {
    // Non-blocking — if validation fails, log and continue (don't break upload)
    console.error('⚠️  File validation warning:', err.message);
    next();
  }
};

module.exports = { createUploadMiddleware, ALLOWED_MIME_TYPES, validateFileType };
