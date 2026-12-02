const fs = require('fs');
const path = require('path');
const Member = require('../models/Member');
const Payment = require('../models/Payment');
const Event = require('../models/Event');
const { summarizeMemberPayments, evaluateMemberStanding } = require('../utils/paymentTracking');
const { normalizeStoredPath } = require('../utils/fileStorage');

function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeRegex(text) {
    return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isPreviewCrawler(userAgent = '') {
    return /whatsapp|facebookexternalhit|facebot|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|googlebot|bingbot|crawler|spider|preview/i.test(
        userAgent
    );
}

function getOrigins(req) {
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const backendOrigin = `${req.protocol}://${req.get('host')}`;
    return { frontendUrl, backendOrigin };
}

function toAbsoluteAssetUrl(assetPath, backendOrigin) {
    if (!assetPath) return `${backendOrigin}/share/assets/iepsl-logo.png`;
    const normalized = normalizeStoredPath(assetPath);
    if (/^https?:\/\//i.test(normalized)) return normalized;
    return `${backendOrigin}${normalized.startsWith('/') ? normalized : `/${normalized}`}`;
}

function renderShareHtml({ title, description, imageUrl, shareUrl, targetUrl, isBot, badgeLabel = 'IEPSL Official' }) {
    const safeTitle = escapeHtml(title);
    const safeDescription = escapeHtml(description);
    const safeImage = escapeHtml(imageUrl);
    const safeShareUrl = escapeHtml(shareUrl);
    const safeTargetUrl = escapeHtml(targetUrl);

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <meta name="description" content="${safeDescription}" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="IEPSL Portal" />
  <meta property="og:title" content="${safeTitle}" />
  <meta property="og:description" content="${safeDescription}" />
  <meta property="og:image" content="${safeImage}" />
  <meta property="og:url" content="${safeShareUrl}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${safeTitle}" />
  <meta name="twitter:description" content="${safeDescription}" />
  <meta name="twitter:image" content="${safeImage}" />
  ${!isBot && targetUrl ? `<meta http-equiv="refresh" content="0;url=${safeTargetUrl}" />` : ''}
</head>
<body style="font-family: Arial, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px; display: flex; justify-content: center;">
  <div style="max-width: 560px; width: 100%; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px; box-shadow: 0 10px 25px rgba(15, 23, 42, 0.08);">
    <p style="margin: 0 0 8px 0; font-size: 12px; font-weight: bold; text-transform: uppercase; color: #0d9488; letter-spacing: 0.06em;">${escapeHtml(badgeLabel)}</p>
    <h1 style="margin: 0 0 12px 0; font-size: 22px; line-height: 1.3;">${safeTitle}</h1>
    <p style="margin: 0 0 20px 0; font-size: 15px; color: #475569; line-height: 1.5;">${safeDescription}</p>
    ${targetUrl ? `<a href="${safeTargetUrl}" style="display: inline-block; background: #0d9488; color: #ffffff; text-decoration: none; font-weight: bold; padding: 12px 20px; border-radius: 10px;">Open Live Page</a>` : ''}
  </div>
  ${!isBot && targetUrl ? `<script>window.location.replace(${JSON.stringify(targetUrl)});</script>` : ''}
</body>
</html>`;
}

exports.serveFallbackLogo = (req, res) => {
    const logoPath = path.resolve(__dirname, '..', '..', 'public', 'src', 'assets', 'IEPSL.png');
    if (fs.existsSync(logoPath)) {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        return res.sendFile(logoPath);
    }
    return res.status(404).end();
};

exports.shareMemberStatus = async (req, res, next) => {
    try {
        const identifier = String(req.params.identifier || '').trim();
        const { frontendUrl, backendOrigin } = getOrigins(req);
        const isBot = isPreviewCrawler(req.get('user-agent'));
        const shareUrl = `${backendOrigin}/share/member/${encodeURIComponent(identifier)}`;
        const targetUrl = `${frontendUrl}/member-status/${encodeURIComponent(identifier)}`;

        const member = await Member.findOne({
            $or: [
                { cardShareToken: identifier },
                { membershipId: new RegExp(`^${escapeRegex(identifier)}$`, 'i') }
            ]
        })
            .populate('category', 'name prefix')
            .lean();

        if (!member || member.cardShareEnabled === false) {
            return res.status(member ? 403 : 404).send(
                renderShareHtml({
                    title: 'IEPSL Membership Verification',
                    description: member
                        ? 'This member has currently paused public status sharing.'
                        : 'Member record not found or verification link is invalid.',
                    imageUrl: `${backendOrigin}/share/assets/iepsl-logo.png`,
                    shareUrl,
                    targetUrl,
                    isBot: true,
                    badgeLabel: 'IEPSL Verification'
                })
            );
        }

        const payments = await Payment.find({ memberId: member._id }).lean();
        const summary = summarizeMemberPayments(member, payments);
        const standing = evaluateMemberStanding(member, summary);

        const displayName = member.personalDetails?.fullName || member.personalDetails?.nameWithInitials || 'IEPSL Member';
        const categoryName = member.category?.name || 'Member';
        const statusLabel = standing.effectiveStatus === 'active'
            ? 'Active Member (Good Standing)'
            : standing.effectiveStatus === 'arrears_due'
                ? 'Annual Renewal Arrears Due'
                : String(member.status || 'Pending').toUpperCase();

        const title = `${displayName} — ${statusLabel} | IEPSL`;
        const description = [
            member.membershipId ? `ID: ${member.membershipId}` : null,
            `Category: ${categoryName}`,
            `Status: ${statusLabel}`,
            `${summary.currentYear} Renewal: ${summary.currentYearPaid ? 'Paid' : 'Pending'}`
        ]
            .filter(Boolean)
            .join(' • ');

        const imageUrl = toAbsoluteAssetUrl(member.documents?.profilePhoto, backendOrigin);

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(200).send(
            renderShareHtml({
                title,
                description,
                imageUrl,
                shareUrl,
                targetUrl,
                isBot,
                badgeLabel: 'Verified IEPSL Membership Status'
            })
        );
    } catch (error) {
        next(error);
    }
};

exports.shareEvent = async (req, res, next) => {
    try {
        const identifier = String(req.params.idOrSlug || '').trim();
        const isObjectId = /^[0-9a-fA-F]{24}$/.test(identifier);
        const { frontendUrl, backendOrigin } = getOrigins(req);
        const isBot = isPreviewCrawler(req.get('user-agent'));
        const shareUrl = `${backendOrigin}/share/event/${encodeURIComponent(identifier)}`;

        const event = await Event.findOne(
            isObjectId ? { _id: identifier } : { slug: identifier }
        ).lean();

        if (!event || event.status !== 'published') {
            return res.status(404).send(
                renderShareHtml({
                    title: 'IEPSL Event Not Found',
                    description: 'This event could not be found or is no longer open.',
                    imageUrl: `${backendOrigin}/share/assets/iepsl-logo.png`,
                    shareUrl,
                    targetUrl: `${frontendUrl}/events`,
                    isBot: true,
                    badgeLabel: 'IEPSL Events'
                })
            );
        }

        const eventRouteId = event.slug || event._id;
        const targetUrl = `${frontendUrl}/events/${encodeURIComponent(eventRouteId)}`;
        const dateLabel = event.startDate
            ? new Date(event.startDate).toLocaleString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit'
              })
            : 'Upcoming';
        const locationLabel = event.locationType === 'online' ? 'Online' : (event.venueOrLink || 'Physical Venue');
        const feeLabel = event.isPaid ? `LKR ${Number(event.fee || 0).toLocaleString()}` : 'Free';

        const title = `${event.title} | IEPSL Event`;
        const description = `${dateLabel} • ${locationLabel} • ${feeLabel}${event.description ? ` — ${event.description.slice(0, 140)}` : ''}`;
        const primaryImage = event.coverImage || (Array.isArray(event.images) && event.images[0]) || '';
        const imageUrl = toAbsoluteAssetUrl(primaryImage, backendOrigin);

        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.status(200).send(
            renderShareHtml({
                title,
                description,
                imageUrl,
                shareUrl,
                targetUrl,
                isBot,
                badgeLabel: 'IEPSL Event Invitation'
            })
        );
    } catch (error) {
        next(error);
    }
};
