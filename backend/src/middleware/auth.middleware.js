import jwt from 'jsonwebtoken';
import { getCache } from '../services/cache.service.js';

export const getJwtBlacklistKey = (token) => `blacklist:jwt:${token}`;

/**
 * Verifies the Bearer JWT token in the Authorization header,
 * checks Redis blacklist for revoked sessions, and attaches { id, username, role } to req.user.
 */
export const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Missing or malformed Authorization header.',
    });
  }

  const token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. Token not provided.',
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const isRevoked = await getCache(getJwtBlacklistKey(token));
    if (isRevoked) {
      return res.status(401).json({
        success: false,
        message: 'Session has been closed. Please log in again.',
      });
    }

    req.user = {
      id: decoded.id,
      username: decoded.username,
      role: decoded.role,
    };
    req.token = token;
    req.tokenExp = decoded.exp;
    return next();
  } catch (error) {
    return res.status(403).json({
      success: false,
      message: 'Invalid or expired token.',
    });
  }
};

/**
 * Restricts route access to users whose role is included in allowedRoles.
 */
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. User role could not be verified.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden. Requires one of the following roles: ${allowedRoles.join(', ')}.`,
      });
    }

    return next();
  };
};
