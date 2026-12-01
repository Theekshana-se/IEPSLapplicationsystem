const mongoose = require('mongoose');

const memberCategorySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        unique: true,
        trim: true
    },
    prefix: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        default: 'M'
    },
    description: {
        type: String,
        trim: true,
        default: ''
    },
    annualFee: {
        type: Number,
        default: 5000,
        min: 0
    },
    tier: {
        type: Number,
        default: 1,
        min: 0
    },
    requiresConsecutiveYears: {
        type: Number,
        default: 0,
        min: 0
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Admin',
        required: false
    }
}, { timestamps: true });

module.exports = mongoose.model('MemberCategory', memberCategorySchema);
