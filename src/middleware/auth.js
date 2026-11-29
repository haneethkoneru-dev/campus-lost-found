const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { HttpError } = require('../utils/errors');

// Protects a route: requires "Authorization: Bearer <token>"
async function authenticate(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Authentication required. Please log in.');
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      throw new HttpError(401, 'Invalid or expired token. Please log in again.');
    }
    const user = await User.findById(payload.sub);
    if (!user) throw new HttpError(401, 'Account no longer exists.');
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

// Authorization: admin-only routes (use after authenticate)
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') return next(new HttpError(403, 'Admin access required.'));
  next();
}

// True if the user owns the listing or is an admin
const canManage = (user, ownerId) => user.role === 'admin' || String(ownerId) === String(user._id);

module.exports = { authenticate, requireAdmin, canManage };
