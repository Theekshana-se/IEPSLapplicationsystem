const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
    recipientId: {
        type: mongoose.Schema.Types.ObjectId,
        required: false  // Optional for admin-wide notifications
    },
    recipientType: {
        type: String,
        enum: ['member', 'admin'],
        required: true
    },

    type: {
        type: String,
        enum: [
            'registration_submitted',
            'application_approved',
            'application_rejected',
            'payment_received',
            'payment_verified',
            'payment_issue',
            'payment_deadline',
            'renewal_reminder',
            'payment_pending',
            'admin_message',
            'profile_updated',
            'profile_update_requested',
            'profile_update_approved',
            'profile_update_rejected',
            'document_uploaded',
            'account_activation',
            'category_changed',
            'category_upgrade_requested',
            'category_upgrade_approved',
            'category_upgrade_rejected',
            'event_join_requested',
            'event_join_approved',
            'event_join_rejected'
        ],
        required: true
    },
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },

    isRead: {
        type: Boolean,
        default: false
    },
    readAt: Date,

    // Optional metadata
    metadata: {
        type: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

// Indexes
notificationSchema.index({ recipientId: 1, isRead: 1 });
notificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
