import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { getMemberProfile, getMyCardShare } from '../../api/memberApi';
import { Download, CreditCard, User, Share2, Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { getAssetUrl } from '../../utils/helpers';

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
    });
}

export default function MembershipCard() {
    const [profile, setProfile] = useState(null);
    const [shareInfo, setShareInfo] = useState(null);
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            const [profileRes, shareRes] = await Promise.all([
                getMemberProfile(),
                getMyCardShare().catch(() => null)
            ]);
            if (profileRes.success) {
                const user = profileRes.data.user;
                setProfile(user);

                const token = shareRes?.data?.cardShareToken || user.cardShareToken || user.membershipId;
                const publicUrl = `${window.location.origin}/member-status/${token}`;
                setShareInfo({
                    ...(shareRes?.data || {}),
                    publicUrl
                });

                if (token) {
                    const dataUrl = await QRCode.toDataURL(publicUrl, {
                        width: 240,
                        margin: 1,
                        color: { dark: '#0f172a', light: '#ffffff' }
                    });
                    setQrDataUrl(dataUrl);
                }
            }
        } catch (error) {
            console.error('Error loading profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const publicUrl = shareInfo?.publicUrl || (
        profile?.cardShareToken || profile?.membershipId
            ? `${window.location.origin}/member-status/${profile.cardShareToken || profile.membershipId}`
            : ''
    );

    const handleCopyLink = async () => {
        if (!publicUrl) return;
        try {
            await navigator.clipboard.writeText(publicUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            window.prompt('Copy your membership verification link:', publicUrl);
        }
    };

    const handleShare = async () => {
        if (!publicUrl) return;
        if (navigator.share) {
            try {
                await navigator.share({
                    title: `IEPSL Membership Card — ${profile?.personalDetails?.nameWithInitials}`,
                    text: `Verify my IEPSL Membership Status (${profile?.membershipId})`,
                    url: publicUrl
                });
                return;
            } catch {
                // Fall back to copy
            }
        }
        handleCopyLink();
    };

    const handleDownloadCard = async () => {
        if (!profile) return;
        try {
            setDownloading(true);
            const canvas = document.createElement('canvas');
            const width = 1080;
            const height = 660;
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');

            // Background gradient
            const grad = ctx.createLinearGradient(0, 0, width, height);
            grad.addColorStop(0, '#0f766e');
            grad.addColorStop(0.55, '#0d9488');
            grad.addColorStop(1, '#115e59');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, width, height);

            // Decorative translucent circles
            ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
            ctx.beginPath();
            ctx.arc(width - 80, 60, 220, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(80, height - 40, 180, 0, Math.PI * 2);
            ctx.fill();

            // Header
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 42px Arial, sans-serif';
            ctx.fillText('IEPSL', 56, 78);
            ctx.font = '20px Arial, sans-serif';
            ctx.fillStyle = '#ccfbf1';
            ctx.fillText('Institute of Environmental Professionals Sri Lanka', 56, 112);

            // Category Pill
            const catText = (profile.category?.name || 'Member').toUpperCase();
            ctx.font = 'bold 18px Arial, sans-serif';
            const catWidth = ctx.measureText(catText).width + 36;
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.fillRect(width - catWidth - 56, 48, catWidth, 40);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(catText, width - catWidth - 38, 74);

            // Photo Box
            const photoX = 56;
            const photoY = 165;
            const photoSize = 180;
            ctx.fillStyle = 'rgba(255,255,255,0.16)';
            ctx.fillRect(photoX, photoY, photoSize, photoSize);
            if (profile.documents?.profilePhoto) {
                try {
                    const photoImg = await loadImage(getAssetUrl(profile.documents.profilePhoto));
                    ctx.save();
                    ctx.beginPath();
                    ctx.rect(photoX, photoY, photoSize, photoSize);
                    ctx.clip();
                    ctx.drawImage(photoImg, photoX, photoY, photoSize, photoSize);
                    ctx.restore();
                } catch {
                    // Fallback placeholder
                }
            }

            // Member Details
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

            // QR Code
            if (qrDataUrl) {
                const qrImg = await loadImage(qrDataUrl);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(width - 236, height - 256, 180, 180);
                ctx.drawImage(qrImg, width - 226, height - 246, 160, 160);
                ctx.fillStyle = '#ccfbf1';
                ctx.font = '14px Arial, sans-serif';
                ctx.fillText('Scan to verify status', width - 216, height - 54);
            }

            // Footer
            ctx.strokeStyle = 'rgba(255,255,255,0.28)';
            ctx.beginPath();
            ctx.moveTo(56, height - 88);
            ctx.lineTo(width - 260, height - 88);
            ctx.stroke();

            ctx.fillStyle = '#ccfbf1';
            ctx.font = '16px Arial, sans-serif';
            ctx.fillText('Official IEPSL Digital Membership Card — Verify live standing via QR or share link', 56, height - 50);

            const link = document.createElement('a');
            link.download = `IEPSL-Card-${profile.membershipId || 'Member'}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
        } catch (err) {
            console.error('Error generating card image:', err);
        } finally {
            setDownloading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="spinner w-12 h-12"></div>
            </div>
        );
    }

    if (!profile?.membershipId) {
        return (
            <div className="text-center py-12">
                <CreditCard className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-gray-700 mb-2">Membership Card Not Available</h3>
                <p className="text-gray-600">
                    Your membership card will be available once your application is active.
                </p>
            </div>
        );
    }

    const effectiveStatusLabel = profile.standing?.effectiveStatus === 'arrears_due'
        ? 'Arrears Due'
        : profile.status === 'approved'
            ? 'Active'
            : profile.status;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">Membership Card</h2>
                    <p className="text-gray-600 mt-1">Download your unique card image or share your live verification link</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={handleCopyLink}
                        className="btn btn-outline"
                    >
                        {copied ? <Check className="w-4 h-4 mr-2 text-emerald-600" /> : <Copy className="w-4 h-4 mr-2" />}
                        {copied ? 'Link Copied' : 'Copy Status Link'}
                    </button>
                    <button
                        type="button"
                        onClick={handleShare}
                        className="btn btn-outline"
                    >
                        <Share2 className="w-4 h-4 mr-2" />
                        Share Status
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadCard}
                        disabled={downloading}
                        className="btn btn-primary"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        {downloading ? 'Generating PNG...' : 'Download Card Image'}
                    </button>
                </div>
            </div>

            <div className="max-w-2xl mx-auto space-y-6">
                <div className="relative bg-gradient-to-br from-primary-600 to-primary-800 rounded-2xl shadow-2xl overflow-hidden">
                    <div className="absolute inset-0 opacity-10">
                        <div className="absolute top-0 right-0 w-64 h-64 bg-white rounded-full -translate-y-32 translate-x-32"></div>
                        <div className="absolute bottom-0 left-0 w-48 h-48 bg-white rounded-full translate-y-24 -translate-x-24"></div>
                    </div>

                    <div className="relative p-8 text-white">
                        <div className="flex items-start justify-between mb-6 gap-4">
                            <div>
                                <h3 className="text-2xl font-bold">IEPSL</h3>
                                <p className="text-sm text-primary-100">Institute of Environmental Professionals Sri Lanka</p>
                                {profile.category?.name && (
                                    <span className="inline-block mt-2 px-3 py-1 rounded-full bg-white/20 text-xs font-bold uppercase tracking-wider">
                                        {profile.category.name}
                                    </span>
                                )}
                            </div>
                            {qrDataUrl ? (
                                <div className="bg-white p-1.5 rounded-xl shadow-md shrink-0">
                                    <img src={qrDataUrl} alt="Verification QR" className="w-20 h-20" />
                                </div>
                            ) : (
                                <div className="w-16 h-16 bg-white rounded-lg flex items-center justify-center">
                                    <CreditCard className="w-10 h-10 text-primary-600" />
                                </div>
                            )}
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center gap-4">
                                <div className="w-20 h-20 rounded-xl overflow-hidden bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                                    {profile.documents?.profilePhoto ? (
                                        <img
                                            src={getAssetUrl(profile.documents.profilePhoto)}
                                            alt="Profile"
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <User className="w-10 h-10 text-white" />
                                    )}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs text-primary-100 uppercase tracking-wide mb-1">Member Name</p>
                                    <p className="text-2xl font-bold break-words">{profile.personalDetails?.fullName}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-primary-100 uppercase tracking-wide mb-1">Membership ID</p>
                                    <p className="text-lg font-mono font-semibold">{profile.membershipId}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-primary-100 uppercase tracking-wide mb-1">Current Status</p>
                                    <p className="text-lg font-semibold capitalize">{effectiveStatusLabel}</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className="text-xs text-primary-100 uppercase tracking-wide mb-1">District</p>
                                    <p className="text-lg">{profile.personalDetails?.district}</p>
                                </div>
                                <div>
                                    <p className="text-xs text-primary-100 uppercase tracking-wide mb-1">Member Since</p>
                                    <p className="text-lg">{new Date(profile.createdAt).getFullYear()}</p>
                                </div>
                            </div>
                        </div>

                        <div className="mt-6 pt-5 border-t border-primary-400 flex flex-wrap items-center justify-between gap-2">
                            <p className="text-xs text-primary-100">
                                This card certifies that the holder is a registered member of IEPSL
                            </p>
                            {publicUrl && (
                                <a
                                    href={publicUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs font-semibold text-white underline inline-flex items-center gap-1"
                                >
                                    Open Public Status <ExternalLink className="w-3 h-3" />
                                </a>
                            )}
                        </div>
                    </div>
                </div>

                {/* Public Share Link Box */}
                {publicUrl && (
                    <div className="card">
                        <div className="card-body space-y-3">
                            <h4 className="font-semibold flex items-center gap-2 text-gray-900">
                                <ShieldCheck className="w-5 h-5 text-primary-600" />
                                Shareable Live Membership Verification Link
                            </h4>
                            <p className="text-sm text-gray-600">
                                Share this unique link or QR code with employers, institutions, or IEPSL staff so they can verify your live membership status.
                            </p>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    readOnly
                                    value={publicUrl}
                                    className="input flex-1 text-xs font-mono bg-gray-50"
                                />
                                <button type="button" onClick={handleCopyLink} className="btn btn-primary btn-sm shrink-0">
                                    {copied ? 'Copied!' : 'Copy Link'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
