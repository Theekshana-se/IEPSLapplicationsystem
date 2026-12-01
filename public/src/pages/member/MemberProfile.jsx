import React, { useEffect, useState } from 'react';
import {
    getMemberProfile,
    updateMyDocuments,
    getMyCategoryUpgradeRequests,
    submitCategoryUpgradeRequest
} from '../../api/memberApi';
import {
    User,
    Mail,
    Phone,
    MapPin,
    Briefcase,
    Building,
    Upload,
    Save,
    ArrowUpCircle,
    ShieldCheck,
    Lock
} from 'lucide-react';
import { formatCurrency, formatDate, getAssetUrl } from '../../utils/helpers';
import DocumentPanel from '../../components/documents/DocumentPanel';

const initialFiles = {
    profilePhoto: null,
    nicCopy: null,
    degreeCertificates: [],
    cvDocument: null
};

export default function MemberProfile() {
    const [profile, setProfile] = useState(null);
    const [upgradeData, setUpgradeData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [files, setFiles] = useState(initialFiles);

    // Category Upgrade Request Form
    const [upgradeForm, setUpgradeForm] = useState({
        requestedCategoryId: '',
        reason: '',
        qualificationsSummary: '',
        supportingDocuments: []
    });
    const [submittingUpgrade, setSubmittingUpgrade] = useState(false);

    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            const [profileRes, upgradeRes] = await Promise.all([
                getMemberProfile(),
                getMyCategoryUpgradeRequests().catch(() => null)
            ]);
            if (profileRes.success) {
                setProfile(profileRes.data.user);
            }
            if (upgradeRes?.success) {
                setUpgradeData(upgradeRes.data);
                const firstEligible = (upgradeRes.data.eligibleCategories || []).find((c) => c.meetsPaymentContinuity);
                if (firstEligible) {
                    setUpgradeForm((prev) => ({ ...prev, requestedCategoryId: prev.requestedCategoryId || firstEligible._id }));
                }
            }
        } catch (loadError) {
            console.error('Error loading profile:', loadError);
            setError(loadError.message || 'Failed to load profile');
        } finally {
            setLoading(false);
        }
    };

    const handleFileChange = (fieldName, selectedFiles, multiple = false) => {
        setFiles((current) => ({
            ...current,
            [fieldName]: multiple ? Array.from(selectedFiles) : selectedFiles[0]
        }));
    };

    const handleUpload = async (event) => {
        event.preventDefault();
        setMessage('');
        setError('');
        setIsUploading(true);

        try {
            const formData = new FormData();

            if (files.profilePhoto) formData.append('profilePhoto', files.profilePhoto);
            if (files.nicCopy) formData.append('nicCopy', files.nicCopy);
            if (files.cvDocument) formData.append('cvDocument', files.cvDocument);
            files.degreeCertificates.forEach((file) => formData.append('degreeCertificates', file));

            const response = await updateMyDocuments(formData);
            if (response.success) {
                setProfile(response.data.member);
                setFiles(initialFiles);
                setMessage('Documents updated successfully.');
            }
        } catch (uploadError) {
            setError(uploadError.message || 'Failed to update documents');
        } finally {
            setIsUploading(false);
        }
    };

    const handleUpgradeSubmit = async (e) => {
        e.preventDefault();
        setMessage('');
        setError('');
        if (!upgradeForm.requestedCategoryId) {
            setError('Please select a target upper membership category.');
            return;
        }

        try {
            setSubmittingUpgrade(true);
            const formData = new FormData();
            formData.append('requestedCategoryId', upgradeForm.requestedCategoryId);
            formData.append('reason', upgradeForm.reason);
            formData.append('qualificationsSummary', upgradeForm.qualificationsSummary);
            upgradeForm.supportingDocuments.forEach((f) => formData.append('supportingDocuments', f));

            const res = await submitCategoryUpgradeRequest(formData);
            setMessage(res.message || 'Category upgrade request submitted for admin review.');
            setUpgradeForm((prev) => ({
                ...prev,
                reason: '',
                qualificationsSummary: '',
                supportingDocuments: []
            }));
            await loadProfile();
        } catch (err) {
            setError(err.message || 'Failed to submit category upgrade request.');
        } finally {
            setSubmittingUpgrade(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="spinner w-12 h-12"></div>
            </div>
        );
    }

    const profilePhotoUrl = profile?.documents?.profilePhoto
        ? getAssetUrl(profile.documents.profilePhoto)
        : '';
    const hasPendingUpgrade = (upgradeData?.requests || []).some((r) => r.status === 'pending');

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold text-gray-900">My Profile</h2>
                <p className="text-gray-600 mt-1">View your profile, request category upgrades, and manage documents.</p>
            </div>

            {(message || error) && (
                <div className={`rounded-lg border p-4 text-sm ${error
                    ? 'border-error bg-error-light text-error-dark'
                    : 'border-success bg-success-50 text-success-700'
                    }`}>
                    {error || message}
                </div>
            )}

            <div className="card">
                <div className="card-body">
                    <div className="flex flex-col md:flex-row items-start gap-6">
                        <div className="w-32 h-32 rounded-full overflow-hidden bg-primary-100 flex items-center justify-center border border-primary-200">
                            {profilePhotoUrl ? (
                                <img src={profilePhotoUrl} alt="Profile" className="w-full h-full object-cover" />
                            ) : (
                                <User className="w-16 h-16 text-primary-600" />
                            )}
                        </div>

                        <div className="flex-1">
                            <h3 className="text-2xl font-bold text-gray-900">
                                {profile?.personalDetails?.fullName}
                            </h3>
                            <p className="text-lg text-gray-600 mt-1">
                                {profile?.personalDetails?.nameWithInitials}
                            </p>

                            <div className="flex flex-wrap gap-4 mt-4">
                                <div className="flex items-center gap-2 text-gray-700">
                                    <Mail className="w-4 h-4 text-primary-600" />
                                    <span>{profile?.personalDetails?.personalEmail}</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-700">
                                    <Phone className="w-4 h-4 text-primary-600" />
                                    <span>{profile?.personalDetails?.mobileNumber}</span>
                                </div>
                                <div className="flex items-center gap-2 text-gray-700">
                                    <MapPin className="w-4 h-4 text-primary-600" />
                                    <span>{profile?.personalDetails?.district}</span>
                                </div>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-3">
                                <span className={`badge badge-${profile?.status === 'pending' ? 'warning' : 'success'} text-sm px-4 py-2`}>
                                    {(profile?.status === 'approved' ? 'active' : profile?.status)?.toUpperCase()}
                                </span>
                                {profile?.category?.name && (
                                    <span className="badge badge-primary text-sm px-3 py-1.5">
                                        {profile.category.name}
                                    </span>
                                )}
                                {profile?.membershipId && (
                                    <span className="text-sm text-gray-600">
                                        ID: <span className="font-mono font-semibold">{profile.membershipId}</span>
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Category Upgrade Request Section (Requirements #8 & #9) */}
            {upgradeData && (upgradeData.eligibleCategories?.length > 0 || upgradeData.requests?.length > 0) && (
                <div className="card border border-primary-200">
                    <div className="card-header bg-primary-50/50 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <ArrowUpCircle className="w-5 h-5 text-primary-600" />
                            <div>
                                <h3 className="text-xl font-semibold text-gray-900">Membership Category Upgrade</h3>
                                <p className="text-xs text-gray-600 mt-0.5">
                                    {upgradeData.isStudentMember
                                        ? 'Student members can request promotion to upper membership categories for admin approval.'
                                        : 'Request promotion to a higher membership category (Chartered requires 3 continuous years of paid membership).'}
                                </p>
                            </div>
                        </div>
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-800">
                            <ShieldCheck className="w-4 h-4" />
                            Continuous Payments: {upgradeData.consecutivePaidYears} yr(s)
                        </div>
                    </div>

                    <div className="card-body space-y-5">
                        {upgradeData.eligibleCategories?.length > 0 && !hasPendingUpgrade && (
                            <form onSubmit={handleUpgradeSubmit} className="space-y-4">
                                <div>
                                    <label className="label text-xs font-semibold uppercase">Select Target Upper Category *</label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
                                        {upgradeData.eligibleCategories.map((cat) => {
                                            const selected = upgradeForm.requestedCategoryId === cat._id;
                                            return (
                                                <label
                                                    key={cat._id}
                                                    className={`p-3 rounded-lg border transition-all flex items-start gap-2.5 ${
                                                        !cat.meetsPaymentContinuity
                                                            ? 'bg-gray-50 border-gray-200 opacity-70 cursor-not-allowed'
                                                            : selected
                                                                ? 'bg-primary-50 border-primary-500 cursor-pointer'
                                                                : 'bg-white border-gray-200 hover:border-primary-300 cursor-pointer'
                                                    }`}
                                                >
                                                    <input
                                                        type="radio"
                                                        name="requestedCategoryId"
                                                        disabled={!cat.meetsPaymentContinuity}
                                                        checked={selected}
                                                        onChange={() => setUpgradeForm({ ...upgradeForm, requestedCategoryId: cat._id })}
                                                        className="mt-1"
                                                    />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <span className="font-semibold text-sm text-gray-900">
                                                                [{cat.prefix}] {cat.name}
                                                            </span>
                                                            <span className="text-xs font-medium text-gray-600">
                                                                {formatCurrency(cat.annualFee || 5000)}/yr
                                                            </span>
                                                        </div>
                                                        <p className={`text-xs mt-1 ${cat.meetsPaymentContinuity ? 'text-emerald-700' : 'text-amber-700 flex items-center gap-1'}`}>
                                                            {!cat.meetsPaymentContinuity && <Lock className="w-3 h-3 shrink-0" />}
                                                            {cat.eligibilityMessage}
                                                        </p>
                                                    </div>
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="label text-xs font-semibold uppercase">Reason / Justification *</label>
                                        <textarea
                                            className="input w-full"
                                            rows={3}
                                            required
                                            value={upgradeForm.reason}
                                            onChange={(e) => setUpgradeForm({ ...upgradeForm, reason: e.target.value })}
                                            placeholder="Explain your eligibility or graduation completion..."
                                        />
                                    </div>
                                    <div>
                                        <label className="label text-xs font-semibold uppercase">Qualifications / Experience Summary</label>
                                        <textarea
                                            className="input w-full"
                                            rows={3}
                                            value={upgradeForm.qualificationsSummary}
                                            onChange={(e) => setUpgradeForm({ ...upgradeForm, qualificationsSummary: e.target.value })}
                                            placeholder="Degree obtained, years of environmental practice..."
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="label text-xs font-semibold uppercase">Supporting Documents (Optional, up to 5 files)</label>
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,application/pdf,.doc,.docx"
                                        onChange={(e) => setUpgradeForm({ ...upgradeForm, supportingDocuments: Array.from(e.target.files || []) })}
                                        className="input w-full py-2.5"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={submittingUpgrade || upgradeData.hasPriorArrears}
                                    className="btn btn-primary"
                                >
                                    <ArrowUpCircle className="w-4 h-4 mr-2" />
                                    {submittingUpgrade ? 'Submitting Request...' : 'Submit Category Upgrade Request'}
                                </button>
                            </form>
                        )}

                        {hasPendingUpgrade && (
                            <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                                You currently have a pending category upgrade request awaiting admin review.
                            </div>
                        )}

                        {upgradeData.requests?.length > 0 && (
                            <div className="pt-2 border-t space-y-2">
                                <h4 className="text-sm font-semibold text-gray-800">Upgrade Request History</h4>
                                {upgradeData.requests.map((r) => (
                                    <div key={r._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 border border-gray-200 text-sm">
                                        <div>
                                            <span className="font-semibold">
                                                {r.currentCategory?.name || 'Current'} → {r.requestedCategory?.name}
                                            </span>
                                            <p className="text-xs text-gray-500">{formatDate(r.createdAt)}</p>
                                            {r.reviewNotes && <p className="text-xs text-gray-700 mt-1">Admin remarks: {r.reviewNotes}</p>}
                                        </div>
                                        <span className={`badge ${r.status === 'approved' ? 'badge-success' : r.status === 'rejected' ? 'badge-error' : 'badge-warning'}`}>
                                            {r.status === 'approved' ? 'Promoted' : r.status}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="card">
                    <div className="card-header">
                        <div className="flex items-center gap-2"><User className="w-5 h-5" /><h3 className="text-xl font-semibold">Personal Information</h3></div>
                    </div>
                    <div className="card-body">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div><label className="text-sm font-medium text-gray-600">Full Name</label><p className="text-gray-900 font-semibold mt-1">{profile?.personalDetails?.fullName || 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Name with Initials</label><p className="text-gray-900 font-semibold mt-1">{profile?.personalDetails?.nameWithInitials || 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">NIC Number</label><p className="text-gray-900 font-semibold mt-1">{profile?.personalDetails?.nicNumber || 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Date of Birth</label><p className="text-gray-900 font-semibold mt-1">{profile?.personalDetails?.dateOfBirth ? formatDate(profile.personalDetails.dateOfBirth) : 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Gender</label><p className="text-gray-900 font-semibold mt-1 capitalize">{profile?.personalDetails?.gender || 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Nationality</label><p className="text-gray-900 font-semibold mt-1">{profile?.personalDetails?.nationality || 'N/A'}</p></div>
                            <div className="md:col-span-2"><label className="text-sm font-medium text-gray-600">Residential Address</label><p className="text-gray-900 font-semibold mt-1">{profile?.personalDetails?.residentialAddress || 'N/A'}</p></div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <div className="flex items-center gap-2"><Building className="w-5 h-5" /><h3 className="text-xl font-semibold">Office Information</h3></div>
                    </div>
                    <div className="card-body">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div><label className="text-sm font-medium text-gray-600">Office Email</label><p className="text-gray-900 font-semibold mt-1">{profile?.officeDetails?.officeEmail || 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Office Phone</label><p className="text-gray-900 font-semibold mt-1">{profile?.officeDetails?.officePhone || 'N/A'}</p></div>
                            <div className="md:col-span-2"><label className="text-sm font-medium text-gray-600">Office Address</label><p className="text-gray-900 font-semibold mt-1">{profile?.officeDetails?.officeAddress || 'N/A'}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Member Since</label><p className="text-gray-900 font-semibold mt-1">{formatDate(profile?.createdAt)}</p></div>
                            <div><label className="text-sm font-medium text-gray-600">Last Updated</label><p className="text-gray-900 font-semibold mt-1">{formatDate(profile?.updatedAt)}</p></div>
                        </div>
                    </div>
                </div>
            </div>

            <DocumentPanel documents={profile?.documents} documentDetails={profile?.documentDetails} title="Stored Documents" />

            <div className="card">
                <div className="card-header">
                    <div className="flex items-center gap-2"><Upload className="w-5 h-5" /><h3 className="text-xl font-semibold">Upload or Replace Documents</h3></div>
                </div>
                <div className="card-body">
                    <form onSubmit={handleUpload} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <label className="block"><span className="label mb-2">Profile Photo</span><input type="file" accept="image/jpeg,image/jpg,image/png" className="input w-full py-3" onChange={(event) => handleFileChange('profilePhoto', event.target.files)} /></label>
                            <label className="block"><span className="label mb-2">NIC Copy</span><input type="file" accept="image/jpeg,image/jpg,image/png,application/pdf" className="input w-full py-3" onChange={(event) => handleFileChange('nicCopy', event.target.files)} /></label>
                            <label className="block"><span className="label mb-2">CV / Resume</span><input type="file" accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="input w-full py-3" onChange={(event) => handleFileChange('cvDocument', event.target.files)} /></label>
                            <label className="block"><span className="label mb-2">Degree Certificates</span><input type="file" multiple accept="application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="input w-full py-3" onChange={(event) => handleFileChange('degreeCertificates', event.target.files, true)} /></label>
                        </div>

                        <button type="submit" className="btn btn-primary" disabled={isUploading}>
                            {isUploading ? 'Uploading...' : <span className="flex items-center gap-2"><Save className="w-4 h-4" /> Save Documents</span>}
                        </button>
                    </form>
                </div>
            </div>

            <div className="card">
                <div className="card-header">
                    <div className="flex items-center gap-2"><Briefcase className="w-5 h-5" /><h3 className="text-xl font-semibold">Professional Summary</h3></div>
                </div>
                <div className="card-body">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="text-center p-4 bg-primary-50 rounded-lg"><p className="text-3xl font-bold text-primary-600">{profile?.workExperience?.length || 0}</p><p className="text-sm text-gray-600 mt-1">Work Experiences</p></div>
                        <div className="text-center p-4 bg-success-50 rounded-lg"><p className="text-3xl font-bold text-success-600">{profile?.education?.length || 0}</p><p className="text-sm text-gray-600 mt-1">Qualifications</p></div>
                        <div className="text-center p-4 bg-info-50 rounded-lg"><p className="text-3xl font-bold text-info-600">{profile?.certifications?.length || 0}</p><p className="text-sm text-gray-600 mt-1">Certifications</p></div>
                    </div>
                </div>
            </div>

            <div className="flex flex-wrap gap-4">
                <a href="/member/registration-details" className="btn btn-outline">View Full Registration Details</a>
                {profile?.membershipId && <a href="/member/membership-card" className="btn btn-primary">View & Share Membership Card</a>}
            </div>
        </div>
    );
}
