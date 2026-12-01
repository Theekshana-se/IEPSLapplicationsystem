const mongoose = require('mongoose');

const storedFileSchema = new mongoose.Schema({
  path: String,
  originalName: String,
  mimeType: String,
  size: Number,
  bytes: Number,
  provider: String,
  publicId: String,
  assetId: String,
  resourceType: String,
  format: String,
  uploadedAt: Date
}, { _id: false });

const categoryUpgradeRequestSchema = new mongoose.Schema({
  memberId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Member',
    required: true,
    index: true
  },
  currentCategory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MemberCategory',
    default: null
  },
  requestedCategory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MemberCategory',
    required: true
  },
  reason: {
    type: String,
    trim: true,
    default: ''
  },
  qualificationsSummary: {
    type: String,
    trim: true,
    default: ''
  },
  supportingDocuments: [storedFileSchema],
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin'
  },
  reviewedAt: Date,
  reviewNotes: {
    type: String,
    trim: true,
    default: ''
  }
}, { timestamps: true });

categoryUpgradeRequestSchema.index({ memberId: 1, status: 1 });

module.exports = mongoose.model('CategoryUpgradeRequest', categoryUpgradeRequestSchema);
