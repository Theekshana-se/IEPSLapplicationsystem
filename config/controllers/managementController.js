const Member = require('../models/Member');
const MemberCategory = require('../models/MemberCategory');
const MemberUpdateRequest = require('../models/MemberUpdateRequest');
const CategoryUpgradeRequest = require('../models/CategoryUpgradeRequest');
const Payment = require('../models/Payment');
const Admin = require('../models/Admin');
const Notification = require('../models/Notification');
const generateMembershipId = require('../utils/generateMembershipId');
const { createStoredFileRecord, normalizeStoredPath } = require('../utils/fileStorage');
const { summarizeMemberPayments } = require('../utils/paymentTracking');
const { sendCategoryUpgradeDecisionEmail } = require('../utils/emailService');
const { generateCardShareToken } = require('../utils/cardToken');

const allowedPersonalFields = [
    'prefix', 'nameWithInitials', 'fullName', 'dateOfBirth', 'nicNumber',
    'nationality', 'gender', 'district', 'residentialAddress', 'mobileNumber',
    'personalEmail'
];
const allowedOfficeFields = [
    'officeAddress', 'officePhone', 'officeEmail', 'preferredCommunication'
];
const allowedTopLevelFields = [
    'workExperience', 'environmentalWorkExperience', 'education',
    'certifications', 'references'
];

function isDeliverableEmail(email) {
    return Boolean(email && !String(email).toLowerCase().endsWith('@iepsl.local'));
}

function pickFields(source, fields) {
    return fields.reduce((result, field) => {
        if (source && Object.prototype.hasOwnProperty.call(source, field)) {
            result[field] = source[field];
        }
        return result;
    }, {});
}

function sanitizeChanges(body) {
    const changes = {};
    const personalDetails = pickFields(body.personalDetails, allowedPersonalFields);
    const officeDetails = pickFields(body.officeDetails, allowedOfficeFields);

    if (Object.keys(personalDetails).length) changes.personalDetails = personalDetails;
    if (Object.keys(officeDetails).length) changes.officeDetails = officeDetails;

    allowedTopLevelFields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(body, field)) changes[field] = body[field];
    });

    return changes;
}

function applyChanges(member, changes) {
    Object.entries(changes.personalDetails || {}).forEach(([field, value]) => {
        member.set(`personalDetails.${field}`, value);
    });
    Object.entries(changes.officeDetails || {}).forEach(([field, value]) => {
        member.set(`officeDetails.${field}`, value);
    });
    allowedTopLevelFields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(changes, field)) member.set(field, changes[field]);
    });
}

async function applyCategoryAndMembershipIdUpdate(member, newCategory) {
    const previousCategoryId = member.category ? String(member.category) : null;
    const newCategoryId = newCategory ? String(newCategory._id) : null;
    const categoryChanged = previousCategoryId !== newCategoryId;

    member.category = newCategory ? newCategory._id : null;

    const oldMembershipId = member.membershipId;
    let idUpdated = false;

    if (categoryChanged && newCategory && (member.membershipId || member.status === 'active' || member.status === 'approved')) {
        const targetPrefix = (newCategory.prefix || 'M').toUpperCase();

        if (member.membershipId) {
            const match = member.membershipId.match(/^([A-Z]{1,3})-?(\d+)$/i);
            if (match) {
                const currentPrefix = match[1].toUpperCase();
                const numberPart = match[2];

                if (currentPrefix !== targetPrefix) {
                    member.membershipId = `${targetPrefix}-${numberPart}`;
                    idUpdated = true;
                }
            } else {
                const digits = member.membershipId.replace(/\D/g, '');
                if (digits) {
                    const padded = digits.padStart(6, '0');
                    member.membershipId = `${targetPrefix}-${padded}`;
                    idUpdated = true;
                } else {
                    member.membershipId = await generateMembershipId(newCategory);
                    idUpdated = true;
                }
            }
        } else {
            member.membershipId = await generateMembershipId(newCategory);
            idUpdated = true;
        }
    }

    if (member.membershipId && !member.cardShareToken) {
        member.cardShareToken = generateCardShareToken();
    }

    return { oldMembershipId, idUpdated, categoryChanged };
}

