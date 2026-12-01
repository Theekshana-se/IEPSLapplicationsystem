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

const speakerSchema = new mongoose.Schema({
  name: { type: String, required: true },
  designation: String,
  organization: String,
  bio: String
}, { _id: false });

const eventSchema = new mongoose.Schema({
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
  description: {
    type: String,
    required: true,
    trim: true
  },
  content: {
    type: String,
    default: ''
  },
  eventType: {
    type: String,
    enum: ['agm', 'webinar', 'workshop', 'paid_workshop', 'collaborative'],
    required: true,
    default: 'workshop'
  },
  category: {
    type: String,
    trim: true,
    default: 'General'
  },
  coverImage: String,
  coverImageDetails: storedFileSchema,
  images: [String],
  imageDetails: [storedFileSchema],
  audienceType: {
    type: String,
    enum: ['public', 'all_members', 'selected_members'],
    default: 'public'
  },
  allowedMembers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Member'
  }],
  startDate: {
    type: Date,
    required: true
  },
  endDate: Date,
  registrationDeadline: Date,
  locationType: {
    type: String,
    enum: ['online', 'physical', 'hybrid'],
    default: 'online'
  },
  venueOrLink: {
    type: String,
    default: ''
  },
  isPaid: {
    type: Boolean,
    default: false
  },
  fee: {
    type: Number,
    default: 0
  },
  currency: {
    type: String,
    default: 'LKR'
  },
  maxParticipants: {
    type: Number,
    default: 0 // 0 means unlimited
  },
  registeredCount: {
    type: Number,
    default: 0
  },
  certificateAvailable: {
    type: Boolean,
    default: true
  },
  certificateTemplate: {
    type: String,
    default: 'standard'
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'completed', 'cancelled'],
    default: 'published'
  },
  organizer: {
    type: String,
    default: 'IEPSL'
  },
  collaborators: [String],
  speakers: [speakerSchema],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Admin'
  }
}, {
  timestamps: true
});

eventSchema.index({ eventType: 1 });
eventSchema.index({ status: 1 });
eventSchema.index({ startDate: 1 });

module.exports = mongoose.model('Event', eventSchema);
