const News = require('../models/News');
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

// @desc    Get all news articles
// @route   GET /api/news
// @access  Public
exports.getNews = async (req, res, next) => {
    try {
        const { category, search, status, limit = 20, page = 1 } = req.query;
        const query = {};

        if (req.userType !== 'admin') {
            query.status = 'published';
        } else if (status) {
            query.status = status;
        }

        if (category && category !== 'all') {
            query.category = category;
        }

        if (search) {
            query['$or'] = [
                { title: { '$regex': search, '$options': 'i' } },
                { excerpt: { '$regex': search, '$options': 'i' } },
                { content: { '$regex': search, '$options': 'i' } }
            ];
        }

        const skip = (Number(page) - 1) * Number(limit);
        const [articles, total] = await Promise.all([
            News.find(query)
                .sort({ publicationDate: -1, createdAt: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            News.countDocuments(query)
        ]);

        res.status(200).json({
            success: true,
            data: {
                articles,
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

// @desc    Get single news article
// @route   GET /api/news/:id
// @access  Public
exports.getNewsById = async (req, res, next) => {
    try {
        const identifier = req.params.id;
        const isObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);

        const article = await News.findOne(
            isObjectId ? { _id: identifier } : { slug: identifier }
        );

        if (!article) {
            return res.status(404).json({
                success: false,
                message: 'Article not found'
            });
        }

        // Increment view count
        article.views = (article.views || 0) + 1;
        await article.save();

        res.status(200).json({
            success: true,
            data: article
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create news article
// @route   POST /api/news
// @access  Private (Admin)
exports.createNews = async (req, res, next) => {
    try {
        const data = { ...req.body };

        if (req.file) {
            const stored = createStoredFileRecord(req.file, 'newsCover');
            data.coverImage = stored.path;
            data.coverImageDetails = stored;
        }

        if (!data.slug && data.title) {
            data.slug = slugify(data.title) + '-' + Date.now().toString(36);
        }

        if (typeof data.tags === 'string') {
            data.tags = data.tags.split(',').map(t => t.trim()).filter(Boolean);
        }

        data.author = req.user._id;
        if (req.user.username) {
            data.authorName = req.user.username;
        }

        const article = await News.create(data);

        res.status(201).json({
            success: true,
            message: 'News article created successfully',
            data: article
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Update news article
// @route   PUT /api/news/:id
// @access  Private (Admin)
exports.updateNews = async (req, res, next) => {
    try {
        const data = { ...req.body };

        if (req.file) {
            const stored = createStoredFileRecord(req.file, 'newsCover');
            data.coverImage = stored.path;
            data.coverImageDetails = stored;
        }

        if (typeof data.tags === 'string') {
            data.tags = data.tags.split(',').map(t => t.trim()).filter(Boolean);
        }

        const article = await News.findByIdAndUpdate(req.params.id, data, {
            new: true,
            runValidators: true
        });

        if (!article) {
            return res.status(404).json({
                success: false,
                message: 'Article not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'News article updated successfully',
            data: article
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Delete news article
// @route   DELETE /api/news/:id
// @access  Private (Admin)
exports.deleteNews = async (req, res, next) => {
    try {
        const article = await News.findByIdAndDelete(req.params.id);

        if (!article) {
            return res.status(404).json({
                success: false,
                message: 'Article not found'
            });
        }

        res.status(200).json({
            success: true,
            message: 'News article deleted successfully'
        });
    } catch (error) {
        next(error);
    }
};
