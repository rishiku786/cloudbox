const mongoose = require('mongoose');
const sharp = require('sharp');

/**
 * Image Processor Middleware
 * Runs after multer upload — compresses images (JPEG/PNG/WebP) to save storage
 * Skips non-image files and images already under 500KB
 */

// MIME types that sharp can process
const COMPRESSIBLE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Compression threshold — skip if file is already under this size
const COMPRESS_THRESHOLD = 500 * 1024; // 500KB

// Max dimension — resize if wider or taller than this
const MAX_DIMENSION = 2048;

/**
 * Get GridFS Bucket
 */
const getBucket = () => {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: 'uploads',
  });
};

/**
 * Download file from GridFS into a Buffer
 */
const downloadToBuffer = (bucket, fileId) => {
  return new Promise((resolve, reject) => {
    const chunks = [];
    const stream = bucket.openDownloadStream(fileId);
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
};

/**
 * Upload buffer to GridFS as a new file, return the new file document
 */
const uploadFromBuffer = (bucket, buffer, filename, metadata) => {
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      contentType: metadata.mimetype,
      metadata,
    });

    uploadStream.on('finish', () => {
      // After upload, fetch the file doc to return it
      bucket
        .find({ _id: uploadStream.id })
        .toArray()
        .then((files) => resolve(files[0]))
        .catch(reject);
    });

    uploadStream.on('error', reject);
    uploadStream.end(buffer);
  });
};

/**
 * Process single uploaded file — compress if eligible
 */
const processImage = async (bucket, file) => {
  // Find the uploaded file in GridFS
  const files = await bucket
    .find({ filename: file.filename })
    .toArray();

  if (files.length === 0) return null;

  const gridFile = files[0];
  const mimetype =
    gridFile.contentType || gridFile.metadata?.mimetype || '';

  // Skip non-compressible types
  if (!COMPRESSIBLE_TYPES.includes(mimetype)) return gridFile;

  // Skip if already small
  if (gridFile.length < COMPRESS_THRESHOLD) return gridFile;

  try {
    // Download original
    const originalBuffer = await downloadToBuffer(bucket, gridFile._id);

    // Compress with sharp
    let sharpInstance = sharp(originalBuffer);

    // Get metadata to check dimensions
    const meta = await sharpInstance.metadata();

    // Reset sharp instance
    sharpInstance = sharp(originalBuffer);

    // Resize if too large
    if (meta.width > MAX_DIMENSION || meta.height > MAX_DIMENSION) {
      sharpInstance = sharpInstance.resize(MAX_DIMENSION, MAX_DIMENSION, {
        fit: 'inside',
        withoutEnlargement: true,
      });
    }

    // Apply format-specific compression
    let compressedBuffer;
    if (mimetype === 'image/jpeg') {
      compressedBuffer = await sharpInstance
        .jpeg({ quality: 80, mozjpeg: true })
        .toBuffer();
    } else if (mimetype === 'image/png') {
      compressedBuffer = await sharpInstance
        .png({ quality: 80, compressionLevel: 8 })
        .toBuffer();
    } else if (mimetype === 'image/webp') {
      compressedBuffer = await sharpInstance
        .webp({ quality: 80 })
        .toBuffer();
    }

    // Only replace if compressed version is actually smaller
    if (compressedBuffer && compressedBuffer.length < originalBuffer.length) {
      // Upload compressed version
      const newFile = await uploadFromBuffer(bucket, compressedBuffer, file.filename, {
        ...gridFile.metadata,
        compressed: true,
        originalSize: originalBuffer.length,
      });

      // Delete original oversized file
      await bucket.delete(gridFile._id);

      console.log(
        `🗜️  Compressed "${gridFile.metadata?.originalName || file.filename}": ${formatBytes(originalBuffer.length)} → ${formatBytes(compressedBuffer.length)}`
      );

      return newFile;
    }

    // Compressed was larger/equal, keep original
    return gridFile;
  } catch (err) {
    // If compression fails, just keep the original — don't break the upload
    console.error('⚠️  Image compression skipped (error):', err.message);
    return gridFile;
  }
};

/**
 * Middleware: processUploadedImage
 * Attach after multer single upload to auto-compress images
 */
const processUploadedImage = async (req, res, next) => {
  // Only process if a file was uploaded
  if (!req.file) return next();

  try {
    const bucket = getBucket();
    await processImage(bucket, req.file);
  } catch (err) {
    // Non-blocking — log and continue
    console.error('⚠️  Image processing error:', err.message);
  }

  next();
};

/**
 * Format bytes helper
 */
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

module.exports = { processUploadedImage };
