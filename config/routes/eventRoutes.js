const express = require('express');
const router = express.Router();
const eventController = require('../controllers/eventController');
const { protect, restrictTo, optionalAuth } = require('../middleware/authMiddleware');
const { uploadSingle, handleUploadError } = require('../middleware/uploadMiddleware');

// Public & Member Routes
router.get('/', optionalAuth, eventController.getEvents);
router.get('/my-registrations', protect, eventController.getMyRegistrations);
router.get('/certificate/:certificateId', eventController.getCertificateDetails);
router.get('/:id', optionalAuth, eventController.getEventById);

router.post(
    '/:id/register',
    optionalAuth,
    uploadSingle('paymentProof'),
    handleUploadError,
    eventController.registerForEvent
);

// Admin Routes
router.post(
    '/',
    protect,
    restrictTo('admin', 'super_admin'),
    uploadSingle('coverImage'),
    handleUploadError,
    eventController.createEvent
);

router.put(
    '/:id',
    protect,
    restrictTo('admin', 'super_admin'),
    uploadSingle('coverImage'),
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
