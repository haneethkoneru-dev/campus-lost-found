const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { authenticate } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/errors');
const { validateRegister, str } = require('../utils/validate');
const { serializeUser } = require('../utils/serialize');

const signToken = (user) =>
  jwt.sign({ sub: String(user._id), role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

// POST /api/auth/register
router.post('/register', asyncHandler(async (req, res) => {
  const data = validateRegister(req.body || {});
  if (await User.findOne({ email: data.email })) {
    throw new HttpError(409, 'An account with this email already exists.', { email: 'Email already registered.' });
  }
  const password = await bcrypt.hash(data.password, 10);
  const user = await User.create({ ...data, password, role: 'user' }); // role is never taken from the request
  res.status(201).json({ success: true, token: signToken(user), user: serializeUser(user) });
}));

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const email = str((req.body || {}).email).toLowerCase();
  const password = typeof (req.body || {}).password === 'string' ? req.body.password : '';
  if (!email || !password) throw new HttpError(400, 'Email and password are required.');
  const user = await User.findOne({ email }).select('+password');
  const ok = user && (await bcrypt.compare(password, user.password));
  if (!ok) throw new HttpError(401, 'Invalid email or password.');
  res.json({ success: true, token: signToken(user), user: serializeUser(user) });
}));

// GET /api/auth/me  (protected)
router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, user: serializeUser(req.user) });
});

module.exports = router;