function isStudentCategory(category) {
    if (!category) return false;
    return /student/i.test(category.name || '') || String(category.prefix || '').toUpperCase() === 'S';
}

exports.submitMyUpdateRequest = async (req, res, next) => {
    try {
        if (req.userType !== 'member') {
            return res.status(403).json({ success: false, message: 'Only members can request profile changes.' });
        }

        const proposedChanges = sanitizeChanges(req.body);
        if (!Object.keys(proposedChanges).length) {
            return res.status(400).json({ success: false, message: 'No supported profile changes were provided.' });
        }

        const existing = await MemberUpdateRequest.findOne({ memberId: req.user._id, status: 'pending' });
        if (existing) {
            return res.status(409).json({ success: false, message: 'You already have a profile update awaiting approval.' });
        }

        const request = await MemberUpdateRequest.create({ memberId: req.user._id, proposedChanges });
        await Notification.create({
            recipientType: 'admin',
            type: 'profile_update_requested',
            title: 'Member Profile Update Requested',
            message: `${req.user.personalDetails.nameWithInitials} submitted registration detail changes for review.`,
            metadata: { memberId: req.user._id, updateRequestId: request._id }
        });

        res.status(201).json({ success: true, message: 'Changes submitted for admin approval.', data: request });
    } catch (error) {
        next(error);
    }
};

exports.getMyUpdateRequests = async (req, res, next) => {
    try {
        if (req.userType !== 'member') {
            return res.status(403).json({ success: false, message: 'Only members can access this route.' });
        }
        const requests = await MemberUpdateRequest.find({ memberId: req.user._id }).sort({ createdAt: -1 });
        res.json({ success: true, data: requests });
    } catch (error) {
        next(error);
    }
};

exports.getUpdateRequests = async (req, res, next) => {
    try {
        const query = req.query.status ? { status: req.query.status } : {};
        const requests = await MemberUpdateRequest.find(query)
            .populate('memberId', 'membershipId personalDetails status')
            .populate('reviewedBy', 'username email')
            .sort({ createdAt: -1 });
        res.json({ success: true, data: requests });
    } catch (error) {
        next(error);
    }
};

exports.reviewUpdateRequest = async (req, res, next) => {
    try {
        const request = await MemberUpdateRequest.findById(req.params.requestId);
        if (!request) return res.status(404).json({ success: false, message: 'Update request not found.' });
        if (request.status !== 'pending') return res.status(400).json({ success: false, message: 'This request has already been reviewed.' });

        const decision = req.body.decision;
        if (!['approved', 'rejected'].includes(decision)) {
            return res.status(400).json({ success: false, message: 'Decision must be approved or rejected.' });
        }

        const member = await Member.findById(request.memberId);
        if (!member) return res.status(404).json({ success: false, message: 'Member not found.' });

        if (decision === 'approved') {
            const newEmail = request.proposedChanges?.personalDetails?.personalEmail;
            const newNic = request.proposedChanges?.personalDetails?.nicNumber;
            const duplicateQuery = [];
            if (newEmail) duplicateQuery.push({ 'personalDetails.personalEmail': String(newEmail).toLowerCase() });
            if (newNic) duplicateQuery.push({ 'personalDetails.nicNumber': newNic });
            if (duplicateQuery.length) {
                const duplicate = await Member.findOne({ _id: { $ne: member._id }, $or: duplicateQuery });
                if (duplicate) return res.status(409).json({ success: false, message: 'The requested email or NIC is already used by another member.' });
            }

            applyChanges(member, request.proposedChanges);
            await member.save();
        }

        request.status = decision;
        request.reviewedBy = req.user._id;
        request.reviewedAt = new Date();
        request.reviewNotes = req.body.notes || '';
        await request.save();

        await Notification.create({
            recipientId: member._id,
            recipientType: 'member',
            type: decision === 'approved' ? 'profile_update_approved' : 'profile_update_rejected',
            title: decision === 'approved' ? 'Profile Changes Approved' : 'Profile Changes Rejected',
            message: decision === 'approved'
                ? 'Your requested registration detail changes are now live.'
                : `Your requested registration detail changes were not approved.${request.reviewNotes ? ` ${request.reviewNotes}` : ''}`,
            metadata: { updateRequestId: request._id }
        });

        res.json({ success: true, message: `Profile update ${decision}.`, data: request });
    } catch (error) {
        next(error);
    }
};

