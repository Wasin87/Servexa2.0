import React, { useState } from 'react';
import { AlertTriangle, X, ShieldAlert, Image as ImageIcon, Trash2 } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { useApp } from '../../contexts/AppContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Booking, UserRole } from '../../types';
import { ImageUploader } from './ImageUploader';

interface ReportModalProps {
  booking: Booking;
  isOpen: boolean;
  onClose: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({ booking, isOpen, onClose }) => {
  const { isBangla } = useLanguage();
  const { submitReport } = useApp();
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [reason, setReason] = useState<string>('Billing / Overcharging Disagreement');
  const [description, setDescription] = useState<string>('');
  const [evidenceUrls, setEvidenceUrls] = useState<string[]>([]);
  const [draftPhoto, setDraftPhoto] = useState<string>('');

  if (!isOpen) return null;

  const isReporterTech =
    currentUser?.role === 'TECHNICIAN' ||
    (currentUser?.id && currentUser.id === booking.technicianId);

  const reporterRole: UserRole = currentUser?.role || 'CUSTOMER';
  const targetRole: UserRole = isReporterTech ? 'CUSTOMER' : 'TECHNICIAN';
  const targetId = isReporterTech ? booking.customerId : booking.technicianId;
  const targetName = isReporterTech ? booking.customerName : booking.technicianName;

  const reasonOptions = isReporterTech
    ? [
        {
          value: 'Billing / Payment Disagreement',
          labelBn: 'বিল পরিশোধ বা পেমেন্ট সংক্রান্ত বিরোধ',
          labelEn: 'Billing / Payment Disagreement',
        },
        {
          value: 'Additional Work / Parts Dispute',
          labelBn: 'অতিরিক্ত কাজ বা মালামালের খরচ নিয়ে মতবিরোধ',
          labelEn: 'Additional Work / Parts Dispute',
        },
        {
          value: 'Customer Unavailable / No Access',
          labelBn: 'গ্রাহক অনুপস্থিত বা কাজের সুযোগ দেননি',
          labelEn: 'Customer Unavailable / No Access',
        },
        {
          value: 'Scope of Work Disagreement',
          labelBn: 'কাজের পরিধি নিয়ে অসঙ্গতি',
          labelEn: 'Scope of Work Disagreement',
        },
        {
          value: 'Misconduct / Safety Issue',
          labelBn: 'অসদাচরণ বা নিরাপত্তা সমস্যা',
          labelEn: 'Misconduct / Safety Issue',
        },
      ]
    : [
        {
          value: 'Billing / Overcharging Disagreement',
          labelBn: 'অতিরিক্ত বিল বা মূল্য সংক্রান্ত বিরোধ',
          labelEn: 'Billing / Overcharging Disagreement',
        },
        {
          value: 'Poor Service Quality',
          labelBn: 'কাজের মান সন্তোষজনক নয়',
          labelEn: 'Poor Service Quality',
        },
        {
          value: 'Incomplete Work',
          labelBn: 'কাজ অসম্পূর্ণ রাখা হয়েছে',
          labelEn: 'Incomplete Work',
        },
        {
          value: 'No-show / Extreme Delay',
          labelBn: 'মিস্ত্রি আসেননি বা চরম বিলম্ব',
          labelEn: 'No-show / Extreme Delay',
        },
        {
          value: 'Damaged Property / Parts',
          labelBn: 'যন্ত্রপাতি বা মালামালের ক্ষতিসাধন',
          labelEn: 'Damaged Property / Parts',
        },
        {
          value: 'Inappropriate Behavior',
          labelBn: 'অপেশাদার বা অসদাচরণ',
          labelEn: 'Inappropriate Behavior',
        },
      ];

  const activeReasonValue = reasonOptions.some((o) => o.value === reason)
    ? reason
    : reasonOptions[0].value;

  const handleAttachPhoto = (url: string) => {
    if (!url) return;
    setEvidenceUrls((prev) => {
      if (prev.includes(url) || prev.length >= 2) return prev;
      return [...prev, url];
    });
    setDraftPhoto('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const cleanDescription =
      description.trim() ||
      (isBangla ? 'বুকিং সংক্রান্ত বিরোধ/ডিসপুট দায়ের করা হয়েছে।' : 'Dispute opened regarding service or billing.');

    submitReport({
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      reporterId: currentUser.id,
      reporterName: currentUser.name,
      reporterRole,
      targetId,
      targetName,
      targetRole,
      reason: activeReasonValue,
      description: cleanDescription,
      evidenceUrls,
      previousBookingStatus: booking.status,
    });

    showToast(
      isBangla
        ? `বুকিং #${booking.bookingNumber} এর ডিসপুট নথিভুক্ত হয়েছে এবং স্ট্যাটাস হিস্ট্রিতে সংরক্ষিত হয়েছে।`
        : `Dispute filed for #${booking.bookingNumber} and logged to the immutable status history.`,
      'info'
    );
    setDescription('');
    setEvidenceUrls([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[10050] flex items-center justify-center p-3 sm:p-4 bg-black/65 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-zinc-200 dark:border-zinc-800">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-stone-50 dark:bg-zinc-950">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-orange-600 text-white">
              <ShieldAlert className="w-4 h-4 shrink-0" />
            </div>
            <div>
              <h3 className="font-black text-sm sm:text-base text-zinc-900 dark:text-zinc-100">
                {isBangla ? 'বিরোধ / ডিসপুট দায়ের করুন' : 'Open Booking Dispute'}
              </h3>
              <p className="text-[11px] font-mono font-bold text-orange-600 dark:text-orange-400">
                #{booking.bookingNumber} · {isBangla ? booking.serviceNameBn : booking.serviceNameEn}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
            className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs sm:text-sm">
          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {isBangla ? 'ডিসপুটের ধরন / কারণ' : 'Dispute Category / Reason'}
            </label>
            <select
              value={activeReasonValue}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            >
              {reasonOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {isBangla ? opt.labelBn : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1.5">
              {isBangla ? 'বিস্তারিত বিবরণ ও প্রমাণ নোট' : 'Dispute Details & Evidence Notes'}
            </label>
            <textarea
              rows={4}
              required
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                isBangla
                  ? 'বিল, কাজ বা ব্যবহার সংক্রান্ত সমস্যাটি বিস্তারিত লিখুন (যেমন: নির্ধারিত মূল্যের চেয়ে অতিরিক্ত চার্জ দাবি)...'
                  : 'Explain the billing or service disagreement clearly with amounts, items, or details...'
              }
              className="w-full px-3 py-2.5 text-xs sm:text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
            />
          </div>

          {/* Evidence Photo Attachment */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-orange-600" />
                <span>{isBangla ? 'প্রমাণের ছবি সংযুক্ত করুন (ঐচ্ছিক, সর্বোচ্চ ২টি)' : 'Attach Evidence Photos (Optional, max 2)'}</span>
              </label>
              <span className="text-[11px] font-mono text-zinc-400">{evidenceUrls.length}/2</span>
            </div>

            {evidenceUrls.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {evidenceUrls.map((url, idx) => (
                  <div key={idx} className="relative group w-20 h-20 rounded-xl overflow-hidden border border-orange-500/40">
                    <img src={url} alt={`Evidence ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setEvidenceUrls((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 p-1 rounded-lg bg-zinc-950/80 text-white hover:bg-rose-600 cursor-pointer"
                      aria-label={isBangla ? 'ছবি সরান' : 'Remove photo'}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {evidenceUrls.length < 2 && (
              <ImageUploader
                currentImage={draftPhoto}
                onImageChange={handleAttachPhoto}
                shape="banner"
                compact
              />
            )}
          </div>

          <div className="p-3 bg-orange-50/80 dark:bg-zinc-800/80 border border-orange-200 dark:border-zinc-700 rounded-xl text-[11px] text-zinc-700 dark:text-zinc-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
            <span>
              {isBangla
                ? 'এই ডিসপুটটি বুকিং স্ট্যাটাসকে DISPUTED করবে এবং অপরিবর্তনীয় অডিট টাইমলাইনে স্থায়ীভাবে সংরক্ষিত হবে।'
                : 'Submitting transitions this booking to DISPUTED and permanently records the reason and evidence in the immutable status history.'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {isBangla ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-black rounded-xl bg-zinc-900 hover:bg-orange-600 dark:bg-orange-600 dark:hover:bg-orange-500 text-white shadow-sm transition-colors cursor-pointer"
            >
              {isBangla ? 'ডিসপুট জমা দিন' : 'Submit Dispute'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
