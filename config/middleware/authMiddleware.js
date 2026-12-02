const jwt = require('jsonwebtoken');
const Member = require('../models/Member');
const Admin = require('../models/Admin');

function extractBearerToken(req) {
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
        return req.headers.authorization.slice(7).trim();
    }
    return null;
}

async function resolveAuthenticatedAccount(decoded) {
    if (!decoded || !decoded.id || !decoded.type) {
        return { errorMessage: 'Invalid authentication token' };
    }

    let user = null;
    let userType = null;

    if (decoded.type === 'member') {
        user = await Member.findById(decoded.id);
        userType = 'member';
    } else if (decoded.type === 'admin') {
        user = await Admin.findById(decoded.id);
        userType = 'admin';
    } else {
        return { errorMessage: 'Invalid authentication token type' };
    }

    if (!user) {
        return { errorMessage: 'User not found' };
    }

    // Enforce active state for admins even if they still hold an unexpired JWT.
    if (userType === 'admin' && user.isActive === false) {
        return { errorMessage: 'Your account has been deactivated. Please contact an administrator.' };
    }

    const tokenVersion = Number.isInteger(decoded.tokenVersion) ? decoded.tokenVersion : 0;
    const accountVersion = Number.isInteger(user.tokenVersion) ? user.tokenVersion : 0;
    if (tokenVersion !== accountVersion) {
        return { errorMessage: 'Session has been revoked or expired. Please login again.' };
    }

    return { user, userType };
}

// Protect routes - verify JWT token
exports.protect = async (req, res, next) => {
    try {
        const token = extractBearerToken(req);

        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'Not authorized to access this route. Please login.'
            });
        }

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            return res.status(401).json({
                success: false,
                message: 'Token is invalid or expired'
            });
        }

        const resolved = await resolveAuthenticatedAccount(decoded);
        if (!resolved.user) {
            return res.status(401).json({
                success: false,
                message: resolved.errorMessage
            });
        }

        req.user = resolved.user;
        req.userType = resolved.userType;
        next();
    } catch (error) {
        next(error);
    }
};

// Restrict to specific roles (for admin routes)
exports.restrictTo = (...roles) => {
    return (req, res, next) => {
        if (req.userType !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Access denied. Admin privileges required.'
            });
        }

        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: `Access denied. Required role: ${roles.join(' or ')}`
            });
        }

        next();
    };
};

// Check if member owns the resource
exports.checkMemberOwnership = (req, res, next) => {
    if (req.userType === 'admin') {
        return next(); // Admins can access any member data
    }

    const memberId = req.params.memberId || req.params.id;

    if (req.user._id.toString() !== memberId) {
        return res.status(403).json({
            success: false,
            message: 'Access denied. You can only access your own data.'
        });
    }

    next();
};

// Generate JWT token
exports.generateToken = (id, type, tokenVersion = 0) => {
    const version = Number.isInteger(tokenVersion) ? tokenVersion : 0;
    return jwt.sign(
        { id, type, tokenVersion: version },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );
};

// Optional auth - parse token if present, but proceed if not
exports.optionalAuth = async (req, res, next) => {
    try {
        const token = extractBearerToken(req);
        if (token) {
            try {
                const decoded = jwt.verify(token, process.env.JWT_SECRET);
                const resolved = await resolveAuthenticatedAccount(decoded);
                if (resolved.user) {
                    req.user = resolved.user;
                    req.userType = resolved.userType;
                }
            } catch (err) {
                // Ignore invalid or revoked token in optional mode
            }
        }
        next();
    } catch (error) {
        next();
    }
};