exports.getCategories = async (req, res, next) => {
    try {
        const categories = await MemberCategory.find().sort({ tier: 1, name: 1 });
        res.json({ success: true, data: categories });
    } catch (error) { next(error); }
};

exports.createCategory = async (req, res, next) => {
    try {
        const category = await MemberCategory.create({
            name: req.body.name,
            prefix: (req.body.prefix || 'M').toUpperCase().trim(),
            description: req.body.description || '',
            annualFee: req.body.annualFee !== undefined ? Number(req.body.annualFee) : 5000,
            tier: req.body.tier !== undefined ? Number(req.body.tier) : 1,
            requiresConsecutiveYears: req.body.requiresConsecutiveYears !== undefined ? Number(req.body.requiresConsecutiveYears) : 0,
            createdBy: req.user._id
        });
        res.status(201).json({ success: true, message: 'Member category created.', data: category });
    } catch (error) { next(error); }
};

exports.updateCategory = async (req, res, next) => {
    try {
        const updates = pickFields(req.body, [
            'name', 'prefix', 'description', 'annualFee', 'tier', 'requiresConsecutiveYears', 'isActive'
        ]);
        if (updates.prefix) {
            updates.prefix = String(updates.prefix).trim().toUpperCase();
        }
        if (updates.annualFee !== undefined) {
            updates.annualFee = Number(updates.annualFee);
        }
        if (updates.tier !== undefined) {
            updates.tier = Number(updates.tier);
        }
        if (updates.requiresConsecutiveYears !== undefined) {
            updates.requiresConsecutiveYears = Number(updates.requiresConsecutiveYears);
        }

        const category = await MemberCategory.findByIdAndUpdate(
            req.params.categoryId,
            updates,
            { new: true, runValidators: true }
        );
        if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });
        res.json({ success: true, message: 'Member category updated.', data: category });
    } catch (error) { next(error); }
};

exports.deleteCategory = async (req, res, next) => {
    try {
        const assigned = await Member.countDocuments({ category: req.params.categoryId });
        if (assigned) return res.status(409).json({ success: false, message: 'This category is assigned to members. Deactivate it instead.' });
        const category = await MemberCategory.findByIdAndDelete(req.params.categoryId);
        if (!category) return res.status(404).json({ success: false, message: 'Category not found.' });
        res.json({ success: true, message: 'Member category deleted.' });
    } catch (error) { next(error); }
};

exports.assignMemberCategory = async (req, res, next) => {
    try {
        const categoryId = req.body.categoryId || null;
        let newCategory = null;
        if (categoryId) {
            newCategory = await MemberCategory.findOne({ _id: categoryId, isActive: true }).lean();
            if (!newCategory) {
                return res.status(400).json({ success: false, message: 'Select an active member category.' });
            }
        }

        const member = await Member.findById(req.params.memberId);
        if (!member) return res.status(404).json({ success: false, message: 'Member not found.' });

        if (newCategory && newCategory.requiresConsecutiveYears > 0) {
            const payments = await Payment.find({ memberId: member._id }).lean();
            const summary = summarizeMemberPayments(member, payments);
            if (summary.consecutivePaidYears < newCategory.requiresConsecutiveYears) {
                return res.status(400).json({
                    success: false,
                    message: `${newCategory.name} requires ${newCategory.requiresConsecutiveYears} continuous years of completed annual payments without gaps. This member currently has ${summary.consecutivePaidYears} consecutive paid year(s)${summary.streakBroken ? ' (continuity was broken by an unpaid gap)' : ''}.`
                });
            }
        }

        const { oldMembershipId, idUpdated } = await applyCategoryAndMembershipIdUpdate(member, newCategory);

        await member.save();
        await member.populate('category', 'name description prefix annualFee tier requiresConsecutiveYears isActive');

        let message = 'Member category assigned.';
        if (idUpdated && newCategory) {
            message = `Category updated to "${newCategory.name}". Membership ID updated from ${oldMembershipId} to ${member.membershipId}.`;

            await Notification.create({
                recipientId: member._id,
                recipientType: 'member',
                type: 'category_changed',
                title: 'Membership Category Updated',
                message: `Your membership category has been updated to "${newCategory.name}". Your new Membership ID is ${member.membershipId}.`,
                metadata: { oldMembershipId, newMembershipId: member.membershipId, categoryId: newCategory._id }
            });
        }

        res.json({ success: true, message, data: member });
    } catch (error) { next(error); }
};

