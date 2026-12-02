import QRCode from 'qrcode';
import { getApiBaseUrl, getAssetUrl } from './helpers';

export function getMemberShareUrls(tokenOrId) {
    if (!tokenOrId) return { directUrl: '', richShareUrl: '' };
    const encoded = encodeURIComponent(tokenOrId);
    return {
        directUrl: `${window.location.origin}/member-status/${encoded}`,
        richShareUrl: `${getApiBaseUrl()}/share/member/${encoded}`
    };
}

export function getEventShareUrls(event) {
    if (!event) return { directUrl: '', richShareUrl: '' };
    const identifier = encodeURIComponent(event.slug || event._id);
    return {
        directUrl: `${window.location.origin}/events/${identifier}`,
        richShareUrl: `${getApiBaseUrl()}/share/event/${identifier}`
    };
}

export function buildWhatsAppShareUrl(text) {
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export async function generateQrDataUrl(url, width = 280) {
    if (!url) return '';
    return QRCode.toDataURL(url, {
        width,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' }
    });
}

export function loadCanvasImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function wrapCanvasText(ctx, text, x, startY, maxWidth, lineHeight, maxLines = 4) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return startY;

    let line = '';
    let y = startY;
    let linesUsed = 0;

    for (let i = 0; i < words.length; i += 1) {
        const testLine = line ? `${line} ${words[i]}` : words[i];
        if (ctx.measureText(testLine).width > maxWidth && line) {
            linesUsed += 1;
            if (linesUsed >= maxLines) {
                let truncated = line;
                while (truncated.length > 3 && ctx.measureText(`${truncated}...`).width > maxWidth) {
                    truncated = truncated.slice(0, -1);
                }
                ctx.fillText(`${truncated}...`, x, y);
                return y + lineHeight;
            }
            ctx.fillText(line, x, y);
            line = words[i];
            y += lineHeight;
        } else {
            line = testLine;
        }
    }

    if (line) {
        ctx.fillText(line, x, y);
        y += lineHeight;
    }
    return y;
}

function canvasToBlob(canvas) {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
}

export function triggerBlobDownload(dataUrl, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    link.click();
}

export async function shareWithNativeOrCopy({ title, text, url, blob, filename }) {
    if (navigator.share) {
        try {
            if (blob && filename) {
                const file = new File([blob], filename, { type: 'image/png' });
                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    await navigator.share({ title, text, url, files: [file] });
                    return 'shared';
                }
            }
            await navigator.share({ title, text, url });
            return 'shared';
        } catch (err) {
            if (err?.name === 'AbortError') return 'cancelled';
        }
    }

    if (navigator.clipboard && url) {
        await navigator.clipboard.writeText(url);
        return 'copied';
    }
    return 'fallback';
}

