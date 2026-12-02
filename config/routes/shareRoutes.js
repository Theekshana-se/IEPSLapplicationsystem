const express = require('express');
const router = express.Router();
const {
    serveFallbackLogo,
    shareMemberStatus,
    shareEvent
} = require('../controllers/shareController');

router.get('/assets/iepsl-logo.png', serveFallbackLogo);
router.get('/member/:identifier', shareMemberStatus);
router.get('/event/:idOrSlug', shareEvent);

module.exports = router;
