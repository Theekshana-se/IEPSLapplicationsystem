import React, { useState, useEffect } from 'react';
import {
    getEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    getEventParticipants,
    updateAttendance,
    issueCertificate,
    issueBulkCertificates,
    reviewEventJoinRequest
} from '../../api/eventApi';
import { getAllMembers } from '../../api/adminApi';
import { getAssetUrl } from '../../utils/helpers';
import {
    Calendar,
    Plus,
    Search,
    Users,
    Award,
    Edit2,
    Trash2,
    Clock,
    DollarSign,
    Check,
    X,
    Image as ImageIcon,
    Upload,
    Shield,
    UserCheck,
    Share2
} from 'lucide-react';
import Toast from '../../components/Toast';
import EventShareModal from '../../components/EventShareModal';

export default function EventManagement() {
    const [events, setEvents] = useState([]);
    const [allMembers, setAllMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedType, setSelectedType] = useState('all');
    const [search, setSearch] = useState('');

    // Create / Edit Modal
    const [showEventModal, setShowEventModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
    const [savingEvent, setSavingEvent] = useState(false);
    const [memberPickerSearch, setMemberPickerSearch] = useState('');

    const [eventForm, setEventForm] = useState({
        title: '',
        eventType: 'workshop',
        category: 'Professional Workshop',
        description: '',
        content: '',
        startDate: '',
        endDate: '',
        registrationDeadline: '',
        locationType: 'online',
        venueOrLink: '',
        isPaid: false,
        fee: 0,
        maxParticipants: 0,
        certificateAvailable: true,
        status: 'published',
        organizer: 'IEPSL',
        audienceType: 'public',
        allowedMembers: []
    });

    // Event Images state
    const [coverFile, setCoverFile] = useState(null);
    const [coverPreview, setCoverPreview] = useState('');
    const [removeCoverImage, setRemoveCoverImage] = useState(false);
    const [existingImages, setExistingImages] = useState([]);
    const [newGalleryFiles, setNewGalleryFiles] = useState([]);
    const [newGalleryPreviews, setNewGalleryPreviews] = useState([]);

    // Participants Modal
    const [showParticipantsModal, setShowParticipantsModal] = useState(false);
    const [activeEvent, setActiveEvent] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [participantsLoading, setParticipantsLoading] = useState(false);
    const [participantSearch, setParticipantSearch] = useState('');
    const [participantTab, setParticipantTab] = useState('all'); // 'all' | 'pending_admin_approval' | 'confirmed' | 'rejected'
    const [shareEventTarget, setShareEventTarget] = useState(null);

    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3500);
    };

    useEffect(() => {
        loadEvents();
    }, [selectedType, search]);

    useEffect(() => {
        getAllMembers(1, 500, '', '')
            .then((res) => {
                if (res.success) setAllMembers(res.data?.members || []);
            })
            .catch(() => {});
    }, []);

    const loadEvents = async () => {
        try {
            setLoading(true);
            const params = {};
            if (selectedType !== 'all') params.eventType = selectedType;
            if (search) params.search = search;
            const res = await getEvents(params);
            if (res.success) {
                setEvents(res.data.events || []);
            }
        } catch (err) {
            showToast(err.message || 'Error loading events', 'error');
        } finally {
            setLoading(false);
        }
    };

    const resetMediaState = () => {
        setCoverFile(null);
        setCoverPreview('');
        setRemoveCoverImage(false);
        setExistingImages([]);
        setNewGalleryFiles([]);
        setNewGalleryPreviews([]);
    };

    const handleOpenCreateModal = () => {
        setEditingEvent(null);
        setMemberPickerSearch('');
        resetMediaState();
        setEventForm({
            title: '',
            eventType: 'workshop',
            category: 'Professional Workshop',
            description: '',
            content: '',
            startDate: '',
            endDate: '',
            registrationDeadline: '',
            locationType: 'online',
            venueOrLink: '',
            isPaid: false,
            fee: 0,
            maxParticipants: 0,
            certificateAvailable: true,
            status: 'published',
            organizer: 'IEPSL',
            audienceType: 'public',
            allowedMembers: []
        });
        setShowEventModal(true);
    };

    const handleOpenEditModal = (evt) => {
        setEditingEvent(evt);
        setMemberPickerSearch('');
        resetMediaState();

        const allowedIds = Array.isArray(evt.allowedMembers)
            ? evt.allowedMembers.map((m) => String(m?._id || m))
            : [];

        setEventForm({
            title: evt.title || '',
            eventType: evt.eventType || 'workshop',
            category: evt.category || 'General',
            description: evt.description || '',
            content: evt.content || '',
            startDate: evt.startDate ? new Date(evt.startDate).toISOString().slice(0, 16) : '',
            endDate: evt.endDate ? new Date(evt.endDate).toISOString().slice(0, 16) : '',
            registrationDeadline: evt.registrationDeadline ? new Date(evt.registrationDeadline).toISOString().slice(0, 16) : '',
            locationType: evt.locationType || 'online',
            venueOrLink: evt.venueOrLink || '',
            isPaid: evt.isPaid || false,
            fee: evt.fee || 0,
            maxParticipants: evt.maxParticipants || 0,
            certificateAvailable: evt.certificateAvailable !== false,
            status: evt.status || 'published',
            organizer: evt.organizer || 'IEPSL',
            audienceType: evt.audienceType || 'public',
            allowedMembers: allowedIds
        });
        setCoverPreview(evt.coverImage ? getAssetUrl(evt.coverImage) : '');
        setExistingImages(Array.isArray(evt.images) ? evt.images : []);
        setShowEventModal(true);
    };

    const handleCoverChange = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setCoverFile(file);
        setRemoveCoverImage(false);
        const reader = new FileReader();
        reader.onloadend = () => setCoverPreview(reader.result);
        reader.readAsDataURL(file);
    };

    const handleGalleryFilesChange = (e) => {
        const selected = Array.from(e.target.files || []);
        if (!selected.length) return;
        setNewGalleryFiles((prev) => [...prev, ...selected]);
        selected.forEach((file) => {
            const reader = new FileReader();
            reader.onloadend = () => {
                setNewGalleryPreviews((prev) => [...prev, { name: file.name, url: reader.result }]);
            };
            reader.readAsDataURL(file);
        });
    };

    const toggleAllowedMember = (memberId) => {
        const idStr = String(memberId);
        setEventForm((prev) => ({
            ...prev,
            allowedMembers: prev.allowedMembers.includes(idStr)
                ? prev.allowedMembers.filter((id) => id !== idStr)
                : [...prev.allowedMembers, idStr]
        }));
    };

    const filteredMembersForPicker = allMembers.filter((m) => {
        if (!memberPickerSearch.trim()) return true;
        const term = memberPickerSearch.toLowerCase();
        return [
            m.membershipId,
            m.personalDetails?.fullName,
            m.personalDetails?.nameWithInitials,
            m.personalDetails?.personalEmail,
            m.category?.name
        ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(term);
    });

    const handleSaveEvent = async (e) => {
        e.preventDefault();
        if (eventForm.audienceType === 'selected_members' && eventForm.allowedMembers.length === 0) {
            showToast('Please select at least one member for a Selected Members event.', 'error');
            return;
        }

        try {
            setSavingEvent(true);
            const formData = new FormData();
            formData.append('title', eventForm.title);
            formData.append('eventType', eventForm.eventType);
            formData.append('category', eventForm.category);
            formData.append('description', eventForm.description);
            formData.append('content', eventForm.content);
            if (eventForm.startDate) formData.append('startDate', eventForm.startDate);
            if (eventForm.endDate) formData.append('endDate', eventForm.endDate);
            if (eventForm.registrationDeadline) formData.append('registrationDeadline', eventForm.registrationDeadline);
            formData.append('locationType', eventForm.locationType);
            formData.append('venueOrLink', eventForm.venueOrLink);
            formData.append('isPaid', String(eventForm.isPaid));
            formData.append('fee', String(eventForm.isPaid ? eventForm.fee : 0));
            formData.append('maxParticipants', String(eventForm.maxParticipants || 0));
            formData.append('certificateAvailable', String(eventForm.certificateAvailable));
            formData.append('status', eventForm.status);
            formData.append('organizer', eventForm.organizer);
            formData.append('audienceType', eventForm.audienceType);
            formData.append('allowedMembers', JSON.stringify(eventForm.allowedMembers));

            if (coverFile) {
                formData.append('coverImage', coverFile);
            } else if (removeCoverImage) {
                formData.append('removeCoverImage', 'true');
            }

            if (editingEvent) {
                formData.append('existingImages', JSON.stringify(existingImages));
            }
            newGalleryFiles.forEach((file) => {
                formData.append('images', file);
            });

            if (editingEvent) {
                await updateEvent(editingEvent._id, formData);
                showToast('Event updated successfully');
            } else {
                await createEvent(formData);
                showToast('Event created successfully');
            }
            setShowEventModal(false);
            loadEvents();
        } catch (err) {
            showToast(err.message || 'Error saving event', 'error');
        } finally {
            setSavingEvent(false);
        }
    };

    const handleDeleteEvent = async (evt) => {
        if (!window.confirm(`Are you sure you want to delete the event "${evt.title}"? This will also remove all associated registrations.`)) return;
        try {
            await deleteEvent(evt._id);
            showToast('Event deleted successfully');
            loadEvents();
        } catch (err) {
            showToast(err.message || 'Error deleting event', 'error');
        }
    };

    const handleOpenParticipants = async (evt, initialTab = 'all') => {
        setActiveEvent(evt);
        setParticipantTab(initialTab);
        setShowParticipantsModal(true);
        loadParticipants(evt._id, initialTab);
    };

    const loadParticipants = async (eventId, tabOverride = participantTab) => {
        try {
            setParticipantsLoading(true);
            const params = {};
            if (participantSearch) params.search = participantSearch;
            if (tabOverride !== 'all') params.registrationStatus = tabOverride;
            const res = await getEventParticipants(eventId, params);
            if (res.success) {
                setParticipants(res.data || []);
            }
        } catch (err) {
            showToast(err.message || 'Error loading participants', 'error');
        } finally {
            setParticipantsLoading(false);
        }
    };

    const handleReviewJoinRequest = async (regId, decision) => {
        let remarks = '';
        if (decision === 'rejected') {
            remarks = window.prompt('Reason for declining this join request:') || '';
            if (!remarks.trim()) return;
        } else {
            remarks = window.prompt('Optional remarks for the participant (leave blank if none):') || '';
        }

        try {
            const res = await reviewEventJoinRequest(regId, decision, remarks);
            showToast(res.message || `Join request ${decision}.`);
            if (activeEvent) {
                loadParticipants(activeEvent._id);
                loadEvents();
            }
        } catch (err) {
            showToast(err.message || 'Failed to review join request', 'error');
        }
    };

    const handleAttendanceChange = async (regId, attendance) => {
        try {
            await updateAttendance(regId, attendance);
            showToast(`Attendance updated to ${attendance}`);
            if (activeEvent) loadParticipants(activeEvent._id);
        } catch (err) {
            showToast(err.message || 'Error updating attendance', 'error');
        }
    };

    const handleIssueCertificate = async (regId) => {
        try {
            const res = await issueCertificate(regId);
            showToast(`Certificate issued (${res.data.certificateId}) and emailed!`);
            if (activeEvent) loadParticipants(activeEvent._id);
        } catch (err) {
            showToast(err.message || 'Error issuing certificate', 'error');
        }
    };

    const handleBulkIssueCertificates = async () => {
        if (!activeEvent) return;
        if (!window.confirm(`Issue certificates to ALL participants marked as attended for "${activeEvent.title}"?`)) return;
        try {
            const res = await issueBulkCertificates(activeEvent._id);
            showToast(res.message);
            loadParticipants(activeEvent._id);
        } catch (err) {
            showToast(err.message || 'Error issuing bulk certificates', 'error');
        }
    };

    const getAudienceLabel = (evt) => {
        if (evt.audienceType === 'all_members') return 'All Members';
        if (evt.audienceType === 'selected_members') return `Selected (${evt.allowedMembersCount || 0})`;
        return 'Public & All Members';
    };

    return (
        <div className="space-y-6">
            {toast.show && <Toast message={toast.message} type={toast.type} />}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">Events Management</h2>
                    <p className="text-gray-600 mt-1">
                        Manage events, upload event images, configure member access, and review non-active member join requests.
                    </p>
                </div>
                <button
                    onClick={handleOpenCreateModal}
                    className="btn btn-primary self-start flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" /> Create New Event
                </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-teal-50 text-teal-600"><Calendar className="w-6 h-6" /></div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Total Events</p>
                        <h4 className="text-2xl font-bold text-gray-900">{events.length}</h4>
                    </div>
                </div>
                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-blue-50 text-blue-600"><Users className="w-6 h-6" /></div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Total Registrations</p>
                        <h4 className="text-2xl font-bold text-gray-900">
                            {events.reduce((acc, curr) => acc + (curr.registeredCount || 0), 0)}
                        </h4>
                    </div>
                </div>
                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-amber-50 text-amber-600"><DollarSign className="w-6 h-6" /></div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Pending Join Requests</p>
                        <h4 className="text-2xl font-bold text-amber-700">
                            {events.reduce((acc, curr) => acc + (curr.pendingJoinRequestsCount || 0), 0)}
                        </h4>
                    </div>
                </div>
                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-purple-50 text-purple-600"><Award className="w-6 h-6" /></div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Certified Programs</p>
                        <h4 className="text-2xl font-bold text-gray-900">
                            {events.filter(e => e.certificateAvailable).length}
                        </h4>
                    </div>
                </div>
            </div>

            <div className="card p-4 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="flex flex-wrap gap-2">
                    {['all', 'agm', 'webinar', 'workshop', 'paid_workshop', 'collaborative'].map((t) => (
                        <button
                            key={t}
                            onClick={() => setSelectedType(t)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                                selectedType === t
                                    ? 'bg-primary-600 text-white'
                                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                            }`}
                        >
                            {t === 'all' ? 'All' : t.replace('_', ' ')}
                        </button>
                    ))}
                </div>

                <div className="relative w-full md:w-64">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder="Search events..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input w-full pl-9 py-1.5 text-xs"
                    />
                </div>
            </div>

            <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            <tr>
                                <th className="px-6 py-3">Event Details</th>
                                <th className="px-6 py-3">Type & Access</th>
                                <th className="px-6 py-3">Fee & Capacity</th>
                                <th className="px-6 py-3">Status</th>
                                <th className="px-6 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr><td colSpan="5" className="text-center py-12 text-gray-500">Loading events...</td></tr>
                            ) : events.length === 0 ? (
                                <tr><td colSpan="5" className="text-center py-12 text-gray-500">No events found. Click "Create New Event" to schedule an event.</td></tr>
                            ) : (
                                events.map((evt) => (
                                    <tr key={evt._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                {evt.coverImage ? (
                                                    <img
                                                        src={getAssetUrl(evt.coverImage)}
                                                        alt={evt.title}
                                                        className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-12 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0 text-gray-400">
                                                        <ImageIcon className="w-5 h-5" />
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-bold text-gray-900">{evt.title}</div>
                                                    <div className="text-xs text-gray-500 flex items-center gap-2 mt-1">
                                                        <Calendar className="w-3.5 h-3.5 text-primary-600" />
                                                        {new Date(evt.startDate).toLocaleDateString()}
                                                        <span>•</span>
                                                        <Clock className="w-3.5 h-3.5 text-primary-600" />
                                                        {new Date(evt.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-wrap gap-1.5">
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium uppercase bg-teal-50 text-teal-800 border border-teal-200">
                                                    {evt.eventType ? evt.eventType.replace('_', ' ') : 'Event'}
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-50 text-indigo-800 border border-indigo-200">
                                                    {getAudienceLabel(evt)}
                                                </span>
                                            </div>
                                            <div className="text-xs text-gray-500 mt-1 truncate max-w-[200px]">
                                                {evt.venueOrLink || evt.locationType}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900">
                                                {evt.isPaid ? `LKR ${evt.fee?.toLocaleString()}` : 'Free'}
                                            </div>
                                            <div className="text-xs text-gray-500 mt-0.5">
                                                {evt.registeredCount || 0} / {evt.maxParticipants > 0 ? evt.maxParticipants : '∞'} Registered
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col items-start gap-1">
                                                <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${
                                                    evt.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'
                                                }`}>
                                                    {evt.status}
                                                </span>
                                                {evt.pendingJoinRequestsCount > 0 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenParticipants(evt, 'pending_admin_approval')}
                                                        className="px-2 py-0.5 text-xs rounded-full font-semibold bg-amber-100 text-amber-800 hover:bg-amber-200"
                                                    >
                                                        {evt.pendingJoinRequestsCount} join request(s)
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right space-x-2">
                                            <button
                                                type="button"
                                                onClick={() => setShareEventTarget(evt)}
                                                className="btn btn-sm btn-ghost text-primary-600"
                                                title="Share Event"
                                            >
                                                <Share2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleOpenParticipants(evt, 'all')}
                                                className="btn btn-sm btn-outline text-xs"
                                                title="View & manage participants"
                                            >
                                                <Users className="w-3.5 h-3.5 mr-1" /> Participants ({evt.registeredCount || 0})
                                            </button>
                                            <button
                                                onClick={() => handleOpenEditModal(evt)}
                                                className="btn btn-sm btn-ghost text-gray-600"
                                                title="Edit Event"
                                            >
                                                <Edit2 className="w-3.5 h-3.5" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteEvent(evt)}
                                                className="btn btn-sm btn-ghost text-error"
                                                title="Delete Event"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create / Edit Event Modal */}
            {showEventModal && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-xl max-w-3xl w-full p-6 space-y-4 my-8 shadow-2xl max-h-[92vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b pb-3 sticky top-0 bg-white z-10">
                            <h3 className="text-xl font-bold text-gray-900">
                                {editingEvent ? 'Edit Event' : 'Create New Event'}
                            </h3>
                            <button
                                onClick={() => setShowEventModal(false)}
                                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
                            >
                                &times;
                            </button>
                        </div>

                        <form onSubmit={handleSaveEvent} className="space-y-4 text-sm">
                            <div>
                                <label className="label">Event Title *</label>
                                <input
                                    type="text"
                                    value={eventForm.title}
                                    onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })}
                                    required
                                    className="input w-full"
                                    placeholder="e.g. Annual General Meeting 2026"
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="label">Event Type *</label>
                                    <select
                                        value={eventForm.eventType}
                                        onChange={(e) => setEventForm({ ...eventForm, eventType: e.target.value })}
                                        className="input w-full"
                                    >
                                        <option value="agm">AGM (Annual General Meeting)</option>
                                        <option value="webinar">Webinar</option>
                                        <option value="workshop">Workshop</option>
                                        <option value="paid_workshop">Paid Workshop</option>
                                        <option value="collaborative">Collaborative Event</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="label">Category</label>
                                    <input
                                        type="text"
                                        value={eventForm.category}
                                        onChange={(e) => setEventForm({ ...eventForm, category: e.target.value })}
                                        className="input w-full"
                                        placeholder="e.g. Professional Development"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="label">Start Date & Time *</label>
                                    <input
                                        type="datetime-local"
                                        value={eventForm.startDate}
                                        onChange={(e) => setEventForm({ ...eventForm, startDate: e.target.value })}
                                        required
                                        className="input w-full"
                                    />
                                </div>
                                <div>
                                    <label className="label">End Date & Time</label>
                                    <input
                                        type="datetime-local"
                                        value={eventForm.endDate}
                                        onChange={(e) => setEventForm({ ...eventForm, endDate: e.target.value })}
                                        className="input w-full"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                <div>
                                    <label className="label">Location Access Mode</label>
                                    <select
                                        value={eventForm.locationType}
                                        onChange={(e) => setEventForm({ ...eventForm, locationType: e.target.value })}
                                        className="input w-full"
                                    >
                                        <option value="online">Online Virtual Event</option>
                                        <option value="physical">Physical In-Person</option>
                                        <option value="hybrid">Hybrid (Physical + Online)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="label">Venue or Meeting Link</label>
                                    <input
                                        type="text"
                                        value={eventForm.venueOrLink}
                                        onChange={(e) => setEventForm({ ...eventForm, venueOrLink: e.target.value })}
                                        className="input w-full"
                                        placeholder="e.g. BMICH Hall A or Zoom Link"
                                    />
                                </div>
                            </div>

                            {/* Event Images Upload */}
                            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 space-y-4">
                                <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                                    <ImageIcon className="w-4 h-4 text-primary-600" />
                                    Event Images (Cover & Gallery)
                                </h4>

                                <div>
                                    <label className="label text-xs">Cover Image (Displayed on Event Cards & Banner)</label>
                                    <div className="flex flex-wrap items-center gap-4">
                                        <label className="btn btn-sm btn-outline cursor-pointer">
                                            <Upload className="w-3.5 h-3.5 mr-1.5" />
                                            Choose Cover Image
                                            <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleCoverChange} />
                                        </label>
                                        {coverPreview && (
                                            <div className="relative inline-block">
                                                <img src={coverPreview} alt="Cover preview" className="h-20 w-32 object-cover rounded-lg border" />
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setCoverFile(null);
                                                        setCoverPreview('');
                                                        setRemoveCoverImage(true);
                                                    }}
                                                    className="absolute -top-2 -right-2 bg-red-600 text-white rounded-full p-0.5"
                                                >
                                                    <X className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div>
                                    <label className="label text-xs">Additional Event Images (Multiple allowed)</label>
                                    <input
                                        type="file"
                                        multiple
                                        accept="image/jpeg,image/png,image/webp"
                                        onChange={handleGalleryFilesChange}
                                        className="input w-full py-2 text-xs bg-white"
                                    />
                                    {(existingImages.length > 0 || newGalleryPreviews.length > 0) && (
                                        <div className="flex flex-wrap gap-3 mt-3">
                                            {existingImages.map((imgPath, idx) => (
                                                <div key={`existing-${idx}`} className="relative">
                                                    <img src={getAssetUrl(imgPath)} alt="Event" className="h-16 w-24 object-cover rounded-lg border" />
                                                    <button
                                                        type="button"
                                                        onClick={() => setExistingImages((prev) => prev.filter((_, i) => i !== idx))}
                                                        className="absolute -top-1.5 -right-1.5 bg-red-600 text-white rounded-full p-0.5"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ))}
                                            {newGalleryPreviews.map((item, idx) => (
                                                <div key={`new-${idx}`} className="relative">
                                                    <img src={item.url} alt={item.name} className="h-16 w-24 object-cover rounded-lg border border-primary-300" />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setNewGalleryFiles((prev) => prev.filter((_, i) => i !== idx));
                                                            setNewGalleryPreviews((prev) => prev.filter((_, i) => i !== idx));
                                                        }}
                                                        className="absolute -top-1.5 -right-1.5 bg-red-600 text-white rounded-full p-0.5"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Audience Access Control */}
                            <div className="p-4 bg-indigo-50/60 rounded-lg border border-indigo-200 space-y-3">
                                <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                                    <Shield className="w-4 h-4 text-indigo-600" />
                                    Who Can Join This Event
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                    {[
                                        { value: 'public', label: 'Open to Everyone', desc: 'Public & all members' },
                                        { value: 'all_members', label: 'Open to All Members', desc: 'All IEPSL members' },
                                        { value: 'selected_members', label: 'Selected Users Only', desc: 'Admin picks members' }
                                    ].map((opt) => (
                                        <label
                                            key={opt.value}
                                            className={`p-3 rounded-lg border cursor-pointer transition-all ${
                                                eventForm.audienceType === opt.value
                                                    ? 'border-indigo-600 bg-white shadow-sm'
                                                    : 'border-gray-200 bg-white/70 hover:bg-white'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="radio"
                                                    name="audienceType"
                                                    checked={eventForm.audienceType === opt.value}
                                                    onChange={() => setEventForm({ ...eventForm, audienceType: opt.value })}
                                                />
                                                <span className="font-semibold text-xs text-gray-900">{opt.label}</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 mt-1 ml-5">{opt.desc}</p>
                                        </label>
                                    ))}
                                </div>

                                {eventForm.audienceType === 'selected_members' && (
                                    <div className="bg-white rounded-lg border border-indigo-200 p-3 space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-indigo-900">
                                                Select Permitted Members ({eventForm.allowedMembers.length} selected)
                                            </span>
                                            <div className="flex gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setEventForm((prev) => ({
                                                        ...prev,
                                                        allowedMembers: Array.from(new Set([
                                                            ...prev.allowedMembers,
                                                            ...filteredMembersForPicker.map((m) => String(m._id))
                                                        ]))
                                                    }))}
                                                    className="text-xs text-primary-700 hover:underline font-medium"
                                                >
                                                    Select Filtered
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setEventForm((prev) => ({ ...prev, allowedMembers: [] }))}
                                                    className="text-xs text-red-600 hover:underline font-medium"
                                                >
                                                    Clear
                                                </button>
                                            </div>
                                        </div>
                                        <input
                                            type="text"
                                            className="input w-full text-xs py-1.5"
                                            placeholder="Search member by name, ID, email, or category..."
                                            value={memberPickerSearch}
                                            onChange={(e) => setMemberPickerSearch(e.target.value)}
                                        />
                                        <div className="max-h-44 overflow-y-auto divide-y divide-gray-100 border rounded">
                                            {filteredMembersForPicker.map((m) => {
                                                const isSelected = eventForm.allowedMembers.includes(String(m._id));
                                                return (
                                                    <label
                                                        key={m._id}
                                                        className="flex items-center justify-between px-3 py-2 text-xs hover:bg-gray-50 cursor-pointer"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <input
                                                                type="checkbox"
                                                                checked={isSelected}
                                                                onChange={() => toggleAllowedMember(m._id)}
                                                            />
                                                            <span className="font-medium text-gray-900">
                                                                {m.personalDetails?.nameWithInitials || m.personalDetails?.fullName}
                                                            </span>
                                                            {m.membershipId && (
                                                                <span className="font-mono text-[11px] text-gray-500">
                                                                    ({m.membershipId})
                                                                </span>
                                                            )}
                                                        </div>
                                                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                                            m.status === 'active' || m.status === 'approved'
                                                                ? 'bg-emerald-100 text-emerald-800'
                                                                : 'bg-gray-100 text-gray-600'
                                                        }`}>
                                                            {m.category?.name || m.status}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div>
                                <label className="label">Short Description *</label>
                                <textarea
                                    value={eventForm.description}
                                    onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })}
                                    required
                                    rows="2"
                                    className="input w-full"
                                    placeholder="Summary of the event..."
                                />
                            </div>

                            <div>
                                <label className="label">Full Content / Agenda</label>
                                <textarea
                                    value={eventForm.content}
                                    onChange={(e) => setEventForm({ ...eventForm, content: e.target.value })}
                                    rows="3"
                                    className="input w-full"
                                    placeholder="Detailed agenda, requirements, etc."
                                />
                            </div>

                            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                                <div className="flex items-center gap-2">
                                    <input
                                        type="checkbox"
                                        id="isPaidCheck"
                                        checked={eventForm.isPaid}
                                        onChange={(e) => setEventForm({ ...eventForm, isPaid: e.target.checked })}
                                        className="rounded text-primary-600"
                                    />
                                    <label htmlFor="isPaidCheck" className="font-semibold text-gray-800 cursor-pointer">
                                        Paid Workshop
                                    </label>
                                </div>

                                {eventForm.isPaid && (
                                    <div>
                                        <label className="label text-xs">Fee (LKR) *</label>
                                        <input
                                            type="number"
                                            value={eventForm.fee}
                                            onChange={(e) => setEventForm({ ...eventForm, fee: Number(e.target.value) })}
                                            required
                                            min="0"
                                            className="input w-full text-xs"
                                        />
                                    </div>
                                )}

                                <div>
                                    <label className="label text-xs">Max Capacity (0 = unlimited)</label>
                                    <input
                                        type="number"
                                        value={eventForm.maxParticipants}
                                        onChange={(e) => setEventForm({ ...eventForm, maxParticipants: Number(e.target.value) })}
                                        min="0"
                                        className="input w-full text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-6">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={eventForm.certificateAvailable}
                                        onChange={(e) => setEventForm({ ...eventForm, certificateAvailable: e.target.checked })}
                                        className="rounded text-primary-600"
                                    />
                                    <span className="font-medium text-gray-800">Participation Certificate Available</span>
                                </label>

                                <div className="flex items-center gap-2">
                                    <label className="text-gray-700 font-medium">Status:</label>
                                    <select
                                        value={eventForm.status}
                                        onChange={(e) => setEventForm({ ...eventForm, status: e.target.value })}
                                        className="input py-1 text-xs"
                                    >
                                        <option value="published">Published</option>
                                        <option value="draft">Draft</option>
                                        <option value="completed">Completed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-3 border-t">
                                <button
                                    type="button"
                                    onClick={() => setShowEventModal(false)}
                                    className="btn btn-ghost"
                                    disabled={savingEvent}
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={savingEvent}>
                                    {savingEvent ? 'Saving...' : editingEvent ? 'Update Event' : 'Create Event'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Participants, Join Requests & Attendance Modal */}
            {showParticipantsModal && activeEvent && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl max-w-5xl w-full p-6 space-y-5 my-8 shadow-2xl">
                        <div className="flex items-center justify-between border-b pb-3">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">
                                    Participants & Non-Active Join Requests
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">{activeEvent.title}</p>
                            </div>
                            <button
                                onClick={() => setShowParticipantsModal(false)}
                                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
                            >
                                &times;
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {[
                                { id: 'all', label: 'All Entries' },
                                { id: 'pending_admin_approval', label: 'Pending Join Requests' },
                                { id: 'confirmed', label: 'Confirmed' },
                                { id: 'rejected', label: 'Declined' }
                            ].map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => {
                                        setParticipantTab(tab.id);
                                        loadParticipants(activeEvent._id, tab.id);
                                    }}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                                        participantTab === tab.id
                                            ? 'bg-primary-600 text-white'
                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                            <div className="flex items-center gap-2 w-full sm:w-auto">
                                <input
                                    type="text"
                                    placeholder="Search participant name, email..."
                                    value={participantSearch}
                                    onChange={(e) => setParticipantSearch(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && loadParticipants(activeEvent._id)}
                                    className="input text-xs py-1.5 w-64"
                                />
                                <button
                                    onClick={() => loadParticipants(activeEvent._id)}
                                    className="btn btn-primary btn-sm text-xs"
                                >
                                    Search
                                </button>
                            </div>

                            <button
                                onClick={handleBulkIssueCertificates}
                                className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs flex items-center gap-1.5"
                            >
                                <Award className="w-3.5 h-3.5" /> Issue Certificates to All Attended
                            </button>
                        </div>

                        <div className="overflow-x-auto max-h-96 border rounded-lg">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-gray-50 border-b text-gray-600 font-semibold uppercase tracking-wider sticky top-0">
                                    <tr>
                                        <th className="p-3">Participant</th>
                                        <th className="p-3">Contact & Type</th>
                                        <th className="p-3">Status / Request Info</th>
                                        <th className="p-3">Attendance</th>
                                        <th className="p-3 text-right">Actions / Cert</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {participantsLoading ? (
                                        <tr><td colSpan="5" className="text-center py-8 text-gray-500">Loading participant roster...</td></tr>
                                    ) : participants.length === 0 ? (
                                        <tr><td colSpan="5" className="text-center py-8 text-gray-500">No entries found for this filter.</td></tr>
                                    ) : (
                                        participants.map((p) => (
                                            <tr key={p._id} className="hover:bg-gray-50">
                                                <td className="p-3">
                                                    <div className="font-bold text-gray-900">{p.participant.fullName}</div>
                                                    <div className="text-[11px] text-gray-500">
                                                        {p.participant.membershipId ? `ID: ${p.participant.membershipId} • ` : ''}
                                                        {p.participant.organization || 'Individual'}
                                                    </div>
                                                </td>
                                                <td className="p-3">
                                                    <div>{p.participant.email}</div>
                                                    <div className="text-gray-500">{p.participant.phone}</div>
                                                    <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-gray-100 text-gray-700 text-[10px]">
                                                        {p.requestType === 'non_active_request' ? 'Non-Active Request' : 'Standard'}
                                                    </span>
                                                </td>
                                                <td className="p-3 max-w-[240px]">
                                                    <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                                                        p.registrationStatus === 'confirmed' ? 'bg-emerald-100 text-emerald-800' :
                                                        p.registrationStatus === 'pending_admin_approval' ? 'bg-amber-100 text-amber-800' :
                                                        p.registrationStatus === 'rejected' ? 'bg-red-100 text-red-800' :
                                                        'bg-gray-100 text-gray-700'
                                                    }`}>
                                                        {p.registrationStatus?.replace(/_/g, ' ')}
                                                    </span>
                                                    {p.joinRequestDetails?.reason && (
                                                        <p className="text-[11px] text-gray-700 mt-1 break-words">
                                                            <strong>Reason:</strong> {p.joinRequestDetails.reason}
                                                        </p>
                                                    )}
                                                    {p.joinRequestDetails?.adminRemarks && (
                                                        <p className="text-[11px] text-gray-500 mt-0.5 break-words">
                                                            <strong>Remarks:</strong> {p.joinRequestDetails.adminRemarks}
                                                        </p>
                                                    )}
                                                </td>
                                                <td className="p-3">
                                                    {p.registrationStatus === 'pending_admin_approval' || p.registrationStatus === 'rejected' ? (
                                                        <span className="text-gray-400">—</span>
                                                    ) : (
                                                        <select
                                                            value={p.attendance}
                                                            onChange={(e) => handleAttendanceChange(p._id, e.target.value)}
                                                            className="input py-1 px-2 text-xs border-gray-300 rounded"
                                                        >
                                                            <option value="registered">Registered</option>
                                                            <option value="attended">Attended</option>
                                                            <option value="absent">Absent</option>
                                                        </select>
                                                    )}
                                                </td>
                                                <td className="p-3 text-right">
                                                    {p.registrationStatus === 'pending_admin_approval' ? (
                                                        <div className="flex justify-end gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleReviewJoinRequest(p._id, 'approved')}
                                                                className="btn btn-xs btn-primary"
                                                            >
                                                                <UserCheck className="w-3 h-3 mr-1" /> Approve
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleReviewJoinRequest(p._id, 'rejected')}
                                                                className="btn btn-xs btn-outline text-error border-red-300"
                                                            >
                                                                <X className="w-3 h-3 mr-1" /> Decline
                                                            </button>
                                                        </div>
                                                    ) : p.registrationStatus === 'rejected' ? (
                                                        <span className="text-red-600 font-medium">Declined</span>
                                                    ) : p.certificateIssued ? (
                                                        <a
                                                            href={`/certificate/${p.certificateId}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1"
                                                        >
                                                            <Check className="w-3.5 h-3.5" /> Issued
                                                        </a>
                                                    ) : (
                                                        <button
                                                            onClick={() => handleIssueCertificate(p._id)}
                                                            disabled={p.attendance !== 'attended'}
                                                            className="btn btn-xs btn-outline text-teal-700 hover:bg-teal-50 disabled:opacity-40"
                                                        >
                                                            Issue Cert
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                onClick={() => setShowParticipantsModal(false)}
                                className="btn btn-ghost btn-sm"
                            >
                                Close
                            </button>
                        </div>
                    </div>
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
