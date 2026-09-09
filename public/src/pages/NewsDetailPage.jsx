import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getNewsById } from '../api/newsApi';
import {
    Calendar,
    ArrowLeft,
    Clock,
    User,
    Eye,
    Tag,
    Share2,
    Check,
    Bookmark
} from 'lucide-react';
import logo from '../assets/IEPSL.png';

export default function NewsDetailPage() {
    const { id } = useParams();
    const [article, setArticle] = useState(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        loadArticle();
    }, [id]);

    const loadArticle = async () => {
        try {
            setLoading(true);
            const res = await getNewsById(id);
            if (res.success) {
                setArticle(res.data);
            }
        } catch (error) {
            console.error('Error loading article:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleShare = () => {
        navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (!article) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6">
                <h2 className="text-2xl font-bold text-gray-800">Article Not Found</h2>
                <Link to="/news" className="mt-4 btn btn-primary">Back to News</Link>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 flex flex-col">
            {/* Header */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-30 shadow-sm">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <Link to="/" className="flex items-center gap-3">
                        <img src={logo} alt="IEPSL Logo" className="h-10 w-auto" />
                        <div>
                            <h1 className="text-xl font-bold text-gray-900">IEPSL</h1>
                            <p className="text-xs text-gray-600">News & Press Releases</p>
                        </div>
                    </Link>
                    <Link to="/news" className="text-sm font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1.5">
                        <ArrowLeft className="w-4 h-4" /> Back to News
                    </Link>
                </div>
            </header>

            {/* Article Container */}
            <main className="max-w-4xl mx-auto px-6 py-10 flex-1 w-full space-y-8">
                {/* Meta bar */}
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="bg-teal-100 text-teal-800 text-xs font-semibold px-3 py-1 rounded-full uppercase tracking-wider">
                            {article.category || 'General'}
                        </span>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Calendar className="w-3.5 h-3.5" />
                            {new Date(article.publicationDate).toLocaleDateString(undefined, {
                                month: 'long',
                                day: 'numeric',
                                year: 'numeric'
                            })}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Eye className="w-3.5 h-3.5" />
                            {(article.views || 1).toLocaleString()} reads
                        </div>
                    </div>

                    <h1 className="text-3xl md:text-5xl font-bold text-gray-900 leading-tight">
                        {article.title}
                    </h1>

                    <div className="flex items-center justify-between pt-4 border-t border-b border-gray-200 py-3 text-sm">
                        <div className="flex items-center gap-2 text-gray-700 font-medium">
                            <div className="w-8 h-8 rounded-full bg-primary-100 text-primary-700 flex items-center justify-center font-bold text-xs">
                                IE
                            </div>
                            <span>{article.authorName || 'IEPSL Editorial Staff'}</span>
                        </div>

                        <button
                            onClick={handleShare}
                            className="inline-flex items-center gap-1.5 text-xs text-gray-600 hover:text-primary-600 border border-gray-300 rounded-lg px-3 py-1.5 bg-white transition-colors"
                        >
                            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Share2 className="w-3.5 h-3.5" />}
                            {copied ? 'Link Copied!' : 'Share Article'}
                        </button>
                    </div>
                </div>

                {/* Excerpt Callout */}
                {article.excerpt && (
                    <div className="p-6 bg-teal-50/60 border-l-4 border-primary-600 rounded-r-xl text-gray-800 text-lg font-medium leading-relaxed italic">
                        "{article.excerpt}"
                    </div>
                )}

                {/* Article Body */}
                <div className="bg-white rounded-xl border border-gray-200 p-8 shadow-sm">
                    <div className="prose max-w-none text-gray-800 text-base leading-relaxed space-y-6 whitespace-pre-line">
                        {article.content}
                    </div>

                    {/* Tags */}
                    {article.tags && article.tags.length > 0 && (
                        <div className="mt-10 pt-6 border-t border-gray-100 flex flex-wrap items-center gap-2">
                            <Tag className="w-4 h-4 text-gray-400" />
                            {article.tags.map((tag, idx) => (
                                <span key={idx} className="bg-gray-100 text-gray-700 text-xs px-2.5 py-1 rounded-md font-medium">
                                    #{tag}
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* Return button */}
                <div className="pt-4 text-center">
                    <Link to="/news" className="btn btn-outline text-sm">
                        <ArrowLeft className="w-4 h-4 mr-2" /> Return to All News Articles
                    </Link>
                </div>
            </main>

            {/* Footer */}
            <footer className="bg-gray-900 text-gray-400 py-8 px-6 text-center text-xs mt-auto border-t border-gray-800">
                <p>&copy; {new Date().getFullYear()} Institute of Environmental Professionals Sri Lanka (IEPSL). All rights reserved.</p>
            </footer>
        </div>
    );
}
