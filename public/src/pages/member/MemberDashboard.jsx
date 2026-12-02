import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getMemberProfile, getMemberPayments, getNotifications } from '../../api/memberApi';
import { getRegistrationProgress } from '../../api/registrationApi';
import {
    User,
    Mail,
    Phone,
    MapPin,
    CheckCircle,
    Clock,
    AlertCircle,
    CreditCard,
    CalendarClock,
    AlertTriangle,
    ArrowUpCircle,
    ShieldCheck,
    MessageCircle
} from 'lucide-react';
import { formatCurrency, formatDate, formatPaymentStatus, getAssetUrl } from '../../utils/helpers';
import { buildWhatsAppShareUrl, getMemberShareUrls } from '../../utils/shareHelpers';

export default function MemberDashboard() {
    const [profile, setProfile] = useState(null);
    const [progress, setProgress] = useState(null);
    const [payments, setPayments] = useState(null);
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadData();
    }, []);

    const loadData = async () => {
        try {
            const [profileRes, progressRes, paymentRes, notificationRes] = await Promise.all([
                getMemberProfile(),
                getRegistrationProgress(),
                getMemberPayments(),
                getNotifications()
            ]);

            if (profileRes.success) setProfile(profileRes.data.user);
            if (progressRes.success) setProgress(progressRes.data);
            if (paymentRes.success) setPayments(paymentRes.data);
            if (notificationRes.success) setNotifications(notificationRes.data);
        } catch (error) {
            console.error('Error loading data:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="spinner w-12 h-12"></div>
            </div>
        );
    }

    const getStatusInfo = (status, standing) => {
        if (standing?.effectiveStatus === 'arrears_due') {
            return { icon: AlertTriangle, text: 'Arrears Due', color: 'warning' };
        }
        const statusMap = {
            pending: { icon: Clock, text: 'Under Review', color: 'warning' },
            approved: { icon: CheckCircle, text: 'Active', color: 'success' },
            rejected: { icon: AlertCircle, text: 'Rejected', color: 'error' },
            active: { icon: CheckCircle, text: 'Active', color: 'success' },
            suspended: { icon: AlertCircle, text: 'Suspended', color: 'error' }
        };
        return statusMap[status] || statusMap.pending;
    };

    const summary = payments?.summary || profile?.paymentSummary;
    const standing = payments?.standing || profile?.standing;
    const obligation = payments?.paymentObligation || profile?.paymentObligation;
    const statusInfo = getStatusInfo(profile?.status, standing);
    const StatusIcon = statusInfo.icon;

    const unreadAlerts = notifications.filter((item) => !item.isRead).slice(0, 3);
    const isStudent = /student/i.test(profile?.category?.name || '') || String(profile?.category?.prefix || '').toUpperCase() === 'S';

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold text-gray-900">Welcome Back!</h2>
                <p className="text-gray-600 mt-1">
                    {profile?.personalDetails?.nameWithInitials || 'Member'}
                    {profile?.category?.name ? ` • ${profile.category.name}` : ''}
                </p>
            </div>

            {/* Status Card */}
            <div className="card">
                <div className="card-body">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                        <div className="flex items-center gap-4 min-w-0">
                            <div className="w-20 h-20 rounded-full overflow-hidden bg-primary-100 border-2 border-primary-200 flex items-center justify-center shrink-0">
                                {profile?.documents?.profilePhoto ? (
                                    <img src={getAssetUrl(profile.documents.profilePhoto)} alt="Profile" className="w-full h-full object-cover" />
                                ) : <User className="w-9 h-9 text-primary-600" />}
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-lg font-semibold mb-2">Membership Status</h3>
                                <div className="flex flex-wrap items-center gap-2">
                                    <StatusIcon className={`w-5 h-5 text-${statusInfo.color}`} />
                                    <span className={`badge badge-${statusInfo.color} text-lg px-4 py-2`}>
                                        {statusInfo.text}
                                    </span>
                                    {profile?.category?.name && (
                                        <span className="badge badge-primary px-3 py-1.5 text-sm">
                                            {profile.category.name}
                                        </span>
                                    )}
                                </div>
                                {profile?.membershipId && (
                                    <p className="text-sm text-gray-600 mt-2">
                                        Membership ID: <span className="font-mono font-semibold">{profile.membershipId}</span>
                                    </p>
                                )}
                            </div>
                        </div>
                        {profile?.status === 'pending' && (
                            <div className="text-right">
                                <p className="text-sm text-gray-600">Registration Progress</p>
                                <p className="text-3xl font-bold text-primary-600">{progress?.registrationProgress || 0}%</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Rejection Reason */}
            {profile?.status === 'rejected' && (
                <div className="card border-l-4 border-error mb-6">
                    <div className="card-body">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-error-light text-error rounded-lg">
                                <AlertCircle className="w-6 h-6" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-1">Application Rejected</h3>
                                <div className="text-gray-700 mb-3">
                                    <span className="font-semibold text-gray-900">Reason:</span>{' '}
                                    {profile.reviewNotes || 'Please check your notifications or contact IEPSL administration.'}
                                </div>
                                <Link to="/member/notifications" className="text-sm font-semibold text-primary-600 hover:underline">
                                    View Notification Details →
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Unpaid Prior-Year Arrears Guidance */}
            {summary?.hasPriorArrears && (
                <div className="rounded-xl border-2 border-red-300 bg-red-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="font-bold text-red-900">Action Required: Unpaid Dues for {summary.priorUnpaidYears.join(', ')}</h3>
                            <p className="text-sm text-red-800 mt-1">
                                Please pay <strong>{summary.requiredNextYear}</strong> ({formatCurrency(summary.annualFee)}) first before continuing with {summary.currentYear} renewals or active-member benefits.
                            </p>
                        </div>
                    </div>
                    <Link to="/member/payments" className="btn btn-danger shrink-0">
                        Pay {summary.requiredNextYear} Now
                    </Link>
                </div>
            )}

            {/* Assigned Payment Deadline Banner */}
            {obligation?.dueDate && !summary?.currentYearPaid && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <CalendarClock className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="font-bold text-amber-900">
                                Payment Deadline: {formatDate(obligation.dueDate)}
                            </h3>
                            <p className="text-sm text-amber-800 mt-0.5">
                                Year {obligation.year || new Date().getFullYear()}
                                {obligation.amountDue ? ` • Amount Due: ${formatCurrency(obligation.amountDue)}` : ''}
                            </p>
                            {obligation.customMessage && (
                                <p className="text-sm text-amber-900 mt-2 bg-white/70 rounded p-2.5 border border-amber-200">
                                    {obligation.customMessage}
                                </p>
                            )}
                        </div>
                    </div>
                    <Link to="/member/payments" className="btn btn-primary shrink-0">
                        Go to Payments
                    </Link>
                </div>
            )}

            {/* Unread Notifications Preview */}
            {unreadAlerts.length > 0 && (
                <div className="card border-l-4 border-primary-600">
                    <div className="card-header flex items-center justify-between">
                        <h3 className="text-lg font-semibold">Recent Unread Notifications ({notifications.filter(n => !n.isRead).length})</h3>
                        <Link to="/member/notifications" className="text-sm font-semibold text-primary-600 hover:underline">
                            View All
                        </Link>
                    </div>
                    <div className="card-body space-y-3">
                        {unreadAlerts.map((item) => (
                            <div key={item._id} className="rounded-lg bg-gray-50 p-3 border border-gray-200">
                                <p className="font-semibold text-gray-900 text-sm">{item.title}</p>
                                <p className="text-sm text-gray-700 mt-1">{item.message}</p>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Quick Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                <div className="card">
                    <div className="card-body">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-primary-100 text-primary-600 rounded-lg"><User className="w-6 h-6" /></div>
                            <div className="min-w-0">
                                <p className="text-sm text-gray-600">Full Name</p>
                                <p className="font-semibold break-words">{profile?.personalDetails?.fullName || 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-body">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-success-100 text-success-600 rounded-lg"><Mail className="w-6 h-6" /></div>
                            <div className="min-w-0 flex-1">
                                <p className="text-sm text-gray-600">Email</p>
                                <p className="font-semibold text-sm break-all">{profile?.personalDetails?.personalEmail || 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-body">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-info-100 text-info-600 rounded-lg"><Phone className="w-6 h-6" /></div>
                            <div>
                                <p className="text-sm text-gray-600">Mobile</p>
                                <p className="font-semibold">{profile?.personalDetails?.mobileNumber || 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-body">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-warning-100 text-warning-600 rounded-lg"><MapPin className="w-6 h-6" /></div>
                            <div>
                                <p className="text-sm text-gray-600">District</p>
                                <p className="font-semibold">{profile?.personalDetails?.district || 'N/A'}</p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-body">
                        <div className="flex items-center gap-3">
                            <div className="p-3 bg-primary-100 text-primary-600 rounded-lg"><CreditCard className="w-6 h-6" /></div>
                            <div>
                                <p className="text-sm text-gray-600">Annual Renewal</p>
                                <p className="font-semibold">
                                    {summary ? formatPaymentStatus(summary.currentYearStatus) : 'N/A'}
                                </p>
                                <p className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                                    <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                                    {summary?.consecutivePaidYears || 0} continuous yr(s)
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {profile?.status === 'pending' && (
                <div className="card">
                    <div className="card-header"><h3 className="text-xl font-semibold">Registration Status</h3></div>
                    <div className="card-body">
                        <div className="bg-warning-light border border-warning rounded-lg p-4 mb-4">
                            <p className="text-warning-dark">
                                <strong>Your application is under review.</strong> Our team will review your submission and notify you via email once a decision is made.
                            </p>
                        </div>
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-gray-700">Application Submitted</span>
                                <span className="font-semibold">{formatDate(profile.submittedAt)}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-gray-700">Completion</span>
                                <span className="font-semibold">{progress?.registrationProgress}%</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="card">
                <div className="card-header"><h3 className="text-xl font-semibold">Quick Links</h3></div>
                <div className="card-body">
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <Link to="/member/profile" className="btn btn-outline">
                            <User className="w-4 h-4 mr-2" />
                            View Full Profile
                        </Link>
                        <Link to="/member/payments" className="btn btn-outline">
                            <CreditCard className="w-4 h-4 mr-2" />
                            My Payments
                        </Link>
                        {isStudent && (
                            <Link to="/member/profile" className="btn btn-outline text-primary-700 border-primary-300">
                                <ArrowUpCircle className="w-4 h-4 mr-2" />
                                Request Category Upgrade
                            </Link>
                        )}
                        {profile?.membershipId && (
                            <Link to="/member/membership-card" className="btn btn-primary">
                                View & Share Membership Card
                            </Link>
                        )}
                        {profile?.membershipId && profile?.cardShareEnabled !== false && (
                            <a
                                href={buildWhatsAppShareUrl(
                                    `My IEPSL Membership Status: ${String(statusInfo.text).toUpperCase()}\nID: ${profile.membershipId}\nCategory: ${profile.category?.name || 'Member'}\nVerify: ${getMemberShareUrls(profile.cardShareToken || profile.membershipId).richShareUrl}`
                                )}
                                target="_blank"
                                rel="noreferrer"
                                className="btn bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                                <MessageCircle className="w-4 h-4 mr-2" />
                                Share Status on WhatsApp
                            </a>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
