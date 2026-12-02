import React, { useEffect, useState } from 'react';
import { Share2, Copy, Check, Download, MessageCircle, Calendar, MapPin, X } from 'lucide-react';
import {
    buildWhatsAppShareUrl,
    generateEventStoryPoster,
    generateQrDataUrl,
    getEventShareUrls,
    shareWithNativeOrCopy,
    triggerBlobDownload
} from '../utils/shareHelpers';

export default function EventShareModal({ isOpen, onClose, event }) {
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [copied, setCopied] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [sharing, setSharing] = useState(false);

    const { directUrl, richShareUrl } = getEventShareUrls(event);

    useEffect(() => {
        if (!isOpen || !directUrl) return;
        let cancelled = false;
        generateQrDataUrl(directUrl, 240)
            .then((url) => {
                if (!cancelled) setQrDataUrl(url);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [isOpen, directUrl]);

    if (!isOpen || !event) return null;

    const dateText = event.startDate
        ? new Date(event.startDate).toLocaleString(undefined, {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
          })
        : 'Upcoming';
    const locationText = event.locationType === 'online'
        ? 'Online'
        : (event.venueOrLink || 'Physical Venue');
    const feeText = event.isPaid ? `LKR ${Number(event.fee || 0).toLocaleString()}` : 'Free';

    const whatsappText = [
        `*${event.title}*`,
        `Date: ${dateText}`,
        `Location: ${locationText}`,
        `Fee: ${feeText}`,
        `Register / Details: ${richShareUrl}`
    ].join('\n');

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(richShareUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2500);
        } catch {
            window.prompt('Copy event share link:', richShareUrl);
        }
    };

    const handleDownloadPoster = async () => {
        try {
            setDownloading(true);
            const result = await generateEventStoryPoster({
                event,
                qrDataUrl,
                shareUrl: richShareUrl
            });
            triggerBlobDownload(result.dataUrl, result.filename);
        } finally {
            setDownloading(false);
        }
    };

    const handleNativeShare = async () => {
        try {
            setSharing(true);
            const poster = await generateEventStoryPoster({
                event,
                qrDataUrl,
                shareUrl: richShareUrl
            });
            const outcome = await shareWithNativeOrCopy({
                title: event.title,
                text: whatsappText,
                url: richShareUrl,
                blob: poster.blob,
                filename: poster.filename
            });
            if (outcome === 'copied') {
                setCopied(true);
                setTimeout(() => setCopied(false), 2500);
            }
        } finally {
            setSharing(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-5">
                <div className="flex items-start justify-between gap-4 border-b pb-3">
                    <div>
                        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                            <Share2 className="w-5 h-5 text-primary-600" />
                            Share Event
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Share to WhatsApp, post a 9:16 WhatsApp Status poster, or copy the preview link.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-600 p-1"
                        aria-label="Close share dialog"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 flex items-center gap-4">
                    {qrDataUrl && (
                        <div className="bg-white p-1.5 rounded-lg border shrink-0">
                            <img src={qrDataUrl} alt="Event QR" className="w-20 h-20" />
                        </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                        <p className="font-bold text-gray-900 text-sm line-clamp-2">{event.title}</p>
                        <p className="text-xs text-gray-600 flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-primary-600 shrink-0" />
                            {dateText}
                        </p>
                        <p className="text-xs text-gray-600 flex items-center gap-1 truncate">
                            <MapPin className="w-3.5 h-3.5 text-primary-600 shrink-0" />
                            {locationText} &bull; {feeText}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <a
                        href={buildWhatsAppShareUrl(whatsappText)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn bg-emerald-600 hover:bg-emerald-700 text-white justify-center"
                    >
                        <MessageCircle className="w-4 h-4 mr-2" />
                        Share on WhatsApp
                    </a>
                    <button
                        type="button"
                        onClick={handleDownloadPoster}
                        disabled={downloading}
                        className="btn btn-primary justify-center"
                    >
                        <Download className="w-4 h-4 mr-2" />
                        {downloading ? 'Creating Poster...' : 'WhatsApp Status Poster'}
                    </button>
                    <button
                        type="button"
                        onClick={handleCopy}
                        className="btn btn-outline justify-center"
                    >
                        {copied ? <Check className="w-4 h-4 mr-2 text-emerald-600" /> : <Copy className="w-4 h-4 mr-2" />}
                        {copied ? 'Link Copied!' : 'Copy Share Link'}
                    </button>
                    <button
                        type="button"
                        onClick={handleNativeShare}
                        disabled={sharing}
                        className="btn btn-outline justify-center"
                    >
                        <Share2 className="w-4 h-4 mr-2" />
                        {sharing ? 'Preparing...' : 'More Share Options'}
                    </button>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Rich Preview Share URL (for WhatsApp &amp; Social Media)
                    </label>
                    <input
                        type="text"
                        readOnly
                        value={richShareUrl}
                        onClick={(e) => e.target.select()}
                        className="input w-full text-xs font-mono bg-gray-50"
                    />
                </div>
            </div>
        </div>
    );
}
