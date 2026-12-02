import React, { useState, useEffect } from 'react';
import {
    getMemberProfile,
    getMyCardShare,
    toggleMyCardShare,
    regenerateMyCardShare
} from '../../api/memberApi';
import {
    Download,
    CreditCard,
    User,
    Share2,
    Copy,
    Check,
    ExternalLink,
    ShieldCheck,
    MessageCircle,
    Smartphone,
    RefreshCw,
    Eye,
    EyeOff
} from 'lucide-react';
import { getAssetUrl } from '../../utils/helpers';
import {
    buildWhatsAppShareUrl,
    generateMemberLandscapeCard,
    generateMemberStatusStoryPoster,
    generateQrDataUrl,
    getMemberShareUrls,
    shareWithNativeOrCopy,
    triggerBlobDownload
} from '../../utils/shareHelpers';

export default function MembershipCard() {
    const [profile, setProfile] = useState(null);
    const [shareInfo, setShareInfo] = useState(null);
    const [cardShareEnabled, setCardShareEnabled] = useState(true);
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [downloading, setDownloading] = useState('');
    const [togglingShare, setTogglingShare] = useState(false);
    const [regenerating, setRegenerating] = useState(false);
    const [notice, setNotice] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadProfile();
    }, []);

    const syncQrForToken = async (token) => {
        if (!token) return;
        const { directUrl } = getMemberShareUrls(token);
        const dataUrl = await generateQrDataUrl(directUrl, 260);
        setQrDataUrl(dataUrl);
    };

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
                const enabled = shareRes?.data?.cardShareEnabled !== undefined
                    ? shareRes.data.cardShareEnabled
                    : user.cardShareEnabled !== false;
                setCardShareEnabled(enabled);

                const urls = getMemberShareUrls(token);
                setShareInfo({
                    ...(shareRes?.data || {}),
                    cardShareToken: token,
                    ...urls
                });

                await syncQrForToken(token);
            }
        } catch (error) {
            console.error('Error loading profile:', error);
        } finally {
            setLoading(false);
        }
    };

    const token = shareInfo?.cardShareToken || profile?.cardShareToken || profile?.membershipId || '';
    const { directUrl, richShareUrl } = getMemberShareUrls(token);

    const effectiveStatusLabel = profile?.standing?.effectiveStatus === 'arrears_due'
        ? 'Arrears Due'
        : profile?.status === 'approved'
            ? 'Active'
            : (profile?.status || 'Pending');

    const whatsappMessage = profile
        ? [
            `My IEPSL Membership Status: *${String(effectiveStatusLabel).toUpperCase()}*`,
            `Name: ${profile.personalDetails?.fullName || profile.personalDetails?.nameWithInitials}`,
            `Category: ${profile.category?.name || 'Member'}`,
            `Membership ID: ${profile.membershipId}`,
            `Verify Live Status: ${richShareUrl}`
        ].join('\n')
        : '';

    const handleCopyLink = async () => {
        if (!richShareUrl) return;
        try {
            await navigator.clipboard.writeText(richShareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            window.prompt('Copy your membership verification link:', richShareUrl);
        }
    };

    const handleToggleSharing = async () => {
        try {
            setTogglingShare(true);
            const res = await toggleMyCardShare(!cardShareEnabled);
            if (res.success) {
                setCardShareEnabled(res.data.cardShareEnabled);
                setNotice(res.message);
                setTimeout(() => setNotice(''), 3500);
            }
        } catch (err) {
            setNotice(err.message || 'Failed to update sharing status.');
        } finally {
            setTogglingShare(false);
        }
    };

    const handleRegenerateLink = async () => {
        if (!window.confirm('Generate a new share link? Anyone holding the previous link will no longer be able to view your status.')) return;
        try {
            setRegenerating(true);
            const res = await regenerateMyCardShare();
            if (res.success) {
                const newToken = res.data.cardShareToken;
                setCardShareEnabled(res.data.cardShareEnabled);
                setShareInfo((prev) => ({
                    ...(prev || {}),
                    cardShareToken: newToken,
                    ...getMemberShareUrls(newToken)
                }));
                await syncQrForToken(newToken);
                setNotice(res.message);
                setTimeout(() => setNotice(''), 3500);
            }
        } catch (err) {
            setNotice(err.message || 'Failed to regenerate share link.');
        } finally {
            setRegenerating(false);
        }
    };

    const handleDownloadLandscapeCard = async () => {
        if (!profile) return;
        try {
            setDownloading('card');
            const result = await generateMemberLandscapeCard({ profile, qrDataUrl });
            triggerBlobDownload(result.dataUrl, result.filename);
        } finally {
            setDownloading('');
        }
    };

    const handleDownloadStatusPoster = async () => {
        if (!profile) return;
        try {
            setDownloading('story');
            const result = await generateMemberStatusStoryPoster({
                profile,
                qrDataUrl,
                shareUrl: richShareUrl
            });
            triggerBlobDownload(result.dataUrl, result.filename);
        } finally {
            setDownloading('');
        }
    };

    const handleNativeShare = async () => {
        if (!profile || !richShareUrl) return;
        try {
            setDownloading('share');
            const story = await generateMemberStatusStoryPoster({
                profile,
                qrDataUrl,
                shareUrl: richShareUrl
            });
            const outcome = await shareWithNativeOrCopy({
                title: `IEPSL Membership Status — ${profile.personalDetails?.nameWithInitials}`,
                text: whatsappMessage,
                url: richShareUrl,
                blob: story.blob,
                filename: story.filename
            });
            if (outcome === 'copied') {
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
            }
        } finally {
            setDownloading('');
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

    return (
        <div className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">Membership Card &amp; Status Share</h2>
                    <p className="text-gray-600 mt-1">
                        Share your live membership status to WhatsApp Status or download your unique card &amp; story poster.
                    </p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <a
                        href={cardShareEnabled ? buildWhatsAppShareUrl(whatsappMessage) : '#'}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                            if (!cardShareEnabled) {
                                e.preventDefault();
                                setNotice('Enable Public Status Sharing below before sharing on WhatsApp.');
                            }
                        }}
                        className={`btn ${cardShareEnabled ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'btn-outline opacity-50 cursor-not-allowed'}`}
                    >
                        <MessageCircle className="w-4 h-4 mr-2" />
                        Share on WhatsApp
                    </a>
                    <button
                        type="button"
                        onClick={handleDownloadStatusPoster}
                        disabled={Boolean(downloading)}
                        className="btn btn-secondary"
                    >
                        <Smartphone className="w-4 h-4 mr-2" />
                        {downloading === 'story' ? 'Generating...' : 'WhatsApp Status Image (9:16)'}
                    </button>
                    <button
                        type="button"
                        onClick={handleDownloadLandscapeCard}
                        disabled={Boolean(downloading)}
                        className="btn btn-primary"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        {downloading === 'card' ? 'Generating...' : 'Download Card (.png)'}
                    </button>
                </div>
            </div>

            {notice && (
                <div className="rounded-lg border border-primary-300 bg-primary-50 px-4 py-3 text-sm text-primary-900">
                    {notice}
                </div>
            )}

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
                            {directUrl && (
                                <a
                                    href={directUrl}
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

                {/* Public Share Link & Controls */}
                {richShareUrl && (
                    <div className="card">
                        <div className="card-body space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h4 className="font-semibold flex items-center gap-2 text-gray-900">
                                    <ShieldCheck className="w-5 h-5 text-primary-600" />
                                    WhatsApp &amp; Public Status Link Controls
                                </h4>
                                <span className={`badge ${cardShareEnabled ? 'badge-success' : 'badge-warning'}`}>
                                    {cardShareEnabled ? 'Sharing Active' : 'Sharing Paused'}
                                </span>
                            </div>

                            <p className="text-sm text-gray-600">
                                Share this link on WhatsApp Status, LinkedIn, or with employers so anyone opening it sees your live IEPSL membership status (with rich link preview metadata). Or download the 9:16 WhatsApp Status image above to post directly as a story.
                            </p>

                            <div className="flex flex-col sm:flex-row gap-2">
                                <input
                                    type="text"
                                    readOnly
                                    value={richShareUrl}
                                    onClick={(e) => e.target.select()}
                                    className="input flex-1 text-xs font-mono bg-gray-50"
                                />
                                <button type="button" onClick={handleCopyLink} className="btn btn-primary btn-sm shrink-0">
                                    {copied ? <Check className="w-4 h-4 mr-1.5" /> : <Copy className="w-4 h-4 mr-1.5" />}
                                    {copied ? 'Copied!' : 'Copy Share Link'}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleNativeShare}
                                    disabled={!cardShareEnabled || Boolean(downloading)}
                                    className="btn btn-outline btn-sm shrink-0"
                                >
                                    <Share2 className="w-4 h-4 mr-1.5" />
                                    Share
                                </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={handleToggleSharing}
                                    disabled={togglingShare}
                                    className="btn btn-sm btn-outline"
                                >
                                    {cardShareEnabled ? <EyeOff className="w-3.5 h-3.5 mr-1.5" /> : <Eye className="w-3.5 h-3.5 mr-1.5" />}
                                    {cardShareEnabled ? 'Pause Public Sharing' : 'Resume Public Sharing'}
                                </button>

                                <button
                                    type="button"
                                    onClick={handleRegenerateLink}
                                    disabled={regenerating}
                                    className="btn btn-sm btn-ghost text-gray-700"
                                >
                                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                                    {regenerating ? 'Regenerating...' : 'Regenerate Share Link'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
