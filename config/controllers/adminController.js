const crypto = require('crypto');
const Member = require('../models/Member');
const MemberCategory = require('../models/MemberCategory');
const Notification = require('../models/Notification');
const Payment = require('../models/Payment');
const generateMembershipId = require('../utils/generateMembershipId');
const { sendApprovalEmail, sendRejectionEmail, sendAccountActivationEmail } = require('../utils/emailService');
const { serializeMember } = require('../utils/serializeMember');
const { buildRenewalOverview, summarizeMemberPayments, evaluateMemberStanding } = require('../utils/paymentTracking');
const { generateCardShareToken, ensureMemberCardShareToken } = require('../utils/cardToken');

const RESET_TOKEN_EXPIRES_MS = 24 * 60 * 60 * 1000;

function hashResetToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex');
}

function buildActivationUrl(token) {
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    return `${frontendUrl}/activate/${token}`;
}

function createActivationToken(member) {
    const token = crypto.randomBytes(32).toString('hex');
    member.passwordResetToken = hashResetToken(token);
    member.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_EXPIRES_MS);
    return token;
}

function isDeliverableMemberEmail(member) {
    const email = member?.personalDetails?.personalEmail;
    return Boolean(email && !email.endsWith('@iepsl.local'));
}

// @desc    Get all pending registrations
// @route   GET /api/admin/pending-registrations
// @access  Private (Admin)
exports.getPendingRegistrations = async (req, res, next) => {
    try {
        const { page = 1, limit = 10, search = '' } = req.query;

        const query = {
            status: 'pending',
            submittedAt: { $exists: true }
        };

        if (search) {
            query.$or = [
                { 'personalDetails.fullName': { $regex: search, $options: 'i' } },
                { 'personalDetails.nameWithInitials': { $regex: search, $options: 'i' } },
                { 'personalDetails.nicNumber': { $regex: search, $options: 'i' } },
                { 'personalDetails.personalEmail': { $regex: search, $options: 'i' } }
            ];
        }

        const total = await Member.countDocuments(query);
        const members = await Member.find(query)
            .populate('category', 'name description prefix annualFee tier requiresConsecutiveYears isActive')
            .sort({ submittedAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .select('personalDetails officeDetails submittedAt registrationProgress');

        res.status(200).json({
            success: true,
            data: {
                members,
                pagination: {
                    total,
                    page: parseInt(page),
                    pages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get all members
// @route   GET /api/admin/members
// @access  Private (Admin)
exports.getAllMembers = async (req, res, next) => {
    try {
        const { page = 1, limit = 10, search = '', status = '' } = req.query;

        const query = {};

        if (status) {
            query.status = status;
        }

        if (search) {
            query.$or = [
                { 'personalDetails.fullName': { $regex: search, $options: 'i' } },
                { 'personalDetails.nameWithInitials': { $regex: search, $options: 'i' } },
                { 'personalDetails.nicNumber': { $regex: search, $options: 'i' } },
                { membershipId: { $regex: search, $options: 'i' } }
            ];
        }

        const total = await Member.countDocuments(query);
        const members = await Member.find(query)
            .sort({ createdAt: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit)
            .select('personalDetails membershipId status category createdAt registrationProgress paymentObligation cardShareToken reviewedAt')
            .populate('category', 'name description prefix annualFee tier requiresConsecutiveYears isActive');

        res.status(200).json({
            success: true,
            data: {
                members,
                pagination: {
                    total,
                    page: parseInt(page),
                    pages: Math.ceil(total / limit)
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get member details
// @route   GET /api/admin/member/:id
// @access  Private (Admin)
exports.getMemberDetails = async (req, res, next) => {
    try {
        const member = await Member.findById(req.params.id).populate(
            'category',
            'name description prefix annualFee tier requiresConsecutiveYears isActive'
        );

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        await ensureMemberCardShareToken(member);
        const payments = await Payment.find({ memberId: member._id }).lean();
        const serialized = serializeMember(member);
        const paymentSummary = summarizeMemberPayments(serialized, payments);
        const standing = evaluateMemberStanding(serialized, paymentSummary);

        res.status(200).json({
            success: true,
            data: {
                member: {
                    ...serialized,
                    paymentSummary,
                    standing
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Send one member an account activation link
// @route   POST /api/admin/member/:id/send-activation
// @access  Private (Admin - admin, super_admin)
exports.sendMemberActivation = async (req, res, next) => {
    try {
        const member = await Member.findById(req.params.id).populate('category', 'name description isActive');

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        if (!isDeliverableMemberEmail(member)) {
            return res.status(400).json({
                success: false,
                message: 'This member does not have a deliverable email address. Update their email before sending activation.'
            });
        }

        const token = createActivationToken(member);
        await member.save();

        const activationUrl = buildActivationUrl(token);
        let emailSent = false;
        let emailError = '';

        try {
            await sendAccountActivationEmail(
                member.personalDetails.personalEmail,
                member.personalDetails.nameWithInitials || member.personalDetails.fullName,
                activationUrl
            );
            emailSent = true;
        } catch (error) {
            emailError = error.message;
            console.error('Error sending activation email:', error);
        }

        await Notification.create({
            recipientId: member._id,
            recipientType: 'member',
            type: 'account_activation',
            title: 'Account Activation Link Created',
            message: 'An IEPSL account activation link was created for your member account.',
            metadata: {
                emailSent,
                expiresAt: member.passwordResetExpires
            }
        });

        res.status(200).json({
            success: true,
            message: emailSent
                ? 'Activation email sent successfully.'
                : 'Activation link created, but email delivery failed. Check email settings before deployment.',
            data: {
                memberId: member._id,
                email: member.personalDetails.personalEmail,
                emailSent,
                emailError,
                activationUrl,
                expiresAt: member.passwordResetExpires
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Send activation links to imported members with real emails
// @route   POST /api/admin/members/send-activation-links
// @access  Private (Admin - admin, super_admin)
exports.sendImportedMemberActivations = async (req, res, next) => {
    try {
        const limit = Math.min(Number(req.body.limit) || 500, 500);
        const members = await Member.find({
            legacyImport: { $exists: true },
            'personalDetails.personalEmail': { $not: /@iepsl\.local$/i }
        }).limit(limit);

        const results = [];

        for (const member of members) {
            const token = createActivationToken(member);
            await member.save();

            const activationUrl = buildActivationUrl(token);
            let emailSent = false;
            let emailError = '';

            try {
                await sendAccountActivationEmail(
                    member.personalDetails.personalEmail,
                    member.personalDetails.nameWithInitials || member.personalDetails.fullName,
                    activationUrl
                );
                emailSent = true;
            } catch (error) {
                emailError = error.message;
                console.error(`Error sending activation email to ${member.personalDetails.personalEmail}:`, error);
            }

            results.push({
                memberId: member._id,
                membershipId: member.membershipId,
                email: member.personalDetails.personalEmail,
                emailSent,
                emailError,
                activationUrl,
                expiresAt: member.passwordResetExpires
            });
        }

        res.status(200).json({
            success: true,
            message: `Activation links created for ${results.length} imported members.`,
            data: {
                total: results.length,
                sent: results.filter((item) => item.emailSent).length,
                failed: results.filter((item) => !item.emailSent).length,
                skippedFallbackEmails: await Member.countDocuments({
                    legacyImport: { $exists: true },
                    'personalDetails.personalEmail': /@iepsl\.local$/i
                }),
                results
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Approve member registration
// @route   PUT /api/admin/member/:id/approve
// @access  Private (Admin - admin, super_admin)
exports.approveMember = async (req, res, next) => {
    try {
        const member = await Member.findById(req.params.id);

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        if (member.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `Cannot approve member with status: ${member.status}`
            });
        }

        const targetCategoryId = req.body.category || req.body.categoryId || member.category;
        let targetCategory = null;

        if (targetCategoryId) {
            targetCategory = await MemberCategory.findById(targetCategoryId).lean();
            if (targetCategory) {
                if (targetCategory.requiresConsecutiveYears > 0) {
                    const payments = await Payment.find({ memberId: member._id }).lean();
                    const summary = summarizeMemberPayments(member, payments);
                    if (summary.consecutivePaidYears < targetCategory.requiresConsecutiveYears) {
                        return res.status(400).json({
                            success: false,
                            message: `${targetCategory.name} requires ${targetCategory.requiresConsecutiveYears} continuous years of completed annual payments without gaps (currently ${summary.consecutivePaidYears}).`
                        });
                    }
                }
                member.category = targetCategory._id;
            }
        }

        if (!member.category) {
            const defaultCategory = await MemberCategory.findOne({ prefix: 'M', isActive: true }).lean();
            if (defaultCategory) {
                member.category = defaultCategory._id;
                targetCategory = defaultCategory;
            }
        }

        const membershipId = await generateMembershipId(targetCategory || member.category || req.body.prefix);

        member.status = 'active';
        member.membershipId = membershipId;
        if (!member.cardShareToken) {
            member.cardShareToken = generateCardShareToken();
        }
        member.reviewedBy = req.user._id;
        member.reviewedAt = new Date();
        member.reviewNotes = req.body.notes || '';

        await member.save();
        await member.populate('category', 'name description prefix annualFee tier requiresConsecutiveYears isActive');

        if (isDeliverableMemberEmail(member)) {
            sendApprovalEmail(
                member.personalDetails.personalEmail,
                member.personalDetails.nameWithInitials,
                membershipId
            ).catch(err => console.error('Error sending approval email:', err));
        }

        await Notification.create({
            recipientId: member._id,
            recipientType: 'member',
            type: 'application_approved',
            title: 'Application Approved!',
            message: `Congratulations! Your membership application has been approved. Your membership ID is ${membershipId}.`,
            metadata: { membershipId }
        });

        res.status(200).json({
            success: true,
            message: 'Member approved successfully',
            data: {
                member: {
                    id: member._id,
                    membershipId: member.membershipId,
                    status: member.status,
                    cardShareToken: member.cardShareToken
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Reject member registration
// @route   PUT /api/admin/member/:id/reject
// @access  Private (Admin - admin, super_admin)
exports.rejectMember = async (req, res, next) => {
    try {
        const trimmedReason = String(req.body.reason || '').trim();
        if (!trimmedReason) {
            return res.status(400).json({
                success: false,
                message: 'Rejection reason is required'
            });
        }

        const member = await Member.findById(req.params.id);

        if (!member) {
            return res.status(404).json({
                success: false,
                message: 'Member not found'
            });
        }

        if (member.status !== 'pending') {
            return res.status(400).json({
                success: false,
                message: `Cannot reject member with status: ${member.status}`
            });
        }

        member.status = 'rejected';
        member.reviewedBy = req.user._id;
        member.reviewedAt = new Date();
        member.reviewNotes = trimmedReason;

        await member.save();

        let emailSent = false;
        let emailError = '';
        if (isDeliverableMemberEmail(member)) {
            try {
                await sendRejectionEmail(
                    member.personalDetails.personalEmail,
                    member.personalDetails.nameWithInitials,
                    trimmedReason
                );
                emailSent = true;
            } catch (err) {
                emailError = err.message;
                console.error('Error sending rejection email:', err);
            }
        }

        await Notification.create({
            recipientId: member._id,
            recipientType: 'member',
            type: 'application_rejected',
            title: 'Membership Application Rejected',
            message: `Your membership application was not approved. Reason: ${trimmedReason}`,
            metadata: { reason: trimmedReason, emailSent }
        });

        res.status(200).json({
            success: true,
            message: emailSent
                ? 'Member rejected and notified via email and dashboard.'
                : 'Member rejected and notified on dashboard (email delivery skipped or failed).',
            data: {
                member: {
                    id: member._id,
                    status: member.status,
                    reviewNotes: member.reviewNotes
                },
                emailSent,
                emailError
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get dashboard statistics
// @route   GET /api/admin/statistics
// @access  Private (Admin)
exports.getStatistics = async (req, res, next) => {
    try {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const [
            totalMembers,
            pendingApplications,
            activeMembers,
            rejectedApplications,
            payments,
            renewalOverview,
            recentRegistrations,
            membersByDistrict,
            monthlyRegistrations
        ] = await Promise.all([
            Member.countDocuments({ status: { $in: ['approved', 'active'] } }),
            Member.countDocuments({ status: 'pending', submittedAt: { $exists: true } }),
            Member.countDocuments({ status: 'active' }),
            Member.countDocuments({ status: 'rejected' }),
            Payment.find().lean(),
            buildRenewalOverview(),
            Member.countDocuments({ createdAt: { $gte: thirtyDaysAgo } }),
            Member.aggregate([
                {
                    $group: {
                        _id: '$personalDetails.district',
                        count: { $sum: 1 }
                    }
                },
                { $project: { _id: 0, district: '$_id', count: 1 } },
                { $sort: { count: -1, district: 1 } }
            ]),
            Member.aggregate([
                {
                    $match: {
                        createdAt: { $gte: thirtyDaysAgo }
                    }
                },
                {
                    $group: {
                        _id: { $dateToString: { format: '%b', date: '$createdAt' } },
                        count: { $sum: 1 }
                    }
                },
                { $project: { _id: 0, month: '$_id', count: 1 } }
            ])
        ]);

        const totalPaymentReceived = payments
            .filter((payment) => payment.paymentStatus === 'completed')
            .reduce((sum, payment) => sum + (payment.amount || 0), 0);

        res.status(200).json({
            success: true,
            data: {
                totalMembers,
                pendingApplications,
                activeMembers,
                rejectedApplications,
                recentRegistrations,
                membersByDistrict,
                monthlyRegistrations,
                pendingPaymentVerifications: payments.filter((payment) => payment.paymentStatus === 'pending').length,
                renewalDueCount: renewalOverview.dueMembers.length,
                totalPaymentReceived
            }
        });
    } catch (error) {
        next(error);
    }
};
