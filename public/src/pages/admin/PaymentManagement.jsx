import React, { useEffect, useState } from 'react';
import {
    getPaymentSummary,
    getPayments,
    verifyPayment,
    sendRenewalReminders,
    setMemberPaymentDeadline,
    getAllMembers
} from '../../api/adminApi';
import { formatCurrency, formatDate, formatPaymentStatus, getAssetUrl } from '../../utils/helpers';
import { BellRing, Search, CheckCircle2, AlertTriangle, CalendarClock, Send } from 'lucide-react';
import Modal from '../../components/Modal';
import { useAuth } from '../../context/AuthContext';

const currentYear = new Date().getFullYear();

export default function PaymentManagement() {
    const { user } = useAuth();
    const canManage = user?.role === 'admin';
    const [summary, setSummary] = useState(null);
    const [payments, setPayments] = useState([]);
    const [allMembers, setAllMembers] = useState([]);
    const [filters, setFilters] = useState({ year: currentYear, status: '', search: '' });
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    // Selected due members for targeted reminders
    const [selectedMemberIds, setSelectedMemberIds] = useState([]);

    // Reminder / Custom Message / Individual Deadline modal
    const [reminderModal, setReminderModal] = useState({
        open: false,
        mode: 'bulk', // 'single' | 'selected' | 'bulk' | 'any_member'
        targetMember: null,
        memberId: '',
        year: currentYear,
        deadlineDate: '',
        amountDue: '',
        customMessage: ''
    });
    const [sendingReminder, setSendingReminder] = useState(false);

    // Flag Payment Issue modal
    const [issueModal, setIssueModal] = useState({ open: false, payment: null });
    const [issueNotes, setIssueNotes] = useState('');
    const [verifying, setVerifying] = useState(false);

    useEffect(() => {
        loadData();
    }, [filters.year, filters.status, filters.search]);

    const loadData = async () => {
        try {
            setLoading(true);
            const [summaryRes, paymentsRes, membersRes] = await Promise.all([
                getPaymentSummary(filters.year),
                getPayments(filters),
                getAllMembers(1, 500, '', '')
            ]);

            if (summaryRes.success) setSummary(summaryRes.data);
            if (paymentsRes.success) setPayments(paymentsRes.data);
            if (membersRes.success) setAllMembers(membersRes.data?.members || []);
        } catch (loadError) {
            console.error('Error loading payment data:', loadError);
            setError(loadError.message || 'Failed to load payment data');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyPayment = async (paymentId) => {
        try {
            setMessage('');
            setError('');
            await verifyPayment(paymentId, { paymentStatus: 'completed' });
            setMessage('Payment verified successfully and member notified.');
            loadData();
        } catch (verifyError) {
            setError(verifyError.message || 'Failed to verify payment');
        }
    };

    const openIssueModal = (payment) => {
        setIssueModal({ open: true, payment });
        setIssueNotes('');
    };

    const handleFlagIssue = async () => {
        if (!issueModal.payment) return;
        if (!issueNotes.trim()) {
            setError('Please describe the payment issue so the member receives clear guidance.');
            return;
        }
        try {
            setVerifying(true);
            setMessage('');
            setError('');
            await verifyPayment(issueModal.payment._id, {
                paymentStatus: 'failed',
                verificationNotes: issueNotes.trim()
            });
            setMessage('Payment issue recorded. Automated email & dashboard notification sent to member.');
            setIssueModal({ open: false, payment: null });
            loadData();
        } catch (err) {
            setError(err.message || 'Failed to flag payment issue');
        } finally {
            setVerifying(false);
        }
    };

    const toggleMemberSelection = (memberId) => {
        setSelectedMemberIds((prev) =>
            prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
        );
    };

    const toggleSelectAllDue = () => {
        const dueIds = (summary?.dueMembers || []).map((m) => m._id);
        if (selectedMemberIds.length === dueIds.length) {
            setSelectedMemberIds([]);
        } else {
            setSelectedMemberIds(dueIds);
        }
    };

    const openReminderModal = ({ mode, member = null }) => {
        const existingDeadline = member?.paymentObligation?.dueDate
            ? new Date(member.paymentObligation.dueDate).toISOString().slice(0, 10)
            : '';
        setReminderModal({
            open: true,
            mode,
            targetMember: member,
            memberId: member?._id || '',
            year: filters.year || currentYear,
            deadlineDate: existingDeadline,
            amountDue: member?.paymentSummary?.totalArrearsAmount || '',
            customMessage: member?.paymentObligation?.customMessage || ''
        });
    };

    const handleSendReminderSubmit = async () => {
        setSendingReminder(true);
        setMessage('');
        setError('');
        try {
            if (reminderModal.mode === 'single' && reminderModal.targetMember && reminderModal.deadlineDate && !reminderModal.customMessage) {
                const res = await setMemberPaymentDeadline(reminderModal.targetMember._id, {
                    year: Number(reminderModal.year),
                    dueDate: reminderModal.deadlineDate,
                    amountDue: reminderModal.amountDue || undefined,
                    customMessage: reminderModal.customMessage,
                    notifyMember: true
                });
                setMessage(res.message || 'Payment deadline assigned and member notified.');
            } else {
                let memberIds = [];
                if (reminderModal.mode === 'single' && reminderModal.targetMember) {
                    memberIds = [reminderModal.targetMember._id];
                } else if (reminderModal.mode === 'selected') {
                    memberIds = selectedMemberIds;
                } else if (reminderModal.mode === 'any_member' && reminderModal.memberId) {
                    memberIds = [reminderModal.memberId];
                }

                if ((reminderModal.mode === 'selected' || reminderModal.mode === 'any_member') && memberIds.length === 0) {
                    setError('Please select at least one member.');
                    setSendingReminder(false);
                    return;
                }

                const response = await sendRenewalReminders({
                    year: Number(reminderModal.year),
                    memberIds: memberIds.length > 0 ? memberIds : undefined,
                    customMessage: reminderModal.customMessage.trim(),
                    deadlineDate: reminderModal.deadlineDate || undefined
                });
                if (response.success) {
                    setMessage(response.message);
                    if (reminderModal.mode === 'selected') setSelectedMemberIds([]);
                }
            }
            setReminderModal((prev) => ({ ...prev, open: false }));
            await loadData();
        } catch (reminderError) {
            setError(reminderError.message || 'Failed to send reminders');
        } finally {
            setSendingReminder(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">Payment Management</h2>
                    <p className="text-gray-600 mt-1">
                        Verify payments, flag payment issues, assign per-user deadlines, and send custom reminders.
                    </p>
                </div>
                {canManage && (
                    <div className="flex flex-wrap gap-2">
                        <button
                            className="btn btn-outline"
                            type="button"
                            onClick={() => openReminderModal({ mode: 'any_member' })}
                        >
                            <Send className="w-4 h-4 mr-2" />
                            Message / Set User Deadline
                        </button>
                        {selectedMemberIds.length > 0 && (
                            <button
                                className="btn btn-primary"
                                type="button"
                                onClick={() => openReminderModal({ mode: 'selected' })}
                            >
                                <BellRing className="w-4 h-4 mr-2" />
                                Remind Selected ({selectedMemberIds.length})
                            </button>
                        )}
                        <button
                            className="btn btn-secondary"
                            type="button"
                            onClick={() => openReminderModal({ mode: 'bulk' })}
                        >
                            <BellRing className="w-4 h-4 mr-2" />
                            Send {filters.year} Reminders
                        </button>
                    </div>
                )}
            </div>

            {(message || error) && (
                <div className={`rounded-lg border p-4 text-sm ${error
                    ? 'border-error bg-error-light text-error-dark'
                    : 'border-success bg-success-50 text-success-700'
                    }`}>
                    {error || message}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Payments Logged</p><p className="text-3xl font-bold text-gray-900">{summary?.totalPayments || 0}</p></div></div>
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Pending Verification</p><p className="text-3xl font-bold text-warning">{summary?.pendingVerifications || 0}</p></div></div>
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Renewals / Arrears Due</p><p className="text-3xl font-bold text-error">{summary?.membersDueThisYear || 0}</p></div></div>
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Total Received</p><p className="text-3xl font-bold text-success">{formatCurrency(summary?.totalReceived || 0)}</p></div></div>
            </div>

            {/* Due & Arrears Members */}
            <div className="card">
                <div className="card-header flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h3 className="text-xl font-semibold">Members Due / Arrears for {filters.year}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Select individual members to customize payment deadlines or specific messages.
                        </p>
                    </div>
                    {canManage && summary?.dueMembers?.length > 0 && (
                        <button type="button" onClick={toggleSelectAllDue} className="btn btn-sm btn-outline">
                            {selectedMemberIds.length === summary.dueMembers.length ? 'Deselect All' : 'Select All Due'}
                        </button>
                    )}
                </div>
                <div className="card-body space-y-3 max-h-[520px] overflow-y-auto">
                    {summary?.dueMembers?.length ? summary.dueMembers.map((member) => {
                        const unpaidYears = member.paymentSummary?.unpaidYears || [];
                        const isChecked = selectedMemberIds.includes(member._id);
                        return (
                            <div key={member._id} className="rounded-lg border border-gray-200 p-4 hover:border-primary-300 transition-colors">
                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                    <div className="flex items-start gap-3">
                                        {canManage && (
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => toggleMemberSelection(member._id)}
                                                className="mt-1 rounded text-primary-600"
                                            />
                                        )}
                                        <div>
                                            <p className="font-semibold text-gray-900">{member.name}</p>
                                            <p className="text-sm text-gray-500">
                                                {member.membershipId || 'No membership ID'} &bull; {member.category?.name || 'Standard Member'}
                                            </p>
                                            <p className="text-sm text-gray-500">{member.email}</p>
                                        </div>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className={`badge ${member.currentYearStatus === 'pending' ? 'badge-warning' : 'badge-error'}`}>
                                            {formatPaymentStatus(member.currentYearStatus)}
                                        </span>
                                        {canManage && (
                                            <button
                                                type="button"
                                                onClick={() => openReminderModal({ mode: 'single', member })}
                                                className="btn btn-xs btn-outline text-primary-700 border-primary-300"
                                            >
                                                <CalendarClock className="w-3.5 h-3.5 mr-1" />
                                                Remind / Deadline
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-gray-600">
                                    <span>Last paid year: <strong>{member.latestPaidYear || 'Not recorded'}</strong></span>
                                    {unpaidYears.length > 0 && (
                                        <span className="text-error font-medium">
                                            Unpaid years: {unpaidYears.join(', ')} ({formatCurrency(member.paymentSummary?.totalArrearsAmount || 0)})
                                        </span>
                                    )}
                                    {member.paymentObligation?.dueDate && (
                                        <span className="text-amber-700 font-semibold">
                                            Deadline: {formatDate(member.paymentObligation.dueDate)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    }) : (
                        <div className="rounded-lg border border-dashed border-gray-300 p-6 text-center text-gray-500">
                            No renewal dues for this year.
                        </div>
                    )}
                </div>
            </div>

            {/* Payment Ledger */}
            <div className="card">
                <div className="card-header">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <h3 className="text-xl font-semibold">Payment Ledger</h3>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                <input className="input pl-10 w-full" placeholder="Search member or receipt" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} />
                            </div>
                            <input className="input w-full" type="number" value={filters.year} onChange={(event) => setFilters((current) => ({ ...current, year: event.target.value }))} />
                            <select className="input w-full" value={filters.status} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}>
                                <option value="">All statuses</option>
                                <option value="pending">Pending</option>
                                <option value="completed">Completed</option>
                                <option value="failed">Failed / Issue</option>
                                <option value="refunded">Refunded</option>
                            </select>
                        </div>
                    </div>
                </div>
                <div className="card-body p-0">
                    {loading ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="spinner w-12 h-12"></div>
                        </div>
                    ) : payments.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">No payments found</div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="table">
                                <thead className="table-header">
                                    <tr>
                                        <th className="table-header-cell">Member</th>
                                        <th className="table-header-cell">Type / Year</th>
                                        <th className="table-header-cell">Amount</th>
                                        <th className="table-header-cell">Method & Notes</th>
                                        <th className="table-header-cell">Status</th>
                                        <th className="table-header-cell">Proof</th>
                                        <th className="table-header-cell">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="table-body">
                                    {payments.map((payment) => (
                                        <tr key={payment._id}>
                                            <td className="table-cell">
                                                <div>
                                                    <p className="font-medium">
                                                        {payment.memberId?.personalDetails?.nameWithInitials || payment.payerDetails?.fullName || payment.membershipId}
                                                    </p>
                                                    <p className="text-xs text-gray-500">{payment.membershipId}</p>
                                                </div>
                                            </td>
                                            <td className="table-cell">
                                                <div className="capitalize font-medium text-xs">{payment.paymentType}</div>
                                                <div className="text-xs text-gray-500">
                                                    {payment.paymentYear || (payment.eventId?.title || 'N/A')}
                                                </div>
                                            </td>
                                            <td className="table-cell font-semibold">{formatCurrency(payment.amount || 0)}</td>
                                            <td className="table-cell max-w-[240px]">
                                                <div className="capitalize text-xs font-medium">{payment.paymentMethod?.replace('_', ' ')}</div>
                                                {payment.notes && (
                                                    <p className="text-xs text-gray-600 mt-1 break-words">
                                                        User note: {payment.notes}
                                                    </p>
                                                )}
                                                {payment.verificationNotes && (
                                                    <p className="text-xs text-error mt-1 break-words">
                                                        Admin note: {payment.verificationNotes}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="table-cell">
                                                <span className={`badge ${payment.paymentStatus === 'completed' ? 'badge-success' : payment.paymentStatus === 'pending' ? 'badge-warning' : 'badge-error'}`}>
                                                    {formatPaymentStatus(payment.paymentStatus)}
                                                </span>
                                            </td>
                                            <td className="table-cell">
                                                {payment.paymentProof ? (
                                                    <a className="text-primary-600 hover:text-primary-700 text-xs font-medium" href={getAssetUrl(payment.paymentProof)} target="_blank" rel="noreferrer">
                                                        View proof
                                                    </a>
                                                ) : (
                                                    <span className="text-xs text-gray-400">N/A</span>
                                                )}
                                            </td>
                                            <td className="table-cell">
                                                {payment.paymentStatus === 'pending' && canManage ? (
                                                    <div className="flex flex-wrap gap-2">
                                                        <button type="button" className="btn btn-primary btn-xs" onClick={() => handleVerifyPayment(payment._id)}>
                                                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                                                            Verify
                                                        </button>
                                                        <button type="button" className="btn btn-outline btn-xs text-error border-red-300" onClick={() => openIssueModal(payment)}>
                                                            <AlertTriangle className="w-3.5 h-3.5 mr-1" />
                                                            Flag Issue
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-500">{formatDate(payment.verifiedAt || payment.createdAt)}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* Targeted Payment Reminder / Custom Message / Individual Deadline Modal */}
            <Modal
                isOpen={reminderModal.open}
                onClose={() => setReminderModal((prev) => ({ ...prev, open: false }))}
                title={
                    reminderModal.mode === 'single'
                        ? `Payment Reminder & Deadline — ${reminderModal.targetMember?.name || 'Member'}`
                        : reminderModal.mode === 'selected'
                            ? `Send Reminder to ${selectedMemberIds.length} Selected Member(s)`
                            : reminderModal.mode === 'any_member'
                                ? 'Send Payment Message / Individual Deadline'
                                : `Send ${reminderModal.year} Renewal Reminders`
                }
                actions={
                    <>
                        <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setReminderModal((prev) => ({ ...prev, open: false }))}
                            disabled={sendingReminder}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleSendReminderSubmit}
                            disabled={sendingReminder}
                        >
                            {sendingReminder ? 'Sending...' : 'Send Email & Notification'}
                        </button>
                    </>
                }
            >
                <div className="space-y-4 text-left">
                    {reminderModal.mode === 'any_member' && (
                        <div>
                            <label className="label text-xs font-semibold uppercase">Select Member *</label>
                            <select
                                className="input w-full"
                                value={reminderModal.memberId}
                                onChange={(e) => setReminderModal({ ...reminderModal, memberId: e.target.value })}
                            >
                                <option value="">Choose a member...</option>
                                {allMembers.map((m) => (
                                    <option key={m._id} value={m._id}>
                                        {m.membershipId ? `[${m.membershipId}] ` : ''}{m.personalDetails?.nameWithInitials || m.personalDetails?.fullName} ({m.personalDetails?.personalEmail})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="label text-xs font-semibold uppercase">Payment Year</label>
                            <input
                                type="number"
                                className="input w-full"
                                value={reminderModal.year}
                                onChange={(e) => setReminderModal({ ...reminderModal, year: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="label text-xs font-semibold uppercase">Individual Payment Deadline (Optional)</label>
                            <input
                                type="date"
                                className="input w-full"
                                value={reminderModal.deadlineDate}
                                onChange={(e) => setReminderModal({ ...reminderModal, deadlineDate: e.target.value })}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="label text-xs font-semibold uppercase">
                            Custom Description / Message for User(s)
                        </label>
                        <textarea
                            className="input w-full"
                            rows={4}
                            value={reminderModal.customMessage}
                            onChange={(e) => setReminderModal({ ...reminderModal, customMessage: e.target.value })}
                            placeholder="Write a specific message, payment breakdown, or instruction for this user..."
                        />
                        <p className="text-xs text-gray-500 mt-1">
                            Included in both the automated email and the member's dashboard notification.
                        </p>
                    </div>
                </div>
            </Modal>

            {/* Flag Payment Issue Modal */}
            <Modal
                isOpen={issueModal.open}
                onClose={() => setIssueModal({ open: false, payment: null })}
                title="Flag Payment Issue"
                type="warning"
                actions={
                    <>
                        <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setIssueModal({ open: false, payment: null })}
                            disabled={verifying}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-danger"
                            onClick={handleFlagIssue}
                            disabled={verifying}
                        >
                            {verifying ? 'Sending...' : 'Notify Member of Issue'}
                        </button>
                    </>
                }
            >
                <div className="space-y-4 text-left">
                    <p className="text-sm text-gray-600">
                        This marks the payment as failed/unverified and sends an automated email + dashboard alert with your explanation.
                    </p>
                    <div>
                        <label className="label text-xs font-semibold uppercase">Issue Description *</label>
                        <textarea
                            className="input w-full"
                            rows={3}
                            value={issueNotes}
                            onChange={(e) => setIssueNotes(e.target.value)}
                            placeholder="e.g., Bank deposit slip image is illegible or amount does not match the 2026 fee..."
                        />
                    </div>
                </div>
            </Modal>
        </div>
    );
}
