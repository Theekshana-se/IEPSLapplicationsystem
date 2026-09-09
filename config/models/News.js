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

const newsSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  slug: {
    type: String,
    lowercase: true,
    trim: true
  },
  excerpt: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    required: true
  },
  coverImage: String,
  coverImageDetails: storedFileSchema,
  category: {
    type: String,
    trim: true,
    default: 'General'
  },
  tags: [{
    type: String,
    trim: true
  }],
  publicationDate: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'archived'],
    default: 'published'
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin'
  },
  authorName: {
    type: String,
    default: 'IEPSL Editorial'
  },
  views: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

newsSchema.index({ status: 1, publicationDate: -1 });
newsSchema.index({ slug: 1 });

module.exports = mongoose.model('News', newsSchema);
