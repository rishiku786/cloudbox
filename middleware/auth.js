const jwt = require('jsonwebtoken');
const User = require('../models/User');

/**
 * Protect Middleware
 * Validates JWT from Authorization: Bearer <token> header
 * Attaches authenticated user to req.user
 */
const protect = async (req, res, next) => {
  let token;

  // Check for Bearer token in Authorization header or in query parameter
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      error: {
        type: 'AUTH_ERROR',
        message: 'Not authorized. Please login to access this resource.',
      },
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach user to request (exclude password)
    const user = await User.findById(decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        error: {
          type: 'AUTH_ERROR',
          message: 'User associated with this token no longer exists.',
        },
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      error: {
        type: 'AUTH_ERROR',
        message: 'Invalid or expired token. Please login again.',
      },
    });
  }
};

module.exports = { protect };
