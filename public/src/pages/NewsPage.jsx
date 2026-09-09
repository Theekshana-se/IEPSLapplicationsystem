import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { getNews } from '../api/newsApi';
import {
    Newspaper,
    Calendar,
    Search,
    ChevronRight,
    Tag,
    Clock,
    Eye,
    ArrowRight,
    Sparkles,
    Bookmark
} from 'lucide-react';
import logo from '../assets/IEPSL.png';

export default function NewsPage() {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [category, setCategory] = useState('all');
    const [search, setSearch] = useState('');

    useEffect(() => {
        loadNews();
    }, [category, search]);

    const loadNews = async () => {
        try {
            setLoading(true);
            const params = {};
            if (category !== 'all') params.category = category;
            if (search.trim()) params.search = search.trim();
            const res = await getNews(params);
            if (res.success) {
                setArticles(res.data.articles || []);
            }
        } catch (error) {
            console.error('Error loading news:', error);
        } finally {
            setLoading(false);
        }
    };

    const categories = ['all', 'Announcement', 'Guidelines', 'Environmental Policy', 'General'];

    const featuredArticle = articles.find(a => a.isFeatured) || articles[0];
    const regularArticles = articles.filter(a => a._id !== featuredArticle?._id);

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Header */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-40 shadow-sm">
                <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-3">
                        <img src={logo} alt="IEPSL Logo" className="h-10 w-auto" />
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">IEPSL</h1>
                            <p className="text-xs text-gray-600">News & Publications</p>
                        </div>
                    </Link>

                    <div className="hidden md:flex items-center gap-6">
                        <Link to="/" className="text-sm font-medium text-gray-700 hover:text-primary-600">Home</Link>
                        <Link to="/about" className="text-sm font-medium text-gray-700 hover:text-primary-600">About Us</Link>
                        <Link to="/events" className="text-sm font-medium text-gray-700 hover:text-primary-600">Events</Link>
                        <Link to="/news" className="text-sm font-semibold text-primary-600">News</Link>
                        <Link to="/info" className="text-sm font-medium text-gray-700 hover:text-primary-600">Information</Link>
                        <Link to="/login" className="btn btn-primary btn-sm">Member Portal</Link>
                    </div>
                </div>
            </header>

            {/* Hero */}
            <div className="bg-gradient-to-r from-teal-900 via-primary-900 to-gray-900 text-white py-14 px-6">
                <div className="max-w-5xl mx-auto text-center space-y-3">
                    <div className="inline-flex items-center gap-2 bg-white/10 px-3.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider text-teal-200 border border-white/10">
                        <Newspaper className="w-3.5 h-3.5" /> Latest Announcements & Press Releases
                    </div>
                    <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight">
                        IEPSL News & Insights
                    </h1>
                    <p className="text-gray-300 max-w-2xl mx-auto text-base md:text-lg">
                        Stay informed on environmental policy changes, Institute declarations, research updates, and professional notices.
                    </p>
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-6 py-10 flex-1 w-full space-y-10">
                {/* Search & Category Filter */}
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="flex flex-wrap gap-2">
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setCategory(cat)}
                                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                                    category === cat
                                        ? 'bg-primary-600 text-white shadow-sm'
                                        : 'bg-white text-gray-700 hover:bg-gray-100 border border-gray-200'
                                }`}
                            >
                                {cat === 'all' ? 'All News' : cat}
                            </button>
                        ))}
                    </div>

                    <div className="relative w-full md:w-72">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            type="text"
                            placeholder="Search news, topics..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="input w-full pl-9 py-2 text-sm border-gray-300 rounded-lg"
                        />
                    </div>
                </div>

                {loading ? (
                    <div className="text-center py-20">
                        <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600"></div>
                        <p className="mt-3 text-gray-500 text-sm">Loading news articles...</p>
                    </div>
                ) : articles.length === 0 ? (
                    <div className="text-center py-16 bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
                        <Newspaper className="w-12 h-12 text-gray-400 mx-auto mb-3" />
                        <h3 className="text-lg font-semibold text-gray-900">No articles published yet</h3>
                        <p className="text-gray-500 text-sm mt-1">Check back later for new press releases and updates.</p>
                    </div>
                ) : (
                    <div className="space-y-10">
                        {/* Featured News Hero Card */}
                        {featuredArticle && !search && category === 'all' && (
                            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm hover:shadow-md transition-shadow grid grid-cols-1 lg:grid-cols-2">
                                <div className="h-64 lg:h-full bg-gradient-to-br from-primary-800 to-teal-900 p-8 flex flex-col justify-end text-white relative">
                                    <div className="absolute top-6 left-6">
                                        <span className="bg-amber-500 text-white font-bold text-xs px-3 py-1 rounded-full uppercase tracking-wider shadow-sm flex items-center gap-1">
                                            <Sparkles className="w-3 h-3" /> Featured Story
                                        </span>
                                    </div>
                                    <div className="space-y-2">
                                        <span className="text-xs text-teal-200 font-semibold tracking-wider uppercase">
                                            {featuredArticle.category}
                                        </span>
                                        <h2 className="text-2xl md:text-3xl font-bold leading-tight">
                                            {featuredArticle.title}
                                        </h2>
                                    </div>
                                </div>

                                <div className="p-8 flex flex-col justify-between space-y-6">
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-3 text-xs text-gray-500">
                                            <span className="flex items-center gap-1">
                                                <Calendar className="w-3.5 h-3.5" />
                                                {new Date(featuredArticle.publicationDate).toLocaleDateString(undefined, {
                                                    month: 'long',
                                                    day: 'numeric',
                                                    year: 'numeric'
                                                })}
                                            </span>
                                            <span>•</span>
                                            <span>{featuredArticle.authorName || 'IEPSL Editorial'}</span>
                                        </div>
                                        <p className="text-gray-600 text-base leading-relaxed">
                                            {featuredArticle.excerpt}
                                        </p>
                                    </div>

                                    <div>
                                        <Link
                                            to={`/news/${featuredArticle.slug || featuredArticle._id}`}
                                            className="btn btn-primary"
                                        >
                                            Read Full Article <ArrowRight className="w-4 h-4 ml-1.5" />
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Regular Articles Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {(search || category !== 'all' ? articles : regularArticles).map((art) => (
                                <div
                                    key={art._id}
                                    className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col group"
                                >
                                    <div className="h-40 bg-gradient-to-tr from-gray-800 to-primary-900 p-5 flex flex-col justify-between text-white relative">
                                        <span className="self-start px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 backdrop-blur-sm border border-white/20 uppercase tracking-wider">
                                            {art.category}
                                        </span>
                                        <div className="flex items-center gap-1.5 text-xs text-gray-300">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {new Date(art.publicationDate).toLocaleDateString()}
                                        </div>
                                    </div>

                                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                                        <div className="space-y-2">
                                            <h3 className="font-bold text-gray-900 text-base group-hover:text-primary-600 transition-colors line-clamp-2">
                                                {art.title}
                                            </h3>
                                            <p className="text-gray-600 text-xs leading-relaxed line-clamp-3">
                                                {art.excerpt}
                                            </p>
                                        </div>

                                        <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                                            <span className="text-[11px] text-gray-400 font-medium">
                                                {art.authorName || 'IEPSL'}
                                            </span>
                                            <Link
                                                to={`/news/${art.slug || art._id}`}
                                                className="text-xs font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1"
                                            >
                                                Read Story <ChevronRight className="w-3.5 h-3.5" />
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </main>

            {/* Footer */}
            <footer className="bg-gray-900 text-gray-400 py-8 px-6 text-center text-xs mt-auto border-t border-gray-800">
                <p>&copy; {new Date().getFullYear()} Institute of Environmental Professionals Sri Lanka (IEPSL). All rights reserved.</p>
            </footer>
        </div>
    );
}
