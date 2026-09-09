import React, { useEffect, useState } from 'react';
import { Plus, Trash2, Hash, Layers, Info, CheckCircle2, Shield } from 'lucide-react';
import { createMemberCategory, deleteMemberCategory, getMemberCategories, updateMemberCategory } from '../../api/adminApi';

export default function MemberCategories() {
    const [categories, setCategories] = useState([]);
    const [form, setForm] = useState({ name: '', prefix: '', description: '' });
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const load = async () => {
        try {
            const response = await getMemberCategories();
            if (response.success) setCategories(response.data);
        } catch (loadError) {
            setError(loadError.message || 'Failed to load categories.');
        }
    };

    useEffect(() => {
        load();
    }, []);

    const create = async (event) => {
        event.preventDefault();
        setMessage('');
        setError('');
        try {
            const payload = {
                ...form,
                prefix: (form.prefix || 'M').trim().toUpperCase()
            };
            const response = await createMemberCategory(payload);
            setMessage(response.message || 'Category created successfully');
            setForm({ name: '', prefix: '', description: '' });
            await load();
        } catch (saveError) {
            setError(saveError.message || 'Failed to create category.');
        }
    };

    const update = async (category, changes) => {
        try {
            if (changes.prefix) {
                changes.prefix = changes.prefix.trim().toUpperCase();
            }
            await updateMemberCategory(category._id, changes);
            await load();
        } catch (saveError) {
            setError(saveError.message || 'Failed to update category.');
        }
    };

    const remove = async (category) => {
        if (!window.confirm(`Are you sure you want to delete category "${category.name}"?`)) return;
        try {
            await deleteMemberCategory(category._id);
            await load();
        } catch (deleteError) {
            setError(deleteError.message || 'Failed to delete category.');
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
                    <Layers className="w-8 h-8 text-teal-600" />
                    Member Categories & Numbering Prefixes
                </h2>
                <p className="text-gray-600 mt-1">
                    Manage membership classes and their unique category-based sequential numbering prefixes.
                </p>
            </div>

            {/* Notification */}
            {(message || error) && (
                <div
                    className={`rounded-lg border p-4 ${
                        error
                            ? 'border-red-200 bg-red-50 text-red-700'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    }`}
                >
                    {error || message}
                </div>
            )}

            {/* Standard Numbering Info Banner */}
            <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                <div className="text-sm text-teal-900 space-y-1">
                    <p className="font-semibold">Category-Based Member Numbering Standard:</p>
                    <p className="text-xs text-teal-800">
                        When pending applications are approved, member IDs are sequentially issued based on the category prefix:
                        <span className="font-mono font-bold ml-1">M-011250</span> (Member),{' '}
                        <span className="font-mono font-bold">C-011251</span> (Corporate),{' '}
                        <span className="font-mono font-bold">A-011252</span> (Associate),{' '}
                        <span className="font-mono font-bold">S-011253</span> (Student),{' '}
                        <span className="font-mono font-bold">F-011254</span> (Fellow).
                    </p>
                </div>
            </div>

            {/* Create Form */}
            <form
                className="card card-body grid grid-cols-1 md:grid-cols-[1.5fr_100px_2fr_auto] gap-4 items-end"
                onSubmit={create}
            >
                <div>
                    <label className="label text-xs font-semibold text-gray-700 uppercase">Category Name</label>
                    <input
                        className="input w-full text-sm"
                        placeholder="e.g. Student Member"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        required
                    />
                </div>
                <div>
                    <label className="label text-xs font-semibold text-gray-700 uppercase">Prefix</label>
                    <input
                        className="input w-full text-sm font-mono font-bold uppercase text-center"
                        placeholder="S"
                        maxLength={4}
                        value={form.prefix}
                        onChange={(e) => setForm({ ...form, prefix: e.target.value.toUpperCase() })}
                        required
                    />
                </div>
                <div>
                    <label className="label text-xs font-semibold text-gray-700 uppercase">Description</label>
                    <input
                        className="input w-full text-sm"
                        placeholder="Criteria and privileges..."
                        value={form.description}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                </div>
                <button className="btn btn-primary whitespace-nowrap">
                    <Plus className="w-4 h-4 mr-1.5" /> Add Category
                </button>
            </form>

            {/* Categories List */}
            <div className="card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="table w-full">
                        <thead className="table-header">
                            <tr>
                                <th className="table-header-cell">Prefix</th>
                                <th className="table-header-cell">Category Name</th>
                                <th className="table-header-cell">ID Format Example</th>
                                <th className="table-header-cell">Description</th>
                                <th className="table-header-cell">Status</th>
                                <th className="table-header-cell text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="table-body divide-y divide-gray-100">
                            {categories.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="text-gray-500 text-center py-8">
                                        No categories configured.
                                    </td>
                                </tr>
                            ) : (
                                categories.map((category) => (
                                    <tr key={category._id} className="hover:bg-gray-50/75 transition-colors">
                                        <td className="table-cell">
                                            <input
                                                className="input w-16 text-center font-mono font-bold text-teal-700 uppercase"
                                                defaultValue={category.prefix || 'M'}
                                                maxLength={4}
                                                onBlur={(e) => {
                                                    const val = e.target.value.trim().toUpperCase();
                                                    if (val && val !== category.prefix) {
                                                        update(category, { prefix: val });
                                                    }
                                                }}
                                            />
                                        </td>
                                        <td className="table-cell">
                                            <input
                                                className="input font-semibold text-gray-900 w-full"
                                                defaultValue={category.name}
                                                onBlur={(e) => {
                                                    if (e.target.value !== category.name) {
                                                        update(category, { name: e.target.value });
                                                    }
                                                }}
                                            />
                                        </td>
                                        <td className="table-cell">
                                            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-gray-100 text-gray-800 border border-gray-200">
                                                {category.prefix || 'M'}-011250
                                            </span>
                                        </td>
                                        <td className="table-cell">
                                            <input
                                                className="input text-sm text-gray-600 w-full"
                                                defaultValue={category.description || ''}
                                                placeholder="No description"
                                                onBlur={(e) => {
                                                    if (e.target.value !== (category.description || '')) {
                                                        update(category, { description: e.target.value });
                                                    }
                                                }}
                                            />
                                        </td>
                                        <td className="table-cell">
                                            <button
                                                className={`btn btn-xs ${
                                                    category.isActive ? 'btn-outline text-emerald-700 border-emerald-300' : 'btn-ghost text-gray-500'
                                                }`}
                                                onClick={() => update(category, { isActive: !category.isActive })}
                                            >
                                                {category.isActive ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>
                                        <td className="table-cell text-right">
                                            <button
                                                className="btn btn-ghost btn-sm text-red-600 hover:bg-red-50"
                                                onClick={() => remove(category)}
                                                title="Delete category"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
