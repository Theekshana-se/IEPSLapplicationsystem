const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const errorHandler = require("./middleware/errorMiddleware");
const { contentRoot } = require("./utils/fileStorage");

const app = express();

// Trust first proxy when deployed behind Render/Railway/Nginx/Vercel
app.set("trust proxy", 1);

// Security middleware
app.use(helmet({
    crossOriginResourcePolicy: false
}));

// CORS configuration
app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        const isLoopbackOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
        if (isLoopbackOrigin) {
            return callback(null, true);
        }

        const normalizedOrigin = origin.replace(/\/$/, '');
        const allowedOrigins = (process.env.FRONTEND_URL || '')
            .split(',')
            .map((url) => url.trim().replace(/\/$/, ''))
            .filter(Boolean);

        if (allowedOrigins.includes(normalizedOrigin)) {
            return callback(null, true);
        }

        if (/^https:\/\/.*\.vercel\.app$/.test(origin)) {
            return callback(null, true);
        }

        const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
        return callback(new Error(msg), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

// Rate limiting - relaxed for local development to prevent blocking API requests
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10000,
    skip: (req) => {
        // Skip rate limiting for development/local loopback
        const ip = req.ip || req.socket?.remoteAddress || '';
        return ip.includes('127.0.0.1') || ip.includes('::1') || process.env.NODE_ENV !== 'production';
    },
    message: {
        success: false,
        message: 'Too many requests, please try again later.'
    }
});
app.use('/api/', limiter);

// Logging
if (process.env.NODE_ENV === 'development') {
    app.use(morgan('dev'));
}

// Body parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const mediaStaticOptions = {
    setHeaders: (res) => {
        // The frontend and API are deployed on separate origins.
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    }
};

app.use('/content', express.static(contentRoot, mediaStaticOptions));
app.use('/uploads', express.static(contentRoot, mediaStaticOptions));
app.use('/share', require("./routes/shareRoutes"));

// API Routes
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/registration", require("./routes/registrationRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
app.use("/api/member", require("./routes/memberPortalRoutes"));
app.use("/api/members", require("./routes/memberRoutes"));
app.use("/api/events", require("./routes/eventRoutes"));
app.use("/api/news", require("./routes/newsRoutes"));

// Health check route
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// Error handler (must be last)
app.use(errorHandler);

module.exports = app;
