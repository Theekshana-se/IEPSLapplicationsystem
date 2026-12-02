import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getEventById, checkEventEligibility, registerForEvent, requestJoinEvent } from '../api/eventApi';
import { getAssetUrl } from '../utils/helpers';
import {
    Calendar,
    Clock,
    MapPin,
    Award,
    Shield,
    CreditCard,
    Upload,
    CheckCircle2,
    ArrowLeft,
    AlertCircle,
    Lock,
    UserCheck,
    Send,
    Image as ImageIcon,
    Share2,
    MessageCircle
} from 'lucide-react';
import logo from '../assets/IEPSL.png';
import EventShareModal from '../components/EventShareModal';
import { buildWhatsAppShareUrl, getEventShareUrls } from '../utils/shareHelpers';
import { useAuth } from '../context/AuthContext';

export default function EventDetailPage() {
    const { user, isAuthenticated } = useAuth();
    const { id } = useParams();
    const [event, setEvent] = useState(null);
    const [eligibility, setEligibility] = useState(null);
    const [forceRequestMode, setForceRequestMode] = useState(false);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [regSuccess, setRegSuccess] = useState(null);
    const [selectedGalleryImage, setSelectedGalleryImage] = useState('');
    const [showShareModal, setShowShareModal] = useState(false);

    // Form state
    const [participant, setParticipant] = useState({
        fullName: '',
        email: '',
        phone: '',
        nicNumber: '',
        organization: '',
        designation: '',
        membershipId: ''
    });

    // Separate Non-Active Member Request fields
    const [joinRequest, setJoinRequest] = useState({
        reason: '',
        additionalNotes: ''
    });

    // Payment state
    const [paymentMethod, setPaymentMethod] = useState('gateway');
    const [cardDetails, setCardDetails] = useState({
        cardNumber: '',
        cardHolderName: '',
        expiry: '',
        cvv: ''
    });
    const [paymentProof, setPaymentProof] = useState(null);

    useEffect(() => {
        if (user) {
            setParticipant({
                fullName: user.name || user.personalDetails?.fullName || user.personalDetails?.nameWithInitials || user.nameWithInitials || '',
                email: user.email || user.personalDetails?.personalEmail || '',
                phone: user.phone || user.personalDetails?.mobileNumber || '',
                nicNumber: user.personalDetails?.nicNumber || '',
                organization: user.professionalDetails?.presentEmployment || '',
                designation: user.professionalDetails?.designation || '',
                membershipId: user.membershipId || ''
            });
        }
    }, [user]);

    useEffect(() => {
        loadEventAndEligibility();
    }, [id]);

    const loadEventAndEligibility = async () => {
        try {
            setLoading(true);
            const [eventRes, eligRes] = await Promise.all([
                getEventById(id),
                checkEventEligibility(id, {}).catch(() => null)
            ]);
            if (eventRes.success) {
                setEvent(eventRes.data);
                const gallery = [
                    ...(eventRes.data.coverImage ? [eventRes.data.coverImage] : []),
                    ...(eventRes.data.images || [])
                ];
                if (gallery.length > 0) setSelectedGalleryImage(gallery[0]);
            }
            if (eligRes?.success) {
                setEligibility(eligRes.data);
            }
        } catch (err) {
            setErrorMsg(err.message || 'Failed to load event details.');
        } finally {
            setLoading(false);
        }
    };

    const recheckEligibilityByEmailOrId = async () => {
        if (!participant.email && !participant.membershipId) return;
        try {
            const res = await checkEventEligibility(id, {
                email: participant.email,
                membershipId: participant.membershipId
            });
            if (res.success) {
                setEligibility(res.data);
            }
        } catch {
            // Keep existing eligibility
        }
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        setErrorMsg('');

        if (!participant.fullName || !participant.email || !participant.phone) {
            setErrorMsg('Please fill in your name, email, and phone number.');
            return;
        }

        try {
            setSubmitting(true);
            let payload;

            if (event.isPaid && paymentMethod === 'bank_transfer') {
                payload = new FormData();
                Object.keys(participant).forEach((key) => {
                    if (participant[key]) payload.append(key, participant[key]);
                });
                payload.append('paymentMethod', 'bank_transfer');
                if (paymentProof) payload.append('paymentProof', paymentProof);
            } else {
                payload = {
                    ...participant,
                    paymentMethod: event.isPaid ? 'gateway' : 'none',
                    cardDetails: event.isPaid ? cardDetails : undefined
                };
            }

            const res = await registerForEvent(event._id, payload);
            if (res.success) {
                setRegSuccess(res.data);
            }
        } catch (err) {
            if (err.response?.data?.data?.mode === 'non_active_request') {
                setForceRequestMode(true);
                setEligibility((prev) => ({
                    ...(prev || {}),
                    mode: 'non_active_request',
                    canJoinNormally: false,
                    canRequestJoin: true,
                    reason: err.message
                }));
            }
            setErrorMsg(err.message || 'Registration failed. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleRequestJoin = async (e) => {
        e.preventDefault();
        setErrorMsg('');

        if (!participant.fullName || !participant.email || !participant.phone || !joinRequest.reason.trim()) {
            setErrorMsg('Please fill in your full name, email, contact number, and reason for requesting to join.');
            return;
        }

        try {
            setSubmitting(true);
            const res = await requestJoinEvent(event._id, {
                ...participant,
                reason: joinRequest.reason.trim(),
                additionalNotes: joinRequest.additionalNotes.trim()
            });
            if (res.success) {
                setRegSuccess({
                    ...res.data,
                    isJoinRequest: true
                });
            }
        } catch (err) {
            setErrorMsg(err.message || 'Failed to submit join request.');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (!event) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
                <h2 className="text-2xl font-bold text-gray-800">Event Not Found</h2>
                <Link to="/events" className="mt-4 btn btn-primary">Back to Events</Link>
            </div>
        );
    }

    const allEventImages = Array.from(new Set([
        ...(event.coverImage ? [event.coverImage] : []),
        ...(event.images || [])
    ]));

    const isRestricted = eligibility?.mode === 'restricted';
    const showNonActiveForm = !isRestricted && (forceRequestMode || eligibility?.mode === 'non_active_request');
    const existingReg = eligibility?.existingRegistration;

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm">
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-3">
                        <img src={logo} alt="IEPSL Logo" className="h-10 w-auto" />
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">IEPSL</h1>
                            <p className="text-xs text-gray-600">Events & Conferences</p>
                        </div>
                    </Link>
                    <Link to="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
                        <ArrowLeft className="w-4 h-4" /> All Events
                    </Link>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 py-10 flex-1 w-full">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left Column: Event Overview & Image Gallery */}
                    <div className="lg:col-span-7 space-y-6">
                        {allEventImages.length > 0 && (
                            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
                                <div className="aspect-video w-full bg-gray-100">
                                    <img
                                        src={getAssetUrl(selectedGalleryImage || allEventImages[0])}
                                        alt={event.title}
                                        className="w-full h-full object-cover"
                                    />
                                </div>
                                {allEventImages.length > 1 && (
                                    <div className="p-4 border-t border-gray-100">
                                        <div className="flex items-center gap-2 text-xs font-semibold text-gray-600 mb-2">
                                            <ImageIcon className="w-4 h-4 text-primary-600" />
                                            Event Gallery ({allEventImages.length} images)
                                        </div>
                                        <div className="flex flex-wrap gap-2">
                                            {allEventImages.map((img, idx) => (
                                                <button
                                                    key={idx}
                                                    type="button"
                                                    onClick={() => setSelectedGalleryImage(img)}
                                                    className={`rounded-lg overflow-hidden border-2 transition-all ${
                                                        (selectedGalleryImage || allEventImages[0]) === img
                                                            ? 'border-primary-600'
                                                            : 'border-transparent opacity-75 hover:opacity-100'
                                                    }`}
                                                >
                                                    <img
                                                        src={getAssetUrl(img)}
                                                        alt={`Gallery ${idx + 1}`}
                                                        className="w-20 h-14 object-cover"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm space-y-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-teal-100 text-teal-800">
                                    {event.eventType?.replace('_', ' ')}
                                </span>
                                <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                                    {event.audienceType === 'all_members'
                                        ? 'Open to All Members'
                                        : event.audienceType === 'selected_members'
                                            ? 'Selected Members Only'
                                            : 'Open to Everyone'}
                                </span>
                                {event.isPaid ? (
                                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                                        LKR {event.fee?.toLocaleString()}
                                    </span>
                                ) : (
                                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                                        Complimentary / Free
                                    </span>
                                )}
                                {event.certificateAvailable && (
                                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-purple-100 text-purple-800">
                                        <Award className="w-3.5 h-3.5" /> Certificate Eligible
                                    </span>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-snug flex-1">
                                    {event.title}
                                </h1>
                                <div className="flex items-center gap-2 shrink-0">
                                    <a
                                        href={buildWhatsAppShareUrl(
                                            `*${event.title}*\nDate: ${new Date(event.startDate).toLocaleString()}\nRegister: ${getEventShareUrls(event).richShareUrl}`
                                        )}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                                    >
                                        <MessageCircle className="w-4 h-4 mr-1.5" />
                                        WhatsApp
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setShowShareModal(true)}
                                        className="btn btn-sm btn-outline"
                                    >
                                        <Share2 className="w-4 h-4 mr-1.5" />
                                        Share / Poster
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-primary-50 text-primary-700 rounded-xl"><Calendar className="w-5 h-5" /></div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Date</div>
                                        <div className="text-sm font-bold text-gray-900">
                                            {new Date(event.startDate).toLocaleDateString(undefined, {
                                                weekday: 'long',
                                                year: 'numeric',
                                                month: 'long',
                                                day: 'numeric'
                                            })}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-primary-50 text-primary-700 rounded-xl"><Clock className="w-5 h-5" /></div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Time</div>
                                        <div className="text-sm font-bold text-gray-900">
                                            {new Date(event.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl"><MapPin className="w-5 h-5" /></div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Location</div>
                                        <div className="text-sm font-bold text-gray-900 capitalize">
                                            {event.locationType === 'online' ? 'Online Video Conference' : event.venueOrLink || 'In-Person Venue'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl"><Shield className="w-5 h-5" /></div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Organizer</div>
                                        <div className="text-sm font-bold text-gray-900">{event.organizer || 'IEPSL Secretariat'}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="pt-6 border-t border-gray-100 space-y-4">
                                <h3 className="text-base font-bold text-gray-900">About this Session</h3>
                                <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-line">{event.description}</p>
                                {event.content && (
                                    <div className="text-gray-700 text-sm leading-relaxed whitespace-pre-line pt-2">
                                        {event.content}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Registration / Non-Active Request Card */}
                    <div className="lg:col-span-5">
                        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm space-y-6 sticky top-24">
                            {regSuccess ? (
                                <div className="text-center space-y-4 py-4">
                                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                                        <CheckCircle2 className="w-10 h-10" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900">
                                        {regSuccess.isJoinRequest ? 'Join Request Sent to Admin!' : 'Registration Confirmed!'}
                                    </h3>
                                    <p className="text-sm text-gray-600">
                                        {regSuccess.isJoinRequest
                                            ? `Thank you, ${participant.fullName}. Your non-active member join request has been sent to IEPSL administration for approval.`
                                            : `Thank you, ${participant.fullName}. A confirmation notification has been sent to your email.`}
                                    </p>
                                    <div className="pt-4 flex flex-col gap-2">
                                        <Link to="/events" className="btn btn-primary w-full text-sm">Browse More Events</Link>
                                    </div>
                                </div>
                            ) : existingReg ? (
                                <div className="text-center space-y-3 py-4">
                                    <UserCheck className="w-12 h-12 text-primary-600 mx-auto" />
                                    <h3 className="text-lg font-bold text-gray-900">Already Registered / Requested</h3>
                                    <p className="text-sm text-gray-600">
                                        Status: <strong className="capitalize">{existingReg.registrationStatus?.replace(/_/g, ' ')}</strong>
                                    </p>
                                    <Link to="/member/events" className="btn btn-outline btn-sm">View in My Events</Link>
                                </div>
                            ) : isRestricted ? (
                                <div className="text-center space-y-4 py-4">
                                    <div className="w-14 h-14 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto">
                                        <Lock className="w-7 h-7" />
                                    </div>
                                    <h3 className="text-lg font-bold text-gray-900">Selected Members Only</h3>
                                    <p className="text-sm text-gray-600">{eligibility.reason}</p>
                                    {!isAuthenticated && (
                                        <Link to="/login" className="btn btn-primary btn-sm">Sign In as Invited Member</Link>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Mode Switch / Status Banner */}
                                    {eligibility?.mode === 'non_active_request' && (
                                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                                            <p className="font-bold">Non-Active Membership Detected</p>
                                            <p>{eligibility.reason}</p>
                                            <p className="font-medium">Please complete the separate join request form below so an administrator can review and handle your request.</p>
                                        </div>
                                    )}

                                    {eligibility?.canJoinNormally && eligibility?.canRequestJoin && (
                                        <div className="flex rounded-lg bg-gray-100 p-1 text-xs font-semibold">
                                            <button
                                                type="button"
                                                onClick={() => setForceRequestMode(false)}
                                                className={`flex-1 py-2 rounded-md transition-all ${!showNonActiveForm ? 'bg-white text-primary-700 shadow-sm' : 'text-gray-600'}`}
                                            >
                                                Standard Join
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setForceRequestMode(true)}
                                                className={`flex-1 py-2 rounded-md transition-all ${showNonActiveForm ? 'bg-white text-amber-700 shadow-sm' : 'text-gray-600'}`}
                                            >
                                                Non-Active Member Request
                                            </button>
                                        </div>
                                    )}

                                    <form onSubmit={showNonActiveForm ? handleRequestJoin : handleRegister} className="space-y-4">
                                        <div>
                                            <h3 className="text-lg font-bold text-gray-900">
                                                {showNonActiveForm ? 'Non-Active Member Join Request' : 'Register for Event'}
                                            </h3>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {showNonActiveForm
                                                    ? 'Submit this separate request form to IEPSL administration for approval.'
                                                    : 'Active members and eligible participants can confirm attendance below.'}
                                            </p>
                                        </div>

                                        {errorMsg && (
                                            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                                <span>{errorMsg}</span>
                                            </div>
                                        )}

                                        <div className="space-y-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                    Full Name <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    required
                                                    value={participant.fullName}
                                                    onChange={(e) => setParticipant({ ...participant, fullName: e.target.value })}
                                                    placeholder="e.g. Dr. Priyanga Jayakody"
                                                    className="input w-full text-sm py-2"
                                                />
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                        Email Address <span className="text-red-500">*</span>
                                                    </label>
                                                    <input
                                                        type="email"
                                                        required
                                                        value={participant.email}
                                                        onChange={(e) => setParticipant({ ...participant, email: e.target.value })}
                                                        onBlur={recheckEligibilityByEmailOrId}
                                                        placeholder="name@domain.com"
                                                        className="input w-full text-sm py-2"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                        Contact Number <span className="text-red-500">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        required
                                                        value={participant.phone}
                                                        onChange={(e) => setParticipant({ ...participant, phone: e.target.value })}
                                                        placeholder="0771234567"
                                                        className="input w-full text-sm py-2"
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-700 mb-1">NIC / Passport</label>
                                                    <input
                                                        type="text"
                                                        value={participant.nicNumber}
                                                        onChange={(e) => setParticipant({ ...participant, nicNumber: e.target.value })}
                                                        placeholder="Optional"
                                                        className="input w-full text-sm py-2"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-700 mb-1">Membership ID (if any)</label>
                                                    <input
                                                        type="text"
                                                        value={participant.membershipId}
                                                        onChange={(e) => setParticipant({ ...participant, membershipId: e.target.value })}
                                                        onBlur={recheckEligibilityByEmailOrId}
                                                        placeholder="e.g. M-011250"
                                                        className="input w-full text-sm py-2"
                                                    />
                                                </div>
                                            </div>

                                            <div>
                                                <label className="block text-xs font-semibold text-gray-700 mb-1">Organization / Employer</label>
                                                <input
                                                    type="text"
                                                    value={participant.organization}
                                                    onChange={(e) => setParticipant({ ...participant, organization: e.target.value })}
                                                    placeholder="Company or University"
                                                    className="input w-full text-sm py-2"
                                                />
                                            </div>
                                        </div>

                                        {showNonActiveForm ? (
                                            <div className="pt-3 border-t border-gray-100 space-y-3">
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                        Reason for Joining / Membership Status Note <span className="text-red-500">*</span>
                                                    </label>
                                                    <textarea
                                                        required
                                                        rows={3}
                                                        value={joinRequest.reason}
                                                        onChange={(e) => setJoinRequest({ ...joinRequest, reason: e.target.value })}
                                                        placeholder="Explain your current membership status (pending/renewal/lapsed) and why you wish to attend..."
                                                        className="input w-full text-sm"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                                                        Additional Details for Admin (Optional)
                                                    </label>
                                                    <textarea
                                                        rows={2}
                                                        value={joinRequest.additionalNotes}
                                                        onChange={(e) => setJoinRequest({ ...joinRequest, additionalNotes: e.target.value })}
                                                        placeholder="Any extra context for the event organizer..."
                                                        className="input w-full text-sm"
                                                    />
                                                </div>
                                            </div>
                                        ) : event.isPaid && (
                                            <div className="pt-4 border-t border-gray-100 space-y-4">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">Registration Fee</span>
                                                    <span className="text-sm font-extrabold text-primary-700">LKR {event.fee?.toLocaleString()}</span>
                                                </div>

                                                <div className="grid grid-cols-2 gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setPaymentMethod('gateway')}
                                                        className={`p-3 rounded-xl border text-xs font-bold text-center transition-all ${
                                                            paymentMethod === 'gateway'
                                                                ? 'border-primary-600 bg-primary-50 text-primary-800'
                                                                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                                                        }`}
                                                    >
                                                        <CreditCard className="w-4 h-4 mx-auto mb-1 text-primary-600" />
                                                        Online Card Gateway
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setPaymentMethod('bank_transfer')}
                                                        className={`p-3 rounded-xl border text-xs font-bold text-center transition-all ${
                                                            paymentMethod === 'bank_transfer'
                                                                ? 'border-primary-600 bg-primary-50 text-primary-800'
                                                                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                                                        }`}
                                                    >
                                                        <Upload className="w-4 h-4 mx-auto mb-1 text-teal-600" />
                                                        Bank Deposit Slip
                                                    </button>
                                                </div>

                                                {paymentMethod === 'gateway' ? (
                                                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 space-y-2.5">
                                                        <div className="flex items-center justify-between text-[11px] text-gray-500">
                                                            <span className="flex items-center gap-1"><Lock className="w-3 h-3 text-emerald-600" /> 256-Bit SSL Encrypted</span>
                                                            <span>Visa / Mastercard</span>
                                                        </div>
                                                        <input
                                                            type="text"
                                                            placeholder="Card Number (4242 •••• •••• 4242)"
                                                            value={cardDetails.cardNumber}
                                                            onChange={(e) => setCardDetails({ ...cardDetails, cardNumber: e.target.value })}
                                                            className="input w-full text-xs py-2 bg-white"
                                                        />
                                                        <div className="grid grid-cols-2 gap-2">
                                                            <input
                                                                type="text"
                                                                placeholder="MM / YY"
                                                                value={cardDetails.expiry}
                                                                onChange={(e) => setCardDetails({ ...cardDetails, expiry: e.target.value })}
                                                                className="input w-full text-xs py-2 bg-white"
                                                            />
                                                            <input
                                                                type="password"
                                                                maxLength={4}
                                                                placeholder="CVV"
                                                                value={cardDetails.cvv}
                                                                onChange={(e) => setCardDetails({ ...cardDetails, cvv: e.target.value })}
                                                                className="input w-full text-xs py-2 bg-white"
                                                            />
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 space-y-2 text-xs">
                                                        <p className="text-gray-600">
                                                            Deposit to <strong>Bank of Ceylon</strong>, A/C: <strong>0001234567</strong>, IEPSL.
                                                        </p>
                                                        <input
                                                            type="file"
                                                            accept="image/*,.pdf"
                                                            onChange={(e) => setPaymentProof(e.target.files[0])}
                                                            className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:bg-primary-50 file:text-primary-700"
                                                        />
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={submitting}
                                            className={`btn w-full py-3 text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2 ${
                                                showNonActiveForm ? 'btn-secondary' : 'btn-primary'
                                            }`}
                                        >
                                            {submitting ? (
                                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                            ) : showNonActiveForm ? (
                                                <Send className="w-4 h-4" />
                                            ) : (
                                                <CheckCircle2 className="w-4 h-4" />
                                            )}
                                            {showNonActiveForm
                                                ? 'Send Join Request to Admin'
                                                : event.isPaid
                                                    ? `Pay LKR ${event.fee?.toLocaleString()} & Register`
                                                    : 'Confirm Free Registration'}
                                        </button>
                                    </form>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </main>

            <EventShareModal
                isOpen={showShareModal}
                onClose={() => setShowShareModal(false)}
                event={event}
            />
        </div>
    );
}
