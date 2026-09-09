import React, { useState, useEffect } from 'react';
import {
    getNews,
    createNews,
    updateNews,
    deleteNews
} from '../../api/newsApi';
import {
    Newspaper,
    Plus,
    Search,
    Edit2,
    Trash2,
    Eye,
    Calendar,
    Tag,
    Clock,
    Sparkles,
    Upload,
    ExternalLink,
    Filter,
    CheckCircle2,
    FileText,
    Globe
} from 'lucide-react';
import Modal from '../../components/Modal';
import Toast from '../../components/Toast';

export default function NewsManagement() {
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [search, setSearch] = useState('');

    // Modal state
    const [showModal, setShowModal] = useState(false);
    const [editingArticle, setEditingArticle] = useState(null);
    const [formLoading, setFormLoading] = useState(false);

    // Form state
    const [form, setForm] = useState({
        title: '',
        category: 'Announcement',
        excerpt: '',
        content: '',
        publicationDate: new Date().toISOString().split('T')[0],
        status: 'published',
        isFeatured: false,
        author: 'IEPSL Secretariat'
    });
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState('');

    // Toast
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3500);
    };

    useEffect(() => {
        loadNews();
    }, [selectedCategory, search]);

    const loadNews = async () => {
        try {
            setLoading(true);
            const params = {};
            if (selectedCategory !== 'all') params.category = selectedCategory;
            if (search.trim()) params.search = search.trim();
            const res = await getNews(params);
            if (res.success) {
                setArticles(res.data.articles || []);
            }
        } catch (err) {
            showToast(err.message || 'Failed to load news articles', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleOpenCreate = () => {
        setEditingArticle(null);
        setForm({
            title: '',
            category: 'Announcement',
            excerpt: '',
            content: '',
            publicationDate: new Date().toISOString().split('T')[0],
            status: 'published',
            isFeatured: false,
            author: 'IEPSL Secretariat'
        });
        setImageFile(null);
        setImagePreview('');
        setShowModal(true);
    };

    const handleOpenEdit = (article) => {
        setEditingArticle(article);
        setForm({
            title: article.title || '',
            category: article.category || 'Announcement',
            excerpt: article.excerpt || '',
            content: article.content || '',
            publicationDate: article.publicationDate ? article.publicationDate.split('T')[0] : new Date().toISOString().split('T')[0],
            status: article.status || 'published',
            isFeatured: !!article.isFeatured,
            author: article.author || 'IEPSL Secretariat'
        });
        setImageFile(null);
        setImagePreview(article.imageUrl || '');
        setShowModal(true);
    };

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.title.trim()) {
            showToast('Article title is required', 'error');
            return;
        }

        try {
            setFormLoading(true);
            const formData = new FormData();
            formData.append('title', form.title);
            formData.append('category', form.category);
            formData.append('excerpt', form.excerpt);
            formData.append('content', form.content);
            formData.append('publicationDate', form.publicationDate);
            formData.append('status', form.status);
            formData.append('isFeatured', form.isFeatured);
            formData.append('author', form.author);

            if (imageFile) {
                formData.append('image', imageFile);
            }

            if (editingArticle) {
                await updateNews(editingArticle._id, formData);
                showToast('Article updated successfully');
            } else {
                await createNews(formData);
                showToast('Article created successfully');
            }

            setShowModal(false);
            loadNews();
        } catch (err) {
            showToast(err.message || 'Error saving article', 'error');
        } finally {
            setFormLoading(false);
        }
    };

    const handleDelete = async (id, title) => {
        if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;
        try {
            await deleteNews(id);
            showToast('Article deleted successfully');
            loadNews();
        } catch (err) {
            showToast(err.message || 'Failed to delete article', 'error');
        }
    };

    const handleToggleStatus = async (article) => {
        try {
            const nextStatus = article.status === 'published' ? 'draft' : 'published';
            const formData = new FormData();
            formData.append('status', nextStatus);
            await updateNews(article._id, formData);
            showToast(`Article marked as ${nextStatus}`);
            loadNews();
        } catch (err) {
            showToast(err.message || 'Failed to change status', 'error');
        }
    };

    const categories = ['all', 'Announcement', 'Guidelines', 'Environmental Policy', 'General'];

    const publishedCount = articles.filter(a => a.status === 'published').length;
    const draftCount = articles.filter(a => a.status === 'draft').length;
    const totalViews = articles.reduce((acc, a) => acc + (a.views || 0), 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-2.5">
                        <Newspaper className="w-8 h-8 text-teal-600" />
                        News & Publications Management
                    </h2>
                    <p className="text-gray-600 mt-1 text-sm">
                        Create, edit, publish, and manage official news articles, press releases, and announcements.
                    </p>
                </div>
                <button
                    onClick={handleOpenCreate}
                    className="btn btn-primary flex items-center gap-2 shadow-sm whitespace-nowrap"
                >
                    <Plus className="w-4 h-4" />
                    Publish New Article
                </button>
            </div>

            {/* Metrics cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-3 bg-teal-50 text-teal-700 rounded-xl">
                        <Newspaper className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-2xl font-bold text-gray-900">{articles.length}</div>
                        <div className="text-xs text-gray-500 font-medium">Total Articles</div>
                    </div>
                </div>
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-3 bg-emerald-50 text-emerald-700 rounded-xl">
                        <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-2xl font-bold text-emerald-700">{publishedCount}</div>
                        <div className="text-xs text-gray-500 font-medium">Live Published</div>
                    </div>
                </div>
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-3 bg-amber-50 text-amber-700 rounded-xl">
                        <Clock className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-2xl font-bold text-amber-700">{draftCount}</div>
                        <div className="text-xs text-gray-500 font-medium">Drafts</div>
                    </div>
                </div>
                <div className="card p-4 flex items-center gap-3">
                    <div className="p-3 bg-blue-50 text-blue-700 rounded-xl">
                        <Eye className="w-5 h-5" />
                    </div>
                    <div>
                        <div className="text-2xl font-bold text-blue-700">{totalViews.toLocaleString()}</div>
                        <div className="text-xs text-gray-500 font-medium">Article Reads</div>
                    </div>
                </div>
            </div>

            {/* Filters and Search */}
            <div className="card p-4">
                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3.5 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                        <input
                            type="text"
                            placeholder="Search news by title or content..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="input pl-10 w-full text-sm"
                        />
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
                        <Filter className="w-4 h-4 text-gray-400 shrink-0" />
                        {categories.map((cat) => (
                            <button
                                key={cat}
                                onClick={() => setSelectedCategory(cat)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap ${
                                    selectedCategory === cat
                                        ? 'bg-teal-700 text-white shadow-sm'
                                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                }`}
                            >
                                {cat === 'all' ? 'All Categories' : cat}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Articles List */}
            <div className="card overflow-hidden">
                {loading ? (
                    <div className="p-12 text-center">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600 mx-auto"></div>
                        <p className="text-gray-500 text-sm mt-3">Loading news articles...</p>
                    </div>
                ) : articles.length === 0 ? (
                    <div className="p-12 text-center">
                        <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                        <h3 className="text-base font-semibold text-gray-800">No news articles found</h3>
                        <p className="text-gray-500 text-sm mt-1">Get started by creating your first announcement or press release.</p>
                        <button
                            onClick={handleOpenCreate}
                            className="mt-4 btn btn-primary btn-sm inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-4 h-4" /> Create Article
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="table w-full">
                            <thead className="table-header">
                                <tr>
                                    <th className="table-header-cell">Article</th>
                                    <th className="table-header-cell">Category</th>
                                    <th className="table-header-cell">Publication Date</th>
                                    <th className="table-header-cell">Status</th>
                                    <th className="table-header-cell">Views</th>
                                    <th className="table-header-cell text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="table-body divide-y divide-gray-100">
                                {articles.map((article) => (
                                    <tr key={article._id} className="hover:bg-gray-50/75 transition-colors">
                                        <td className="table-cell">
                                            <div className="flex items-center gap-3">
                                                {article.imageUrl ? (
                                                    <img
                                                        src={article.imageUrl}
                                                        alt={article.title}
                                                        className="w-12 h-12 object-cover rounded-lg border border-gray-200 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400 border border-gray-200 shrink-0">
                                                        <Newspaper className="w-6 h-6" />
                                                    </div>
                                                )}
                                                <div className="max-w-md">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-semibold text-gray-900 text-sm line-clamp-1">
                                                            {article.title}
                                                        </span>
                                                        {article.isFeatured && (
                                                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                                                                <Sparkles className="w-2.5 h-2.5" /> Featured
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">
                                                        {article.excerpt || article.content?.substring(0, 80) + '...'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="table-cell">
                                            <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 border border-teal-100">
                                                <Tag className="w-3 h-3" />
                                                {article.category || 'General'}
                                            </span>
                                        </td>
                                        <td className="table-cell text-xs text-gray-600">
                                            <div className="flex items-center gap-1.5">
                                                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                                                {new Date(article.publicationDate || article.createdAt).toLocaleDateString()}
                                            </div>
                                        </td>
                                        <td className="table-cell">
                                            <button
                                                onClick={() => handleToggleStatus(article)}
                                                title="Click to toggle status"
                                                className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                                                    article.status === 'published'
                                                        ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                                        : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                                                }`}
                                            >
                                                <span className={`w-1.5 h-1.5 rounded-full ${article.status === 'published' ? 'bg-emerald-600' : 'bg-gray-500'}`}></span>
                                                {article.status === 'published' ? 'Published' : 'Draft'}
                                            </button>
                                        </td>
                                        <td className="table-cell text-xs text-gray-500">
                                            <div className="flex items-center gap-1">
                                                <Eye className="w-3.5 h-3.5 text-gray-400" />
                                                {(article.views || 0).toLocaleString()}
                                            </div>
                                        </td>
                                        <td className="table-cell text-right">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <a
                                                    href={`/news/${article._id}`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="p-1.5 text-gray-400 hover:text-teal-600 hover:bg-gray-100 rounded-lg transition-colors"
                                                    title="View Public Page"
                                                >
                                                    <ExternalLink className="w-4 h-4" />
                                                </a>
                                                <button
                                                    onClick={() => handleOpenEdit(article)}
                                                    className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-gray-100 rounded-lg transition-colors"
                                                    title="Edit Article"
                                                >
                                                    <Edit2 className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(article._id, article.title)}
                                                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-gray-100 rounded-lg transition-colors"
                                                    title="Delete Article"
                                                >
                                                    <Trash2 className="w-4 h-4" />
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

            {/* Create / Edit Article Modal */}
            <Modal
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                title={editingArticle ? 'Edit News Article' : 'Create News Article'}
                maxWidth="max-w-3xl"
            >
                <form onSubmit={handleSave} className="space-y-4">
                    {/* Title */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                            Article Title <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => setForm({ ...form, title: e.target.value })}
                            placeholder="e.g., Annual Environmental Symposium 2026 Announced"
                            className="input w-full text-sm"
                            required
                        />
                    </div>

                    {/* Category & Publication Date */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                Category
                            </label>
                            <select
                                value={form.category}
                                onChange={(e) => setForm({ ...form, category: e.target.value })}
                                className="input w-full text-sm"
                            >
                                <option value="Announcement">Announcement</option>
                                <option value="Guidelines">Guidelines</option>
                                <option value="Environmental Policy">Environmental Policy</option>
                                <option value="General">General</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                Publication Date
                            </label>
                            <input
                                type="date"
                                value={form.publicationDate}
                                onChange={(e) => setForm({ ...form, publicationDate: e.target.value })}
                                className="input w-full text-sm"
                            />
                        </div>
                    </div>

                    {/* Excerpt / Summary */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                            Short Excerpt / Summary
                        </label>
                        <textarea
                            rows={2}
                            value={form.excerpt}
                            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                            placeholder="A concise overview visible in cards and search previews..."
                            className="input w-full text-sm py-2"
                        />
                    </div>

                    {/* Content */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                            Full Article Content (Markdown or HTML supported)
                        </label>
                        <textarea
                            rows={8}
                            value={form.content}
                            onChange={(e) => setForm({ ...form, content: e.target.value })}
                            placeholder="Write the full body of the article here. Use paragraphs, bullet points, or headings..."
                            className="input w-full text-sm py-2 font-mono"
                        />
                    </div>

                    {/* Author & Image Upload */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                Author / Issuer
                            </label>
                            <input
                                type="text"
                                value={form.author}
                                onChange={(e) => setForm({ ...form, author: e.target.value })}
                                className="input w-full text-sm"
                                placeholder="IEPSL Secretariat"
                            />

                            <div className="mt-4 space-y-2">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.isFeatured}
                                        onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                                        className="rounded border-gray-300 text-teal-600 focus:ring-teal-500 w-4 h-4"
                                    />
                                    <span className="text-xs font-medium text-gray-800">Pin as Featured Hero Article</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.status === 'published'}
                                        onChange={(e) => setForm({ ...form, status: e.target.checked ? 'published' : 'draft' })}
                                        className="rounded border-gray-300 text-teal-600 focus:ring-teal-500 w-4 h-4"
                                    />
                                    <span className="text-xs font-medium text-gray-800">Publish immediately to public site</span>
                                </label>
                            </div>
                        </div>

                        {/* Image Preview & Upload */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                                Cover Image
                            </label>
                            <div className="border-2 border-dashed border-gray-200 rounded-xl p-3 text-center hover:border-teal-500 transition-colors">
                                {imagePreview ? (
                                    <div className="relative group">
                                        <img
                                            src={imagePreview}
                                            alt="Preview"
                                            className="w-full h-32 object-cover rounded-lg"
                                        />
                                        <label className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 rounded-lg cursor-pointer transition-opacity text-xs font-semibold">
                                            Change Image
                                            <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                        </label>
                                    </div>
                                ) : (
                                    <label className="cursor-pointer block py-4">
                                        <Upload className="w-8 h-8 text-gray-400 mx-auto mb-1.5" />
                                        <span className="text-xs text-teal-700 font-semibold block">Click to upload cover image</span>
                                        <span className="text-[10px] text-gray-400 block mt-0.5">PNG, JPG, WebP up to 5MB</span>
                                        <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                    </label>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Submit buttons */}
                    <div className="pt-4 border-t border-gray-200 flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={() => setShowModal(false)}
                            className="btn btn-ghost text-sm"
                            disabled={formLoading}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary text-sm flex items-center gap-2"
                            disabled={formLoading}
                        >
                            {formLoading ? (
                                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
                            ) : (
                                <CheckCircle2 className="w-4 h-4" />
                            )}
                            {editingArticle ? 'Update Article' : 'Publish Article'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Toast notification */}
            {toast.show && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast({ ...toast, show: false })}
                />
            )}
        </div>
    );
}
