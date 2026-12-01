import React, { useEffect, useState } from 'react';
import { Upload, CheckCircle, Clock, AlertTriangle, CalendarClock, CreditCard, ShieldCheck } from 'lucide-react';
import { getMemberPayments, submitMemberPayment, completeMemberGatewayPayment } from '../../api/memberApi';
import { formatCurrency, formatDate, formatPaymentStatus, getAssetUrl } from '../../utils/helpers';

const currentYear = new Date().getFullYear();

export default function MemberPayments() {
    const [data, setData] = useState({ summary: null, standing: null, paymentObligation: null, category: null, payments: [] });
    const [form, setForm] = useState({
        paymentType: 'annual',
        paymentYear: currentYear,
        amount: '',
        paymentMethod: 'bank_transfer',
        transactionId: '',
        receiptNumber: '',
        paidAt: new Date().toISOString().slice(0, 10),
        notes: '',
        paymentProof: null
    });
    const [settleAllArrears, setSettleAllArrears] = useState(false);
    const [cardDetails, setCardDetails] = useState({ cardNumber: '', expiry: '', cvv: '' });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const loadPayments = async () => {
        try {
            const response = await getMemberPayments();
            if (response.success) {
                const payload = response.data;
                setData(payload);

                const nextRequired = payload.summary?.requiredNextYear || currentYear;
                const defaultFee = payload.summary?.annualFee || payload.category?.annualFee || '';
                setForm((prev) => ({
                    ...prev,
                    paymentYear: nextRequired,
                    amount: defaultFee ? String(defaultFee) : prev.amount
                }));
                setSettleAllArrears(false);
            }
        } catch (loadError) {
            setError(loadError.message || 'Failed to load payment records.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadPayments();
    }, []);

    const summary = data.summary;
    const unpaidYears = summary?.unpaidYears || [];
    const priorUnpaidYears = summary?.priorUnpaidYears || [];
    const hasPriorArrears = Boolean(summary?.hasPriorArrears);
    const requiredNextYear = summary?.requiredNextYear;
    const annualFee = summary?.annualFee || data.category?.annualFee || 5000;

    const handleToggleSettleAll = (checked) => {
        setSettleAllArrears(checked);
        if (checked && unpaidYears.length > 0) {
            setForm((prev) => ({
                ...prev,
                paymentType: 'annual',
                paymentYear: unpaidYears[0],
                amount: String(unpaidYears.length * annualFee)
            }));
        } else {
            setForm((prev) => ({
                ...prev,
                paymentYear: requiredNextYear || currentYear,
                amount: String(annualFee)
            }));
        }
    };

    const submitPayment = async (event) => {
        event.preventDefault();
        setSaving(true);
        setMessage('');
        setError('');
        try {
            const selectedYears = settleAllArrears && unpaidYears.length > 0
                ? unpaidYears
                : [Number(form.paymentYear)];

            if (form.paymentMethod === 'gateway') {
                const response = await completeMemberGatewayPayment({
                    amount: Number(form.amount),
                    paymentType: form.paymentType,
                    paymentYear: Number(form.paymentYear),
                    years: selectedYears,
                    notes: form.notes,
                    cardDetails
                });
                setMessage(response.message || 'Online payment completed successfully.');
            } else {
                const payload = new FormData();
                Object.entries(form).forEach(([key, value]) => {
                    if (value !== null && value !== '') payload.append(key, value);
                });
                if (selectedYears.length > 1) {
                    payload.append('years', JSON.stringify(selectedYears));
                }
                const response = await submitMemberPayment(payload);
                setMessage(response.message || 'Payment submitted for verification.');
            }

            setForm((prev) => ({
                ...prev,
                transactionId: '',
                receiptNumber: '',
                notes: '',
                paymentProof: null
            }));
            await loadPayments();
        } catch (saveError) {
            setError(saveError.message || 'Failed to submit payment.');
        } finally {
            setSaving(false);
        }
    };

    const obligation = data.paymentObligation;
    const isDeadlinePassed = obligation?.dueDate && new Date(obligation.dueDate) < new Date();

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-3xl font-bold text-gray-900">My Payments</h2>
                <p className="text-gray-600 mt-1">
                    Submit annual membership payments, clear prior arrears in order, and track verification updates.
                </p>
            </div>

            {(message || error) && (
                <div className={`rounded-lg border p-4 text-sm ${error ? 'border-error bg-error-light text-error-dark' : 'border-success bg-success-50 text-success-700'}`}>
                    {error || message}
                </div>
            )}

            {/* Individual Payment Deadline Notice */}
            {obligation?.dueDate && !summary?.currentYearPaid && (
                <div className={`rounded-xl border p-5 flex items-start gap-4 ${isDeadlinePassed ? 'border-red-300 bg-red-50 text-red-900' : 'border-amber-300 bg-amber-50 text-amber-900'}`}>
                    <CalendarClock className="w-6 h-6 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                        <h3 className="font-bold text-base">
                            {isDeadlinePassed ? 'Payment Deadline Passed' : 'Assigned Payment Deadline'} — {formatDate(obligation.dueDate)}
                        </h3>
                        <p className="text-sm">
                            Year: <strong>{obligation.year || currentYear}</strong>
                            {obligation.amountDue ? ` • Amount Due: ${formatCurrency(obligation.amountDue)}` : ''}
                        </p>
                        {obligation.customMessage && (
                            <p className="text-sm bg-white/70 rounded-lg p-3 border border-black/10 mt-2">
                                <strong>Message from Admin:</strong> {obligation.customMessage}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Sequential Arrears Enforcement Guidance */}
            {hasPriorArrears && (
                <div className="rounded-xl border-2 border-red-300 bg-red-50 p-5 text-red-900 space-y-3">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-6 h-6 text-red-600 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="font-bold text-lg">Unpaid Prior Year Dues Detected</h3>
                            <p className="text-sm mt-1">
                                You have unpaid membership dues for <strong>{priorUnpaidYears.join(', ')}</strong>.
                                You must settle <strong>{requiredNextYear}</strong> ({formatCurrency(annualFee)}) first before continuing or paying for {currentYear}.
                            </p>
                        </div>
                    </div>
                    {unpaidYears.length > 1 && (
                        <label className="flex items-center gap-2 bg-white px-4 py-2.5 rounded-lg border border-red-200 cursor-pointer text-sm font-medium">
                            <input
                                type="checkbox"
                                checked={settleAllArrears}
                                onChange={(e) => handleToggleSettleAll(e.target.checked)}
                            />
                            <span>
                                Settle all outstanding years at once ({unpaidYears.join(' + ')} = {formatCurrency(unpaidYears.length * annualFee)})
                            </span>
                        </label>
                    )}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                <div className="card">
                    <div className="card-body">
                        <p className="text-sm text-gray-500">Current Year ({currentYear})</p>
                        <p className="text-2xl font-bold">{summary ? formatPaymentStatus(summary.currentYearStatus) : 'Not recorded'}</p>
                    </div>
                </div>
                <div className="card">
                    <div className="card-body">
                        <p className="text-sm text-gray-500">Last Paid Year</p>
                        <p className="text-2xl font-bold">{summary?.latestPaidYear || 'None'}</p>
                    </div>
                </div>
                <div className="card">
                    <div className="card-body">
                        <p className="text-sm text-gray-500">Continuous Streak</p>
                        <p className="text-2xl font-bold flex items-center gap-1.5 text-teal-700">
                            <ShieldCheck className="w-5 h-5" />
                            {summary?.consecutivePaidYears || 0} yr(s)
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">3 continuous yrs for Chartered</p>
                    </div>
                </div>
                <div className="card">
                    <div className="card-body">
                        <p className="text-sm text-gray-500">Category Annual Fee</p>
                        <p className="text-2xl font-bold">{formatCurrency(annualFee)}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{data.category?.name || 'Standard'}</p>
                    </div>
                </div>
            </div>

            <div className="card">
                <div className="card-header">
                    <h3 className="text-xl font-semibold">
                        {hasPriorArrears && !settleAllArrears
                            ? `Step 1: Settle Unpaid Year ${requiredNextYear}`
                            : settleAllArrears
                                ? `Settle Outstanding Years (${unpaidYears.join(', ')})`
                                : 'Record or Pay Membership Fee'}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                        Bank transfers remain pending until verified. Include a description if you need to explain your payment to the admin.
                    </p>
                </div>
                <form className="card-body space-y-5" onSubmit={submitPayment}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                            <label className="label">Payment type</label>
                            <select
                                className="input w-full"
                                value={form.paymentType}
                                onChange={(e) => setForm({ ...form, paymentType: e.target.value })}
                                disabled={settleAllArrears}
                            >
                                <option value="annual">Annual</option>
                                <option value="renewal">Renewal</option>
                                <option value="registration">Registration</option>
                            </select>
                        </div>
                        <div>
                            <label className="label">Payment year</label>
                            <input
                                className="input w-full"
                                type="number"
                                min="2000"
                                max="2100"
                                value={form.paymentYear}
                                onChange={(e) => setForm({ ...form, paymentYear: e.target.value })}
                                readOnly={hasPriorArrears || settleAllArrears}
                                required
                            />
                            {hasPriorArrears && !settleAllArrears && (
                                <p className="text-xs text-red-600 mt-1">
                                    Locked to {requiredNextYear} until prior dues are cleared.
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="label">Amount (LKR)</label>
                            <input
                                className="input w-full"
                                type="number"
                                min="1"
                                step="0.01"
                                value={form.amount}
                                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                required
                            />
                        </div>
                        <div>
                            <label className="label">Method</label>
                            <select
                                className="input w-full"
                                value={form.paymentMethod}
                                onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                            >
                                <option value="bank_transfer">Bank transfer</option>
                                <option value="gateway">Online Card Gateway (Instant)</option>
                                <option value="card">Card (Manual Receipt)</option>
                                <option value="cash">Cash</option>
                            </select>
                        </div>
                        {form.paymentMethod !== 'gateway' && (
                            <>
                                <div>
                                    <label className="label">Transaction / Reference ID</label>
                                    <input
                                        className="input w-full"
                                        value={form.transactionId}
                                        onChange={(e) => setForm({ ...form, transactionId: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="label">Payment date</label>
                                    <input
                                        className="input w-full"
                                        type="date"
                                        value={form.paidAt}
                                        onChange={(e) => setForm({ ...form, paidAt: e.target.value })}
                                    />
                                </div>
                            </>
                        )}
                    </div>

                    {form.paymentMethod === 'gateway' ? (
                        <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
                            <div className="flex items-center gap-2 text-sm font-semibold text-gray-800">
                                <CreditCard className="w-4 h-4 text-primary-600" />
                                Online Card Checkout
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <input
                                    type="text"
                                    className="input w-full"
                                    placeholder="Card Number (4242 •••• •••• 4242)"
                                    value={cardDetails.cardNumber}
                                    onChange={(e) => setCardDetails({ ...cardDetails, cardNumber: e.target.value })}
                                    required
                                />
                                <input
                                    type="text"
                                    className="input w-full"
                                    placeholder="MM / YY"
                                    value={cardDetails.expiry}
                                    onChange={(e) => setCardDetails({ ...cardDetails, expiry: e.target.value })}
                                    required
                                />
                                <input
                                    type="password"
                                    maxLength={4}
                                    className="input w-full"
                                    placeholder="CVV"
                                    value={cardDetails.cvv}
                                    onChange={(e) => setCardDetails({ ...cardDetails, cvv: e.target.value })}
                                    required
                                />
                            </div>
                        </div>
                    ) : (
                        <div>
                            <label className="label">Payment proof (Slip / Receipt)</label>
                            <input
                                className="input w-full py-3"
                                type="file"
                                accept="image/jpeg,image/png,application/pdf"
                                onChange={(e) => setForm({ ...form, paymentProof: e.target.files[0] || null })}
                            />
                            <p className="text-xs text-gray-500 mt-1">JPEG, PNG, or PDF up to 5 MB.</p>
                        </div>
                    )}

                    <div>
                        <label className="label">Payment Description / Note for Admin</label>
                        <textarea
                            className="input w-full"
                            rows="2"
                            placeholder="Add any explanation or payment reference note (included in your automated confirmation email)..."
                            value={form.notes}
                            onChange={(e) => setForm({ ...form, notes: e.target.value })}
                        />
                    </div>

                    <button className="btn btn-primary" disabled={saving}>
                        {form.paymentMethod === 'gateway' ? <CreditCard className="w-4 h-4 mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                        {saving ? 'Processing...' : form.paymentMethod === 'gateway' ? `Pay ${formatCurrency(Number(form.amount) || 0)} Online` : 'Submit Payment'}
                    </button>
                </form>
            </div>

            <div className="card">
                <div className="card-header"><h3 className="text-xl font-semibold">Payment History</h3></div>
                <div className="card-body p-0 overflow-x-auto">
                    {loading ? <div className="p-8 text-center">Loading...</div> : !data.payments?.length ? <div className="p-8 text-center text-gray-500">No payment records yet.</div> : (
                        <table className="table">
                            <thead className="table-header">
                                <tr>
                                    <th className="table-header-cell">Year / Type</th>
                                    <th className="table-header-cell">Amount</th>
                                    <th className="table-header-cell">Method</th>
                                    <th className="table-header-cell">Notes / Admin Remarks</th>
                                    <th className="table-header-cell">Submitted</th>
                                    <th className="table-header-cell">Status</th>
                                    <th className="table-header-cell">Proof</th>
                                </tr>
                            </thead>
                            <tbody className="table-body">
                                {data.payments.map((payment) => (
                                    <tr key={payment._id}>
                                        <td className="table-cell">
                                            <div className="font-medium">{payment.paymentYear || 'N/A'}</div>
                                            <div className="text-xs text-gray-500 capitalize">{payment.paymentType}</div>
                                        </td>
                                        <td className="table-cell font-semibold">{formatCurrency(payment.amount)}</td>
                                        <td className="table-cell capitalize">{payment.paymentMethod?.replace('_', ' ')}</td>
                                        <td className="table-cell max-w-[240px]">
                                            {payment.notes && <p className="text-xs text-gray-700 break-words">{payment.notes}</p>}
                                            {payment.verificationNotes && (
                                                <p className={`text-xs mt-1 break-words font-medium ${payment.paymentStatus === 'failed' ? 'text-error' : 'text-emerald-700'}`}>
                                                    Admin: {payment.verificationNotes}
                                                </p>
                                            )}
                                            {!payment.notes && !payment.verificationNotes && <span className="text-xs text-gray-400">—</span>}
                                        </td>
                                        <td className="table-cell">{formatDate(payment.createdAt)}</td>
                                        <td className="table-cell">
                                            <span className={`badge ${payment.paymentStatus === 'completed' ? 'badge-success' : payment.paymentStatus === 'pending' ? 'badge-warning' : 'badge-error'}`}>
                                                {payment.paymentStatus === 'completed' ? <CheckCircle className="w-3 h-3 mr-1" /> : payment.paymentStatus === 'pending' ? <Clock className="w-3 h-3 mr-1" /> : <AlertTriangle className="w-3 h-3 mr-1" />}
                                                {formatPaymentStatus(payment.paymentStatus)}
                                            </span>
                                        </td>
                                        <td className="table-cell">
                                            {payment.paymentProof ? (
                                                <a className="text-primary-600" href={getAssetUrl(payment.paymentProof)} target="_blank" rel="noreferrer">View</a>
                                            ) : 'None'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}
