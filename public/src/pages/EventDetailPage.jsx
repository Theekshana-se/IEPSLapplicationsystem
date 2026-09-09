import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getEventById, registerForEvent } from '../api/eventApi';
import {
    Calendar,
    Clock,
    MapPin,
    Award,
    Shield,
    DollarSign,
    CreditCard,
    Upload,
    CheckCircle2,
    ArrowLeft,
    AlertCircle,
    User,
    Mail,
    Phone,
    Building2,
    Lock,
    ExternalLink
} from 'lucide-react';
import logo from '../assets/IEPSL.png';

export default function EventDetailPage() {
    const { id } = useParams();
    const [event, setEvent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [regSuccess, setRegSuccess] = useState(null);

    // Form state
    const [participant, setParticipant] = useState({
        fullName: '',
        email: '',
        phone: '',
        nicNumber: '',
        organization: '',
        designation: ''
    });

    // Payment state
    const [paymentMethod, setPaymentMethod] = useState('gateway');
    const [cardDetails, setCardDetails] = useState({
        cardNumber: '',
        cardHolderName: '',
        expiry: '',
        cvv: ''
    });
    const [bankSlip, setBankSlip] = useState(null);

    // Pre-populate if logged-in member
    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            try {
                const u = JSON.parse(userStr);
                setParticipant({
                    fullName: u.name || (u.personalDetails ? u.personalDetails.fullName || u.personalDetails.nameWithInitials : ''),
                    email: u.email || (u.personalDetails ? u.personalDetails.personalEmail : ''),
                    phone: u.phone || (u.personalDetails ? u.personalDetails.mobileNumber : ''),
                    nicNumber: u.personalDetails ? u.personalDetails.nicNumber : '',
                    organization: u.professionalDetails ? u.professionalDetails.presentEmployment : '',
                    designation: u.professionalDetails ? u.professionalDetails.designation : ''
                });
            } catch (e) {
                console.error('Error pre-populating member', e);
            }
        }
    }, []);

    useEffect(() => {
        loadEvent();
    }, [id]);

    const loadEvent = async () => {
        try {
            setLoading(true);
            const res = await getEventById(id);
            if (res.success) {
                setEvent(res.data);
            }
        } catch (err) {
            setErrorMsg(err.message || 'Failed to load event details.');
        } finally {
            setLoading(false);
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
                Object.keys(participant).forEach(key => payload.append(key, participant[key]));
                payload.append('paymentMethod', 'bank_transfer');
                if (bankSlip) payload.append('bankSlip', bankSlip);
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
            setErrorMsg(err.message || 'Registration failed. Please try again.');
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

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Top Navigation Bar */}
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

            {/* Main Content Layout */}
            <main className="max-w-7xl mx-auto px-6 py-10 flex-1 w-full">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Left Column: Event Overview */}
                    <div className="lg:col-span-7 space-y-6">
                        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm space-y-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-teal-100 text-teal-800">
                                    {event.eventType?.replace('_', ' ')}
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

                            <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900 leading-snug">
                                {event.title}
                            </h1>

                            {/* Quick specs grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-primary-50 text-primary-700 rounded-xl">
                                        <Calendar className="w-5 h-5" />
                                    </div>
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
                                    <div className="p-2.5 bg-primary-50 text-primary-700 rounded-xl">
                                        <Clock className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Time</div>
                                        <div className="text-sm font-bold text-gray-900">
                                            {new Date(event.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-teal-50 text-teal-700 rounded-xl">
                                        <MapPin className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Location</div>
                                        <div className="text-sm font-bold text-gray-900 capitalize">
                                            {event.locationType === 'online' ? 'Online Video Conference' : event.venueOrLink || 'In-Person Venue'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3">
                                    <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
                                        <Shield className="w-5 h-5" />
                                    </div>
                                    <div>
                                        <div className="text-xs font-medium text-gray-500">Organizer</div>
                                        <div className="text-sm font-bold text-gray-900">
                                            {event.organizer || 'IEPSL Secretariat'}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Description and full content */}
                            <div className="pt-6 border-t border-gray-100 space-y-4">
                                <h3 className="text-base font-bold text-gray-900">About this Session</h3>
                                <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-line">
                                    {event.description}
                                </p>
                                {event.content && (
                                    <div className="text-gray-700 text-sm leading-relaxed whitespace-pre-line pt-2">
                                        {event.content}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Registration Card */}
                    <div className="lg:col-span-5">
                        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm space-y-6 sticky top-24">
                            {regSuccess ? (
                                <div className="text-center space-y-4 py-4">
                                    <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                                        <CheckCircle2 className="w-10 h-10" />
                                    </div>
                                    <h3 className="text-xl font-bold text-gray-900">Registration Confirmed!</h3>
                                    <p className="text-sm text-gray-600">
                                        Thank you, <span className="font-semibold text-gray-900">{participant.fullName}</span>. A confirmation notification has been sent to your email.
                                    </p>

                                    {regSuccess.payment && (
                                        <div className="bg-gray-50 rounded-xl p-4 text-left text-xs space-y-1.5 border border-gray-200">
                                            <div className="font-semibold text-gray-700">Payment Reference:</div>
                                            <div className="text-gray-600">Method: <span className="font-medium capitalize">{regSuccess.payment.paymentMethod}</span></div>
                                            <div className="text-gray-600">Amount: <span className="font-semibold">LKR {event.fee?.toLocaleString()}</span></div>
                                            {regSuccess.payment.receiptNumber && (
                                                <div className="text-emerald-700 font-bold">Receipt: {regSuccess.payment.receiptNumber}</div>
                                            )}
                                        </div>
                                    )}

                                    <div className="pt-4 flex flex-col gap-2">
                                        <Link to="/events" className="btn btn-primary w-full text-sm">
                                            Browse More Events
                                        </Link>
                                    </div>
                                </div>
                            ) : (
                                <form onSubmit={handleRegister} className="space-y-4">
                                    <div>
                                        <h3 className="text-lg font-bold text-gray-900">Register for Event</h3>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            Please provide your details below to confirm your attendance.
                                        </p>
                                    </div>

                                    {errorMsg && (
                                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-start gap-2">
                                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                            <span>{errorMsg}</span>
                                        </div>
                                    )}

                                    {/* Personal details */}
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
                                    </div>

                                    {/* Payment Section for Paid Events */}
                                    {event.isPaid && (
                                        <div className="pt-4 border-t border-gray-100 space-y-4">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                                                    Registration Fee
                                                </span>
                                                <span className="text-sm font-extrabold text-primary-700">
                                                    LKR {event.fee?.toLocaleString()}
                                                </span>
                                            </div>

                                            {/* Payment Options */}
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
                                                    <div>
                                                        <input
                                                            type="text"
                                                            placeholder="Card Number (4242 •••• •••• 4242)"
                                                            value={cardDetails.cardNumber}
                                                            onChange={(e) => setCardDetails({ ...cardDetails, cardNumber: e.target.value })}
                                                            className="input w-full text-xs py-2 bg-white"
                                                        />
                                                    </div>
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
                                                        onChange={(e) => setBankSlip(e.target.files[0])}
                                                        className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:bg-primary-50 file:text-primary-700"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Submit Button */}
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="btn btn-primary w-full py-3 text-sm font-bold shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
                                    >
                                        {submitting ? (
                                            <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                                        ) : (
                                            <CheckCircle2 className="w-4 h-4" />
                                        )}
                                        {event.isPaid ? `Pay LKR ${event.fee?.toLocaleString()} & Register` : 'Confirm Free Registration'}
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
