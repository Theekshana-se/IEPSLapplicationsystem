import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMyEventRegistrations } from '../../api/eventApi';
import {
    Calendar,
    MapPin,
    Clock,
    Award,
    CheckCircle2,
    Clock3,
    XCircle,
    Share2
} from 'lucide-react';
import EventShareModal from '../../components/EventShareModal';

export default function MyEvents() {
    const [registrations, setRegistrations] = useState([]);
    const [loading, setLoading] = useState(true);
    const [shareEventTarget, setShareEventTarget] = useState(null);

    useEffect(() => {
        loadRegistrations();
    }, []);

    const loadRegistrations = async () => {
        try {
            setLoading(true);
            const res = await getMyEventRegistrations();
            if (res.success) {
                setRegistrations(res.data || []);
            }
        } catch (error) {
            console.error('Error loading member events:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">My Events & Certificates</h2>
                    <p className="text-gray-600 mt-1">
                        Track your registered AGMs, webinars, workshops, join requests, and participation certificates.
                    </p>
                </div>
                <Link to="/events" className="btn btn-primary self-start">
                    Browse All Events
                </Link>
            </div>

            {loading ? (
                <div className="text-center py-16">
                    <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
                    <p className="mt-3 text-gray-500 text-sm">Loading your event registrations...</p>
                </div>
            ) : registrations.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200 p-12 text-center shadow-sm space-y-4">
                    <div className="w-14 h-14 bg-primary-50 text-primary-600 rounded-full flex items-center justify-center mx-auto">
                        <Calendar className="w-7 h-7" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">No event registrations found</h3>
                    <p className="text-gray-600 text-sm max-w-md mx-auto">
                        You haven't registered for any upcoming AGMs, webinars, or workshops yet. Explore the calendar to sign up!
                    </p>
                    <Link to="/events" className="btn btn-primary btn-sm mt-2">
                        Explore Events Catalog
                    </Link>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4">
                    {registrations.map((reg) => {
                        const evt = reg.event;
                        if (!evt) return null;

                        return (
                            <div
                                key={reg._id}
                                className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition-shadow flex flex-col md:flex-row md:items-center justify-between gap-6"
                            >
                                <div className="space-y-2 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="bg-primary-50 text-primary-700 text-xs font-semibold px-2.5 py-0.5 rounded-full uppercase">
                                            {evt.eventType ? evt.eventType.replace('_', ' ') : 'Event'}
                                        </span>
                                        {reg.registrationStatus === 'pending_admin_approval' && (
                                            <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                                Pending Admin Approval
                                            </span>
                                        )}
                                        {reg.registrationStatus === 'rejected' && (
                                            <span className="bg-red-100 text-red-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                                Request Declined
                                            </span>
                                        )}
                                        {reg.paymentStatus === 'paid' && (
                                            <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                                Paid
                                            </span>
                                        )}
                                        {reg.paymentStatus === 'free' && reg.registrationStatus !== 'pending_admin_approval' && (
                                            <span className="bg-gray-100 text-gray-700 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                                Free Pass
                                            </span>
                                        )}
                                        {reg.paymentStatus === 'pending' && reg.registrationStatus === 'pending_payment' && (
                                            <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                                Payment Pending
                                            </span>
                                        )}
                                        {reg.attendance === 'attended' && (
                                            <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                                                Attended
                                            </span>
                                        )}
                                    </div>

                                    <h3 className="text-xl font-bold text-gray-900">
                                        {evt.title}
                                    </h3>

                                    {reg.joinRequestDetails?.adminRemarks && (
                                        <p className="text-xs text-gray-600">
                                            <strong>Admin Note:</strong> {reg.joinRequestDetails.adminRemarks}
                                        </p>
                                    )}

                                    <div className="flex flex-wrap items-center gap-4 text-xs text-gray-600">
                                        <div className="flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-primary-600" />
                                            {new Date(evt.startDate).toLocaleDateString(undefined, {
                                                month: 'short',
                                                day: 'numeric',
                                                year: 'numeric'
                                            })}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Clock className="w-3.5 h-3.5 text-primary-600" />
                                            {new Date(evt.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <MapPin className="w-3.5 h-3.5 text-primary-600" />
                                            <span>{evt.venueOrLink || (evt.locationType === 'online' ? 'Online' : 'Physical Venue')}</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex flex-col sm:flex-row items-stretch md:items-center gap-3">
                                    {reg.registrationStatus === 'pending_admin_approval' ? (
                                        <span className="text-xs text-amber-700 bg-amber-50 px-3 py-1.5 rounded-lg border border-amber-200 font-medium flex items-center gap-1">
                                            <Clock3 className="w-3.5 h-3.5" /> Awaiting Admin Review
                                        </span>
                                    ) : reg.registrationStatus === 'rejected' ? (
                                        <span className="text-xs text-red-700 bg-red-50 px-3 py-1.5 rounded-lg border border-red-200 font-medium flex items-center gap-1">
                                            <XCircle className="w-3.5 h-3.5" /> Declined
                                        </span>
                                    ) : reg.certificateIssued && reg.certificateId ? (
                                        <Link
                                            to={`/certificate/${reg.certificateId}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 shadow-sm"
                                        >
                                            <Award className="w-4 h-4" /> View Certificate
                                        </Link>
                                    ) : reg.attendance === 'attended' ? (
                                        <span className="text-xs text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg font-medium flex items-center gap-1">
                                            <CheckCircle2 className="w-3.5 h-3.5" /> Attendance Verified
                                        </span>
                                    ) : (
                                        <span className="text-xs text-gray-500 bg-gray-50 px-3 py-1.5 rounded-lg border flex items-center gap-1">
                                            <Clock3 className="w-3.5 h-3.5" /> Registration Confirmed
                                        </span>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => setShareEventTarget(evt)}
                                        className="btn btn-outline btn-sm justify-center"
                                    >
                                        <Share2 className="w-3.5 h-3.5 mr-1.5" /> Share
                                    </button>

                                    <Link
                                        to={`/events/${evt.slug || evt._id}`}
                                        className="btn btn-outline btn-sm justify-center"
                                    >
                                        Event Details
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <EventShareModal
                isOpen={Boolean(shareEventTarget)}
                onClose={() => setShareEventTarget(null)}
                event={shareEventTarget}
            />
        </div>
    );
}
