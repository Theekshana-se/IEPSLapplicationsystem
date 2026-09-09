import React, { useState, useEffect } from 'react';
import {
    getEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    getEventParticipants,
    updateAttendance,
    issueCertificate,
    issueBulkCertificates
} from '../../api/eventApi';
import {
    Calendar,
    Plus,
    Search,
    Users,
    Award,
    Edit2,
    Trash2,
    CheckCircle2,
    XCircle,
    Clock,
    DollarSign,
    ExternalLink,
    Filter,
    Shield,
    Check,
    AlertCircle
} from 'lucide-react';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';

export default function EventManagement() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedType, setSelectedType] = useState('all');
    const [search, setSearch] = useState('');

    // Create / Edit Modal
    const [showEventModal, setShowEventModal] = useState(false);
    const [editingEvent, setEditingEvent] = useState(null);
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
        organizer: 'IEPSL'
    });

    // Participants Modal
    const [showParticipantsModal, setShowParticipantsModal] = useState(false);
    const [activeEvent, setActiveEvent] = useState(null);
    const [participants, setParticipants] = useState([]);
    const [participantsLoading, setParticipantsLoading] = useState(false);
    const [participantSearch, setParticipantSearch] = useState('');
    const [participantAttendanceFilter, setParticipantAttendanceFilter] = useState('all');

    // Notification / Toast
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3500);
    };

    useEffect(() => {
        loadEvents();
    }, [selectedType, search]);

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

    const handleOpenCreateModal = () => {
        setEditingEvent(null);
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
            organizer: 'IEPSL'
        });
        setShowEventModal(true);
    };

    const handleOpenEditModal = (evt) => {
        setEditingEvent(evt);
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
            organizer: evt.organizer || 'IEPSL'
        });
        setShowEventModal(true);
    };

    const handleSaveEvent = async (e) => {
        e.preventDefault();
        try {
            if (editingEvent) {
                await updateEvent(editingEvent._id, eventForm);
                showToast('Event updated successfully');
            } else {
                await createEvent(eventForm);
                showToast('Event created successfully');
            }
            setShowEventModal(false);
            loadEvents();
        } catch (err) {
            showToast(err.message || 'Error saving event', 'error');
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

    // Open Participants
    const handleOpenParticipants = async (evt) => {
        setActiveEvent(evt);
        setShowParticipantsModal(true);
        loadParticipants(evt._id);
    };

    const loadParticipants = async (eventId) => {
        try {
            setParticipantsLoading(true);
            const params = {};
            if (participantSearch) params.search = participantSearch;
            if (participantAttendanceFilter !== 'all') params.attendance = participantAttendanceFilter;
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

    return (
        <div className="space-y-6">
            {toast.show && <Toast message={toast.message} type={toast.type} />}

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold text-gray-900">Events Management</h2>
                    <p className="text-gray-600 mt-1">
                        Manage AGMs, Webinars, Workshops, Paid Masterclasses, Participant Attendance, and Certificates.
                    </p>
                </div>
                <button
                    onClick={handleOpenCreateModal}
                    className="btn btn-primary self-start flex items-center gap-2"
                >
                    <Plus className="w-4 h-4" /> Create New Event
                </button>
            </div>

            {/* Stats Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-teal-50 text-teal-600">
                        <Calendar className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Total Events</p>
                        <h4 className="text-2xl font-bold text-gray-900">{events.length}</h4>
                    </div>
                </div>

                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-blue-50 text-blue-600">
                        <Users className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Total Registrations</p>
                        <h4 className="text-2xl font-bold text-gray-900">
                            {events.reduce((acc, curr) => acc + (curr.registeredCount || 0), 0)}
                        </h4>
                    </div>
                </div>

                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-amber-50 text-amber-600">
                        <DollarSign className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Paid Workshops</p>
                        <h4 className="text-2xl font-bold text-gray-900">
                            {events.filter(e => e.isPaid).length}
                        </h4>
                    </div>
                </div>

                <div className="card p-5 flex items-center gap-4">
                    <div className="p-3 rounded-lg bg-purple-50 text-purple-600">
                        <Award className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs text-gray-500 font-semibold uppercase">Certified Programs</p>
                        <h4 className="text-2xl font-bold text-gray-900">
                            {events.filter(e => e.certificateAvailable).length}
                        </h4>
                    </div>
                </div>
            </div>

            {/* Filter Bar */}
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

            {/* Events Table */}
            <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                            <tr>
                                <th className="px-6 py-3">Event Details</th>
                                <th className="px-6 py-3">Type & Location</th>
                                <th className="px-6 py-3">Fee & Capacity</th>
                                <th className="px-6 py-3">Status</th>
                                <th className="px-6 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="text-center py-12 text-gray-500">
                                        Loading events...
                                    </td>
                                </tr>
                            ) : events.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="text-center py-12 text-gray-500">
                                        No events found. Click "Create New Event" to schedule an event.
                                    </td>
                                </tr>
                            ) : (
                                events.map((evt) => (
                                    <tr key={evt._id} className="hover:bg-gray-50/80 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-gray-900">{evt.title}</div>
                                            <div className="text-xs text-gray-500 flex items-center gap-2 mt-1">
                                                <Calendar className="w-3.5 h-3.5 text-primary-600" />
                                                {new Date(evt.startDate).toLocaleDateString()}
                                                <span>•</span>
                                                <Clock className="w-3.5 h-3.5 text-primary-600" />
                                                {new Date(evt.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium uppercase bg-teal-50 text-teal-800 border border-teal-200">
                                                {evt.eventType ? evt.eventType.replace('_', ' ') : 'Event'}
                                            </span>
                                            <div className="text-xs text-gray-500 mt-1 truncate max-w-[180px]">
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
                                            <span className={`px-2 py-0.5 text-xs rounded-full font-semibold ${
                                                evt.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'
                                            }`}>
                                                {evt.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right space-x-2">
                                            <button
                                                onClick={() => handleOpenParticipants(evt)}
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
                    <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 my-8 shadow-2xl">
                        <div className="flex items-center justify-between border-b pb-3">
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
                                    rows="4"
                                    className="input w-full"
                                    placeholder="Detailed agenda, requirements, etc."
                                />
                            </div>

                            {/* Paid & Pricing */}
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

                            <div className="flex items-center gap-6">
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
                                >
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn-primary">
                                    {editingEvent ? 'Update Event' : 'Create Event'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Participants & Attendance Modal */}
            {showParticipantsModal && activeEvent && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-5 my-8 shadow-2xl">
                        <div className="flex items-center justify-between border-b pb-3">
                            <div>
                                <h3 className="text-xl font-bold text-gray-900">
                                    Participants & Attendance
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

                        {/* Top bar */}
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

                            <div className="flex items-center gap-2">
                                <button
                                    onClick={handleBulkIssueCertificates}
                                    className="btn btn-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs flex items-center gap-1.5"
                                >
                                    <Award className="w-3.5 h-3.5" /> Issue Certificates to All Attended
                                </button>
                            </div>
                        </div>

                        {/* Participants Table */}
                        <div className="overflow-x-auto max-h-96 border rounded-lg">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-gray-50 border-b text-gray-600 font-semibold uppercase tracking-wider sticky top-0">
                                    <tr>
                                        <th className="p-3">Participant</th>
                                        <th className="p-3">Contact</th>
                                        <th className="p-3">Payment</th>
                                        <th className="p-3">Attendance</th>
                                        <th className="p-3 text-right">Certificate</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {participantsLoading ? (
                                        <tr>
                                            <td colSpan="5" className="text-center py-8 text-gray-500">
                                                Loading participant roster...
                                            </td>
                                        </tr>
                                    ) : participants.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="text-center py-8 text-gray-500">
                                                No participants registered for this event yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        participants.map((p) => (
                                            <tr key={p._id} className="hover:bg-gray-50">
                                                <td className="p-3">
                                                    <div className="font-bold text-gray-900">{p.participant.fullName}</div>
                                                    <div className="text-[11px] text-gray-500">
                                                        {p.participant.organization || 'Individual'} {p.participant.designation && `• ${p.participant.designation}`}
                                                    </div>
                                                </td>
                                                <td className="p-3">
                                                    <div>{p.participant.email}</div>
                                                    <div className="text-gray-500">{p.participant.phone}</div>
                                                </td>
                                                <td className="p-3">
                                                    <span className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                                                        p.paymentStatus === 'paid' ? 'bg-emerald-100 text-emerald-800' :
                                                        p.paymentStatus === 'free' ? 'bg-gray-100 text-gray-700' :
                                                        'bg-amber-100 text-amber-800'
                                                    }`}>
                                                        {p.paymentStatus}
                                                    </span>
                                                </td>
                                                <td className="p-3">
                                                    <select
                                                        value={p.attendance}
                                                        onChange={(e) => handleAttendanceChange(p._id, e.target.value)}
                                                        className="input py-1 px-2 text-xs border-gray-300 rounded"
                                                    >
                                                        <option value="registered">Registered</option>
                                                        <option value="attended">Attended</option>
                                                        <option value="absent">Absent</option>
                                                    </select>
                                                </td>
                                                <td className="p-3 text-right">
                                                    {p.certificateIssued ? (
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
        </div>
    );
}