export async function generateMemberLandscapeCard({ profile, qrDataUrl }) {
    const canvas = document.createElement('canvas');
    const width = 1080;
    const height = 660;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0f766e');
    grad.addColorStop(0.55, '#0d9488');
    grad.addColorStop(1, '#115e59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.arc(width - 80, 60, 220, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(80, height - 40, 180, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Arial, sans-serif';
    ctx.fillText('IEPSL', 56, 78);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#ccfbf1';
    ctx.fillText('Institute of Environmental Professionals Sri Lanka', 56, 112);

    const catText = (profile.category?.name || 'Member').toUpperCase();
    ctx.font = 'bold 18px Arial, sans-serif';
    const catWidth = ctx.measureText(catText).width + 36;
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    drawRoundedRect(ctx, width - catWidth - 56, 48, catWidth, 40, 20);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(catText, width - catWidth - 38, 74);

    const photoX = 56;
    const photoY = 165;
    const photoSize = 180;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 18);
    ctx.fill();
    if (profile.documents?.profilePhoto) {
        try {
            const photoImg = await loadCanvasImage(getAssetUrl(profile.documents.profilePhoto));
            ctx.save();
            drawRoundedRect(ctx, photoX, photoY, photoSize, photoSize, 18);
            ctx.clip();
            ctx.drawImage(photoImg, photoX, photoY, photoSize, photoSize);
            ctx.restore();
        } catch {
            // Skip photo if unreachable
        }
    }

    const infoX = 272;
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('MEMBER NAME', infoX, 188);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText(profile.personalDetails?.fullName || profile.personalDetails?.nameWithInitials || '', infoX, 232, 520);

    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('MEMBERSHIP ID', infoX, 296);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(profile.membershipId || '', infoX, 336);

    const displayStatus = profile.standing?.effectiveStatus === 'arrears_due'
        ? 'ARREARS DUE'
        : (profile.status === 'approved' ? 'ACTIVE' : String(profile.status || '').toUpperCase());

    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('STANDING / STATUS', infoX + 260, 296);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(displayStatus, infoX + 260, 336);

    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('DISTRICT', infoX, 405);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px Arial, sans-serif';
    ctx.fillText(profile.personalDetails?.district || 'N/A', infoX, 440);

    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 16px Arial, sans-serif';
    ctx.fillText('MEMBER SINCE', infoX + 260, 405);
    ctx.fillStyle = '#ffffff';
    ctx.font = '24px Arial, sans-serif';
    ctx.fillText(String(new Date(profile.createdAt).getFullYear()), infoX + 260, 440);

    if (qrDataUrl) {
        const qrImg = await loadCanvasImage(qrDataUrl);
        ctx.fillStyle = '#ffffff';
        drawRoundedRect(ctx, width - 236, height - 256, 180, 180, 14);
        ctx.fill();
        ctx.drawImage(qrImg, width - 226, height - 246, 160, 160);
        ctx.fillStyle = '#ccfbf1';
        ctx.font = '14px Arial, sans-serif';
        ctx.fillText('Scan to verify status', width - 216, height - 54);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(56, height - 88);
    ctx.lineTo(width - 260, height - 88);
    ctx.stroke();

    ctx.fillStyle = '#ccfbf1';
    ctx.font = '16px Arial, sans-serif';
    ctx.fillText('Official IEPSL Digital Membership Card — Verify live standing via QR or share link', 56, height - 50);

    return {
        dataUrl: canvas.toDataURL('image/png'),
        blob: await canvasToBlob(canvas),
        filename: `IEPSL-Card-${profile.membershipId || 'Member'}.png`
    };
}

export async function generateMemberStatusStoryPoster({ profile, qrDataUrl, shareUrl }) {
    const canvas = document.createElement('canvas');
    const width = 1080;
    const height = 1920;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#042f2e');
    grad.addColorStop(0.45, '#0f766e');
    grad.addColorStop(1, '#134e4a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.beginPath();
    ctx.arc(width - 100, 180, 320, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(120, height - 220, 280, 0, Math.PI * 2);
    ctx.fill();

    // Header pill
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    drawRoundedRect(ctx, 220, 120, 640, 66, 33);
    ctx.fill();
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('IEPSL VERIFIED MEMBERSHIP STATUS', width / 2, 162);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 64px Arial, sans-serif';
    ctx.fillText('IEPSL', width / 2, 270);
    ctx.font = '26px Arial, sans-serif';
    ctx.fillStyle = '#99f6e4';
    ctx.fillText('Institute of Environmental Professionals Sri Lanka', width / 2, 316);

    // Center white card
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 88, 385, 904, 1180, 40);
    ctx.fill();

    // Photo
    const photoSize = 240;
    const photoX = (width - photoSize) / 2;
    const photoY = 445;
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(width / 2, photoY + photoSize / 2, photoSize / 2, 0, Math.PI * 2);
    ctx.fill();

    if (profile.documents?.profilePhoto) {
        try {
            const photoImg = await loadCanvasImage(getAssetUrl(profile.documents.profilePhoto));
            ctx.save();
            ctx.beginPath();
            ctx.arc(width / 2, photoY + photoSize / 2, photoSize / 2, 0, Math.PI * 2);
            ctx.clip();
            ctx.drawImage(photoImg, photoX, photoY, photoSize, photoSize);
            ctx.restore();
        } catch {
            // Keep placeholder
        }
    }

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 46px Arial, sans-serif';
    const nextY = wrapCanvasText(
        ctx,
        profile.personalDetails?.fullName || profile.personalDetails?.nameWithInitials || 'IEPSL Member',
        width / 2,
        760,
        780,
        56,
        2
    );

    const catLabel = profile.category?.name || 'Member';
    ctx.fillStyle = '#0f766e';
    ctx.font = 'bold 30px Arial, sans-serif';
    ctx.fillText(catLabel, width / 2, nextY + 12);

    // Status pill
    const effective = profile.standing?.effectiveStatus;
    const isActive = effective === 'active' || (!effective && ['active', 'approved'].includes(profile.status));
    const statusLabel = isActive
        ? 'ACTIVE MEMBER • GOOD STANDING'
        : effective === 'arrears_due'
            ? 'RENEWAL ARREARS DUE'
            : String(profile.status || 'PENDING').toUpperCase();

    ctx.fillStyle = isActive ? '#d1fae5' : '#fef3c7';
    drawRoundedRect(ctx, 190, nextY + 52, 700, 74, 37);
    ctx.fill();
    ctx.fillStyle = isActive ? '#065f46' : '#92400e';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(statusLabel, width / 2, nextY + 99);

    // ID & Member Since grid
    const metaY = nextY + 190;
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, 148, metaY, 375, 130, 20);
    ctx.fill();
    drawRoundedRect(ctx, 557, metaY, 375, 130, 20);
    ctx.fill();

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('MEMBERSHIP ID', 335, metaY + 44);
    ctx.fillText('MEMBER SINCE', 744, metaY + 44);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(profile.membershipId || 'N/A', 335, metaY + 96);
    ctx.font = 'bold 34px Arial, sans-serif';
    ctx.fillText(String(new Date(profile.createdAt).getFullYear()), 744, metaY + 96);

    // QR Code
    if (qrDataUrl) {
        const qrImg = await loadCanvasImage(qrDataUrl);
        const qrY = metaY + 175;
        ctx.drawImage(qrImg, (width - 290) / 2, qrY, 290, 290);
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 24px Arial, sans-serif';
        ctx.fillText('Scan QR or open link to verify live status', width / 2, qrY + 332);
    }

    // Bottom link footer
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText('Shareable IEPSL Status Card', width / 2, 1690);
    ctx.font = '22px monospace';
    ctx.fillStyle = '#99f6e4';
    wrapCanvasText(ctx, shareUrl || '', width / 2, 1742, 920, 32, 2);
    ctx.textAlign = 'left';

    return {
        dataUrl: canvas.toDataURL('image/png'),
        blob: await canvasToBlob(canvas),
        filename: `IEPSL-Status-${profile.membershipId || 'Member'}.png`
    };
}

export async function generateEventStoryPoster({ event, qrDataUrl, shareUrl }) {
    const canvas = document.createElement('canvas');
    const width = 1080;
    const height = 1920;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#0f766e');
    grad.addColorStop(1, '#115e59');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#99f6e4';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText('IEPSL EVENT INVITATION', width / 2, 115);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.fillText('Institute of Environmental Professionals', width / 2, 176);

    // Main Card
    ctx.fillStyle = '#ffffff';
    drawRoundedRect(ctx, 76, 230, 928, 1410, 38);
    ctx.fill();

    // Cover image area
    const coverSrc = event.coverImage || (Array.isArray(event.images) && event.images[0]) || '';
    const imgY = 230;
    const imgH = 440;
    ctx.save();
    drawRoundedRect(ctx, 76, imgY, 928, imgH, 38);
    ctx.clip();
    const coverGrad = ctx.createLinearGradient(76, imgY, 1004, imgY + imgH);
    coverGrad.addColorStop(0, '#0d9488');
    coverGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = coverGrad;
    ctx.fillRect(76, imgY, 928, imgH);
    if (coverSrc) {
        try {
            const coverImg = await loadCanvasImage(getAssetUrl(coverSrc));
            ctx.drawImage(coverImg, 76, imgY, 928, imgH);
        } catch {
            // Use gradient banner
        }
    }
    ctx.restore();

    // Type & Fee pills
    ctx.textAlign = 'left';
    const typeLabel = (event.eventType || 'event').replace('_', ' ').toUpperCase();
    ctx.fillStyle = '#ccfbf1';
    drawRoundedRect(ctx, 128, 708, 290, 56, 28);
    ctx.fill();
    ctx.fillStyle = '#115e59';
    ctx.font = 'bold 24px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(typeLabel, 273, 745);

    const feeLabel = event.isPaid ? `LKR ${Number(event.fee || 0).toLocaleString()}` : 'FREE EVENT';
    ctx.fillStyle = event.isPaid ? '#fef3c7' : '#d1fae5';
    drawRoundedRect(ctx, 440, 708, 260, 56, 28);
    ctx.fill();
    ctx.fillStyle = event.isPaid ? '#92400e' : '#065f46';
    ctx.fillText(feeLabel, 570, 745);

    // Event Title
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 48px Arial, sans-serif';
    let cursorY = wrapCanvasText(ctx, event.title, 128, 845, 824, 60, 3);

    // Details Box
    cursorY += 20;
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, 128, cursorY, 824, 245, 24);
    ctx.fill();

    const dateText = event.startDate
        ? new Date(event.startDate).toLocaleString('en-US', {
              weekday: 'short',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
          })
        : 'TBA';
    const venueText = event.locationType === 'online'
        ? 'Online Video Conference'
        : (event.venueOrLink || 'In-Person Venue');

    ctx.fillStyle = '#0d9488';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('DATE & TIME', 164, cursorY + 48);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(dateText, 164, cursorY + 88, 750);

    ctx.fillStyle = '#0d9488';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('LOCATION / ACCESS', 164, cursorY + 150);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.fillText(venueText, 164, cursorY + 190, 750);

    // QR Code
    if (qrDataUrl) {
        const qrImg = await loadCanvasImage(qrDataUrl);
        const qrY = Math.max(cursorY + 280, 1295);
        ctx.drawImage(qrImg, (width - 270) / 2, qrY, 270, 270);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#475569';
        ctx.font = 'bold 24px Arial, sans-serif';
        ctx.fillText('Scan QR or open link to register', width / 2, qrY + 312);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 26px Arial, sans-serif';
    ctx.fillText('Join or Share This IEPSL Event', width / 2, 1730);
    ctx.font = '20px monospace';
    ctx.fillStyle = '#99f6e4';
    wrapCanvasText(ctx, shareUrl || '', width / 2, 1780, 920, 30, 2);
    ctx.textAlign = 'left';

    return {
        dataUrl: canvas.toDataURL('image/png'),
        blob: await canvasToBlob(canvas),
        filename: `IEPSL-Event-${event.slug || event._id}.png`
    };
}
