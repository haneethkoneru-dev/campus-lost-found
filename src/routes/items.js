const router = require('express').Router();
const mongoose = require('mongoose');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { authenticate, canManage } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/errors');
const { validateItem, str } = require('../utils/validate');
const { serializeItem } = require('../utils/serialize');
const { findMatches } = require('../utils/matcher');
const { TYPES, CATEGORIES, LOCATIONS, STATUSES } = require('../config/constants');

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return next(new HttpError(400, 'Invalid item ID.'));
  next();
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  dateNewest: { date: -1, createdAt: -1 }, // by the date the item was lost/found
  dateOldest: { date: 1, createdAt: -1 }
};

// GET /api/items?q=&type=&category=&location=&status=&sort=&from=&to=&page=&limit=   (public)
router.get('/', asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const filter = {};

  const status = str(req.query.status);
  if (status === 'resolved') filter.status = 'resolved';
  else if (status === 'all') filter.status = { $in: ['open', 'resolved'] };
  else filter.status = 'open'; // archived listings are never public

  const type = str(req.query.type);
  const category = str(req.query.category);
  const location = str(req.query.location);
  if (TYPES.includes(type)) filter.type = type;
  if (CATEGORIES.includes(category)) filter.category = category;
  if (LOCATIONS.includes(location)) filter.location = location;

  const from = new Date(str(req.query.from));
  const to = new Date(str(req.query.to));
  const range = {};
  if (!Number.isNaN(from.getTime())) range.$gte = from;
  if (!Number.isNaN(to.getTime())) range.$lte = to;
  if (Object.keys(range).length) filter.date = range;

  const q = str(req.query.q).slice(0, 80);
  if (q) {
    filter.$and = q.split(/\s+/).filter(Boolean).slice(0, 5).map((word) => {
      const rx = new RegExp(escapeRegex(word), 'i');
      return { $or: [{ title: rx }, { description: rx }, { category: rx }, { location: rx }] };
    });
  }

  const sort = SORTS[str(req.query.sort)] || SORTS.newest;
  const [items, total] = await Promise.all([
    Item.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate('reporter', 'name').lean(),
    Item.countDocuments(filter)
  ]);
  res.json({ success: true, items: items.map(serializeItem), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
}));

// GET /api/items/mine  (protected) - the logged-in user's own listings
router.get('/mine', authenticate, asyncHandler(async (req, res) => {
  const items = await Item.find({ reporter: req.user._id }).sort({ createdAt: -1 }).lean();
  const counts = await Claim.aggregate([
    { $match: { item: { $in: items.map((i) => i._id) }, status: 'pending' } },
    { $group: { _id: '$item', n: { $sum: 1 } } }
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json({ success: true, items: items.map((i) => ({ ...serializeItem(i), pendingClaims: map[String(i._id)] || 0 })) });
}));

// GET /api/items/duplicates?title=&category=&location=&type=&date=&exclude=   (custom feature)
router.get('/duplicates', asyncHandler(async (req, res) => {
  const title = str(req.query.title);
  const category = str(req.query.category);
  const location = str(req.query.location);
  const type = TYPES.includes(str(req.query.type)) ? str(req.query.type) : 'lost';
  const exclude = mongoose.isValidObjectId(str(req.query.exclude)) ? str(req.query.exclude) : undefined;
  if (title.length < 3 || !CATEGORIES.includes(category) || !LOCATIONS.includes(location)) {
    return res.json({ success: true, matches: [] });
  }
  const matches = await findMatches({ title, category, location, type, date: str(req.query.date), excludeId: exclude });
  res.json({ success: true, matches });
}));

// GET /api/items/:id  (public)
router.get('/:id', asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).populate('reporter', 'name').lean();
  if (!item) throw new HttpError(404, 'Item not found.');
  if (item.status === 'archived') {
    // archived items are visible only to the owner / admin
    let allowed = false;
    try {
      const jwt = require('jsonwebtoken');
      const [, token] = (req.headers.authorization || '').split(' ');
      const payload = token ? jwt.verify(token, process.env.JWT_SECRET) : null;
      allowed = !!payload && (payload.role === 'admin' || payload.sub === String(item.reporter._id));
    } catch { allowed = false; }
    if (!allowed) throw new HttpError(404, 'Item not found.');
  }
  res.json({ success: true, item: serializeItem(item) });
}));

// GET /api/items/:id/image  (public) - streams the stored photo
router.get('/:id/image', asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id).select('+imageData imageType hasImage');
  if (!item || !item.hasImage || !item.imageData) throw new HttpError(404, 'No image for this item.');
  res.set('Content-Type', item.imageType);
  res.set('Cache-Control', 'public, max-age=86400');
  res.send(item.imageData);
}));

// POST /api/items  (protected)
router.post('/', authenticate, asyncHandler(async (req, res) => {
  const data = validateItem(req.body || {});
  const item = await Item.create({ ...data, reporter: req.user._id });
  const possibleMatches = await findMatches({
    title: data.title, category: data.category, location: data.location, type: data.type, date: data.date, excludeId: item._id
  });
  res.status(201).json({ success: true, item: serializeItem(item), possibleMatches });
}));

// PUT /api/items/:id  (owner or admin)
router.put('/:id', authenticate, asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new HttpError(404, 'Item not found.');
  if (!canManage(req.user, item.reporter)) throw new HttpError(403, 'You can only edit your own listings.');
  const data = validateItem(req.body || {}, { partial: true });
  item.set(data);
  await item.save();
  res.json({ success: true, item: serializeItem(item) });
}));

// PATCH /api/items/:id/status  (owner or admin)  body: { status: "open" | "resolved" | "archived" }
router.patch('/:id/status', authenticate, asyncHandler(async (req, res) => {
  const status = str((req.body || {}).status);
  if (!STATUSES.includes(status)) throw new HttpError(400, `Status must be one of: ${STATUSES.join(', ')}.`);
  const item = await Item.findById(req.params.id);
  if (!item) throw new HttpError(404, 'Item not found.');
  if (!canManage(req.user, item.reporter)) throw new HttpError(403, 'You can only change the status of your own listings.');
  item.status = status;
  await item.save();
  res.json({ success: true, item: serializeItem(item) });
}));

// DELETE /api/items/:id  (owner or admin) - also removes the item's claims
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const item = await Item.findById(req.params.id);
  if (!item) throw new HttpError(404, 'Item not found.');
  if (!canManage(req.user, item.reporter)) throw new HttpError(403, 'You can only delete your own listings.');
  await Claim.deleteMany({ item: item._id });
  await item.deleteOne();
  res.json({ success: true, message: 'Listing deleted.' });
}));

module.exports = router;
