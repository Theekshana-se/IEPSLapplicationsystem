const Event = require('../models/Event');
const EventRegistration = require('../models/EventRegistration');
const Payment = require('../models/Payment');
const Member = require('../models/Member');
const PaymentGatewayService = require('../utils/paymentGatewayService');
const {
    sendEventRegistrationEmail,
    sendEventCertificateEmail,
    sendEventPaymentReceiptEmail
} = require('../utils/emailService');
const { createStoredFileRecord } = require('../utils/fileStorage');

function slugify(text) {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w-]+/g, '')
        .replace(/--+/g, '-');
}

// @desc    Get all events
// @route   GET /api/events
// @access  Public
exports.getEvents = async (req, res, next) => {
    try {
        const { eventType, status, search, limit = 50, page = 1 } = req.query;
        const query = {};

        if (req.userType !== 'admin') {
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
        const [events, total] = await Promise.all([
            Event.find(query)
                .sort({ startDate: 1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            Event.countDocuments(query)
        ]);

        res.status(200).json({
            success: true,
            data: {
                events,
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
// @access  Public
exports.getEventById = async (req, res, next) => {
    try {
        const identifier = req.params.id;
        const isObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);

        const event = await Event.findOne(
            isObjectId ? { _id: identifier } : { slug: identifier }
        ).lean();

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        res.status(200).json({
            success: true,
            data: event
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

        if (req.file) {
            const stored = createStoredFileRecord(req.file, 'coverImage');
            data.coverImage = stored.path;
            data.coverImageDetails = stored;
        }

        if (!data.slug && data.title) {
            data.slug = slugify(data.title) + '-' + Date.now().toString(36);
        }

        if (typeof data.speakers === 'string') {
            try { data.speakers = JSON.parse(data.speakers); } catch (e) { data.speakers = []; }
        }
        if (typeof data.collaborators === 'string') {
            try { data.collaborators = JSON.parse(data.collaborators); } catch (e) { data.collaborators = []; }
        }

        if (data.isPaid === 'true' || data.isPaid === true) {
            data.isPaid = true;
            data.fee = Number(data.fee) || 0;
        } else {
            data.isPaid = false;
            data.fee = 0;
        }

        data.createdBy = req.user._id;

        const event = await Event.create(data);

        res.status(201).json({
            success: true,
            message: 'Event created successfully',
            data: event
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
        const data = { ...req.body };

        if (req.file) {
            const stored = createStoredFileRecord(req.file, 'coverImage');
            data.coverImage = stored.path;
            data.coverImageDetails = stored;
        }

        if (typeof data.speakers === 'string') {
            try { data.speakers = JSON.parse(data.speakers); } catch (e) { /* keep */ }
        }
        if (typeof data.collaborators === 'string') {
            try { data.collaborators = JSON.parse(data.collaborators); } catch (e) { /* keep */ }
        }

        if (data.isPaid !== undefined) {
            data.isPaid = String(data.isPaid) === 'true';
            if (!data.isPaid) data.fee = 0;
        }

        const event = await Event.findByIdAndUpdate(req.params.id, data, {
            new: true,
            runValidators: true
        });

        if (!event) {
            return res.status(404).json({
                success: false,
                message: 'Event not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'Event updated successfully',
            data: event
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

// @desc    Register for an event (Public & Member)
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

        const existing = await EventRegistration.findOne({
            event: eventId,
            'participant.email': cleanEmail
        });

        if (existing) {
            return res.status(409).json({
                success: false,
                message: 'You have already registered for this event with this email address.'
            });
        }

        let member = null;
        let isMember = false;
        let membershipId = '';

        if (req.user && req.userType === 'member') {
            member = req.user;
            isMember = true;
            membershipId = req.user.membershipId || '';
        } else {
            const foundMember = await Member.findOne({
                'personalDetails.personalEmail': cleanEmail
            });
            if (foundMember) {
                member = foundMember;
                isMember = true;
                membershipId = foundMember.membershipId || '';
            }
        }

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

                sendEventPaymentReceiptEmail(cleanEmail, {
                    participantName: fullName,
                    eventTitle: event.title,
                    amount: event.fee,
                    transactionId: gatewayResult.transactionId,
                    receiptNumber: gatewayResult.receiptNumber
                }).catch(err => console.error('Error sending receipt email:', err));

            } else if (paymentMethod === 'bank_transfer') {
                let proofPath = '';
                let proofDetails = null;
                if (req.file) {
                    const stored = createStoredFileRecord(req.file, 'paymentProof');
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
                    paymentProofDetails: proofDetails,
                    source: member ? 'member' : 'admin'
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
        const { search, attendance, paymentStatus } = req.query;
        const query = { event: req.params.id };

        if (attendance && attendance !== 'all') query.attendance = attendance;
        if (paymentStatus && paymentStatus !== 'all') query.paymentStatus = paymentStatus;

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

        sendEventCertificateEmail(registration.participant.email, {
            participantName: registration.participant.fullName,
            eventTitle: registration.event.title,
            certificateId: registration.certificateId,
            certificateUrl
        }).catch(err => console.error('Error sending certificate email:', err));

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
            sendEventCertificateEmail(reg.participant.email, {
                participantName: reg.participant.fullName,
                eventTitle: event.title,
                certificateId: reg.certificateId,
                certificateUrl: certUrl
            }).catch(e => console.error(e));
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
