import React, { useEffect, useState } from 'react';
import { ArrowUpCircle, Check, X, FileText, RefreshCw, ShieldCheck, AlertTriangle } from 'lucide-react';
import { getCategoryUpgradeRequests, reviewCategoryUpgradeRequest } from '../../api/adminApi';
import { formatDate, getAssetUrl } from '../../utils/helpers';
import Modal from '../../components/Modal';

export default function CategoryUpgradeRequests() {
    const [requests, setRequests] = useState([]);
    const [statusFilter, setStatusFilter] = useState('pending');
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    // Review Modal
    const [reviewModal, setReviewModal] = useState({ open: false, request: null, decision: 'approved' });
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const load = async () => {
        try {
            setLoading(true);
            setError('');
            const res = await getCategoryUpgradeRequests(statusFilter);
            if (res.success) {
                setRequests(res.data || []);
            }
        } catch (err) {
            setError(err.message || 'Failed to load category upgrade requests.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, [statusFilter]);

    const openReviewModal = (request, decision) => {
        setReviewModal({ open: true, request, decision });
        setNotes('');
    };

    const submitReview = async () => {
        if (!reviewModal.request) return;
        if (reviewModal.decision === 'rejected' && !notes.trim()) {
            setError('Please enter a reason when declining an upgrade request.');
            return;
        }
        try {
            setSubmitting(true);
            setError('');
            const res = await reviewCategoryUpgradeRequest(
                reviewModal.request._id,
                reviewModal.decision,
                notes.trim()
            );
            setMessage(res.message || 'Upgrade request processed.');
            setReviewModal({ open: false, request: null, decision: 'approved' });
            await load();
        } catch (err) {
            setError(err.message || 'Failed to process upgrade request.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                        <ArrowUpCircle className="w-8 h-8 text-primary-600" />
                        Category Upgrade Requests
                    </h2>
                    <p className="text-gray-600 mt-1">
                        Review Student and lower-tier member requests to promote to upper membership categories.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <select
                        className="input"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                    >
                        <option value="pending">Pending</option>
                        <option value="approved">Promoted / Approved</option>
                        <option value="rejected">Declined</option>
                        <option value="">All</option>
                    </select>
                    <button type="button" onClick={load} className="btn btn-outline">
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                    </button>
                </div>
            </div>

            {(message || error) && (
                <div className={`rounded-lg border p-4 text-sm ${error ? 'border-error bg-error-light text-error-dark' : 'border-success bg-success-50 text-success-700'}`}>
                    {error || message}
                </div>
            )}

            {loading ? (
                <div className="flex justify-center py-16">
                    <div className="spinner w-12 h-12" />
                </div>
            ) : requests.length === 0 ? (
                <div className="card card-body text-center text-gray-500 py-12">
                    No {statusFilter || ''} category upgrade requests found.
                </div>
            ) : (
                <div className="space-y-4">
                    {requests.map((reqItem) => {
                        const member = reqItem.memberId;
                        const requiredYears = reqItem.requestedCategory?.requiresConsecutiveYears || 0;
                        const consecutiveYears = reqItem.paymentSummary?.consecutivePaidYears || 0;
                        const meetsContinuity = consecutiveYears >= requiredYears;

                        return (
                            <div key={reqItem._id} className="card">
                                <div className="card-header flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="font-semibold text-lg text-gray-900">
                                            {member?.personalDetails?.fullName || member?.personalDetails?.nameWithInitials || 'Member'}
                                        </h3>
                                        <p className="text-sm text-gray-500">
                                            ID: <span className="font-mono font-semibold">{member?.membershipId || 'N/A'}</span> &bull; {member?.personalDetails?.personalEmail} &bull; Submitted {formatDate(reqItem.createdAt)}
                                        </p>
                                    </div>
                                    <span className={`badge ${reqItem.status === 'approved' ? 'badge-success' : reqItem.status === 'rejected' ? 'badge-error' : 'badge-warning'}`}>
                                        {reqItem.status === 'approved' ? 'Promoted' : reqItem.status}
                                    </span>
                                </div>

                                <div className="card-body space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div className="rounded-lg bg-gray-50 p-3 border border-gray-200">
                                            <p className="text-xs text-gray-500 uppercase font-semibold">Current Category</p>
                                            <p className="font-semibold text-gray-900 mt-1">
                                                {reqItem.currentCategory?.name || 'Unassigned'} ({reqItem.currentCategory?.prefix || '-'})
                                            </p>
                                        </div>
                                        <div className="rounded-lg bg-primary-50 p-3 border border-primary-200">
                                            <p className="text-xs text-primary-700 uppercase font-semibold">Requested Upper Category</p>
                                            <p className="font-semibold text-primary-900 mt-1">
                                                {reqItem.requestedCategory?.name} ({reqItem.requestedCategory?.prefix})
                                            </p>
                                        </div>
                                        <div className={`rounded-lg p-3 border ${meetsContinuity ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
                                            <p className="text-xs uppercase font-semibold text-gray-600">Payment Continuity</p>
                                            <div className="flex items-center gap-1.5 mt-1 font-semibold text-sm">
                                                {meetsContinuity ? (
                                                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                                                ) : (
                                                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                                                )}
                                                <span>
                                                    {consecutiveYears} continuous yr(s)
                                                    {requiredYears > 0 ? ` / ${requiredYears} required` : ''}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {(reqItem.reason || reqItem.qualificationsSummary) && (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                            {reqItem.reason && (
                                                <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                                                    <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Member Justification</p>
                                                    <p className="text-gray-800 whitespace-pre-line">{reqItem.reason}</p>
                                                </div>
                                            )}
                                            {reqItem.qualificationsSummary && (
                                                <div className="bg-gray-50 rounded-lg p-3 border border-gray-100">
                                                    <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Qualifications / Graduation Summary</p>
                                                    <p className="text-gray-800 whitespace-pre-line">{reqItem.qualificationsSummary}</p>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {reqItem.supportingDocuments?.length > 0 && (
                                        <div>
                                            <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Supporting Documents</p>
                                            <div className="flex flex-wrap gap-2">
                                                {reqItem.supportingDocuments.map((doc, idx) => (
                                                    <a
                                                        key={idx}
                                                        href={getAssetUrl(doc.path)}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-medium text-primary-700 hover:bg-primary-50"
                                                    >
                                                        <FileText className="w-3.5 h-3.5" />
                                                        {doc.originalName || `Document ${idx + 1}`}
                                                    </a>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {reqItem.reviewNotes && (
                                        <p className="text-sm text-gray-600">
                                            <span className="font-semibold">Admin Remarks:</span> {reqItem.reviewNotes}
                                        </p>
                                    )}

                                    {reqItem.status === 'pending' && (
                                        <div className="flex justify-end gap-3 pt-2 border-t">
                                            <button
                                                type="button"
                                                onClick={() => openReviewModal(reqItem, 'rejected')}
                                                className="btn btn-outline text-error"
                                            >
                                                <X className="w-4 h-4 mr-1.5" />
                                                Decline Request
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openReviewModal(reqItem, 'approved')}
                                                disabled={!meetsContinuity}
                                                className="btn btn-primary disabled:opacity-50"
                                                title={!meetsContinuity ? `Requires ${requiredYears} continuous years of payment` : 'Promote Member'}
                                            >
                                                <Check className="w-4 h-4 mr-1.5" />
                                                Promote Member
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            <Modal
                isOpen={reviewModal.open}
                onClose={() => setReviewModal({ open: false, request: null, decision: 'approved' })}
                title={reviewModal.decision === 'approved' ? 'Promote Member Category' : 'Decline Category Upgrade'}
                actions={
                    <>
                        <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setReviewModal({ open: false, request: null, decision: 'approved' })}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className={reviewModal.decision === 'approved' ? 'btn btn-primary' : 'btn btn-danger'}
                            onClick={submitReview}
                            disabled={submitting}
                        >
                            {submitting ? 'Saving...' : reviewModal.decision === 'approved' ? 'Confirm Promotion' : 'Confirm Decline'}
                        </button>
                    </>
                }
            >
                {reviewModal.request && (
                    <div className="space-y-4 text-left">
                        <p className="text-sm text-gray-700">
                            {reviewModal.decision === 'approved'
                                ? `Promote ${reviewModal.request.memberId?.personalDetails?.nameWithInitials} to ${reviewModal.request.requestedCategory?.name}? Their membership ID prefix will automatically update.`
                                : `Decline the upgrade request from ${reviewModal.request.memberId?.personalDetails?.nameWithInitials} to ${reviewModal.request.requestedCategory?.name}?`}
                        </p>
                        <div>
                            <label className="label text-xs font-semibold uppercase">
                                {reviewModal.decision === 'approved' ? 'Promotion Remarks (Optional)' : 'Decline Reason *'}
                            </label>
                            <textarea
                                className="input w-full"
                                rows={3}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder={reviewModal.decision === 'approved'
                                    ? 'Optional congratulations or committee note...'
                                    : 'Explain why the upgrade request was declined...'}
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
