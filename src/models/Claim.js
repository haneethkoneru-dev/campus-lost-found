const mongoose = require('mongoose');
const { CLAIM_STATUSES } = require('../config/constants');

const claimSchema = new mongoose.Schema(
  {
    item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true, index: true },
    claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 500 },
    contact: { type: String, trim: true, maxlength: 60, default: '' },
    status: { type: String, enum: CLAIM_STATUSES, default: 'pending', index: true },
    reviewNote: { type: String, trim: true, maxlength: 300, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date }
  },
  { timestamps: true }
);

// A user can submit only one claim per item
claimSchema.index({ item: 1, claimant: 1 }, { unique: true });

module.exports = mongoose.model('Claim', claimSchema);