// Category upgrade request workflows (Requirement #8 & #9)
exports.getMyUpgradeOptionsAndRequests = async (req, res, next) => {
    try {
        if (req.userType !== 'member') {
            return res.status(403).json({ success: false, message: 'Only members can access category upgrades.' });
        }

        const member = await Member.findById(req.user._id).populate(
            'category',
            'name prefix description annualFee tier requiresConsecutiveYears isActive'
        );
        if (!member) {
            return res.status(404).json({ success: false, message: 'Member not found.' });
        }

        const [categories, payments, requests] = await Promise.all([
            MemberCategory.find({ isActive: true }).sort({ tier: 1, name: 1 }).lean(),
            Payment.find({ memberId: member._id }).lean(),
            CategoryUpgradeRequest.find({ memberId: member._id })
                .populate('currentCategory', 'name prefix tier')
                .populate('requestedCategory', 'name prefix tier annualFee requiresConsecutiveYears')
                .sort({ createdAt: -1 })
                .lean()
        ]);

        const paymentSummary = summarizeMemberPayments(member, payments);
        const currentTier = member.category?.tier ?? 1;
        const currentIsStudent = isStudentCategory(member.category);

        const eligibleCategories = categories
            .filter((cat) => {
                if (member.category && String(cat._id) === String(member.category._id)) {
                    return false;
                }
                if (currentIsStudent) {
                    return !isStudentCategory(cat);
                }
                return (cat.tier || 1) > currentTier;
            })
            .map((cat) => {
                const requiredYears = cat.requiresConsecutiveYears || 0;
                const meetsPaymentContinuity = paymentSummary.consecutivePaidYears >= requiredYears;
                return {
                    ...cat,
                    meetsPaymentContinuity,
                    eligibilityMessage: meetsPaymentContinuity
                        ? 'Eligible to apply'
                        : `Requires ${requiredYears} continuous paid years without gaps (currently ${paymentSummary.consecutivePaidYears}).`
                };
            });

        res.json({
            success: true,
            data: {
                currentCategory: member.category || null,
                isStudentMember: currentIsStudent,
                consecutivePaidYears: paymentSummary.consecutivePaidYears,
                hasPriorArrears: paymentSummary.hasPriorArrears,
                eligibleCategories,
                requests: requests.map((reqItem) => ({
                    ...reqItem,
                    supportingDocuments: (reqItem.supportingDocuments || []).map((doc) => ({
                        ...doc,
                        path: normalizeStoredPath(doc.path)
                    }))
                }))
            }
        });
    } catch (error) {
        next(error);
    }
};

