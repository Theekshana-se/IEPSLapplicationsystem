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
