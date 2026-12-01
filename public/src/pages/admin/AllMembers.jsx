import React, { useState, useEffect } from 'react';
import {
    assignMemberCategory,
    getAllMembers,
    getMemberCategories,
    getMemberDetails,
    sendImportedMemberActivations,
    sendMemberActivation,
    sendMemberMessage,
    setMemberPaymentDeadline
} from '../../api/adminApi';
import {
    Search,
    Eye,
    Filter,
    Download,
    Users as UsersIcon,
    KeyRound,
    Send,
    RefreshCw,
    AlertCircle,
    MessageSquare,
    ExternalLink
} from 'lucide-react';
import { formatDate } from '../../utils/helpers';
import DocumentPanel from '../../components/documents/DocumentPanel';
import Modal from '../../components/Modal';

export default function AllMembers() {
    const [members, setMembers] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [fetchError, setFetchError] = useState('');
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [selectedMember, setSelectedMember] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [actionMessage, setActionMessage] = useState('');
    const [actionError, setActionError] = useState('');
    const [activationLoading, setActivationLoading] = useState(false);
    const [activationLinks, setActivationLinks] = useState([]);

    // Custom message / deadline modal
    const [messageModal, setMessageModal] = useState({ open: false, member: null });
    const [msgForm, setMsgForm] = useState({
        subject: 'IEPSL Membership Notice',
        message: '',
        deadlineDate: '',
        year: new Date().getFullYear()
    });
    const [sendingMsg, setSendingMsg] = useState(false);

    useEffect(() => {
        loadMembers();
    }, [search, statusFilter]);

    useEffect(() => {
        getMemberCategories().then((response) => response.success && setCategories(response.data)).catch(() => {});
    }, []);

    const loadMembers = async () => {
        try {
            setLoading(true);
            setFetchError('');
            const response = await getAllMembers(1, 100, search, statusFilter);
            if (response.success) {
                setMembers(response.data.members || []);
            } else {
                setFetchError(response.message || 'Failed to load members.');
            }
        } catch (error) {
            console.error('Error loading members:', error);
            setFetchError(error.message || 'Failed to load members. Please check your connection.');
        } finally {
            setLoading(false);
        }
    };

    const viewDetails = async (memberId) => {
        try {
            const response = await getMemberDetails(memberId);
            if (response.success) {
                setSelectedMember(response.data.member);
                setShowModal(true);
            }
        } catch (error) {
            console.error('Error loading member details:', error);
        }
    };

    const showActionResult = (message, isError = false) => {
        if (isError) {
            setActionError(message);
            setActionMessage('');
            setActivationLinks([]);
            return;
        }

        setActionMessage(message);
        setActionError('');
    };

    const handleSendActivation = async (memberId) => {
        setActivationLoading(true);
        try {
            const response = await sendMemberActivation(memberId);
            showActionResult(response.message || 'Activation link created.');
            setActivationLinks(response.data?.activationUrl ? [{
                email: response.data.email,
                activationUrl: response.data.activationUrl,
                emailSent: response.data.emailSent
            }] : []);
        } catch (error) {
            showActionResult(error.message || 'Unable to create activation link.', true);
        } finally {
            setActivationLoading(false);
        }
    };

    const handleSendImportedActivations = async () => {
        setActivationLoading(true);
        try {
            const response = await sendImportedMemberActivations();
            const { total, sent, failed, skippedFallbackEmails } = response.data;
            showActionResult(`Activation links created for ${total} imported members. Sent: ${sent}. Failed: ${failed}. Skipped fallback emails: ${skippedFallbackEmails}.`);
            setActivationLinks((response.data.results || []).filter((item) => !item.emailSent).slice(0, 20));
        } catch (error) {
            showActionResult(error.message || 'Unable to send imported member activation links.', true);
        } finally {
            setActivationLoading(false);
        }
    };

    const getStatusBadge = (status) => {
        const statusMap = {
            pending: 'badge-warning',
            approved: 'badge-success',
            active: 'badge-success',
            rejected: 'badge-error'
        };
        return statusMap[status] || 'badge-secondary';
    };

    const handleCategoryChange = async (memberId, categoryId) => {
        try {
            const res = await assignMemberCategory(memberId, categoryId);
            showActionResult(res.message || 'Member category updated.');
            await loadMembers();
        } catch (error) {
            showActionResult(error.message || 'Unable to assign member category.', true);
        }
    };

    const openMessageModal = (member) => {
        setMessageModal({ open: true, member });
        setMsgForm({
            subject: 'IEPSL Membership Payment / Status Notice',
            message: member.paymentObligation?.customMessage || '',
            deadlineDate: member.paymentObligation?.dueDate
                ? new Date(member.paymentObligation.dueDate).toISOString().slice(0, 10)
                : '',
            year: member.paymentObligation?.year || new Date().getFullYear()
        });
    };

    const handleSendMessageOrDeadline = async () => {
        if (!messageModal.member) return;
        if (!msgForm.message.trim() && !msgForm.deadlineDate) {
            showActionResult('Please enter a message or select a payment deadline.', true);
            return;
        }
        try {
            setSendingMsg(true);
            if (!msgForm.message.trim() && msgForm.deadlineDate) {
                const res = await setMemberPaymentDeadline(messageModal.member._id, {
                    year: Number(msgForm.year),
                    dueDate: msgForm.deadlineDate,
                    notifyMember: true
                });
                showActionResult(res.message || 'Payment deadline assigned.');
            } else {
                const res = await sendMemberMessage(messageModal.member._id, {
                    subject: msgForm.subject,
                    message: msgForm.message.trim(),
                    deadlineDate: msgForm.deadlineDate || undefined,
                    year: Number(msgForm.year)
                });
                showActionResult(res.message || 'Message delivered.');
            }
            setMessageModal({ open: false, member: null });
            await loadMembers();
        } catch (err) {
            showActionResult(err.message || 'Failed to send message.', true);
        } finally {
            setSendingMsg(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">All Members</h2>
                    <p className="text-gray-600 mt-1">View and manage all registered members</p>
                </div>
                <div className="flex flex-wrap gap-3 justify-end">
                    <button
                        type="button"
                        onClick={loadMembers}
                        className="btn btn-outline"
                    >
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                    </button>
                    <button
                        type="button"
                        onClick={handleSendImportedActivations}
                        disabled={activationLoading}
                        className="btn btn-primary"
                    >
                        <Send className="w-4 h-4 mr-2" />
                        Activate Imported
                    </button>
                    <button className="btn btn-outline">
                        <Download className="w-4 h-4 mr-2" />
                        Export Data
                    </button>
                </div>
            </div>

            {fetchError && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                        <span>{fetchError}</span>
                    </div>
                    <button
                        onClick={loadMembers}
                        className="btn btn-sm btn-outline text-red-700 border-red-300 hover:bg-red-100 flex items-center gap-1.5 shrink-0"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retry
                    </button>
                </div>
            )}

            {actionMessage && (
                <div className="p-4 bg-success-light border border-success rounded-lg text-success-dark">
                    {actionMessage}
                </div>
            )}

            {actionError && (
                <div className="p-4 bg-error-light border border-error rounded-lg text-error-dark">
                    {actionError}
                </div>
            )}

            {activationLinks.length > 0 && (
                <div className="card">
                    <div className="card-body">
                        <h3 className="font-semibold text-gray-900 mb-3">Activation Links Needing Manual Delivery</h3>
                        <div className="space-y-3">
                            {activationLinks.map((item) => (
                                <div key={item.activationUrl} className="rounded-lg border border-gray-200 p-3">
                                    <p className="text-sm font-medium text-gray-900">{item.email}</p>
                                    <p className="text-xs text-gray-600 break-all mt-1">{item.activationUrl}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Total Members</p><p className="text-3xl font-bold text-gray-900">{members.length}</p></div></div>
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Active</p><p className="text-3xl font-bold text-success">{members.filter(m => m.status === 'active').length}</p></div></div>
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Pending</p><p className="text-3xl font-bold text-warning">{members.filter(m => m.status === 'pending').length}</p></div></div>
                <div className="card"><div className="card-body"><p className="text-sm text-gray-600">Rejected</p><p className="text-3xl font-bold text-error">{members.filter(m => m.status === 'rejected').length}</p></div></div>
            </div>

            <div className="card">
                <div className="card-body">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                            <input
                                type="text"
                                placeholder="Search by name, email, NIC, or membership ID..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="input pl-10 w-full"
                            />
                        </div>
                        <div className="relative">
                            <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="input pl-10 w-full"
                            >
                                <option value="">All Status</option>
                                <option value="pending">Pending</option>
                                <option value="active">Active</option>
                                <option value="rejected">Rejected</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            <div className="card">
                <div className="card-body p-0">
                    {loading ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="spinner w-12 h-12"></div>
                        </div>
                    ) : members.length === 0 ? (
                        <div className="text-center py-12">
                            <UsersIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500">No members found</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="table">
                                <thead className="table-header">
                                    <tr>
                                        <th className="table-header-cell">Membership ID</th>
                                        <th className="table-header-cell">Name</th>
                                        <th className="table-header-cell">Email</th>
                                        <th className="table-header-cell">District</th>
                                        <th className="table-header-cell">Status</th>
                                        <th className="table-header-cell">Category</th>
                                        <th className="table-header-cell">Deadline</th>
                                        <th className="table-header-cell">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="table-body">
                                    {members.map((member) => (
                                        <tr key={member._id}>
                                            <td className="table-cell font-mono text-sm">
                                                {member.membershipId || 'N/A'}
                                            </td>
                                            <td className="table-cell font-medium">
                                                {member.personalDetails?.nameWithInitials}
                                            </td>
                                            <td className="table-cell text-gray-600 max-w-[220px] break-all">
                                                {member.personalDetails?.personalEmail}
                                            </td>
                                            <td className="table-cell">{member.personalDetails?.district}</td>
                                            <td className="table-cell">
                                                <span className={`badge ${getStatusBadge(member.status)}`}>
                                                    {member.status === 'approved' ? 'active' : member.status}
                                                </span>
                                            </td>
                                            <td className="table-cell">
                                                <select
                                                    className="input min-w-[150px] py-2"
                                                    value={member.category?._id || ''}
                                                    onChange={(event) => handleCategoryChange(member._id, event.target.value)}
                                                >
                                                    <option value="">Unassigned</option>
                                                    {categories.filter((category) => category.isActive).map((category) => (
                                                        <option key={category._id} value={category._id}>
                                                            {category.name}{category.requiresConsecutiveYears > 0 ? ` (${category.requiresConsecutiveYears}y)` : ''}
                                                        </option>
                                                    ))}
                                                </select>
                                            </td>
                                            <td className="table-cell text-xs">
                                                {member.paymentObligation?.dueDate ? (
                                                    <span className="text-amber-700 font-semibold">
                                                        {formatDate(member.paymentObligation.dueDate)}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-400">—</span>
                                                )}
                                            </td>
                                            <td className="table-cell">
                                                <div className="flex items-center gap-1">
                                                    <button
                                                        type="button"
                                                        onClick={() => viewDetails(member._id)}
                                                        className="btn btn-ghost btn-sm"
                                                        title="View details"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => openMessageModal(member)}
                                                        className="btn btn-ghost btn-sm text-primary-600"
                                                        title="Send message or set payment deadline"
                                                    >
                                                        <MessageSquare className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSendActivation(member._id)}
                                                        disabled={activationLoading}
                                                        className="btn btn-ghost btn-sm"
                                                        title="Send activation link"
                                                    >
                                                        <KeyRound className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {showModal && selectedMember && (
                <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
                            <h3 className="text-2xl font-bold">Member Details</h3>
                            <button onClick={() => setShowModal(false)} className="text-gray-500 hover:text-gray-700">
                                ✕
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-gray-50 rounded-lg">
                                <div>
                                    <p className="text-sm text-gray-600">Membership Status</p>
                                    <p className="text-lg font-semibold capitalize">
                                        {selectedMember.status === 'approved' ? 'active' : selectedMember.status}
                                        {selectedMember.standing && !selectedMember.standing.isActive && selectedMember.status === 'active'
                                            ? ` (${selectedMember.standing.effectiveStatus.replace('_', ' ')})`
                                            : ''}
                                    </p>
                                    {selectedMember.category && (
                                        <p className="text-xs text-primary-700 font-medium mt-0.5">
                                            Category: {selectedMember.category.name}
                                        </p>
                                    )}
                                </div>
                                {selectedMember.membershipId && (
                                    <div className="text-right">
                                        <p className="text-sm text-gray-600">Membership ID</p>
                                        <p className="text-lg font-mono font-semibold">{selectedMember.membershipId}</p>
                                    </div>
                                )}
                            </div>

                            {selectedMember.paymentSummary && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                                    <div className="p-3 bg-teal-50 border border-teal-200 rounded-lg">
                                        <p className="text-xs text-teal-700 uppercase font-semibold">Continuous Paid Years</p>
                                        <p className="text-xl font-bold text-teal-900 mt-1">
                                            {selectedMember.paymentSummary.consecutivePaidYears} year(s)
                                        </p>
                                        <p className="text-xs text-teal-700">
                                            {selectedMember.paymentSummary.consecutivePaidYears >= 3
                                                ? 'Eligible for Chartered Member'
                                                : `${3 - selectedMember.paymentSummary.consecutivePaidYears} more continuous year(s) for Chartered`}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                                        <p className="text-xs text-gray-500 uppercase font-semibold">Paid Years</p>
                                        <p className="font-semibold text-gray-900 mt-1">
                                            {selectedMember.paymentSummary.paidYears?.length
                                                ? selectedMember.paymentSummary.paidYears.join(', ')
                                                : 'None'}
                                        </p>
                                    </div>
                                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg">
                                        <p className="text-xs text-amber-700 uppercase font-semibold">Unpaid Years / Deadline</p>
                                        <p className="font-semibold text-amber-900 mt-1">
                                            {selectedMember.paymentSummary.unpaidYears?.length
                                                ? selectedMember.paymentSummary.unpaidYears.join(', ')
                                                : 'Up to date'}
                                        </p>
                                        {selectedMember.paymentObligation?.dueDate && (
                                            <p className="text-xs text-amber-800 mt-0.5">
                                                Deadline: {formatDate(selectedMember.paymentObligation.dueDate)}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-wrap justify-end gap-3">
                                {selectedMember.cardShareToken && (
                                    <a
                                        href={`/member-status/${selectedMember.cardShareToken}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="btn btn-outline"
                                    >
                                        <ExternalLink className="w-4 h-4 mr-2" />
                                        Public Status Link
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => openMessageModal(selectedMember)}
                                    className="btn btn-outline"
                                >
                                    <MessageSquare className="w-4 h-4 mr-2" />
                                    Message / Deadline
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSendActivation(selectedMember._id)}
                                    disabled={activationLoading}
                                    className="btn btn-primary"
                                >
                                    <KeyRound className="w-4 h-4 mr-2" />
                                    Send Activation Link
                                </button>
                            </div>

                            <div>
                                <h4 className="text-lg font-semibold mb-3">Personal Details</h4>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div><span className="font-medium">Full Name:</span> {selectedMember.personalDetails?.fullName}</div>
                                    <div><span className="font-medium">NIC:</span> {selectedMember.personalDetails?.nicNumber}</div>
                                    <div className="min-w-0 break-all"><span className="font-medium">Email:</span> {selectedMember.personalDetails?.personalEmail}</div>
                                    <div><span className="font-medium">Mobile:</span> {selectedMember.personalDetails?.mobileNumber}</div>
                                    <div><span className="font-medium">District:</span> {selectedMember.personalDetails?.district}</div>
                                    <div><span className="font-medium">Gender:</span> {selectedMember.personalDetails?.gender}</div>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                <div className="text-center p-4 bg-primary-50 rounded-lg">
                                    <p className="text-2xl font-bold text-primary-600">{selectedMember.workExperience?.length || 0}</p>
                                    <p className="text-sm text-gray-600">Work Experiences</p>
                                </div>
                                <div className="text-center p-4 bg-success-50 rounded-lg">
                                    <p className="text-2xl font-bold text-success-600">{selectedMember.education?.length || 0}</p>
                                    <p className="text-sm text-gray-600">Qualifications</p>
                                </div>
                                <div className="text-center p-4 bg-info-50 rounded-lg">
                                    <p className="text-2xl font-bold text-info-600">{selectedMember.certifications?.length || 0}</p>
                                    <p className="text-sm text-gray-600">Certifications</p>
                                </div>
                            </div>

                            <DocumentPanel
                                documents={selectedMember.documents}
                                documentDetails={selectedMember.documentDetails}
                                title="Stored Documents"
                            />

                            {selectedMember.legacyImport?.paymentHistory && Object.keys(selectedMember.legacyImport.paymentHistory).length > 0 && (
                                <div>
                                    <h4 className="text-lg font-semibold mb-3">Legacy Payment History</h4>
                                    <div className="space-y-2">
                                        {Object.entries(selectedMember.legacyImport.paymentHistory).map(([period, value]) => (
                                            <div key={period} className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-2 rounded-lg bg-gray-50 p-3 text-sm">
                                                <span className="font-medium">{period}</span><span className="break-words">{String(value)}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Direct Message / Individual Deadline Modal */}
            <Modal
                isOpen={messageModal.open}
                onClose={() => setMessageModal({ open: false, member: null })}
                title={`Message / Deadline — ${messageModal.member?.personalDetails?.nameWithInitials || 'Member'}`}
                actions={
                    <>
                        <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setMessageModal({ open: false, member: null })}
                            disabled={sendingMsg}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn btn-primary"
                            onClick={handleSendMessageOrDeadline}
                            disabled={sendingMsg}
                        >
                            {sendingMsg ? 'Sending...' : 'Send to Member'}
                        </button>
                    </>
                }
            >
                <div className="space-y-4 text-left">
                    <div>
                        <label className="label text-xs font-semibold uppercase">Subject</label>
                        <input
                            className="input w-full"
                            value={msgForm.subject}
                            onChange={(e) => setMsgForm({ ...msgForm, subject: e.target.value })}
                        />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label className="label text-xs font-semibold uppercase">Year</label>
                            <input
                                type="number"
                                className="input w-full"
                                value={msgForm.year}
                                onChange={(e) => setMsgForm({ ...msgForm, year: e.target.value })}
                            />
                        </div>
                        <div>
                            <label className="label text-xs font-semibold uppercase">Individual Payment Deadline</label>
                            <input
                                type="date"
                                className="input w-full"
                                value={msgForm.deadlineDate}
                                onChange={(e) => setMsgForm({ ...msgForm, deadlineDate: e.target.value })}
                            />
                        </div>
                    </div>
                    <div>
                        <label className="label text-xs font-semibold uppercase">Specific Message</label>
                        <textarea
                            className="input w-full"
                            rows={4}
                            value={msgForm.message}
                            onChange={(e) => setMsgForm({ ...msgForm, message: e.target.value })}
                            placeholder="Write a specific message for this member..."
                        />
                    </div>
                </div>
            </Modal>
        </div>
    );
}
