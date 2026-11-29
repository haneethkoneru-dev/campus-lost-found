const router = require('express').Router();
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { authenticate, requireAdmin } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { str } = require('../utils/validate');
const { serializeItem, serializeClaim, serializeUser } = require('../utils/serialize');
const { TYPES, STATUSES, CLAIM_STATUSES } = require('../config/constants');

router.use(authenticate, requireAdmin); // every admin route needs a valid admin token

const toMap = (rows, keys) => {
  const m = Object.fromEntries(keys.map((k) => [k, 0]));
  rows.forEach((r) => { m[r._id] = r.n; });
  return m;
};
const group = (Model, field, match = {}) =>
  Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]);

// GET /api/admin/stats - dashboard statistics + chart data
router.get('/stats', asyncHandler(async (req, res) => {
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 13);
  const [users, items, claims, byType, byStatus, byClaim, byCategory, perDay] = await Promise.all([
    User.countDocuments(), Item.countDocuments(), Claim.countDocuments(),
    group(Item, 'type'), group(Item, 'status'), group(Claim, 'status'),
    Item.aggregate([{ $group: { _id: '$category', n: { $sum: 1 } } }, { $sort: { n: -1 } }]),
    Item.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }
    ])
  ]);
  const dayMap = Object.fromEntries(perDay.map((d) => [d._id, d.n]));
  const last14 = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(since); d.setDate(since.getDate() + i);
    const key = d.toISOString().slice(0, 10);
    last14.push({ date: key, count: dayMap[key] || 0 });
  }
  const itemsByStatus = toMap(byStatus, STATUSES);
  res.json({
    success: true,
    totals: { users, items, claims, resolved: itemsByStatus.resolved },
    itemsByType: toMap(byType, TYPES),
    itemsByStatus,
    claimsByStatus: toMap(byClaim, CLAIM_STATUSES),
    itemsByCategory: byCategory.map((c) => ({ category: c._id, count: c.n })),
    itemsLast14Days: last14,
    recoveryRate: items ? Math.round((itemsByStatus.resolved / items) * 100) : 0
  });
}));

// GET /api/admin/items?status=&type=&q=&page=   (all listings including archived)
router.get('/items', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = 20;
  const filter = {};
  if (STATUSES.includes(str(req.query.status))) filter.status = str(req.query.status);
  if (TYPES.includes(str(req.query.type))) filter.type = str(req.query.type);
  const q = str(req.query.q).slice(0, 60);
  if (q) filter.title = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [items, total] = await Promise.all([
    Item.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('reporter', 'name').lean(),
    Item.countDocuments(filter)
  ]);
  res.json({ success: true, items: items.map(serializeItem), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}));

// GET /api/admin/claims?status=
router.get('/claims', asyncHandler(async (req, res) => {
  const filter = {};
  if (CLAIM_STATUSES.includes(str(req.query.status))) filter.status = str(req.query.status);
  const claims = await Claim.find(filter).sort({ createdAt: -1 }).limit(200)
    .populate('item').populate('claimant', 'name email studentId').lean();
  res.json({ success: true, claims: claims.filter((c) => c.item).map(serializeClaim) });
}));

// GET /api/admin/users
router.get('/users', asyncHandler(async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(200).lean();
  res.json({ success: true, users: users.map(serializeUser) });
}));

module.exports = router;
