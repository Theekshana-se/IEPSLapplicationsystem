import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { verifyPublicMemberCard } from '../api/memberApi';
import { getAssetUrl } from '../utils/helpers';
import { buildWhatsAppShareUrl, getMemberShareUrls } from '../utils/shareHelpers';
import {
    ShieldCheck,
    AlertTriangle,
    XCircle,
    User,
    Award,
    Calendar,
    MapPin,
    CheckCircle2,
    Clock,
    Share2,
    MessageCircle,
    Copy,
    Check,
    EyeOff
} from 'lucide-react';
import logo from '../assets/IEPSL.png';

export default function PublicMemberStatus() {
    const { identifier } = useParams();
    const [member, setMember] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isPaused, setIsPaused] = useState(false);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        const load = async () => {
            try {
                setLoading(true);
                setIsPaused(false);
                const res = await verifyPublicMemberCard(identifier);
                if (res.success) {
                    setMember(res.data);
                }
            } catch (err) {
                if (err.response?.data?.disabled) {
                    setIsPaused(true);
                }
                setError(err.message || 'Invalid or expired membership verification link.');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, [identifier]);

    const { richShareUrl } = getMemberShareUrls(identifier);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(richShareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            window.prompt('Copy verification link:', richShareUrl);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="spinner w-12 h-12" />
            </div>
        );
    }

    if (error || !member) {
        return (
            <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
                <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-md w-full text-center shadow-sm space-y-4">
                    {isPaused ? (
                        <EyeOff className="w-14 h-14 text-amber-500 mx-auto" />
                    ) : (
                        <XCircle className="w-14 h-14 text-red-500 mx-auto" />
                    )}
                    <h2 className="text-2xl font-bold text-gray-900">
                        {isPaused ? 'Public Sharing Paused' : 'Verification Failed'}
                    </h2>
                    <p className="text-sm text-gray-600">{error || 'Member record not found.'}</p>
                    <Link to="/" className="btn btn-primary">Return to IEPSL Home</Link>
                </div>
            </div>
        );
    }

    const getStandingConfig = () => {
        if (member.effectiveStatus === 'active') {
            return {
                bg: 'bg-emerald-50 border-emerald-200 text-emerald-900',
                badge: 'bg-emerald-600 text-white',
                icon: ShieldCheck,
                label: 'Active Member — Good Standing'
            };
        }
        if (member.effectiveStatus === 'arrears_due') {
            return {
                bg: 'bg-amber-50 border-amber-200 text-amber-900',
                badge: 'bg-amber-600 text-white',
                icon: AlertTriangle,
                label: 'Registered — Annual Renewal Arrears Due'
            };
        }
        if (member.effectiveStatus === 'pending') {
            return {
                bg: 'bg-blue-50 border-blue-200 text-blue-900',
                badge: 'bg-blue-600 text-white',
                icon: Clock,
                label: 'Application Under Review'
            };
        }
        return {
            bg: 'bg-red-50 border-red-200 text-red-900',
            badge: 'bg-red-600 text-white',
            icon: XCircle,
            label: `Inactive (${member.status})`
        };
    };

    const standingCfg = getStandingConfig();
    const StandingIcon = standingCfg.icon;

    const forwardText = [
        `IEPSL Membership Verification: ${member.fullName || member.nameWithInitials}`,
        `Membership ID: ${member.membershipId || 'Pending'}`,
        `Status: ${standingCfg.label}`,
        `Verify: ${richShareUrl}`
    ].join('\n');

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-primary-50 flex flex-col">
            <header className="bg-white border-b border-gray-200">
                <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
                    <Link to="/" className="flex items-center gap-3">
                        <img src={logo} alt="IEPSL Logo" className="h-10 w-auto" />
                        <div>
                            <h1 className="text-lg font-bold text-gray-900">IEPSL Official Verification</h1>
                            <p className="text-xs text-gray-500">Institute of Environmental Professionals Sri Lanka</p>
                        </div>
                    </Link>
                    <div className="flex items-center gap-2">
                        <a
                            href={buildWhatsAppShareUrl(forwardText)}
                            target="_blank"
                            rel="noreferrer"
                            className="btn btn-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                        >
                            <MessageCircle className="w-3.5 h-3.5 mr-1" />
                            WhatsApp
                        </a>
                        <button type="button" onClick={handleCopy} className="btn btn-xs btn-outline">
                            {copied ? <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                            {copied ? 'Copied' : 'Copy Link'}
                        </button>
                    </div>
                </div>
            </header>

            <main className="max-w-3xl mx-auto px-6 py-10 flex-1 w-full space-y-6">
                <div className={`rounded-2xl border p-6 flex items-center gap-4 ${standingCfg.bg}`}>
                    <StandingIcon className="w-10 h-10 shrink-0" />
                    <div className="flex-1">
                        <p className="text-xs uppercase font-bold tracking-wider opacity-75">Verified Membership Status</p>
                        <h2 className="text-2xl font-extrabold mt-0.5">{standingCfg.label}</h2>
                        <p className="text-sm mt-1 opacity-90">{member.standingReason}</p>
                    </div>
                    <span className={`hidden sm:inline-block px-3 py-1 rounded-full text-xs font-bold shrink-0 ${standingCfg.badge}`}>
                        Live Record
                    </span>
                </div>

                <div className="bg-white rounded-2xl border border-gray-200 shadow-lg overflow-hidden">
                    <div className="bg-gradient-to-r from-primary-700 to-teal-700 p-6 text-white flex flex-col sm:flex-row sm:items-center gap-5">
                        <div className="w-24 h-24 rounded-2xl overflow-hidden bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                            {member.profilePhoto ? (
                                <img src={getAssetUrl(member.profilePhoto)} alt={member.fullName} className="w-full h-full object-cover" />
                            ) : (
                                <User className="w-12 h-12 text-white" />
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-xs uppercase tracking-wider text-teal-100">IEPSL Member</p>
                            <h3 className="text-2xl font-bold break-words">{member.fullName || member.nameWithInitials}</h3>
                            <div className="flex flex-wrap items-center gap-2 mt-2">
                                <span className="px-3 py-1 rounded-full bg-white/20 font-mono text-sm font-bold">
                                    {member.membershipId || 'Pending ID'}
                                </span>
                                {member.category?.name && (
                                    <span className="px-3 py-1 rounded-full bg-white/20 text-xs font-semibold">
                                        {member.category.name}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                        <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 flex items-center gap-3">
                            <Award className="w-5 h-5 text-primary-600 shrink-0" />
                            <div>
                                <p className="text-xs text-gray-500">Category</p>
                                <p className="font-semibold text-gray-900">{member.category?.name || 'Standard Member'}</p>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 flex items-center gap-3">
                            <MapPin className="w-5 h-5 text-primary-600 shrink-0" />
                            <div>
                                <p className="text-xs text-gray-500">District</p>
                                <p className="font-semibold text-gray-900">{member.district || 'N/A'}</p>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 flex items-center gap-3">
                            <Calendar className="w-5 h-5 text-primary-600 shrink-0" />
                            <div>
                                <p className="text-xs text-gray-500">Member Since</p>
                                <p className="font-semibold text-gray-900">{member.memberSince || 'N/A'}</p>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 flex items-center gap-3">
                            <CheckCircle2 className={`w-5 h-5 shrink-0 ${member.currentYearPaid ? 'text-emerald-600' : 'text-amber-600'}`} />
                            <div>
                                <p className="text-xs text-gray-500">{member.currentYear} Renewal Status</p>
                                <p className="font-semibold text-gray-900">
                                    {member.currentYearPaid ? `Paid (${member.currentYear})` : `Pending / Due (Last paid: ${member.latestPaidYear || 'N/A'})`}
                                </p>
                            </div>
                        </div>
                    </div>

                    <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 text-xs text-gray-500 flex flex-wrap items-center justify-between gap-2">
                        <span>Verified at: {new Date(member.verifiedAt).toLocaleString()}</span>
                        <span className="inline-flex items-center gap-1">
                            <Share2 className="w-3.5 h-3.5" />
                            Public verification hides sensitive personal contact data.
                        </span>
                    </div>
                </div>
            </main>
        </div>
    );
}
