const router = require('express').Router();
const mongoose = require('mongoose');
const Item = require('../models/Item');
const Claim = require('../models/Claim');
const { authenticate, canManage } = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const { HttpError } = require('../utils/errors');
const { validateClaim, str } = require('../utils/validate');
const { serializeClaim } = require('../utils/serialize');

router.param('id', (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return next(new HttpError(400, 'Invalid claim ID.'));
  next();
});

// POST /api/claims  body: { itemId, message, contact }
router.post('/', authenticate, asyncHandler(async (req, res) => {
  const itemId = str((req.body || {}).itemId);
  if (!mongoose.isValidObjectId(itemId)) throw new HttpError(400, 'A valid itemId is required.');
  const data = validateClaim(req.body);
  const item = await Item.findById(itemId);
  if (!item) throw new HttpError(404, 'Item not found.');
  if (item.status !== 'open') throw new HttpError(400, 'This item is no longer open for claims.');
  if (String(item.reporter) === String(req.user._id)) throw new HttpError(403, 'You cannot submit a claim on your own listing.');
  if (await Claim.findOne({ item: item._id, claimant: req.user._id })) {
    throw new HttpError(409, 'You have already submitted a claim for this item.');
  }
  const claim = await Claim.create({ ...data, item: item._id, claimant: req.user._id });
  res.status(201).json({ success: true, claim: serializeClaim(claim) });
}));

// GET /api/claims/mine - claims I submitted
router.get('/mine', authenticate, asyncHandler(async (req, res) => {
  const claims = await Claim.find({ claimant: req.user._id }).sort({ createdAt: -1 }).populate('item').lean();
  res.json({ success: true, claims: claims.filter((c) => c.item).map(serializeClaim) });
}));

// GET /api/claims/received - claims on listings I own
router.get('/received', authenticate, asyncHandler(async (req, res) => {
  const ids = await Item.find({ reporter: req.user._id }).distinct('_id');
  const claims = await Claim.find({ item: { $in: ids } }).sort({ createdAt: -1 })
    .populate('item').populate('claimant', 'name email studentId').lean();
  res.json({ success: true, claims: claims.filter((c) => c.item).map(serializeClaim) });
}));

// PATCH /api/claims/:id/status  body: { status: "approved" | "rejected", reviewNote }
// Allowed for the listing's owner or an admin.
router.patch('/:id/status', authenticate, asyncHandler(async (req, res) => {
  const status = str((req.body || {}).status);
  const reviewNote = str((req.body || {}).reviewNote).slice(0, 300);
  if (!['approved', 'rejected'].includes(status)) throw new HttpError(400, 'Status must be "approved" or "rejected".');
  const claim = await Claim.findById(req.params.id);
  if (!claim) throw new HttpError(404, 'Claim not found.');
  const item = await Item.findById(claim.item);
  if (!item) throw new HttpError(404, 'The listing for this claim no longer exists.');
  if (!canManage(req.user, item.reporter)) throw new HttpError(403, 'Only the listing owner or an admin can review this claim.');
  if (claim.status !== 'pending' && req.user.role !== 'admin') throw new HttpError(400, 'This claim has already been reviewed.');

  claim.status = status;
  claim.reviewNote = reviewNote;
  claim.reviewedBy = req.user._id;
  claim.reviewedAt = new Date();
  await claim.save();

  if (status === 'approved') {
    item.status = 'resolved';
    await item.save();
    await Claim.updateMany(
      { item: item._id, _id: { $ne: claim._id }, status: 'pending' },
      { status: 'rejected', reviewNote: 'Another claim for this item was approved.', reviewedBy: req.user._id, reviewedAt: new Date() }
    );
  }
  res.json({ success: true, claim: serializeClaim(claim), itemStatus: item.status });
}));

// DELETE /api/claims/:id - claimant withdraws a pending claim
router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  const claim = await Claim.findById(req.params.id);
  if (!claim) throw new HttpError(404, 'Claim not found.');
  if (String(claim.claimant) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new HttpError(403, 'You can only withdraw your own claims.');
  }
  if (claim.status !== 'pending' && req.user.role !== 'admin') throw new HttpError(400, 'Only pending claims can be withdrawn.');
  await claim.deleteOne();
  res.json({ success: true, message: 'Claim withdrawn.' });
}));

module.exports = router;
