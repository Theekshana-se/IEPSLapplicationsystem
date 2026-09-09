const express = require('express');
const router = express.Router();
const newsController = require('../controllers/newsController');
const { protect, restrictTo, optionalAuth } = require('../middleware/authMiddleware');
const { uploadSingle, handleUploadError } = require('../middleware/uploadMiddleware');

// Public routes
router.get('/', optionalAuth, newsController.getNews);
router.get('/:id', optionalAuth, newsController.getNewsById);

// Admin routes
router.post(
    '/',
    protect,
    restrictTo('admin', 'super_admin'),
    uploadSingle('coverImage'),
    handleUploadError,
    newsController.createNews
);

router.put(
    '/:id',
    protect,
    restrictTo('admin', 'super_admin'),
    uploadSingle('coverImage'),
    handleUploadError,
    newsController.updateNews
);

router.delete(
    '/:id',
    protect,
    restrictTo('admin', 'super_admin'),
    newsController.deleteNews
);

module.exports = router;
