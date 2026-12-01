import React, { useState, useEffect } from 'react';
import {
    getPendingRegistrations,
    approveMember,
    rejectMember,
    getMemberDetails,
    getMemberCategories
} from '../../api/adminApi';
import { Search, Eye, CheckCircle, XCircle, Clock, Shield, Tag, Layers, Check, RefreshCw, AlertCircle } from 'lucide-react';
import { formatDate } from '../../utils/helpers';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';
import DocumentPanel from '../../components/documents/DocumentPanel';

export default function PendingRegistrations() {
    const [applications, setApplications] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [selectedMember, setSelectedMember] = useState(null);
    const [showModal, setShowModal] = useState(false);

    // Approval modal
    const [showApproveModal, setShowApproveModal] = useState(false);
    const [approveMemberTarget, setApproveMemberTarget] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState('');
    const [approvalNotes, setApprovalNotes] = useState('');

    // Rejection modal
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [rejectMemberId, setRejectMemberId] = useState(null);

    const [actionLoading, setActionLoading] = useState(false);
    const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });

    useEffect(() => {
        loadApplications();
        loadCategories();
    }, [search]);

    const loadApplications = async () => {
        try {
            setLoading(true);
            setError('');
            const response = await getPendingRegistrations(1, 50, search);
            if (response.success) {
                setApplications(response.data.members || []);
            } else {
                setError(response.message || 'Failed to load applications.');
            }
        } catch (error) {
            console.error('Error loading applications:', error);
            setError(error.message || 'Failed to load pending applications. Please check your connection.');
        } finally {
            setLoading(false);
        }
    };

    const loadCategories = async () => {
        try {
            const response = await getMemberCategories();
            if (response.success && response.data) {
                setCategories(response.data);
                if (response.data.length > 0 && !selectedCategory) {
                    setSelectedCategory(response.data[0]._id);
                }
            }
        } catch (error) {
            console.error('Error loading member categories:', error);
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

    const showNotification = (message, type = 'success') => {
        setNotification({ show: true, message, type });
        setTimeout(() => setNotification({ show: false, message: '', type: 'success' }), 3000);
    };

    const initApprove = (member) => {
        setApproveMemberTarget(member);
        setApprovalNotes('');
        const memberCatId = member.category?._id || (typeof member.category === 'string' ? member.category : null);
        if (memberCatId && categories.some(c => c._id === memberCatId)) {
            setSelectedCategory(memberCatId);
        } else if (categories.length > 0) {
            // Find default "Member" or first category
            const defaultCat = categories.find(c => c.prefix === 'M') || categories[0];
            setSelectedCategory(defaultCat._id);
        }
        setShowApproveModal(true);
    };

    const confirmApprove = async () => {
        if (!approveMemberTarget) return;

        setActionLoading(true);
        try {
            const targetCat = categories.find(c => c._id === selectedCategory);
            const response = await approveMember(approveMemberTarget._id, {
                category: selectedCategory,
                prefix: targetCat?.prefix || 'M',
                notes: approvalNotes
            });

            const issuedId = response.data?.member?.membershipId || '';
            showNotification(`Member approved! Assigned Membership ID: ${issuedId}`, 'success');
            loadApplications();
            setShowApproveModal(false);
            setShowModal(false);
        } catch (error) {
            showNotification('Error approving member: ' + error.message, 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const initReject = (memberId) => {
        setRejectMemberId(memberId);
        setRejectionReason('');
        setShowRejectModal(true);
    };

    const confirmReject = async () => {
        if (!rejectionReason.trim()) {
            showNotification('Please enter a rejection reason', 'error');
            return;
        }

        setActionLoading(true);
        try {
            const response = await rejectMember(rejectMemberId, rejectionReason);
            showNotification(response.message || 'Member rejected and notified.', 'success');
            loadApplications();
            setShowModal(false);
            setShowRejectModal(false);
        } catch (error) {
            showNotification('Error rejecting member: ' + error.message, 'error');
        } finally {
            setActionLoading(false);
        }
    };

    const activeCatObj = categories.find(c => c._id === selectedCategory);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">Pending Registrations</h2>
                    <p className="text-gray-600 mt-1">Review, categorize, and approve membership applications</p>
                </div>
                <div className="flex items-center gap-3">
                    <span className="badge badge-warning text-lg px-4 py-2">
                        {applications.length} Pending
                    </span>
                    <button
                        onClick={loadApplications}
                        className="btn btn-outline flex items-center gap-1.5"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Refresh
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
                        <span>{error}</span>
                    </div>
                    <button
                        onClick={loadApplications}
                        className="btn btn-sm btn-outline text-red-700 border-red-300 hover:bg-red-100 flex items-center gap-1.5 shrink-0"
                    >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Retry
                    </button>
                </div>
            )}

            {/* Search */}
            <div className="card">
                <div className="card-body">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                        <input
                            type="text"
                            placeholder="Search by name, email, or NIC..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="input pl-10 w-full"
                        />
                    </div>
                </div>
            </div>

            {/* Applications Table */}
            <div className="card">
                <div className="card-body p-0">
                    {loading ? (
                        <div className="flex items-center justify-center h-64">
                            <div className="spinner w-12 h-12"></div>
                        </div>
                    ) : applications.length === 0 ? (
                        <div className="text-center py-12">
                            <Clock className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                            <p className="text-gray-500">No pending applications</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="table">
                                <thead className="table-header">
                                    <tr>
                                        <th className="table-header-cell">Name</th>
                                        <th className="table-header-cell">Email</th>
                                        <th className="table-header-cell">NIC</th>
                                        <th className="table-header-cell">District</th>
                                        <th className="table-header-cell">Submitted</th>
                                        <th className="table-header-cell">Progress</th>
                                        <th className="table-header-cell">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="table-body">
                                    {applications.map((member) => (
                                        <tr key={member._id}>
                                            <td className="table-cell font-medium">
                                                {member.personalDetails?.nameWithInitials}
                                            </td>
                                            <td className="table-cell text-gray-600">
                                                {member.personalDetails?.personalEmail}
                                            </td>
                                            <td className="table-cell">{member.personalDetails?.nicNumber}</td>
                                            <td className="table-cell">{member.personalDetails?.district}</td>
                                            <td className="table-cell">{formatDate(member.submittedAt)}</td>
                                            <td className="table-cell">
                                                <span className="badge badge-primary">{member.registrationProgress}%</span>
                                            </td>
                                            <td className="table-cell">
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={() => viewDetails(member._id)}
                                                        className="btn btn-ghost btn-sm"
                                                        title="View Details"
                                                    >
                                                        <Eye className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => initApprove(member)}
                                                        className="btn btn-ghost btn-sm text-success"
                                                        title="Approve Member"
                                                        disabled={actionLoading}
                                                    >
                                                        <CheckCircle className="w-4 h-4" />
                                                    </button>
                                                    <button
                                                        onClick={() => initReject(member._id)}
                                                        className="btn btn-ghost btn-sm text-error"
                                                        title="Reject Application"
                                                        disabled={actionLoading}
                                                    >
                                                        <XCircle className="w-4 h-4" />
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

            {/* Member Details Modal */}
            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title="Application Details"
                maxWidth="max-w-4xl"
                actions={
                    selectedMember && (
                        <div className="flex gap-4 w-full">
                            <button
                                onClick={() => initApprove(selectedMember)}
                                disabled={actionLoading}
                                className="btn btn-primary flex-1"
                            >
                                <CheckCircle className="w-4 h-4 mr-2" />
                                Approve Application
                            </button>
                            <button
                                onClick={() => initReject(selectedMember._id)}
                                disabled={actionLoading}
                                className="btn btn-danger flex-1"
                            >
                                <XCircle className="w-4 h-4 mr-2" />
                                Reject Application
                            </button>
                        </div>
                    )
                }
            >
                {selectedMember && (
                    <div className="text-left space-y-6">
                        {/* Personal Details */}
                        <div>
                            <h4 className="text-lg font-semibold mb-3">Personal Details</h4>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div><span className="font-medium">Name:</span> {selectedMember.personalDetails?.fullName}</div>
                                <div><span className="font-medium">NIC:</span> {selectedMember.personalDetails?.nicNumber}</div>
                                <div><span className="font-medium">Email:</span> {selectedMember.personalDetails?.personalEmail}</div>
                                <div><span className="font-medium">Mobile:</span> {selectedMember.personalDetails?.mobileNumber}</div>
                                <div><span className="font-medium">District:</span> {selectedMember.personalDetails?.district}</div>
                                <div><span className="font-medium">Gender:</span> {selectedMember.personalDetails?.gender}</div>
                            </div>
                        </div>

                        <DocumentPanel
                            documents={selectedMember.documents}
                            documentDetails={selectedMember.documentDetails}
                            title="Submitted Documents"
                        />
                    </div>
                )}
            </Modal>

            {/* Category Approval Modal */}
            <Modal
                isOpen={showApproveModal}
                onClose={() => setShowApproveModal(false)}
                title="Approve Membership Application"
                maxWidth="max-w-lg"
                actions={
                    <>
                        <button
                            onClick={() => setShowApproveModal(false)}
                            className="btn btn-ghost"
                            disabled={actionLoading}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={confirmApprove}
                            className="btn btn-primary px-6"
                            disabled={actionLoading}
                        >
                            {actionLoading ? (
                                <span className="flex items-center gap-2">
                                    <div className="spinner w-4 h-4"></div>
                                    Approving & Assigning ID...
                                </span>
                            ) : (
                                <span className="flex items-center gap-2">
                                    <Check className="w-4 h-4" />
                                    Confirm Approval
                                </span>
                            )}
                        </button>
                    </>
                }
            >
                {approveMemberTarget && (
                    <div className="text-left space-y-4">
                        <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                            <div className="text-sm font-semibold text-gray-900">
                                {approveMemberTarget.personalDetails?.fullName || approveMemberTarget.personalDetails?.nameWithInitials}
                            </div>
                            <div className="text-xs text-gray-500 mt-0.5">
                                NIC: {approveMemberTarget.personalDetails?.nicNumber} &bull; Email: {approveMemberTarget.personalDetails?.personalEmail}
                            </div>
                        </div>

                        {/* Category Selector */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                                Select Membership Category <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="input w-full text-sm font-medium"
                            >
                                {categories.map((c) => (
                                    <option key={c._id} value={c._id}>
                                        [{c.prefix || 'M'}] {c.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* ID Numbering Preview Badge */}
                        <div className="bg-teal-50 border border-teal-200 rounded-lg p-3">
                            <div className="text-xs text-teal-800 font-medium">
                                Category Sequential Numbering Format:
                            </div>
                            <div className="mt-1 flex items-center gap-2">
                                <span className="font-mono text-sm font-bold text-teal-900 bg-white px-2.5 py-1 rounded border border-teal-300">
                                    {activeCatObj?.prefix || 'M'}-0XXXXX
                                </span>
                                <span className="text-xs text-teal-700">
                                    (e.g., {activeCatObj?.prefix || 'M'}-011250)
                                </span>
                            </div>
                        </div>

                        {/* Approval Notes */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                Review Notes (Optional)
                            </label>
                            <textarea
                                value={approvalNotes}
                                onChange={(e) => setApprovalNotes(e.target.value)}
                                className="input w-full text-sm py-2"
                                rows={3}
                                placeholder="Add any approval remarks or Council review references..."
                            />
                        </div>
                    </div>
                )}
            </Modal>

            {/* Rejection Modal */}
            <Modal
                isOpen={showRejectModal}
                onClose={() => setShowRejectModal(false)}
                title="Reject Application"
                type="warning"
                actions={
                    <>
                        <button
                            onClick={() => setShowRejectModal(false)}
                            className="btn btn-ghost"
                            disabled={actionLoading}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={confirmReject}
                            className="btn btn-danger px-6"
                            disabled={actionLoading}
                        >
                            {actionLoading ? (
                                <span className="flex items-center gap-2">
                                    <div className="spinner w-4 h-4"></div>
                                    Rejecting...
                                </span>
                            ) : (
                                'Confirm Rejection'
                            )}
                        </button>
                    </>
                }
            >
                <p className="mb-4 text-sm text-gray-600">
                    Please provide a reason for rejecting this application. This information will be visible to the applicant.
                </p>
                <div className="text-left">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        Rejection Reason <span className="text-error">*</span>
                    </label>
                    <textarea
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="input w-full min-h-[100px]"
                        placeholder="e.g., Missing certified copies of educational certificates..."
                        autoFocus
                    />
                </div>
            </Modal>

            {/* Notifications */}
            {notification.show && (
                <Toast
                    message={notification.message}
                    type={notification.type}
                    onClose={() => setNotification({ ...notification, show: false })}
                />
            )}
        </div>
    );
}
