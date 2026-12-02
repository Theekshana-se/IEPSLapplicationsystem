import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getEvents } from '../api/eventApi';
import { getAssetUrl } from '../utils/helpers';
import {
    Calendar,
    MapPin,
    Award,
    Clock,
    Search,
    ChevronRight,
    Sparkles,
    Video,
    Shield,
    Image as ImageIcon,
    Share2
} from 'lucide-react';
import logo from '../assets/IEPSL.png';
import EventShareModal from '../components/EventShareModal';

export default function EventsPage() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedType, setSelectedType] = useState('all');
    const [search, setSearch] = useState('');
    const [shareEventTarget, setShareEventTarget] = useState(null);

    useEffect(() => {
        loadEvents();
    }, [selectedType, search]);

    const loadEvents = async () => {
        try {
            setLoading(true);
            const params = {};
            if (selectedType !== 'all') params.eventType = selectedType;
            if (search.trim()) params.search = search.trim();
            const res = await getEvents(params);
            if (res.success) {
                setEvents(res.data.events || []);
            }
        } catch (error) {
            console.error('Error loading events:', error);
        } finally {
            setLoading(false);
        }
    };

    const typeTabs = [
        { id: 'all', label: 'All Events' },
        { id: 'agm', label: 'AGM' },
        { id: 'webinar', label: 'Webinars' },
        { id: 'workshop', label: 'Workshops' },
        { id: 'paid_workshop', label: 'Paid Workshops' },
        { id: 'collaborative', label: 'Collaborative Events' }
    ];

    const getBadgeStyle = (type) => {
        switch (type) {
            case 'agm':
                return 'bg-emerald-100 text-emerald-800 border-emerald-300';
            case 'webinar':
                return 'bg-blue-100 text-blue-800 border-blue-300';
            case 'paid_workshop':
                return 'bg-amber-100 text-amber-800 border-amber-300';
            case 'workshop':
                return 'bg-teal-100 text-teal-800 border-teal-300';
            case 'collaborative':
                return 'bg-purple-100 text-purple-800 border-purple-300';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-300';
        }
    };

    const getTypeLabel = (type) => {
        switch (type) {
            case 'agm': return 'AGM';
            case 'webinar': return 'Webinar';
            case 'paid_workshop': return 'Paid Workshop';
            case 'workshop': return 'Workshop';
            case 'collaborative': return 'Collaborative';
            default: return 'Event';
        }
    };

    const getAudienceLabel = (audienceType) => {
        if (audienceType === 'all_members') return 'Members Only';
        if (audienceType === 'selected_members') return 'Selected Members';
        return 'Open to All';
    };

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-3">
                        <img src={logo} alt="IEPSL Logo" className="h-10 w-auto" />
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">IEPSL</h1>
                            <p className="text-xs text-gray-600">Events & Conferences</p>
                        </div>
                    </Link>

                    <div className="hidden md:flex items-center gap-6">
                        <Link to="/" className="text-sm font-medium text-gray-700 hover:text-primary-600">Home</Link>
                        <Link to="/about" className="text-sm font-medium text-gray-700 hover:text-primary-600">About Us</Link>
                        <Link to="/events" className="text-sm font-semibold text-primary-600">Events</Link>
                        <Link to="/news" className="text-sm font-medium text-gray-700 hover:text-primary-600">News</Link>
                        <Link to="/info" className="text-sm font-medium text-gray-700 hover:text-primary-600">Information</Link>
                        <Link to="/login" className="btn btn-primary btn-sm">Member Portal</Link>
                    </div>
                </div>
            </header>

            <div className="bg-gradient-to-r from-primary-900 via-primary-800 to-teal-800 text-white py-14 px-6">
                <div className="max-w-6xl mx-auto text-center space-y-4">
                    <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-md px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide text-primary-100 uppercase border border-white/20">
                        <Sparkles className="w-3.5 h-3.5" /> Professional Development & Conferences
                    </div>
                    <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                        IEPSL Events, AGMs & Masterclasses
                    </h1>
                    <p className="text-primary-100 max-w-2xl mx-auto text-base md:text-lg">
                        Participate in national environmental symposiums, accredited webinars, paid capacity workshops, and annual general meetings.
                    </p>
                </div>
            </div>

            <main className="max-w-7xl mx-auto px-6 py-10 flex-1 w-full space-y-8">
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex flex-wrap gap-2 w-full md:w-auto">
                        {typeTabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => setSelectedType(tab.id)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                    selectedType === tab.id
                                        ? 'bg-primary-600 text-white shadow-sm'
                                        : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full md:w-72">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search events by title..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="input pl-9 py-2 text-sm w-full bg-white"
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-24">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
                    </div>
                ) : events.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center max-w-lg mx-auto shadow-sm space-y-3">
                        <Calendar className="w-12 h-12 text-gray-400 mx-auto" />
                        <h3 className="text-lg font-bold text-gray-800">No Events Found</h3>
                        <p className="text-gray-500 text-sm">
                            There are currently no events matching your criteria. Check back soon for newly published sessions.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {events.map((event) => {
                            const imageCount = (event.images?.length || 0) + (event.coverImage && !event.images?.includes(event.coverImage) ? 1 : 0);
                            return (
                                <div
                                    key={event._id}
                                    className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                                >
                                    <div>
                                        {event.coverImage && (
                                            <div className="relative h-48 w-full overflow-hidden bg-gray-100">
                                                <img
                                                    src={getAssetUrl(event.coverImage)}
                                                    alt={event.title}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                />
                                                {imageCount > 1 && (
                                                    <span className="absolute bottom-2 right-2 bg-black/70 text-white text-[11px] font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                                                        <ImageIcon className="w-3 h-3" /> {imageCount} photos
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <div className="p-6 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider border ${getBadgeStyle(event.eventType)}`}>
                                                    {getTypeLabel(event.eventType)}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center gap-1">
                                                        <Shield className="w-3 h-3" />
                                                        {getAudienceLabel(event.audienceType)}
                                                    </span>
                                                    {event.isPaid ? (
                                                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                                            LKR {event.fee?.toLocaleString()}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                            Free
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div>
                                                <h3 className="text-lg font-bold text-gray-900 group-hover:text-primary-600 transition-colors line-clamp-2">
                                                    {event.title}
                                                </h3>
                                                <p className="text-gray-600 text-xs mt-2 line-clamp-3 leading-relaxed">
                                                    {event.description}
                                                </p>
                                            </div>

                                            <div className="space-y-2 pt-2 border-t border-gray-100 text-xs text-gray-600">
                                                <div className="flex items-center gap-2">
                                                    <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                                                    <span>{new Date(event.startDate).toLocaleDateString(undefined, {
                                                        weekday: 'short',
                                                        year: 'numeric',
                                                        month: 'short',
                                                        day: 'numeric'
                                                    })}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                                                    <span>{new Date(event.startDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {event.locationType === 'online' ? (
                                                        <Video className="w-4 h-4 text-gray-400 shrink-0" />
                                                    ) : (
                                                        <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                                                    )}
                                                    <span className="capitalize">{event.locationType === 'online' ? 'Online (Virtual)' : event.venueOrLink || 'In-Person Venue'}</span>
                                                </div>
                                                {event.certificateAvailable && (
                                                    <div className="flex items-center gap-2 text-teal-700 font-medium pt-1">
                                                        <Award className="w-4 h-4 shrink-0" />
                                                        <span>Participation Certificate Included</span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
                                        <span className="text-xs text-gray-500 font-medium">
                                            {event.maxParticipants > 0 ? 'Limited seats' : 'Open registration'}
                                        </span>
                                        <div className="flex items-center gap-3">
                                            <button
                                                type="button"
                                                onClick={() => setShareEventTarget(event)}
                                                className="inline-flex items-center gap-1 text-xs font-semibold text-gray-600 hover:text-primary-600"
                                                title="Share Event"
                                            >
                                                <Share2 className="w-3.5 h-3.5" /> Share
                                            </button>
                                            <Link
                                                to={`/events/${event._id}`}
                                                className="inline-flex items-center gap-1 text-xs font-bold text-primary-600 group-hover:text-primary-700 group-hover:translate-x-0.5 transition-all"
                                            >
                                                View &amp; Register <ChevronRight className="w-4 h-4" />
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </main>

            <EventShareModal
                isOpen={Boolean(shareEventTarget)}
                onClose={() => setShareEventTarget(null)}
                event={shareEventTarget}
            />
        </div>
    );
}