exports.submitCategoryUpgradeRequest = async (req, res, next) => {
    try {
        if (req.userType !== 'member') {
            return res.status(403).json({ success: false, message: 'Only members can request category upgrades.' });
        }

        const member = await Member.findById(req.user._id).populate(
            'category',
            'name prefix tier requiresConsecutiveYears'
        );
        if (!member) {
            return res.status(404).json({ success: false, message: 'Member not found.' });
        }

        if (!['active', 'approved'].includes(member.status)) {
            return res.status(400).json({
                success: false,
                message: 'Only active members can request a category upgrade.'
            });
        }

        const { requestedCategoryId, reason = '', qualificationsSummary = '' } = req.body;
        if (!requestedCategoryId) {
            return res.status(400).json({ success: false, message: 'Please select a target membership category.' });
        }

        const existingPending = await CategoryUpgradeRequest.findOne({
            memberId: member._id,
            status: 'pending'
        });
        if (existingPending) {
            return res.status(409).json({
                success: false,
                message: 'You already have a pending category upgrade request awaiting admin review.'
            });
        }

        const targetCategory = await MemberCategory.findOne({
            _id: requestedCategoryId,
            isActive: true
        }).lean();
        if (!targetCategory) {
            return res.status(404).json({ success: false, message: 'Target category not found or inactive.' });
        }

        if (member.category && String(member.category._id) === String(targetCategory._id)) {
            return res.status(400).json({ success: false, message: 'You are already in this membership category.' });
        }

        const currentTier = member.category?.tier ?? 1;
        if (!isStudentCategory(member.category) && (targetCategory.tier || 1) <= currentTier) {
            return res.status(400).json({
                success: false,
                message: 'You can only request an upgrade to a higher membership category.'
            });
        }

        const payments = await Payment.find({ memberId: member._id }).lean();
        const paymentSummary = summarizeMemberPayments(member, payments);

        if (paymentSummary.hasPriorArrears) {
            return res.status(400).json({
                success: false,
                message: `Please settle your unpaid prior-year dues (${paymentSummary.priorUnpaidYears.join(', ')}) before requesting a category upgrade.`
            });
        }

        if (targetCategory.requiresConsecutiveYears > 0 && paymentSummary.consecutivePaidYears < targetCategory.requiresConsecutiveYears) {
            return res.status(400).json({
                success: false,
                message: `${targetCategory.name} requires ${targetCategory.requiresConsecutiveYears} continuous years of completed payments without breaking (you currently have ${paymentSummary.consecutivePaidYears}).`
            });
        }

        const supportingDocuments = req.files?.length
            ? await Promise.all(req.files.map((file) => createStoredFileRecord(file)))
            : [];

        const upgradeRequest = await CategoryUpgradeRequest.create({
            memberId: member._id,
            currentCategory: member.category?._id || null,
            requestedCategory: targetCategory._id,
            reason: String(reason).trim(),
            qualificationsSummary: String(qualificationsSummary).trim(),
            supportingDocuments
        });

        await Notification.create({
            recipientType: 'admin',
            type: 'category_upgrade_requested',
            title: 'Membership Category Upgrade Request',
            message: `${member.personalDetails.nameWithInitials} (${member.membershipId || 'Member'}) requested promotion from ${member.category?.name || 'Current Category'} to ${targetCategory.name}.`,
            metadata: {
                memberId: member._id,
                upgradeRequestId: upgradeRequest._id,
                requestedCategoryId: targetCategory._id
            }
        });

        res.status(201).json({
            success: true,
            message: `Category upgrade request to ${targetCategory.name} submitted for admin review.`,
            data: upgradeRequest
        });
    } catch (error) {
        next(error);
    }
};

exports.getCategoryUpgradeRequests = async (req, res, next) => {
    try {
        const query = req.query.status ? { status: req.query.status } : {};
        const requests = await CategoryUpgradeRequest.find(query)
            .populate('memberId', 'membershipId personalDetails status category createdAt')
            .populate('currentCategory', 'name prefix tier')
            .populate('requestedCategory', 'name prefix tier annualFee requiresConsecutiveYears')
            .populate('reviewedBy', 'username email')
            .sort({ createdAt: -1 })
            .lean();

        const memberIds = requests.map((r) => r.memberId?._id).filter(Boolean);
        const payments = await Payment.find({ memberId: { $in: memberIds } }).lean();
        const paymentsByMember = new Map();
        for (const p of payments) {
            const key = String(p.memberId);
            if (!paymentsByMember.has(key)) paymentsByMember.set(key, []);
            paymentsByMember.get(key).push(p);
        }

        const enriched = requests.map((reqItem) => {
            const member = reqItem.memberId;
            const summary = member
                ? summarizeMemberPayments(member, paymentsByMember.get(String(member._id)) || [])
                : null;
            return {
                ...reqItem,
                supportingDocuments: (reqItem.supportingDocuments || []).map((doc) => ({
                    ...doc,
                    path: normalizeStoredPath(doc.path)
                })),
                paymentSummary: summary
            };
        });

        res.json({ success: true, data: enriched });
    } catch (error) {
        next(error);
    }
};

