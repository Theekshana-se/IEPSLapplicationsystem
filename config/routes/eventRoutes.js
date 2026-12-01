const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { protect, restrictTo, optionalAuth } = require('../middleware/authMiddleware');
const { uploadSingle, uploadFields, handleUploadError } = require('../middleware/uploadMiddleware');

// Public & Member Routes
router.get('/', optionalAuth, eventController.getEvents);
router.get('/my-registrations', protect, eventController.getMyRegistrations);
router.get('/certificate/:certificateId', eventController.getCertificateDetails);
router.get('/:id/eligibility', optionalAuth, eventController.checkEventEligibility);
router.post('/:id/eligibility', optionalAuth, eventController.checkEventEligibility);
router.get('/:id', optionalAuth, eventController.getEventById);

router.post(
    '/:id/register',
    optionalAuth,
    uploadSingle('paymentProof'),
    handleUploadError,
    eventController.registerForEvent
);

router.post(
    '/:id/request-join',
    optionalAuth,
    eventController.requestJoinEvent
);

// Admin Routes
router.post(
    '/',
    protect,
    restrictTo('admin', 'super_admin'),
    uploadFields([
        { name: 'coverImage', maxCount: 1 },
        { name: 'images', maxCount: 10 }
    ]),
    handleUploadError,
    eventController.createEvent
);

router.put(
    '/:id',
    protect,
    restrictTo('admin', 'super_admin'),
    uploadFields([
        { name: 'coverImage', maxCount: 1 },
        { name: 'images', maxCount: 10 }
    ]),
    handleUploadError,
    eventController.updateEvent
);

router.delete(
    '/:id',
    protect,
    restrictTo('admin', 'super_admin'),
    eventController.deleteEvent
);

router.get(
    '/:id/participants',
    protect,
    restrictTo('admin', 'reviewer', 'super_admin'),
    eventController.getEventParticipants
);

router.put(
    '/participants/:regId/attendance',
    protect,
    restrictTo('admin', 'reviewer', 'super_admin'),
    eventController.updateAttendance
);

router.patch(
    '/participants/:regId/review-request',
    protect,
    restrictTo('admin', 'super_admin'),
    eventController.reviewEventJoinRequest
);

router.post(
    '/participants/:regId/issue-certificate',
    protect,
    restrictTo('admin', 'reviewer', 'super_admin'),
    eventController.issueCertificate
);

router.post(
    '/:id/bulk-certificates',
    protect,
    restrictTo('admin', 'reviewer', 'super_admin'),
    eventController.issueBulkCertificates
);

module.exports = router;
