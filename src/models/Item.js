const mongoose = require('mongoose');
const { TYPES, CATEGORIES, LOCATIONS, STATUSES } = require('../config/constants');

const itemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    type: { type: String, enum: TYPES, required: true, index: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 1000 },
    location: { type: String, enum: LOCATIONS, required: true, index: true },
    date: { type: Date, required: true },
    status: { type: String, enum: STATUSES, default: 'open', index: true },
    // Optional photo stored in MongoDB (keeps hosting simple: no separate file storage needed)
    imageData: { type: Buffer, select: false },
    imageType: { type: String },
    hasImage: { type: Boolean, default: false },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }
  },
  { timestamps: true }
);

itemSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Item', itemSchema);
