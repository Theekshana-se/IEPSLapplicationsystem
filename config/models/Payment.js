const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
    memberId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Member',
        required: false
    },
    membershipId: {
        type: String,
        required: false
    },
    eventId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Event',
        required: false
    },
    eventRegistrationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'EventRegistration',
        required: false
    },
    payerDetails: {
        fullName: String,
        email: String,
        phone: String
    },

    paymentType: {
        type: String,
        enum: ['registration', 'annual', 'renewal', 'event', 'workshop'],
        required: true
    },
    amount: {
        type: Number,
        required: true
    },
    paymentYear: Number,
    dueDate: Date,
    currency: {
        type: String,
        default: 'LKR'
    },

    paymentMethod: {
        type: String,
        enum: ['bank_transfer', 'card', 'cash', 'gateway'],
        required: true
    },
    paymentStatus: {
        type: String,
        enum: ['pending', 'completed', 'failed', 'refunded'],
        default: 'pending'
    },
    gatewayDetails: {
        gateway: String,
        referenceId: String,
        orderId: String,
        cardType: String,
        paymentGatewayResponse: mongoose.Schema.Types.Mixed
    },

    transactionId: String,
    receiptNumber: String,
    paymentProof: String, // File path to uploaded proof
    paymentProofDetails: {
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
    },

    paidAt: Date,
    source: {
        type: String,
        enum: ['member', 'admin', 'legacy'],
        default: 'admin'
    },
    submittedByMember: {
        type: Boolean,
        default: false
    },
    recordedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin'
    },
    verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin'
    },
    verifiedAt: Date,
    verificationNotes: String,
    reminderSentAt: Date,
    reminderSentBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin'
    },
    notes: String,
    metadata: mongoose.Schema.Types.Mixed
}, {
    timestamps: true
});

// Indexes
paymentSchema.index({ memberId: 1 });
paymentSchema.index({ membershipId: 1 });
paymentSchema.index({ paymentStatus: 1 });
paymentSchema.index({ paymentYear: 1 });
paymentSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
