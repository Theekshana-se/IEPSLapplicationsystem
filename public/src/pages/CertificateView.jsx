import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getCertificateDetails } from '../api/eventApi';
import { Award, Printer, CheckCircle, ShieldCheck, ArrowLeft } from 'lucide-react';
import logo from '../assets/IEPSL.png';

export default function CertificateView() {
    const { certificateId } = useParams();
    const [cert, setCert] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        loadCertificate();
    }, [certificateId]);

    const loadCertificate = async () => {
        try {
            setLoading(true);
            const res = await getCertificateDetails(certificateId);
            if (res.success) {
                setCert(res.data);
            }
        } catch (err) {
            setError(err.message || 'Certificate verification failed.');
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-100">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
            </div>
        );
    }

    if (error || !cert) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100 p-6">
                <div className="bg-white p-8 rounded-xl shadow-md max-w-md text-center space-y-4">
                    <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto">
                        <Award className="w-6 h-6" />
                    </div>
                    <h2 className="text-xl font-bold text-gray-900">Certificate Not Found</h2>
                    <p className="text-sm text-gray-600">
                        The requested certificate ID is either invalid, revoked, or has not been issued yet.
                    </p>
                    <Link to="/" className="btn btn-primary btn-sm">Return to Home</Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100 py-10 px-4 flex flex-col items-center print:bg-white print:p-0">
            {/* Top Toolbar (Hidden during print) */}
            <div className="max-w-4xl w-full mb-6 flex items-center justify-between print:hidden">
                <Link to="/events" className="text-sm font-medium text-gray-600 hover:text-primary-600 flex items-center gap-1.5">
                    <ArrowLeft className="w-4 h-4" /> Back to Events
                </Link>

                <div className="flex items-center gap-3">
                    <div className="inline-flex items-center gap-1.5 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full font-medium">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        Verified Digital Credential
                    </div>
                    <button
                        onClick={handlePrint}
                        className="btn btn-primary btn-sm flex items-center gap-1.5 shadow-sm"
                    >
                        <Printer className="w-4 h-4" /> Print / Save as PDF
                    </button>
                </div>
            </div>

            {/* Official Certificate Container */}
            <div className="bg-white max-w-4xl w-full rounded-2xl shadow-xl border-8 border-double border-teal-800 p-10 md:p-14 relative overflow-hidden print:border-8 print:shadow-none print:w-full">
                {/* Subtle Background Watermark */}
                <div className="absolute inset-0 flex items-center justify-center opacity-5 pointer-events-none">
                    <img src={logo} alt="Watermark" className="w-96 h-96 object-contain" />
                </div>

                {/* Inner Border */}
                <div className="border border-teal-200 p-8 md:p-12 relative text-center space-y-8">
                    {/* Header Seal */}
                    <div className="space-y-3">
                        <img src={logo} alt="IEPSL Logo" className="h-20 w-auto mx-auto" />
                        <h3 className="text-sm md:text-base font-bold tracking-widest text-teal-900 uppercase">
                            Institute of Environmental Professionals Sri Lanka
                        </h3>
                        <p className="text-xs text-gray-500 tracking-wider">
                            Incorporated by Act of Parliament No. 13 of 2007
                        </p>
                    </div>

                    {/* Title */}
                    <div className="space-y-1">
                        <h1 className="text-3xl md:text-5xl font-serif font-bold text-teal-950 tracking-tight">
                            Certificate of Participation
                        </h1>
                        <p className="text-xs font-semibold uppercase tracking-widest text-teal-600">
                            Professional Development Directorate
                        </p>
                    </div>

                    {/* Recipient */}
                    <div className="space-y-2 py-2">
                        <p className="text-sm text-gray-600 italic">This is proudly presented to</p>
                        <h2 className="text-2xl md:text-4xl font-serif font-bold text-gray-900 underline decoration-teal-500 underline-offset-8">
                            {cert.participantName}
                        </h2>
                    </div>

                    {/* Participation Statement */}
                    <div className="max-w-2xl mx-auto space-y-2 text-sm md:text-base text-gray-700 leading-relaxed">
                        <p>
                            for successful attendance and active participation in the professional programme entitled:
                        </p>
                        <p className="text-lg md:text-xl font-bold text-teal-900 pt-1 font-serif">
                            "{cert.eventTitle}"
                        </p>
                        <p className="text-xs text-gray-500">
                            Held on {new Date(cert.eventDate).toLocaleDateString(undefined, {
                                month: 'long',
                                day: 'numeric',
                                year: 'numeric'
                            })}
                        </p>
                    </div>

                    {/* Signatures & Seal */}
                    <div className="pt-10 grid grid-cols-3 gap-6 items-end border-t border-gray-200 text-center text-xs">
                        <div className="space-y-1">
                            <div className="font-serif italic text-base text-teal-900">Dr. Jayampathi S.</div>
                            <div className="h-0.5 w-24 bg-gray-400 mx-auto"></div>
                            <p className="font-semibold text-gray-800">President</p>
                            <p className="text-gray-500">IEPSL Council</p>
                        </div>

                        <div className="flex flex-col items-center justify-center space-y-1">
                            <div className="w-14 h-14 rounded-full border-2 border-dashed border-teal-600 flex items-center justify-center text-teal-700">
                                <Award className="w-7 h-7" />
                            </div>
                            <p className="text-[10px] font-bold tracking-widest uppercase text-teal-800">Official Seal</p>
                        </div>

                        <div className="space-y-1">
                            <div className="font-serif italic text-base text-teal-900">Eng. N. Perera</div>
                            <div className="h-0.5 w-24 bg-gray-400 mx-auto"></div>
                            <p className="font-semibold text-gray-800">Secretary / Director</p>
                            <p className="text-gray-500">Professional Development</p>
                        </div>
                    </div>

                    {/* Verification Footer */}
                    <div className="pt-6 flex flex-col md:flex-row items-center justify-between text-[11px] text-gray-500 border-t border-gray-100">
                        <span>Certificate ID: <strong className="font-mono text-gray-800">{cert.certificateId}</strong></span>
                        <span>Issued: {new Date(cert.issuedAt).toLocaleDateString()}</span>
                        <span className="text-teal-700 font-semibold">Verify at: iepsl.lk/certificate/{cert.certificateId}</span>
                    </div>
                </div>
            </div>
        </div>
    );
}