exports.reviewCategoryUpgradeRequest = async (req, res, next) => {
    try {
        const request = await CategoryUpgradeRequest.findById(req.params.requestId);
        if (!request) {
            return res.status(404).json({ success: false, message: 'Category upgrade request not found.' });
        }
        if (request.status !== 'pending') {
            return res.status(400).json({ success: false, message: 'This upgrade request has already been reviewed.' });
        }

        const decision = req.body.decision;
        if (!['approved', 'rejected'].includes(decision)) {
            return res.status(400).json({ success: false, message: 'Decision must be approved or rejected.' });
        }

        const notes = String(req.body.notes || '').trim();
        const [member, targetCategory] = await Promise.all([
            Member.findById(request.memberId),
            MemberCategory.findById(request.requestedCategory).lean()
        ]);

        if (!member) {
            return res.status(404).json({ success: false, message: 'Member not found.' });
        }
        if (!targetCategory) {
            return res.status(404).json({ success: false, message: 'Target category no longer exists.' });
        }

        if (decision === 'approved') {
            if (targetCategory.requiresConsecutiveYears > 0) {
                const payments = await Payment.find({ memberId: member._id }).lean();
                const summary = summarizeMemberPayments(member, payments);
                if (summary.consecutivePaidYears < targetCategory.requiresConsecutiveYears) {
                    return res.status(400).json({
                        success: false,
                        message: `Cannot promote to ${targetCategory.name}: requires ${targetCategory.requiresConsecutiveYears} continuous paid years (member currently has ${summary.consecutivePaidYears}).`
                    });
                }
            }

            await applyCategoryAndMembershipIdUpdate(member, targetCategory);
            await member.save();
        }

        request.status = decision;
        request.reviewedBy = req.user._id;
        request.reviewedAt = new Date();
        request.reviewNotes = notes;
        await request.save();

        await Notification.create({
            recipientId: member._id,
            recipientType: 'member',
            type: decision === 'approved' ? 'category_upgrade_approved' : 'category_upgrade_rejected',
            title: decision === 'approved'
                ? `Promoted to ${targetCategory.name}`
                : `Category Upgrade Request Declined`,
            message: decision === 'approved'
                ? `Congratulations! Your category upgrade request to ${targetCategory.name} has been approved.${member.membershipId ? ` Your Membership ID is ${member.membershipId}.` : ''}${notes ? ` Remarks: ${notes}` : ''}`
                : `Your category upgrade request to ${targetCategory.name} was declined.${notes ? ` Reason: ${notes}` : ''}`,
            metadata: {
                upgradeRequestId: request._id,
                requestedCategory: targetCategory._id,
                newMembershipId: member.membershipId,
                notes
            }
        });

        if (isDeliverableEmail(member.personalDetails?.personalEmail)) {
            sendCategoryUpgradeDecisionEmail(member.personalDetails.personalEmail, {
                memberName: member.personalDetails.nameWithInitials || member.personalDetails.fullName,
                decision,
                requestedCategoryName: targetCategory.name,
                newMembershipId: member.membershipId,
                notes
            }).catch((err) => console.error('Error sending category upgrade email:', err));
        }

        res.json({
            success: true,
            message: decision === 'approved'
                ? `Member promoted to ${targetCategory.name}.`
                : 'Category upgrade request declined.',
            data: request
        });
    } catch (error) {
        next(error);
    }
};

exports.getStandardAdmins = async (req, res, next) => {
    try {
        const admins = await Admin.find({ role: { $ne: 'super_admin' } }).select('username email role isActive lastLogin createdAt').sort({ createdAt: -1 });
        res.json({ success: true, data: admins });
    } catch (error) { next(error); }
};

exports.createStandardAdmin = async (req, res, next) => {
    try {
        const admin = await Admin.create({
            username: req.body.username,
            email: String(req.body.email).toLowerCase(),
            password: req.body.password,
            role: 'admin',
            isActive: true
        });
        res.status(201).json({
            success: true,
            message: 'Administrator account created.',
            data: { _id: admin._id, username: admin.username, email: admin.email, isActive: admin.isActive, createdAt: admin.createdAt }
        });
    } catch (error) { next(error); }
};
