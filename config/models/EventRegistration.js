const mongoose = require('mongoose');

const eventRegistrationSchema = new mongoose.Schema({
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  member: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Member',
    default: null
  },
  participant: {
    fullName: {
      type: String,
      required: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      required: true,
      trim: true
    },
    nicNumber: {
      type: String,
      trim: true
    },
    organization: {
      type: String,
      trim: true,
      default: ''
    },
    designation: {
      type: String,
      trim: true,
      default: ''
    },
    isMember: {
      type: Boolean,
      default: false
    },
    membershipId: {
      type: String,
      default: ''
    }
  },
  registrationStatus: {
    type: String,
    enum: ['confirmed', 'pending_payment', 'pending_admin_approval', 'rejected', 'cancelled'],
    default: 'confirmed'
  },
  requestType: {
    type: String,
    enum: ['standard', 'non_active_request'],
    default: 'standard'
  },
  joinRequestDetails: {
    reason: { type: String, trim: true, default: '' },
    membershipStatusAtRequest: { type: String, trim: true, default: '' },
    additionalNotes: { type: String, trim: true, default: '' },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin'
    },
    reviewedAt: Date,
    adminRemarks: { type: String, trim: true, default: '' }
  },
  payment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment',
    default: null
  },
  paymentStatus: {
    type: String,
    enum: ['free', 'pending', 'paid'],
    default: 'free'
  },
  paymentMethod: {
    type: String,
    enum: ['none', 'gateway', 'bank_transfer'],
    default: 'none'
  },
  amountPaid: {
    type: Number,
    default: 0
  },
  attendance: {
    type: String,
    enum: ['registered', 'attended', 'absent'],
    default: 'registered'
  },
  attendedAt: Date,
  certificateIssued: {
    type: Boolean,
    default: false
  },
  certificateId: {
    type: String,
    unique: true,
    sparse: true
  },
  certificateIssuedAt: Date,
  notes: String
}, {
  timestamps: true
});

eventRegistrationSchema.index({ event: 1, 'participant.email': 1 }, { unique: true });
eventRegistrationSchema.index({ member: 1 });

module.exports = mongoose.model('EventRegistration', eventRegistrationSchema);
