const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const Payment = require('../models/Payment');
const Member = require('../models/Member');
const Notification = require('../models/Notification');
const PaymentGatewayService = require('../utils/paymentGatewayService');
const {
    sendEventRegistrationEmail,
    sendEventCertificateEmail,
    sendEventPaymentReceiptEmail,
    sendEventJoinRequestDecisionEmail
} = require('../utils/emailService');
const { createStoredFileRecord, normalizeStoredPath } = require('../utils/fileStorage');
const { summarizeMemberPayments, evaluateMemberStanding } = require('../utils/paymentTracking');

function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w-]+/g, '')
        .replace(/--+/g, '-');
}

function isDeliverableEmail(email) {
    return Boolean(email && !String(email).toLowerCase().endsWith('@iepsl.local'));
}

function parseJsonField(value, fallback) {
    if (value === undefined || value === null) return fallback;
    if (typeof value !== 'string') return value;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function serializeEvent(event, { isAdmin = false, currentMemberId = null } = {}) {
    if (!event) return event;
    const plain = typeof event.toObject === 'function' ? event.toObject() : { ...event };

    if (plain.coverImage) {
        plain.coverImage = normalizeStoredPath(plain.coverImage);
    }
    if (plain.coverImageDetails?.path) {
        plain.coverImageDetails = {
            ...plain.coverImageDetails,
            path: normalizeStoredPath(plain.coverImageDetails.path)
        };
    }

    plain.images = Array.isArray(plain.images)
        ? plain.images.map(normalizeStoredPath).filter(Boolean)
        : [];

    if (Array.isArray(plain.imageDetails)) {
        plain.imageDetails = plain.imageDetails.map((img) => ({
            ...img,
            path: normalizeStoredPath(img.path)
        }));
    }

    // Ensure coverImage falls back to first gallery image for display convenience
    if (!plain.coverImage && plain.images.length > 0) {
        plain.coverImage = plain.images[0];
    }

    const allowedList = Array.isArray(plain.allowedMembers) ? plain.allowedMembers : [];
    plain.allowedMembersCount = allowedList.length;

    if (currentMemberId) {
        plain.isAllowedForCurrentUser = plain.audienceType !== 'selected_members' ||
            allowedList.some((m) => String(m?._id || m) === String(currentMemberId));
    }

    if (!isAdmin) {
        delete plain.allowedMembers;
    }

    return plain;
}

async function resolveMemberContext(req, { email = '', membershipId = '' } = {}) {
    let member = null;

    if (req.user && req.userType === 'member') {
        member = await Member.findById(req.user._id).populate('category', 'name prefix annualFee');
    } else {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanMembershipId = String(membershipId || '').trim();
        const orClauses = [];
        if (cleanEmail) orClauses.push({ 'personalDetails.personalEmail': cleanEmail });
        if (cleanMembershipId) orClauses.push({ membershipId: new RegExp(`^${cleanMembershipId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') });
        if (orClauses.length > 0) {
            member = await Member.findOne({ $or: orClauses }).populate('category', 'name prefix annualFee');
        }
    }

    if (!member) {
        return { member: null, summary: null, standing: null };
    }

    const payments = await Payment.find({ memberId: member._id }).lean();
    const summary = summarizeMemberPayments(member, payments);
    const standing = evaluateMemberStanding(member, summary);

    return { member, summary, standing };
}

function evaluateEventAccess(event, memberContext) {
    const audienceType = event.audienceType || 'public';
    const { member, standing } = memberContext;

    if (audienceType === 'selected_members') {
        const isSelected = member && Array.isArray(event.allowedMembers) &&
            event.allowedMembers.some((id) => String(id?._id || id) === String(member._id));

        if (!isSelected) {
            return {
                mode: 'restricted',
                canJoinNormally: false,
                canRequestJoin: false,
                restricted: true,
                isMember: Boolean(member),
                isActiveMember: Boolean(standing?.isActive),
                effectiveStatus: standing?.effectiveStatus || (member ? member.status : 'guest'),
                reason: 'This event is restricted to participants selected by IEPSL administration.'
            };
        }

        if (!standing?.isActive) {
            return {
                mode: 'non_active_request',
                canJoinNormally: false,
                canRequestJoin: true,
                restricted: false,
                isMember: true,
                isActiveMember: false,
                effectiveStatus: standing?.effectiveStatus || member.status,
                reason: standing?.reason || 'Your membership is currently not active. Please submit the join request form for admin approval.'
            };
        }

        return {
            mode: 'normal',
            canJoinNormally: true,
            canRequestJoin: false,
            restricted: false,
            isMember: true,
            isActiveMember: true,
            effectiveStatus: 'active',
            reason: 'You are invited and eligible to register.'
        };
    }

    if (audienceType === 'all_members') {
        if (!member) {
            return {
                mode: 'non_active_request',
                canJoinNormally: false,
                canRequestJoin: true,
                restricted: false,
                isMember: false,
                isActiveMember: false,
                effectiveStatus: 'non_member',
                reason: 'This event is for IEPSL members. Non-active members or unregistered applicants may submit the separate join request form for admin review.'
            };
        }

        if (!standing?.isActive) {
            return {
                mode: 'non_active_request',
                canJoinNormally: false,
                canRequestJoin: true,
                restricted: false,
                isMember: true,
                isActiveMember: false,
                effectiveStatus: standing.effectiveStatus,
                reason: standing.reason
            };
        }

        return {
            mode: 'normal',
            canJoinNormally: true,
            canRequestJoin: false,
            restricted: false,
            isMember: true,
            isActiveMember: true,
            effectiveStatus: 'active',
            reason: 'Active member eligible to register.'
        };
    }

    // audienceType === 'public'
    if (member && !standing?.isActive) {
        return {
            mode: 'non_active_request',
            canJoinNormally: false,
            canRequestJoin: true,
            restricted: false,
            isMember: true,
            isActiveMember: false,
            effectiveStatus: standing.effectiveStatus,
            reason: standing.reason
        };
    }

    return {
        mode: 'normal',
        canJoinNormally: true,
        canRequestJoin: true,
        restricted: false,
        isMember: Boolean(member),
        isActiveMember: Boolean(standing?.isActive),
        effectiveStatus: standing?.effectiveStatus || 'guest',
        reason: member ? 'Active member eligible to register.' : 'Open registration.'
    };
}

// @desc    Get all events
// @route   GET /api/events
// @access  Public / Optional Auth
exports.getEvents = async (req, res, next) => {
    try {
        const { eventType, status, search, limit = 50, page = 1 } = req.query;
        const query = {};
        const isAdmin = req.userType === 'admin';
        const currentMemberId = req.userType === 'member' ? req.user?._id : null;

        if (!isAdmin) {
            query.status = 'published';
        } else if (status) {
            query.status = status;
        }

        if (eventType && eventType !== 'all') {
            query.eventType = eventType;
        }

        if (search) {
            query['$or'] = [
                { title: { '$regex': search, '$options': 'i' } },
                { description: { '$regex': search, '$options': 'i' } },
                { category: { '$regex': search, '$options': 'i' } }
            ];
        }

        const skip = (Number(page) - 1) * Number(limit);
        let eventsQuery = Event.find(query)
            .sort({ startDate: 1 })
            .skip(skip)
            .limit(Number(limit));

        if (isAdmin) {
            eventsQuery = eventsQuery.populate('allowedMembers', 'membershipId personalDetails.nameWithInitials personalDetails.fullName personalDetails.personalEmail status');
        }

        const [events, total] = await Promise.all([
            eventsQuery.lean(),
            Event.countDocuments(query)
        ]);

        let pendingJoinRequestCounts = new Map();
        if (isAdmin && events.length > 0) {
            const counts = await EventRegistration.aggregate([
                {
                    $match: {
                        event: { $in: events.map((e) => e._id) },
                        registrationStatus: 'pending_admin_approval'
                    }
                },
                { $group: { _id: '$event', count: { $sum: 1 } } }
            ]);
            pendingJoinRequestCounts = new Map(counts.map((c) => [String(c._id), c.count]));
        }

        res.status(200).json({
            success: true,
            data: {
                events: events.map((evt) => {
                    const serialized = serializeEvent(evt, { isAdmin, currentMemberId });
                    if (isAdmin) {
                        serialized.pendingJoinRequestsCount = pendingJoinRequestCounts.get(String(evt._id)) || 0;
                    }
                    return serialized;
                }),
                pagination: {
                    total,
                    page: Number(page),
                    pages: Math.ceil(total / Number(limit))
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get single event
// @route   GET /api/events/:id
// @access  Public / Optional Auth
exports.getEventById = async (req, res, next) => {
    try {
        const identifier = req.params.id;
        const isObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);
        const isAdmin = req.userType === 'admin';
        const currentMemberId = req.userType === 'member' ? req.user?._id : null;

        let eventQuery = Event.findOne(
            isObjectId ? { _id: identifier } : { slug: identifier }
        );
        if (isAdmin) {
            eventQuery = eventQuery.populate('allowedMembers', 'membershipId personalDetails.nameWithInitials personalDetails.fullName personalDetails.personalEmail status');
        }

        const event = await eventQuery.lean();

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        res.status(200).json({
            success: true,
            data: serializeEvent(event, { isAdmin, currentMemberId })
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Check member/visitor eligibility for an event
// @route   GET / POST /api/events/:id/eligibility
// @access  Public / Optional Auth
exports.checkEventEligibility = async (req, res, next) => {
    try {
        const identifier = req.params.id;
        const isObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);
        const event = await Event.findOne(
            isObjectId ? { _id: identifier } : { slug: identifier }
        ).lean();

        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        const email = req.body?.email || req.query?.email || '';
        const membershipId = req.body?.membershipId || req.query?.membershipId || '';
        const memberContext = await resolveMemberContext(req, { email, membershipId });
        const eligibility = evaluateEventAccess(event, memberContext);

        let existingRegistration = null;
        const lookupEmail = memberContext.member?.personalDetails?.personalEmail || String(email || '').trim().toLowerCase();
        if (lookupEmail) {
            existingRegistration = await EventRegistration.findOne({
                event: event._id,
                'participant.email': lookupEmail,
                registrationStatus: { $nin: ['rejected', 'cancelled'] }
            }).select('registrationStatus requestType paymentStatus createdAt').lean();
        }

        res.status(200).json({
            success: true,
            data: {
                ...eligibility,
                audienceType: event.audienceType || 'public',
                existingRegistration
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create new event
// @route   POST /api/events
// @access  Private (Admin)
exports.createEvent = async (req, res, next) => {
    try {
        const data = { ...req.body };

        const coverFile = req.files?.coverImage?.[0] || req.file;
        if (coverFile) {
            const stored = await createStoredFileRecord(coverFile);
            data.coverImage = stored.path;
            data.coverImageDetails = stored;
        }

        if (req.files?.images?.length) {
            const storedGallery = await Promise.all(
                req.files.images.map((file) => createStoredFileRecord(file))
            );
            data.images = storedGallery.map((f) => f.path);
            data.imageDetails = storedGallery;
        }

        if (!data.slug && data.title) {
            data.slug = slugify(data.title) + '-' + Date.now().toString(36);
        }

        data.speakers = parseJsonField(data.speakers, []);
        data.collaborators = parseJsonField(data.collaborators, []);

        const audienceType = ['public', 'all_members', 'selected_members'].includes(data.audienceType)
            ? data.audienceType
            : 'public';
        data.audienceType = audienceType;

        if (audienceType === 'selected_members') {
            const parsedAllowed = parseJsonField(data.allowedMembers, []);
            data.allowedMembers = Array.isArray(parsedAllowed) ? parsedAllowed.filter(Boolean) : [];
        } else {
            data.allowedMembers = [];
        }

        if (data.isPaid === 'true' || data.isPaid === true) {
            data.isPaid = true;
            data.fee = Number(data.fee) || 0;
        } else {
            data.isPaid = false;
            data.fee = 0;
        }

        data.certificateAvailable = data.certificateAvailable === undefined
            ? true
            : String(data.certificateAvailable) === 'true' || data.certificateAvailable === true;

        data.createdBy = req.user._id;

        const event = await Event.create(data);

        res.status(201).json({
            success: true,
            message: 'Event created successfully',
            data: serializeEvent(event, { isAdmin: true })
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private (Admin)
exports.updateEvent = async (req, res, next) => {
    try {
        const existingEvent = await Event.findById(req.params.id);
        if (!existingEvent) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        const data = { ...req.body };

        const coverFile = req.files?.coverImage?.[0] || req.file;
        if (coverFile) {
            const stored = await createStoredFileRecord(coverFile);
            data.coverImage = stored.path;
            data.coverImageDetails = stored;
        } else if (data.removeCoverImage === 'true' || data.removeCoverImage === true) {
            data.coverImage = '';
            data.coverImageDetails = null;
        }

        // Preserve retained existing images and append newly uploaded images
        let retainedImages = existingEvent.images || [];
        let retainedDetails = existingEvent.imageDetails || [];
        if (data.existingImages !== undefined) {
            const parsedExisting = parseJsonField(data.existingImages, []);
            const retainedSet = new Set(Array.isArray(parsedExisting) ? parsedExisting.map(normalizeStoredPath) : []);
            retainedImages = (existingEvent.images || [])
                .map(normalizeStoredPath)
                .filter((p) => retainedSet.has(p));
            retainedDetails = (existingEvent.imageDetails || []).filter((d) =>
                retainedSet.has(normalizeStoredPath(d.path))
            );
        }

        if (req.files?.images?.length) {
            const uploadedGallery = await Promise.all(
                req.files.images.map((file) => createStoredFileRecord(file))
            );
            data.images = [...retainedImages, ...uploadedGallery.map((f) => f.path)];
            data.imageDetails = [...retainedDetails, ...uploadedGallery];
        } else if (data.existingImages !== undefined) {
            data.images = retainedImages;
            data.imageDetails = retainedDetails;
        }

        if (typeof data.speakers === 'string') {
            data.speakers = parseJsonField(data.speakers, existingEvent.speakers);
        }
        if (typeof data.collaborators === 'string') {
            data.collaborators = parseJsonField(data.collaborators, existingEvent.collaborators);
        }

        if (data.audienceType !== undefined) {
            data.audienceType = ['public', 'all_members', 'selected_members'].includes(data.audienceType)
                ? data.audienceType
                : 'public';
            if (data.audienceType === 'selected_members') {
                const parsedAllowed = parseJsonField(data.allowedMembers, []);
                data.allowedMembers = Array.isArray(parsedAllowed) ? parsedAllowed.filter(Boolean) : [];
            } else {
                data.allowedMembers = [];
            }
        }

        if (data.isPaid !== undefined) {
            data.isPaid = String(data.isPaid) === 'true' || data.isPaid === true;
            if (!data.isPaid) data.fee = 0;
        }

        if (data.certificateAvailable !== undefined) {
            data.certificateAvailable = String(data.certificateAvailable) === 'true' || data.certificateAvailable === true;
        }

        delete data.existingImages;
        delete data.removeCoverImage;

        const event = await Event.findByIdAndUpdate(req.params.id, data, {
            new: true,
            runValidators: true
        }).populate('allowedMembers', 'membershipId personalDetails.nameWithInitials personalDetails.fullName personalDetails.personalEmail status');

        res.status(200).json({
            success: true,
            message: 'Event updated successfully',
            data: serializeEvent(event, { isAdmin: true })
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private (Admin)
exports.deleteEvent = async (req, res, next) => {
    try {
        const event = await Event.findByIdAndDelete(req.params.id);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        await EventRegistration.deleteMany({ event: req.params.id });

        res.status(200).json({
            success: true,
            message: 'Event deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Register normally for an event (Active Members & Public Visitors for open events)
// @route   POST /api/events/:id/register
// @access  Public / Optional Auth
exports.registerForEvent = async (req, res, next) => {
    try {
        const eventId = req.params.id;
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        if (event.status !== 'published') {
            return res.status(400).json({
                success: false,
                message: 'Registrations are closed for this event.'
            });
        }

        if (event.registrationDeadline && new Date() > new Date(event.registrationDeadline)) {
            return res.status(400).json({
                success: false,
                message: 'Registration deadline has passed.'
            });
        }

        if (event.maxParticipants > 0 && event.registeredCount >= event.maxParticipants) {
            return res.status(400).json({
                success: false,
                message: 'This event has reached its maximum participant capacity.'
            });
        }

        const {
            fullName,
            email,
            phone,
            nicNumber,
            organization,
            designation,
            membershipId: bodyMembershipId,
            paymentMethod = 'none',
            cardDetails
        } = req.body;

        if (!fullName || !email || !phone) {
            return res.status(400).json({
                success: false,
                message: 'Name, email, and phone number are required.'
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const memberContext = await resolveMemberContext(req, {
            email: cleanEmail,
            membershipId: bodyMembershipId
        });
        const access = evaluateEventAccess(event, memberContext);

        if (access.restricted) {
            return res.status(403).json({
                success: false,
                message: access.reason,
                data: { mode: access.mode }
            });
        }

        if (!access.canJoinNormally) {
            return res.status(403).json({
                success: false,
                message: `${access.reason} Please submit the Non-Active Member Join Request form for admin approval.`,
                data: {
                    mode: 'non_active_request',
                    effectiveStatus: access.effectiveStatus
                }
            });
        }

        const existing = await EventRegistration.findOne({
            event: eventId,
            'participant.email': cleanEmail
        });

        if (existing) {
            if (!['rejected', 'cancelled'].includes(existing.registrationStatus)) {
                return res.status(409).json({
                    success: false,
                    message: 'You have already registered for this event with this email address.'
                });
            }
            await EventRegistration.deleteOne({ _id: existing._id });
        }

        const member = memberContext.member;
        const isMember = Boolean(member);
        const membershipId = member?.membershipId || '';

        const registrationData = {
            event: event._id,
            member: member ? member._id : null,
            participant: {
                fullName,
                email: cleanEmail,
                phone,
                nicNumber,
                organization: organization || '',
                designation: designation || '',
                isMember,
                membershipId
            },
            registrationStatus: 'confirmed',
            requestType: 'standard',
            paymentStatus: event.isPaid ? 'pending' : 'free',
            paymentMethod: event.isPaid ? paymentMethod : 'none',
            amountPaid: 0,
            attendance: 'registered'
        };

        let paymentRecord = null;

        if (event.isPaid) {
            if (paymentMethod === 'gateway') {
                const gatewayResult = await PaymentGatewayService.processPayment({
                    orderId: 'EVT-' + event._id + '-' + Date.now(),
                    amount: event.fee,
                    currency: event.currency || 'LKR',
                    cardDetails,
                    customer: { fullName, email: cleanEmail, phone }
                });

                paymentRecord = await Payment.create({
                    memberId: member ? member._id : null,
                    membershipId: membershipId || 'EVENT-GUEST',
                    eventId: event._id,
                    payerDetails: { fullName, email: cleanEmail, phone },
                    paymentType: event.eventType === 'paid_workshop' ? 'workshop' : 'event',
                    amount: event.fee,
                    currency: event.currency || 'LKR',
                    paymentMethod: 'gateway',
                    paymentStatus: 'completed',
                    transactionId: gatewayResult.transactionId,
                    receiptNumber: gatewayResult.receiptNumber,
                    paidAt: new Date(),
                    gatewayDetails: {
                        gateway: gatewayResult.gateway,
                        referenceId: gatewayResult.transactionId,
                        orderId: gatewayResult.orderId,
                        cardType: gatewayResult.cardDetails.cardType,
                        paymentGatewayResponse: gatewayResult
                    },
                    source: member ? 'member' : 'admin'
                });

                registrationData.payment = paymentRecord._id;
                registrationData.paymentStatus = 'paid';
                registrationData.amountPaid = event.fee;
                registrationData.registrationStatus = 'confirmed';

                if (isDeliverableEmail(cleanEmail)) {
                    sendEventPaymentReceiptEmail(cleanEmail, {
                        participantName: fullName,
                        eventTitle: event.title,
                        amount: event.fee,
                        transactionId: gatewayResult.transactionId,
                        receiptNumber: gatewayResult.receiptNumber
                    }).catch(err => console.error('Error sending receipt email:', err));
                }
            } else if (paymentMethod === 'bank_transfer') {
                let proofPath = '';
                let proofDetails = null;
                if (req.file) {
                    const stored = await createStoredFileRecord(req.file);
                    proofPath = stored.path;
                    proofDetails = stored;
                }

                paymentRecord = await Payment.create({
                    memberId: member ? member._id : null,
                    membershipId: membershipId || 'EVENT-GUEST',
                    eventId: event._id,
                    payerDetails: { fullName, email: cleanEmail, phone },
                    paymentType: event.eventType === 'paid_workshop' ? 'workshop' : 'event',
                    amount: event.fee,
                    currency: event.currency || 'LKR',
                    paymentMethod: 'bank_transfer',
                    paymentStatus: 'pending',
                    paymentProof: proofPath,
                    paymentProofDetails: proofDetails || undefined,
                    source: member ? 'member' : 'admin',
                    submittedByMember: Boolean(member)
                });

                registrationData.payment = paymentRecord._id;
                registrationData.paymentStatus = 'pending';
                registrationData.registrationStatus = 'pending_payment';
            }
        }

        const registration = await EventRegistration.create(registrationData);

        if (paymentRecord) {
            paymentRecord.eventRegistrationId = registration._id;
            await paymentRecord.save();
        }

        event.registeredCount = (event.registeredCount || 0) + 1;
        await event.save();

        if (isDeliverableEmail(cleanEmail)) {
            sendEventRegistrationEmail(cleanEmail, {
                participantName: fullName,
                eventTitle: event.title,
                eventType: event.eventType,
                startDate: event.startDate,
                venueOrLink: event.venueOrLink,
                isPaid: event.isPaid,
                fee: event.fee,
                registrationStatus: registration.registrationStatus
            }).catch(err => console.error('Error sending event registration email:', err));
        }

        res.status(201).json({
            success: true,
            message: event.isPaid && registration.paymentStatus === 'pending'
                ? 'Registration received. Please complete payment or await verification.'
                : 'Registration confirmed successfully!',
            data: {
                registrationId: registration._id,
                eventTitle: event.title,
                participant: registration.participant,
                registrationStatus: registration.registrationStatus,
                paymentStatus: registration.paymentStatus,
                receiptNumber: paymentRecord?.receiptNumber
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Separate event join request form for non-active members (handled by Admin)
// @route   POST /api/events/:id/request-join
// @access  Public / Optional Auth
exports.requestJoinEvent = async (req, res, next) => {
    try {
        const event = await Event.findById(req.params.id);
        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }
        if (event.status !== 'published') {
            return res.status(400).json({ success: false, message: 'Requests are closed for this event.' });
        }

        const {
            fullName,
            email,
            phone,
            nicNumber,
            organization,
            designation,
            membershipId: bodyMembershipId,
            reason,
            additionalNotes = ''
        } = req.body;

        if (!fullName || !email || !phone) {
            return res.status(400).json({
                success: false,
                message: 'Full name, email, and contact number are required.'
            });
        }
        if (!String(reason || '').trim()) {
            return res.status(400).json({
                success: false,
                message: 'Please provide a reason or note for the administrator.'
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const memberContext = await resolveMemberContext(req, {
            email: cleanEmail,
            membershipId: bodyMembershipId
        });
        const access = evaluateEventAccess(event, memberContext);

        if (access.restricted) {
            return res.status(403).json({
                success: false,
                message: access.reason
            });
        }

        const existing = await EventRegistration.findOne({
            event: event._id,
            'participant.email': cleanEmail
        });
        if (existing) {
            if (!['rejected', 'cancelled'].includes(existing.registrationStatus)) {
                return res.status(409).json({
                    success: false,
                    message: 'A registration or join request with this email already exists for this event.'
                });
            }
            await EventRegistration.deleteOne({ _id: existing._id });
        }

        const member = memberContext.member;
        const registration = await EventRegistration.create({
            event: event._id,
            member: member ? member._id : null,
            participant: {
                fullName: fullName.trim(),
                email: cleanEmail,
                phone: phone.trim(),
                nicNumber: nicNumber || '',
                organization: organization || '',
                designation: designation || '',
                isMember: Boolean(member),
                membershipId: member?.membershipId || bodyMembershipId || ''
            },
            registrationStatus: 'pending_admin_approval',
            requestType: 'non_active_request',
            paymentStatus: event.isPaid ? 'pending' : 'free',
            paymentMethod: 'none',
            amountPaid: 0,
            attendance: 'registered',
            joinRequestDetails: {
                reason: String(reason).trim(),
                membershipStatusAtRequest: access.effectiveStatus || 'non_active',
                additionalNotes: String(additionalNotes || '').trim()
            }
        });

        await Notification.create({
            recipientType: 'admin',
            type: 'event_join_requested',
            title: 'Non-Active Member Event Join Request',
            message: `${fullName} (${access.effectiveStatus}) requested admin approval to join "${event.title}". Reason: ${String(reason).trim()}`,
            metadata: {
                eventId: event._id,
                registrationId: registration._id,
                memberId: member?._id || null
            }
        });

        if (isDeliverableEmail(cleanEmail)) {
            sendEventRegistrationEmail(cleanEmail, {
                participantName: fullName,
                eventTitle: event.title,
                eventType: event.eventType,
                startDate: event.startDate,
                venueOrLink: event.venueOrLink,
                isPaid: event.isPaid,
                fee: event.fee,
                registrationStatus: 'pending_admin_approval'
            }).catch((err) => console.error('Error sending join request ack email:', err));
        }

        res.status(201).json({
            success: true,
            message: 'Your join request has been sent to the administrator for review.',
            data: {
                registrationId: registration._id,
                eventTitle: event.title,
                registrationStatus: registration.registrationStatus,
                requestType: registration.requestType
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Admin approves or declines a non-active member's event join request
// @route   PATCH /api/events/participants/:regId/review-request
// @access  Private (Admin)
exports.reviewEventJoinRequest = async (req, res, next) => {
    try {
        const { decision, adminRemarks = '' } = req.body;
        if (!['approved', 'rejected'].includes(decision)) {
            return res.status(400).json({
                success: false,
                message: 'Decision must be approved or rejected.'
            });
        }

        const registration = await EventRegistration.findById(req.params.regId).populate('event');
        if (!registration) {
            return res.status(404).json({ success: false, message: 'Join request not found.' });
        }
        if (registration.registrationStatus !== 'pending_admin_approval') {
            return res.status(400).json({ success: false, message: 'This join request has already been reviewed.' });
        }

        const event = registration.event;
        if (!event) {
            return res.status(404).json({ success: false, message: 'Associated event not found.' });
        }

        const cleanRemarks = String(adminRemarks || '').trim();

        if (decision === 'approved') {
            if (event.maxParticipants > 0 && event.registeredCount >= event.maxParticipants) {
                return res.status(400).json({
                    success: false,
                    message: 'Cannot approve: this event has reached maximum capacity.'
                });
            }

            registration.registrationStatus = event.isPaid ? 'pending_payment' : 'confirmed';
            event.registeredCount = (event.registeredCount || 0) + 1;
            await event.save();
        } else {
            registration.registrationStatus = 'rejected';
        }

        registration.joinRequestDetails = {
            ...(registration.joinRequestDetails || {}),
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
            adminRemarks: cleanRemarks
        };
        await registration.save();

        if (registration.member) {
            await Notification.create({
                recipientId: registration.member,
                recipientType: 'member',
                type: decision === 'approved' ? 'event_join_approved' : 'event_join_rejected',
                title: decision === 'approved'
                    ? `Event Request Approved: ${event.title}`
                    : `Event Request Declined: ${event.title}`,
                message: decision === 'approved'
                    ? `Your request to join "${event.title}" has been approved by administration.${cleanRemarks ? ` Note: ${cleanRemarks}` : ''}`
                    : `Your request to join "${event.title}" was declined.${cleanRemarks ? ` Reason: ${cleanRemarks}` : ''}`,
                metadata: {
                    eventId: event._id,
                    registrationId: registration._id,
                    adminRemarks: cleanRemarks
                }
            });
        }

        if (isDeliverableEmail(registration.participant?.email)) {
            sendEventJoinRequestDecisionEmail(registration.participant.email, {
                participantName: registration.participant.fullName,
                eventTitle: event.title,
                decision,
                isPaid: event.isPaid,
                fee: event.fee,
                adminRemarks: cleanRemarks
            }).catch((err) => console.error('Error sending event join decision email:', err));
        }

        res.status(200).json({
            success: true,
            message: decision === 'approved'
                ? 'Join request approved and participant enrolled.'
                : 'Join request declined.',
            data: registration
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get member registered events
// @route   GET /api/events/my-registrations
// @access  Private (Member)
exports.getMyRegistrations = async (req, res, next) => {
    try {
        const registrations = await EventRegistration.find({
            '$or': [
                { member: req.user._id },
                { 'participant.email': req.user.personalDetails?.personalEmail }
            ]
        })
            .populate('event')
            .populate('payment')
            .sort({ createdAt: -1 })
            .lean();

        res.status(200).json({
            success: true,
            data: registrations
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get event participants (Admin)
// @route   GET /api/events/:id/participants
// @access  Private (Admin)
exports.getEventParticipants = async (req, res, next) => {
    try {
        const { search, attendance, paymentStatus, registrationStatus } = req.query;
        const query = { event: req.params.id };

        if (attendance && attendance !== 'all') query.attendance = attendance;
        if (paymentStatus && paymentStatus !== 'all') query.paymentStatus = paymentStatus;
        if (registrationStatus && registrationStatus !== 'all') query.registrationStatus = registrationStatus;

        if (search) {
            query['$or'] = [
                { 'participant.fullName': { '$regex': search, '$options': 'i' } },
                { 'participant.email': { '$regex': search, '$options': 'i' } },
                { 'participant.organization': { '$regex': search, '$options': 'i' } }
            ];
        }

        const participants = await EventRegistration.find(query)
            .populate('payment')
            .sort({ createdAt: -1 })
            .lean();

        res.status(200).json({
            success: true,
            data: participants
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update participant attendance
// @route   PUT /api/events/participants/:regId/attendance
// @access  Private (Admin)
exports.updateAttendance = async (req, res, next) => {
    try {
        const { attendance } = req.body;
        const registration = await EventRegistration.findById(req.params.regId);

        if (!registration) {
            return res.status(404).json({
                success: false,
                message: 'Participant registration not found'
            });
        }

        registration.attendance = attendance;
        if (attendance === 'attended') {
            registration.attendedAt = new Date();
        }

        await registration.save();

        res.status(200).json({
            success: true,
            message: 'Attendance updated to ' + attendance,
            data: registration
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Issue participation certificate
// @route   POST /api/events/participants/:regId/issue-certificate
// @access  Private (Admin)
exports.issueCertificate = async (req, res, next) => {
    try {
        const registration = await EventRegistration.findById(req.params.regId).populate('event');

        if (!registration) {
            return res.status(404).json({
                success: false,
                message: 'Registration not found'
            });
        }

        if (registration.attendance !== 'attended') {
            return res.status(400).json({
                success: false,
                message: 'Certificate can only be issued to participants marked as attended.'
            });
        }

        if (!registration.certificateId) {
            const year = new Date().getFullYear();
            const random = Math.floor(1000 + Math.random() * 9000);
            registration.certificateId = 'IEPSL-CERT-' + year + '-' + random;
        }

        registration.certificateIssued = true;
        registration.certificateIssuedAt = new Date();
        await registration.save();

        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        const certificateUrl = frontendUrl + '/certificate/' + registration.certificateId;

        if (isDeliverableEmail(registration.participant.email)) {
            sendEventCertificateEmail(registration.participant.email, {
                participantName: registration.participant.fullName,
                eventTitle: registration.event.title,
                certificateId: registration.certificateId,
                certificateUrl
            }).catch(err => console.error('Error sending certificate email:', err));
        }

        res.status(200).json({
            success: true,
            message: 'Certificate issued successfully',
            data: {
                certificateId: registration.certificateId,
                certificateUrl
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Issue bulk certificates to all attended participants
// @route   POST /api/events/:id/bulk-certificates
// @access  Private (Admin)
exports.issueBulkCertificates = async (req, res, next) => {
    try {
        const eventId = req.params.id;
        const event = await Event.findById(eventId);

        if (!event) {
            return res.status(404).json({ success: false, message: 'Event not found' });
        }

        const attendedList = await EventRegistration.find({
            event: eventId,
            attendance: 'attended',
            certificateIssued: { '$ne': true }
        });

        const year = new Date().getFullYear();
        let issuedCount = 0;
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

        for (const reg of attendedList) {
            const random = Math.floor(1000 + Math.random() * 9000);
            reg.certificateId = 'IEPSL-CERT-' + year + '-' + random;
            reg.certificateIssued = true;
            reg.certificateIssuedAt = new Date();
            await reg.save();
            issuedCount++;

            const certUrl = frontendUrl + '/certificate/' + reg.certificateId;
            if (isDeliverableEmail(reg.participant.email)) {
                sendEventCertificateEmail(reg.participant.email, {
                    participantName: reg.participant.fullName,
                    eventTitle: event.title,
                    certificateId: reg.certificateId,
                    certificateUrl: certUrl
                }).catch(e => console.error(e));
            }
        }

        res.status(200).json({
            success: true,
            message: 'Issued ' + issuedCount + ' certificates successfully.',
            data: { issuedCount }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Verify and view certificate details
// @route   GET /api/events/certificate/:certificateId
// @access  Public
exports.getCertificateDetails = async (req, res, next) => {
    try {
        const registration = await EventRegistration.findOne({
            certificateId: req.params.certificateId
        }).populate('event').lean();

        if (!registration || !registration.certificateIssued) {
            return res.status(404).json({
                success: false,
                message: 'Valid certificate not found'
            });
        }

        res.status(200).json({
            success: true,
            data: {
                certificateId: registration.certificateId,
                participantName: registration.participant.fullName,
                eventTitle: registration.event.title,
                eventType: registration.event.eventType,
                eventDate: registration.event.startDate,
                issuedAt: registration.certificateIssuedAt,
                isVerified: true
            }
        });
    } catch (error) {
        next(error);
    }
};
