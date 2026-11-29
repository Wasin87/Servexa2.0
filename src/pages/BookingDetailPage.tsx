import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  MapPin,
  ShieldCheck,
  CheckCircle2,
  FileText,
  MessageSquare,
  RotateCcw,
  Star,
  XCircle,
  Truck,
  ArrowLeft,
  CreditCard,
  Banknote,
  Receipt,
  Check,
  X,
  Lock,
  Edit3,
  ShieldAlert,
  History,
  Image as ImageIcon
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { InvoiceModal } from '../components/common/InvoiceModal';
import { ReviewModal } from '../components/common/ReviewModal';
import { ReportModal } from '../components/common/ReportModal';
import { ChatModal } from '../components/common/ChatModal';
import { DemoPaymentGatewayModal } from '../components/common/DemoPaymentGatewayModal';
import { TechnicianRouteMap } from '../components/map/TechnicianRouteMap';
import { BookingStatus, StatusHistoryItem, Technician } from '../types';
import {
  fetchBookingFinanceDetails,
  fetchServerBookingStatusHistory,
  respondToExtraCharge,
  fetchPaymentProviders,
} from '../services/financeApi';
import {
  subscribeToFinanceTransactions,
  subscribeToCashCollections,
  subscribeToExtraCharges,
  respondExtraChargeInFirestore,
} from '../services/firestoreFinanceService';
import {
  saveNotificationToFirestore,
  subscribeToBookingStatusHistory,
  updateBookingInFirestore,
} from '../services/firestoreService';
import type {
  AdditionalChargeRequest,
  BookingPriceSnapshot,
  CashCollectionRecord,
  PaymentMethodCode,
  PaymentTransaction,
} from '../types/finance';

export const BookingDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { bookings, technicians, warranties, reviews, updateBookingStatus, submitWarrantyClaim, getUnreadChatCount } = useApp();
  const { t, isBangla } = useLanguage();
  const { currentUser, authTokenReady } = useAuth();
  const { showToast } = useToast();

  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [warrantyDescription, setWarrantyDescription] = useState('');
  const [warrantyFormOpen, setWarrantyFormOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [warrantySuccessMessage, setWarrantySuccessMessage] = useState(false);

  // Server finance snapshot & payment state
  const [snapshot, setSnapshot] = useState<BookingPriceSnapshot | null>(null);
  const [extraCharges, setExtraCharges] = useState<AdditionalChargeRequest[]>([]);
  const [paymentTransactions, setPaymentTransactions] = useState<PaymentTransaction[]>([]);
  const [cashCollection, setCashCollection] = useState<CashCollectionRecord | null>(null);
  const [activeMethods, setActiveMethods] = useState<Record<PaymentMethodCode, boolean>>({
    bkash: true,
    nagad: true,
    rocket: true,
    card: true,
    cash: true,
  });
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaymentMethodCode>('bkash');
  const [financeActionMsg, setFinanceActionMsg] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);
  const [processingChargeId, setProcessingChargeId] = useState<string | null>(null);
  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [fsPaymentTxs, setFsPaymentTxs] = useState<PaymentTransaction[]>([]);
  const [fsCashCollection, setFsCashCollection] = useState<CashCollectionRecord | null>(null);
  const [fsExtraCharges, setFsExtraCharges] = useState<AdditionalChargeRequest[]>([]);
  const [fsStatusHistory, setFsStatusHistory] = useState<StatusHistoryItem[]>([]);
  const [serverStatusHistory, setServerStatusHistory] = useState<StatusHistoryItem[]>([]);
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const booking = bookings.find((b) => b.id === id);
  const bookingWarranty = booking ? warranties.find(w => w.bookingId === booking.id) : undefined;
  const bookingReview = booking ? reviews.find(r => r.bookingId === booking.id) : undefined;

  const loadFinanceData = useCallback(async () => {
    if (!booking?.id) return;
    try {
      const provRes = await fetchPaymentProviders().catch(() => null);
      if (provRes?.activeMethods) {
        setActiveMethods(provRes.activeMethods);
      }
      if (authTokenReady) {
        const [res, histRes] = await Promise.all([
          fetchBookingFinanceDetails(booking.id),
          fetchServerBookingStatusHistory(booking.id).catch(() => ({ history: [] })),
        ]);
        setSnapshot(res.snapshot);
        setExtraCharges(res.extraCharges || []);
        setPaymentTransactions(res.paymentTransactions || []);
        setCashCollection(res.cashCollection || null);
        if (Array.isArray(histRes?.history) && histRes.history.length > 0) {
          setServerStatusHistory(histRes.history);
        }
      }
    } catch {
      // Seed / local bookings without server snapshots still render seamlessly
    }
  }, [booking?.id, authTokenReady]);

  useEffect(() => {
    loadFinanceData();
  }, [loadFinanceData]);

  useEffect(() => {
    if (!booking?.id) return;
    const unsubTx = subscribeToFinanceTransactions((list) => {
      setFsPaymentTxs(list);
    }, booking.id);
    const unsubCash = subscribeToCashCollections((list) => {
      const match = list.find((c) => c.bookingId === booking.id) || null;
      setFsCashCollection(match);
    });
    const unsubExtra = subscribeToExtraCharges((list) => {
      setFsExtraCharges(list);
    }, booking.id);
    const unsubHistory = subscribeToBookingStatusHistory(booking.id, (list) => {
      setFsStatusHistory(list);
    });
    return () => {
      unsubTx();
      unsubCash();
      unsubExtra();
      unsubHistory();
    };
  }, [booking?.id]);

  useEffect(() => {
    if (booking?.paymentMethod && booking.paymentMethod !== 'cash') {
      setSelectedPayMethod(booking.paymentMethod as PaymentMethodCode);
    }
  }, [booking?.paymentMethod]);

  if (!booking) {
    return (
      <div className="py-20 text-center text-zinc-500">
        <p className="text-lg font-bold">
          {isBangla ? 'বুকিং তথ্য খুঁজে পাওয়া যায়নি।' : 'Booking details not found.'}
        </p>
        <Link to="/customer/bookings" className="mt-4 inline-block text-orange-600 underline text-sm">
          {isBangla ? 'আপনার বুকিং তালিকায় ফিরে যান' : 'Return to your bookings'}
        </Link>
      </div>
    );
  }

  const formatExtraChargeType = (ct: string) => {
    if (ct === 'EXTRA_WORK') return isBangla ? 'অতিরিক্ত কাজ' : 'Extra Work';
    if (ct === 'PARTS_MATERIAL') return isBangla ? 'পার্টস / মালামাল' : 'Parts / Material';
    if (ct === 'EMERGENCY') return isBangla ? 'জরুরি চার্জ' : 'Emergency Fee';
    return ct.replace(/_/g, ' ');
  };

  const formatExtraChargeStatus = (st: string) => {
    if (st === 'APPROVED') return isBangla ? 'অনুমোদিত' : 'Approved';
    if (st === 'REJECTED') return isBangla ? 'প্রত্যাখ্যাত' : 'Rejected';
    if (st === 'PENDING_CUSTOMER') return isBangla ? 'গ্রাহক অনুমোদনের অপেক্ষায়' : 'Pending Customer';
    return st;
  };

  const formatTxStatus = (st: string) => {
    if (st === 'PAID' || st === 'VERIFIED') return isBangla ? 'অ্যাডমিন গৃহীত (Paid)' : 'Verified & Accepted';
    if (st === 'PENDING_ADMIN_APPROVAL') return isBangla ? 'অ্যাডমিন এসক্রোতে জমা (অপেক্ষমাণ)' : 'In Admin Escrow (Pending)';
    if (st === 'REJECTED') return isBangla ? 'প্রত্যাখ্যাত (Rejected)' : 'Rejected';
    if (st === 'PENDING') return isBangla ? 'অপেক্ষমাণ' : 'Pending';
    if (st === 'FAILED') return isBangla ? 'ব্যর্থ' : 'Failed';
    if (st === 'INITIATED') return isBangla ? 'শুরু হয়েছে' : 'Initiated';
    if (st === 'REFUNDED') return isBangla ? 'রিফান্ড' : 'Refunded';
    return st;
  };

  const formatCashStatus = (st: string) => {
    if (st === 'COLLECTED') return isBangla ? 'সংগৃহীত' : 'Collected';
    if (st === 'DEPOSIT_SUBMITTED') return isBangla ? 'ডিপোজিট জমা' : 'Deposit Submitted';
    if (st === 'SETTLED') return isBangla ? 'সমন্বিত' : 'Settled';
    if (st === 'OVERDUE') return isBangla ? 'মেয়াদ উত্তীর্ণ' : 'Overdue';
    return st;
  };

  const formatWarrantyStatus = (st: string) => {
    if (st === 'REQUESTED') return isBangla ? 'অনুমোদনের অপেক্ষায়' : 'Pending Approval';
    if (st === 'APPROVED') return isBangla ? 'অনুমোদিত' : 'Approved';
    if (st === 'ACCEPTED') return isBangla ? 'গৃহীত' : 'Accepted';
    if (st === 'ON_THE_WAY') return isBangla ? 'রওনা হয়েছেন' : 'On The Way';
    if (st === 'RESOLVED') return isBangla ? 'সমাধান সম্পন্ন' : 'Resolved';
    if (st === 'REJECTED') return isBangla ? 'প্রত্যাখ্যাত' : 'Rejected';
    return st;
  };

  const timelineSteps: { status: BookingStatus; labelBn: string; labelEn: string }[] = [
    { status: 'REQUESTED', labelBn: 'বুকিং আবেদন', labelEn: 'Requested' },
    { status: 'ACCEPTED', labelBn: 'মিস্ত্রি গ্রহণ করেছেন', labelEn: 'Accepted' },
    { status: 'ON_THE_WAY', labelBn: 'রওনা হয়েছেন', labelEn: 'On The Way' },
    { status: 'ARRIVED', labelBn: 'ঠিকানায় পৌঁছেছেন', labelEn: 'Arrived' },
    { status: 'IN_PROGRESS', labelBn: 'কাজ চলমান', labelEn: 'In Progress' },
    { status: 'COMPLETED', labelBn: 'সম্পন্ন', labelEn: 'Completed' },
  ];

  const currentStepIndex = timelineSteps.findIndex(s => s.status === booking.status);

  const handleRespondExtraCharge = async (chargeId: string, decision: 'APPROVE' | 'REJECT') => {
    setProcessingChargeId(chargeId);
    setFinanceActionMsg(null);
    try {
      await respondExtraChargeInFirestore(
        chargeId,
        decision,
        currentUser?.name || booking.customerName
      );
      const res = authTokenReady
        ? await respondToExtraCharge(booking.id, chargeId, decision).catch(() => null)
        : null;
      if (res?.snapshot) setSnapshot(res.snapshot);
      if (decision === 'APPROVE') {
        const targetCharge = [...fsExtraCharges, ...extraCharges].find((c) => c.id === chargeId);
        const nextTotal =
          res?.snapshot?.finalAgreedAmount ??
          ((booking.finalTotal || booking.estimatedTotalMax || 0) + (targetCharge?.amount || 0));
        void updateBookingInFirestore(booking.id, { finalTotal: nextTotal });
      }
      await loadFinanceData();

      if (booking.technicianId) {
        void saveNotificationToFirestore({
          id: `notif-xchg-resp-${Date.now()}`,
          userId: booking.technicianId,
          role: 'TECHNICIAN',
          titleEn:
            decision === 'APPROVE'
              ? `Extra Charge Approved (#${booking.bookingNumber})`
              : `Extra Charge Rejected (#${booking.bookingNumber})`,
          titleBn:
            decision === 'APPROVE'
              ? `✅ গ্রাহক অতিরিক্ত চার্জ অনুমোদন করেছেন (#${booking.bookingNumber})`
              : `⚠️ গ্রাহক অতিরিক্ত চার্জ প্রত্যাখ্যান করেছেন (#${booking.bookingNumber})`,
          messageEn: `${booking.customerName} ${decision === 'APPROVE' ? 'approved' : 'rejected'} your extra work/material charge request.`,
          messageBn: `${booking.customerName} #${booking.bookingNumber} কাজের অতিরিক্ত চার্জ আবেদন ${
            decision === 'APPROVE' ? 'অনুমোদন করেছেন' : 'প্রত্যাখ্যান করেছেন'
          }।`,
          type: 'payment',
          link: '/technician/dashboard',
          isRead: false,
          createdAt: new Date().toISOString(),
        });
      }

      setFinanceActionMsg({
        type: 'success',
        text:
          decision === 'APPROVE'
            ? isBangla
              ? 'অতিরিক্ত চার্জ অনুমোদিত হয়েছে এবং মূল্যের স্ন্যাপশট আপডেট হয়েছে।'
              : 'Extra charge approved and price snapshot updated.'
            : isBangla
              ? 'অতিরিক্ত চার্জের আবেদন প্রত্যাখ্যান করা হয়েছে।'
              : 'Extra charge request rejected.',
      });
    } catch (err: any) {
      setFinanceActionMsg({
        type: 'error',
        text: err?.message || (isBangla ? 'অতিরিক্ত চার্জ আপডেট করতে ব্যর্থ হয়েছে।' : 'Failed to update extra charge.'),
      });
    } finally {
      setProcessingChargeId(null);
    }
  };

  const mergedExtraCharges = [
    ...fsExtraCharges,
    ...extraCharges.filter((ec) => !fsExtraCharges.some((fc) => fc.id === ec.id)),
  ];

  const mergedPaymentTransactions = [
    ...fsPaymentTxs,
    ...paymentTransactions.filter((pt) => !fsPaymentTxs.some((ft) => ft.id === pt.id)),
  ];
  const activeCashCollection = fsCashCollection || cashCollection;
  const hasPendingEscrowTx = mergedPaymentTransactions.some(
    (tx) => tx.status === 'PENDING_ADMIN_APPROVAL'
  );
  const payableAmount = snapshot?.finalAgreedAmount ?? booking.finalTotal ?? booking.estimatedTotalMax;

  const mergedStatusHistory = React.useMemo(() => {
    const raw = [
      ...(Array.isArray(booking.statusHistory) ? booking.statusHistory : []),
      ...serverStatusHistory,
      ...fsStatusHistory,
    ];
    const byKey = new Map<string, StatusHistoryItem>();
    for (const item of raw) {
      if (!item) continue;
      const toSt = item.toStatus || item.status;
      const key = item.id || `${toSt}::${(item.timestamp || '').slice(0, 19)}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, item);
      } else {
        byKey.set(key, {
          ...existing,
          ...item,
          fromStatus: item.fromStatus !== undefined ? item.fromStatus : existing.fromStatus,
          actorRole: item.actorRole || existing.actorRole,
          actorId: item.actorId || existing.actorId,
          actorName: item.actorName || existing.actorName,
          reason: item.reason || existing.reason,
          evidenceNotes: item.evidenceNotes || existing.evidenceNotes,
          evidenceUrls:
            item.evidenceUrls && item.evidenceUrls.length > 0
              ? item.evidenceUrls
              : existing.evidenceUrls,
        });
      }
    }
    return Array.from(byKey.values()).sort(
      (a, b) => new Date(a.timestamp || 0).getTime() - new Date(b.timestamp || 0).getTime()
    );
  }, [booking.statusHistory, serverStatusHistory, fsStatusHistory]);

  const handleCancelBooking = () => {
    if (booking.status === 'COMPLETED') {
      showToast(
        isBangla ? 'সম্পন্ন হওয়া বুকিং বাতিল করা যায় না।' : 'Completed bookings cannot be cancelled.',
        'error'
      );
      return;
    }
    const cleanReason =
      cancelReason.trim() ||
      (isBangla
        ? 'এখন বাসায় থাকা সম্ভব হচ্ছে না / অন্য জরুরি কাজ পড়েছে'
        : 'Not at home right now / urgent work came up');
    updateBookingStatus(
      booking.id,
      'CANCELLED',
      `Cancelled by customer — ${cleanReason}`,
      `গ্রাহক বুকিং বাতিল করেছেন — ${cleanReason}`,
      {
        cancelledBy: 'CUSTOMER',
        cancellationReason: cleanReason,
        actorId: currentUser?.id || booking.customerId,
        actorRole: currentUser?.role || 'CUSTOMER',
        actorName: currentUser?.name || booking.customerName,
      }
    );
    setConfirmCancelOpen(false);
    setCancelReason('');
    showToast(
      isBangla
        ? `বুকিং #${booking.bookingNumber} সফলভাবে বাতিল করা হয়েছে এবং টেকনিশিয়ানকে জানানো হয়েছে।`
        : `Booking #${booking.bookingNumber} cancelled and technician notified.`,
      'info'
    );
  };

  const handleWarrantySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!booking || !warrantyDescription.trim()) return;
    submitWarrantyClaim({
      bookingId: booking.id,
      bookingNumber: booking.bookingNumber,
      customerId: currentUser?.id || booking.customerId || '',
      customerName: currentUser?.name || booking.customerName,
      customerPhone: currentUser?.phone || booking.customerPhone,
      customerArea: booking.customerArea,
      customerAddress: booking.customerAddress,
      customerLat: booking.customerLat,
      customerLng: booking.customerLng,
      technicianId: booking.technicianId,
      technicianName: booking.technicianName,
      technicianPhone: booking.technicianPhone,
      serviceName: isBangla ? booking.serviceNameBn : booking.serviceNameEn,
      issueDescription: warrantyDescription.trim()
    });
    setWarrantyDescription('');
    setWarrantyFormOpen(false);
    setWarrantySuccessMessage(true);
    setTimeout(() => setWarrantySuccessMessage(false), 5000);
  };

  return (
    <div className="py-8 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
      {/* Top Bar Navigation & Status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.actions.back}</span>
          </button>
          {(currentUser?.role === 'CUSTOMER' || currentUser?.id === booking.customerId) && (
            <>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <Link
                to="/customer/bookings"
                className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
              >
                {isBangla ? 'আমার বুকিং তালিকা' : 'My Bookings'}
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <StatusBadge status={booking.status} type="booking" className="text-sm font-bold" />
          <span className="text-zinc-300 dark:text-zinc-700">|</span>
          <span className="font-mono text-xs font-bold text-orange-600 dark:text-orange-400">
            {booking.bookingNumber}
          </span>
        </div>
      </div>

      {booking.status === 'CANCELLED' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5 text-rose-800 dark:text-rose-200">
            <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-black text-sm">
                {isBangla ? 'এই বুকিংটি বাতিল করা হয়েছে' : 'This booking has been cancelled'}
              </div>
              {booking.cancelledBy && (
                <p className="text-[11px] font-bold uppercase tracking-wide text-rose-600 dark:text-rose-400">
                  {isBangla ? 'বাতিলকারী:' : 'Cancelled By:'} {booking.cancelledBy}
                </p>
              )}
              {booking.cancellationReason && (
                <p className="text-rose-700 dark:text-rose-300">
                  <strong>{isBangla ? 'কারণ:' : 'Reason:'}</strong> {booking.cancellationReason}
                </p>
              )}
            </div>
          </div>
          <Link
            to={`/book?techId=${booking.technicianId}&categoryId=${booking.categoryId}`}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isBangla ? 'পুনরায় বুক করুন' : 'Book Again'}</span>
          </Link>
        </div>
      )}

      {booking.status === 'DISPUTED' && (
        <div className="p-4 sm:p-5 rounded-2xl bg-zinc-950 text-white border-2 border-orange-500 shadow-lg flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-orange-600 text-white shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-black text-sm text-white">
                    {isBangla ? 'বুকিংয়ে ডিসপুট চলমান (DISPUTED)' : 'Active Booking Dispute'}
                  </span>
                  {booking.disputedBy && (
                    <span className="px-2 py-0.5 rounded-md bg-orange-600/20 border border-orange-500/40 text-orange-300 text-[10px] font-black uppercase">
                      {booking.disputedBy}
                    </span>
                  )}
                </div>
                {booking.disputeReason && (
                  <p className="text-orange-300 font-bold">
                    {isBangla ? 'কারণ:' : 'Reason:'} {booking.disputeReason}
                  </p>
                )}
                {booking.disputeNotes && (
                  <p className="text-zinc-300 leading-relaxed">{booking.disputeNotes}</p>
                )}
              </div>
            </div>
            {booking.disputedAt && (
              <span className="text-[11px] font-mono text-zinc-400">
                {new Date(booking.disputedAt).toLocaleString()}
              </span>
            )}
          </div>
          {booking.disputeEvidenceUrls && booking.disputeEvidenceUrls.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
              <span className="text-[11px] text-zinc-400 font-semibold">
                {isBangla ? 'সংযুক্ত প্রমাণ:' : 'Submitted Evidence:'}
              </span>
              {booking.disputeEvidenceUrls.map((url, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setPreviewImageUrl(url)}
                  className="w-12 h-12 rounded-lg overflow-hidden border border-orange-500/50 hover:scale-105 transition-transform cursor-pointer"
                >
                  <img src={url} alt={`Dispute evidence ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Live Technician Tracking & Route Map for Active Bookings */}
      {['REQUESTED', 'ACCEPTED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(booking.status) && (() => {
        const matchedTech: Technician =
          technicians.find((tech) => tech.id === booking.technicianId) || {
            id: booking.technicianId,
            userId: booking.technicianId,
            name: booking.technicianName,
            phone: booking.technicianPhone,
            avatar: booking.technicianAvatar,
            city: booking.customerCity || 'Dhaka',
            district: booking.customerDistrict || booking.customerCity || 'Dhaka',
            primaryArea: booking.customerArea || 'Mirpur',
            serviceAreas: [booking.customerArea || 'Dhaka'],
            skills: [booking.categoryId],
            experienceYears: 4,
            workingHours: '08:00 AM - 10:00 PM',
            visitingFee: booking.estimatedVisitingFee,
            startingPrice: booking.estimatedTotalMin,
            warrantyPeriodDays: booking.warrantyDays || 7,
            availability: 'busy',
            healthScore: {
              responseRate: 96,
              onTimeRate: 95,
              repeatRate: 85,
              completedJobs: 40,
              reviewScore: 4.8,
            },
            rating: 4.8,
            reviewCount: 24,
            completedJobs: 40,
            responseRate: 96,
            languages: ['bn', 'en'],
            phoneVerified: true,
            nidVerified: true,
            skillVerified: true,
            platformVerified: true,
            bioEn: '',
            bioBn: '',
            aboutEn: '',
            aboutBn: '',
            portfolio: [],
          };

        return (
          <div className="space-y-3">
            {booking.status === 'ON_THE_WAY' && (
              <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 text-white shadow-md flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-xs sm:text-sm">
                  <Truck className="w-4 h-4 sm:w-5 sm:h-5 animate-bounce shrink-0" />
                  <span>
                    {isBangla
                      ? `${booking.technicianName} আপনার ঠিকানার উদ্দেশ্যে রওনা হয়েছেন`
                      : `${booking.technicianName} is on the way to your address`}
                  </span>
                </div>
                <span className="text-[11px] bg-white/20 px-2.5 py-0.5 rounded-full font-bold">
                  {isBangla ? 'লাইভ রুট ও ETA সক্রিয়' : 'Live Route & ETA Active'}
                </span>
              </div>
            )}

            <TechnicianRouteMap
              booking={booking}
              technician={matchedTech}
              viewerRole="customer"
              compact
              height="300px"
            />
          </div>
        );
      })()}

      {/* Visual Status Timeline */}
      <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs">
        <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-500 mb-6">
          {isBangla ? 'কাজের বর্তমান অগ্রগতি' : 'Live Status Timeline'}
        </h3>

        <div className="relative">
          <div className="hidden sm:block absolute top-1/2 left-0 right-0 h-0.5 bg-zinc-200 dark:bg-zinc-800 -translate-y-1/2 z-0" />
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-4 relative z-10">
            {timelineSteps.map((step, idx) => {
              const isPast = currentStepIndex >= idx;
              const isCurrent = currentStepIndex === idx;

              return (
                <div key={step.status} className="flex flex-col items-center text-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                      isCurrent
                        ? 'bg-orange-600 text-white ring-4 ring-orange-100 dark:ring-orange-950/60'
                        : isPast
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-500'
                    }`}
                  >
                    {isPast && !isCurrent ? '✓' : idx + 1}
                  </div>
                  <span
                    className={`text-[11px] mt-2 font-medium leading-tight ${
                      isCurrent
                        ? 'text-orange-600 dark:text-orange-400 font-bold'
                        : isPast
                        ? 'text-zinc-800 dark:text-zinc-200'
                        : 'text-zinc-400'
                    }`}
                  >
                    {isBangla ? step.labelBn : step.labelEn}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Grid: Technician Info & Booking Details */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Column: Details */}
        <div className="md:col-span-7 space-y-6">
          {/* Service Details Card */}
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-zinc-900 dark:text-zinc-100 pb-3 border-b border-zinc-100 dark:border-zinc-800">
              {isBangla ? booking.serviceNameBn : booking.serviceNameEn}
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-zinc-400 block mb-1">{isBangla ? 'সমস্যার বর্ণনা:' : 'Problem Description:'}</span>
                <p className="text-zinc-800 dark:text-zinc-200 bg-stone-50 dark:bg-zinc-800/60 p-3 rounded-xl leading-relaxed">
                  {booking.problemDescription}
                </p>
              </div>

              {booking.mediaUrls.filter((u) => Boolean(u && u.trim())).length > 0 && (
                <div>
                  <span className="text-zinc-400 block mb-1.5">{isBangla ? 'সংযুক্ত ছবি/ভিডিও:' : 'Attached Photos/Videos:'}</span>
                  <div className="flex gap-2">
                    {booking.mediaUrls.filter((u) => Boolean(u && u.trim())).map((url, i) => (
                      <img
                        key={i}
                        src={url}
                        alt="Evidence"
                        className="w-16 h-16 rounded-xl object-cover border border-zinc-200 dark:border-zinc-700"
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <div>
                  <span className="text-zinc-400 block">{isBangla ? 'তারিখ:' : 'Date:'}</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">{booking.date}</span>
                </div>
                <div>
                  <span className="text-zinc-400 block">{isBangla ? 'সময় স্লট:' : 'Time Slot:'}</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">{booking.timeSlot}</span>
                </div>
              </div>

              <div className="pt-2">
                <span className="text-zinc-400 block">{isBangla ? 'ঠিকানা:' : 'Address:'}</span>
                <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {booking.customerAddress}, {booking.customerArea}, {booking.customerCity}
                </span>
              </div>
            </div>
          </div>

          {/* Extra Work / Material Approval Requests */}
          {mergedExtraCharges.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-orange-500" />
                  <span>{isBangla ? 'অতিরিক্ত কাজ ও মালামালের অনুমোদন' : 'Extra Work & Material Approval Requests'}</span>
                </h3>
                <span className="text-[11px] font-bold text-zinc-400">
                  {mergedExtraCharges.length}{isBangla ? 'টি' : ' items'}
                </span>
              </div>

              <div className="space-y-2.5">
                {mergedExtraCharges.map((chg) => (
                  <div
                    key={chg.id}
                    className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-stone-50/70 dark:bg-zinc-800/40 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-zinc-900 dark:text-zinc-100 mr-2">
                          {formatExtraChargeType(chg.chargeType)}
                        </span>
                        <span className="font-extrabold text-orange-600 dark:text-orange-400">
                          +৳{chg.amount}
                        </span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          chg.status === 'APPROVED'
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : chg.status === 'REJECTED'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                              : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {formatExtraChargeStatus(chg.status)}
                      </span>
                    </div>

                    <p className="text-zinc-700 dark:text-zinc-300">{chg.reason}</p>
                    {chg.receiptNote && (
                      <p className="text-[11px] text-zinc-500 font-mono">
                        {isBangla ? 'রসিদ / সরবরাহকারী:' : 'Receipt / Supplier:'} {chg.receiptNote}
                      </p>
                    )}

                    {chg.status === 'PENDING_CUSTOMER' && (currentUser?.role === 'CUSTOMER' || currentUser?.role === 'ADMIN') && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={processingChargeId === chg.id}
                          onClick={() => handleRespondExtraCharge(chg.id, 'APPROVE')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isBangla ? 'অনুমোদন করুন' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={processingChargeId === chg.id}
                          onClick={() => handleRespondExtraCharge(chg.id, 'REJECT')}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-bold text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isBangla ? 'বাতিল করুন' : 'Reject'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Immutable Chronological Status History Timeline */}
          <div className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs overflow-hidden">
            <div className="px-5 py-4 bg-zinc-950 text-white flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-orange-600 text-white">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-xs sm:text-sm tracking-tight text-white">
                    {isBangla ? 'অপরিবর্তনীয় স্ট্যাটাস হিস্ট্রি টাইমলাইন' : 'Immutable Status History Timeline'}
                  </h3>
                  <p className="text-[10px] text-zinc-400">
                    {isBangla
                      ? 'প্রতিটি ধাপের পরিবর্তন স্বয়ংক্রিয়ভাবে সংরক্ষিত (সম্পাদনা বা মুছে ফেলা অসম্ভব)'
                      : 'Chronological append-only audit trail of every lifecycle transition'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-orange-500/40 text-orange-400 text-[10px] font-black">
                  <Lock className="w-3 h-3" />
                  <span>{isBangla ? 'অপরিবর্তনীয়' : 'Immutable'}</span>
                </span>
                <span className="px-2 py-1 rounded-lg bg-zinc-800 text-zinc-300 font-mono text-[10px] font-bold">
                  {mergedStatusHistory.length}
                </span>
              </div>
            </div>

            <div className="p-5">
              {mergedStatusHistory.length === 0 ? (
                <p className="text-xs text-zinc-500 text-center py-4">
                  {isBangla ? 'কোনো স্ট্যাটাস লগ পাওয়া যায়নি।' : 'No status history recorded yet.'}
                </p>
              ) : (
                <div className="relative pl-6 space-y-4">
                  <div
                    className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-zinc-900 via-orange-500 to-zinc-300 dark:from-orange-500 dark:via-orange-600 dark:to-zinc-700"
                    aria-hidden="true"
                  />

                  {mergedStatusHistory.map((item, idx) => {
                    const toSt = item.toStatus || item.status;
                    const fromSt = item.fromStatus;
                    const roleLabel = item.actorRole || 'SYSTEM';
                    const isCancel = toSt === 'CANCELLED';
                    const isDispute = toSt === 'DISPUTED';
                    const isDone = toSt === 'COMPLETED';
                    const isInitial = idx === 0 && !fromSt;

                    const dotClasses = isCancel
                      ? 'bg-rose-600 text-white ring-rose-500/20'
                      : isDispute
                        ? 'bg-zinc-950 text-orange-400 border-2 border-orange-500 ring-orange-500/25'
                        : isDone
                          ? 'bg-emerald-600 text-white ring-emerald-500/20'
                          : isInitial
                            ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-950 ring-zinc-500/20'
                            : 'bg-orange-600 text-white ring-orange-500/20';

                    const roleBadgeClasses =
                      roleLabel === 'ADMIN'
                        ? 'bg-zinc-900 text-orange-400 border border-orange-500/40'
                        : roleLabel === 'TECHNICIAN'
                          ? 'bg-orange-600/15 text-orange-700 dark:text-orange-300 border border-orange-500/30'
                          : roleLabel === 'CUSTOMER'
                            ? 'bg-stone-200/80 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 border border-zinc-300 dark:border-zinc-700'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400';

                    const parsedDate = new Date(item.timestamp);
                    const formattedDate = Number.isNaN(parsedDate.getTime())
                      ? item.timestamp
                      : parsedDate.toLocaleDateString(isBangla ? 'bn-BD' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        });
                    const formattedTime = Number.isNaN(parsedDate.getTime())
                      ? ''
                      : parsedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                    return (
                      <div key={item.id || `${toSt}-${idx}`} className="relative">
                        <span
                          className={`absolute -left-6 top-3 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ring-4 shadow-xs ${dotClasses}`}
                        >
                          {idx + 1}
                        </span>

                        <div
                          className={`p-3.5 rounded-xl border text-xs space-y-2 transition-colors ${
                            isDispute
                              ? 'bg-orange-50/70 dark:bg-zinc-950 border-orange-400 dark:border-orange-600/70'
                              : isCancel
                                ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/50'
                                : 'bg-stone-50/90 dark:bg-zinc-800/40 border-zinc-200 dark:border-zinc-800'
                          }`}
                        >
                          {/* Transition Header & Timestamp */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                                {fromSt || 'INIT'}
                              </span>
                              <span className="text-orange-600 font-black">→</span>
                              <span
                                className={`font-mono text-[10px] font-black px-2 py-0.5 rounded ${
                                  isCancel
                                    ? 'bg-rose-600 text-white'
                                    : isDispute
                                      ? 'bg-zinc-950 text-orange-400 border border-orange-500/50'
                                      : isDone
                                        ? 'bg-emerald-600 text-white'
                                        : 'bg-orange-600 text-white'
                                }`}
                              >
                                {toSt}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                              <span>{formattedDate}</span>
                              {formattedTime && <span>· {formattedTime}</span>}
                            </div>
                          </div>

                          {/* Actor Info */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className={`px-2 py-0.5 rounded-md font-black text-[10px] tracking-wide ${roleBadgeClasses}`}>
                              {roleLabel}
                            </span>
                            {item.actorName && (
                              <span className="font-bold text-zinc-900 dark:text-zinc-100">
                                {item.actorName}
                              </span>
                            )}
                            {item.actorId && (
                              <span className="font-mono text-[10px] text-zinc-400 truncate max-w-[160px]">
                                ({item.actorId})
                              </span>
                            )}
                          </div>

                          {/* Note & Reason */}
                          <div className="space-y-1">
                            <p className="font-semibold text-zinc-800 dark:text-zinc-200 leading-snug">
                              {isBangla ? item.noteBn : item.noteEn}
                            </p>
                            {item.reason &&
                              item.reason !== item.noteEn &&
                              item.reason !== item.noteBn && (
                                <p className="text-[11px] text-zinc-600 dark:text-zinc-300 bg-white dark:bg-zinc-900 px-2.5 py-1.5 rounded-lg border border-zinc-200/80 dark:border-zinc-700/80">
                                  <strong className="text-orange-600 dark:text-orange-400">
                                    {isBangla ? 'কারণ:' : 'Reason:'}
                                  </strong>{' '}
                                  {item.reason}
                                </p>
                              )}
                            {item.evidenceNotes && (
                              <p className="text-[11px] italic text-zinc-600 dark:text-zinc-400">
                                "{item.evidenceNotes}"
                              </p>
                            )}
                          </div>

                          {/* Evidence Photos */}
                          {item.evidenceUrls && item.evidenceUrls.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-zinc-500">
                                <ImageIcon className="w-3 h-3 text-orange-600" />
                                {isBangla ? 'প্রমাণ:' : 'Evidence:'}
                              </span>
                              {item.evidenceUrls.map((url, imgIdx) => (
                                <button
                                  key={imgIdx}
                                  type="button"
                                  onClick={() => setPreviewImageUrl(url)}
                                  className="w-11 h-11 rounded-lg overflow-hidden border border-orange-500/40 hover:scale-105 transition-transform cursor-pointer"
                                >
                                  <img
                                    src={url}
                                    alt={`Evidence ${imgIdx + 1}`}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Technician Card, Invoices & Actions */}
        <div className="md:col-span-5 space-y-6">
          {/* Assigned Technician */}
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              {(() => {
                const liveAvatar = (
                  technicians.find((t) => t.id === booking.technicianId)?.avatar ||
                  booking.technicianAvatar ||
                  ''
                ).trim();
                return liveAvatar ? (
                  <img
                    src={liveAvatar}
                    alt={booking.technicianName}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-2xl object-cover border border-orange-500"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-orange-600 text-white font-bold flex items-center justify-center border border-orange-500">
                    {(booking.technicianName || 'T').slice(0, 2).toUpperCase()}
                  </div>
                );
              })()}
              <div>
                <h4 className="font-bold text-sm text-zinc-900 dark:text-zinc-100">
                  {booking.technicianName}
                </h4>
                <div className="text-xs text-zinc-500 font-mono mt-0.5">
                  {booking.technicianPhone}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{isBangla ? 'ভেরিফায়েড টেকনিশিয়ান' : 'Verified Technician'}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              {(() => {
                const unreadCount = getUnreadChatCount(booking.id, currentUser?.role === 'TECHNICIAN' ? 'TECHNICIAN' : 'CUSTOMER');
                return (
                  <button
                    type="button"
                    onClick={() => setChatModalOpen(true)}
                    className={`py-2 px-3 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      unreadCount > 0
                        ? 'bg-orange-600 text-white shadow-md shadow-orange-600/30 animate-pulse'
                        : 'bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 border border-orange-500/30 hover:bg-orange-100'
                    }`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{isBangla ? 'মেসেজ দিন' : 'Send Message'}</span>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-white text-orange-600 text-[10px] font-black">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                );
              })()}
              <a
                href={`tel:${booking.technicianPhone}`}
                className="py-2 px-3 text-xs font-semibold rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors text-center"
              >
                {isBangla ? 'সরাসরি কল' : 'Call Now'}
              </a>
            </div>
          </div>

          {/* Pricing, Immutable Snapshot & Payment Card */}
          <div className="bg-white dark:bg-zinc-900 p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-xs uppercase tracking-wider text-zinc-500">
                {isBangla ? 'খরচের হিসাব ও পেমেন্ট' : 'Pricing Breakdown & Payment'}
              </h3>
              {snapshot && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                  <Lock className="w-3 h-3" />
                  {isBangla ? `স্ন্যাপশট v${snapshot.ruleVersion}` : `Snapshot v${snapshot.ruleVersion}`}
                </span>
              )}
            </div>

            {snapshot ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-500">{isBangla ? 'মূল সার্ভিস চার্জ:' : 'Base Service Charge:'}</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">৳{snapshot.servicePrice}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">{isBangla ? 'ভিজিটিং ফি:' : 'Visiting Fee:'}</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">৳{snapshot.visitingFee}</span>
                </div>
                {snapshot.hourlyCharge > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{isBangla ? 'ঘণ্টাভিত্তিক চার্জ:' : 'Hourly Charge:'}</span>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">৳{snapshot.hourlyCharge}</span>
                  </div>
                )}
                {snapshot.emergencyCharge + snapshot.nightCharge + snapshot.weekendCharge > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{isBangla ? 'জরুরি / রাত / ছুটির দিন:' : 'Emergency / Night / Weekend:'}</span>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                      ৳{snapshot.emergencyCharge + snapshot.nightCharge + snapshot.weekendCharge}
                    </span>
                  </div>
                )}
                {snapshot.materialCost > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">
                      {isBangla ? 'মালামাল / পার্টস' : 'Materials / Parts'}{' '}
                      {!snapshot.materialCostCommissionable ? (isBangla ? '(পাস-থ্রু)' : '(Pass-through)') : ''}:
                    </span>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-200">৳{snapshot.materialCost}</span>
                  </div>
                )}
                {snapshot.additionalChargesTotal > 0 && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{isBangla ? 'অনুমোদিত অতিরিক্ত কাজ:' : 'Approved Extra Work:'}</span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">+৳{snapshot.additionalChargesTotal}</span>
                  </div>
                )}
                {snapshot.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                    <span>{isBangla ? 'ডিসকাউন্ট' : 'Discount'} {snapshot.promoCode ? `(${snapshot.promoCode})` : ''}:</span>
                    <span className="font-semibold">-৳{snapshot.discountAmount}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800 text-sm font-bold">
                  <span className="text-zinc-900 dark:text-zinc-100">{isBangla ? 'চূড়ান্ত নির্ধারিত মোট:' : 'Final Agreed Total:'}</span>
                  <span className="text-orange-600 dark:text-orange-400">৳{snapshot.finalAgreedAmount}</span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-500">{isBangla ? 'ভিজিটিং ফি:' : 'Visiting Fee:'}</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">৳{booking.estimatedVisitingFee}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">{isBangla ? 'আনুমানিক শ্রম চার্জ:' : 'Estimated Labor Charge:'}</span>
                  <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                    ৳{booking.estimatedLabourMin}–৳{booking.estimatedLabourMax}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-zinc-100 dark:border-zinc-800 text-sm font-bold">
                  <span className="text-zinc-900 dark:text-zinc-100">{isBangla ? 'সর্বমোট (আনুমানিক):' : 'Estimated Total:'}</span>
                  <span className="text-orange-600 dark:text-orange-400">
                    ৳{booking.finalTotal || booking.estimatedTotalMax}
                  </span>
                </div>
              </div>
            )}

            {/* Payment Status & Online Payment Initiation */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-500">{isBangla ? 'পেমেন্ট মেথড ও স্ট্যাটাস:' : 'Payment Method & Status:'}</span>
                <span className="font-bold text-zinc-800 dark:text-zinc-200 uppercase">
                  {booking.paymentMethod} ·{' '}
                  <span
                    className={
                      booking.paymentStatus === 'PAID'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : booking.paymentStatus === 'PENDING_APPROVAL' || hasPendingEscrowTx
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-amber-600 dark:text-amber-400'
                    }
                  >
                    {booking.paymentStatus === 'PAID'
                      ? isBangla
                        ? 'পরিশোধিত'
                        : 'PAID'
                      : booking.paymentStatus === 'PENDING_APPROVAL' || hasPendingEscrowTx
                        ? isBangla
                          ? 'অ্যাডমিন অনুমোদনের অপেক্ষায়'
                          : 'Pending Admin Approval'
                        : isBangla
                          ? 'বাকি'
                          : booking.paymentStatus}
                  </span>
                </span>
              </div>

              {activeCashCollection && (
                <div className="p-2.5 rounded-xl bg-stone-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-1 text-[11px]">
                  <div className="flex items-center justify-between font-bold">
                    <span className="flex items-center gap-1 text-zinc-700 dark:text-zinc-200">
                      <Banknote className="w-3.5 h-3.5 text-emerald-500" />
                      {isBangla ? 'কাজ শেষে নগদ' : 'Cash on Completion'}
                    </span>
                    <span className="text-orange-600 dark:text-orange-400">{formatCashStatus(activeCashCollection.status)}</span>
                  </div>
                  <div className="text-zinc-500">
                    {isBangla ? 'সংগৃহীত:' : 'Collected:'} ৳{activeCashCollection.amountCollected} ·{' '}
                    {isBangla ? 'Servexa শেয়ার:' : 'Servexa Share:'} ৳{activeCashCollection.commissionAmount}
                  </div>
                  {activeCashCollection.deposit?.depositReference && (
                    <div className="font-mono text-zinc-600 dark:text-zinc-300">
                      {isBangla ? 'ডিপোজিট রেফ:' : 'Deposit Ref:'} {activeCashCollection.deposit.depositReference} ({formatCashStatus(activeCashCollection.deposit.status)})
                    </div>
                  )}
                </div>
              )}

              {booking.paymentStatus !== 'PAID' &&
                !hasPendingEscrowTx &&
                booking.status !== 'CANCELLED' &&
                (currentUser?.role === 'CUSTOMER' || currentUser?.role === 'ADMIN') && (
                  <div className="p-3 rounded-xl bg-orange-50/60 dark:bg-orange-950/20 border border-orange-500/25 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-bold text-[11px] text-zinc-700 dark:text-zinc-300">
                        {isBangla ? 'অনলাইন ব্যাংকিং / MFS:' : 'Online Banking / MFS:'}
                      </label>
                      <select
                        value={selectedPayMethod}
                        onChange={(e) => setSelectedPayMethod(e.target.value as PaymentMethodCode)}
                        className="px-2 py-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 font-semibold"
                      >
                        {(['bkash', 'nagad', 'rocket', 'card'] as PaymentMethodCode[])
                          .filter((m) => activeMethods[m])
                          .map((m) => (
                            <option key={m} value={m}>
                              {m === 'card' ? (isBangla ? 'অনলাইন ব্যাংক / কার্ড' : 'ONLINE BANK / CARD') : m.toUpperCase()}
                            </option>
                          ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGatewayModalOpen(true)}
                      className="w-full py-2.5 px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>
                        {isBangla
                          ? `অনলাইন পেমেন্ট গেটওয়ে খুলুন · ৳${payableAmount}`
                          : `Open Online Banking Gateway · ৳${payableAmount}`}
                      </span>
                    </button>
                  </div>
                )}

              {hasPendingEscrowTx && booking.paymentStatus !== 'PAID' && (
                <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-[11px] text-blue-800 dark:text-blue-200 font-semibold">
                  {isBangla
                    ? 'আপনার অনলাইন পেমেন্ট Servexa অ্যাডমিন এসক্রো অ্যাকাউন্টে জমা হয়েছে। অ্যাডমিন একসেপ্ট করার সাথে সাথেই বুকিং পেইড হয়ে যাবে।'
                    : 'Your online payment is held in Servexa Admin Escrow awaiting Admin acceptance.'}
                </div>
              )}

              {mergedPaymentTransactions.length > 0 && (
                <div className="space-y-1.5">
                  {mergedPaymentTransactions.slice(0, 3).map((ptx) => (
                    <div
                      key={ptx.id}
                      className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 text-[11px] space-y-0.5"
                    >
                      <div className="flex justify-between font-bold gap-2">
                        <span className="font-mono truncate">{ptx.providerTxId || ptx.id} ({ptx.method.toUpperCase()})</span>
                        <span
                          className={`shrink-0 ${
                            ptx.status === 'VERIFIED'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : ptx.status === 'REJECTED'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-blue-600 dark:text-blue-400'
                          }`}
                        >
                          {formatTxStatus(ptx.status)}
                        </span>
                      </div>
                      <div className="text-zinc-500 flex items-center justify-between">
                        <span>{ptx.bankOrProviderName || ptx.providerMode}</span>
                        <span className="font-bold tabular-nums text-zinc-800 dark:text-zinc-200">৳{ptx.amount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {financeActionMsg && (
                <div
                  className={`p-2.5 rounded-lg text-[11px] font-medium ${
                    financeActionMsg.type === 'error'
                      ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                      : financeActionMsg.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                  }`}
                >
                  {financeActionMsg.text}
                </div>
              )}
            </div>

            {booking.invoice && (
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(true)}
                className="w-full mt-3 py-2 text-xs font-bold rounded-lg border border-orange-500 text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 transition-colors flex items-center justify-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isBangla ? 'ডিজিটাল ইনভয়েস দেখুন' : 'View Digital Invoice'}</span>
              </button>
            )}
          </div>

          {/* Actions: Review, Warranty, Rebook, Cancel */}
          <div className="space-y-2">
            {booking.status === 'COMPLETED' && !booking.reviewed && (
              <button
                type="button"
                onClick={() => setReviewModalOpen(true)}
                className="w-full py-2.5 text-xs font-bold rounded-xl bg-orange-600 hover:bg-orange-500 text-white shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Star className="w-4 h-4" />
                <span>{isBangla ? 'মতামত, ফিডব্যাক ও রেটিং দিন' : 'Rate & Leave Feedback'}</span>
              </button>
            )}

            {bookingReview && (
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-zinc-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{isBangla ? 'আপনার প্রদত্ত ফিডব্যাক' : 'Your Submitted Feedback'}</span>
                    {bookingReview.isEdited && (
                      <span className="px-1.5 py-0.5 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-400 text-[10px] font-bold">
                        {isBangla ? 'সম্পাদিত' : 'Edited'}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-white font-black text-[11px]">
                      {bookingReview.overallRating}★
                    </span>
                    <button
                      type="button"
                      onClick={() => setReviewModalOpen(true)}
                      className="px-2 py-0.5 rounded-lg bg-white dark:bg-zinc-800 border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>{isBangla ? 'এডিট' : 'Edit'}</span>
                    </button>
                  </div>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300 italic">"{bookingReview.comment}"</p>
                {bookingReview.feedbackTags && bookingReview.feedbackTags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {bookingReview.feedbackTags.map((tag, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded-md bg-orange-500/15 text-orange-600 dark:text-orange-400 text-[10px] font-bold">
                        ✓ {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {booking.status === 'COMPLETED' && !bookingWarranty && (
              <button
                type="button"
                onClick={() => setWarrantyFormOpen(!warrantyFormOpen)}
                className="w-full py-2 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-blue-500" />
                <span>
                  {isBangla
                    ? `${booking.warrantyDays} দিনের ফ্রি ওয়ারেন্টি দাবি`
                    : `Claim ${booking.warrantyDays}-Day Free Warranty`}
                </span>
              </button>
            )}

            {bookingWarranty && (
              <div className="p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 space-y-1.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-black text-blue-700 dark:text-blue-300 flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isBangla ? 'ওয়ারেন্টি ক্লেইম স্ট্যাটাস' : 'Warranty Claim Status'}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-black">
                    {formatWarrantyStatus(bookingWarranty.status)}
                  </span>
                </div>
                <p className="text-zinc-600 dark:text-zinc-300 italic">"{bookingWarranty.issueDescription}"</p>
                {bookingWarranty.adminNote && (
                  <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    🛡️ {isBangla ? 'অ্যাডমিন:' : 'Admin:'} {bookingWarranty.adminNote}
                  </div>
                )}
                {bookingWarranty.technicianNote && (
                  <div className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    🔧 {isBangla ? 'টেকনিশিয়ান:' : 'Technician:'} {bookingWarranty.technicianNote}
                  </div>
                )}
              </div>
            )}

            {booking.status === 'COMPLETED' && (
              <Link
                to={`/book?techId=${booking.technicianId}&categoryId=${booking.categoryId}`}
                className="w-full py-2 text-xs font-semibold rounded-xl bg-stone-100 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-800 dark:text-zinc-200 transition-colors flex items-center justify-center gap-1.5 block text-center"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{isBangla ? 'একই মিস্ত্রি আবার বুক করুন' : 'Book Same Technician Again'}</span>
              </Link>
            )}

            {warrantySuccessMessage && (
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 font-medium">
                {isBangla
                  ? `✓ ওয়ারেন্টি ক্লেইম অ্যাডমিনের কাছে জমা হয়েছে! অ্যাডমিন অনুমোদন করার পর কাজটি সরাসরি টেকনিশিয়ান ${booking.technicianName}-এর কাছে যাবে।`
                  : `✓ Warranty claim submitted to admin! After admin approval, it will be assigned directly to ${booking.technicianName}.`}
              </div>
            )}

            {['REQUESTED', 'ACCEPTED', 'ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS'].includes(booking.status) &&
              (currentUser?.id === booking.customerId || currentUser?.role === 'CUSTOMER' || currentUser?.role === 'ADMIN') && (
              confirmCancelOpen ? (
                <div className="p-3.5 bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 rounded-xl text-xs space-y-2.5">
                  <p className="font-bold text-rose-800 dark:text-rose-300">
                    {isBangla ? 'আপনি কি নিশ্চিত যে চলমান বুকিং বাতিল করতে চান?' : 'Are you sure you want to cancel this active booking?'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      isBangla ? 'এখন বাসায় থাকা সম্ভব হচ্ছে না' : 'Not available at home now',
                      isBangla ? 'সময় পরিবর্তন করতে চাই' : 'Need to reschedule',
                      isBangla ? 'আর প্রয়োজন নেই' : 'No longer needed',
                    ].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCancelReason(preset)}
                        className={`px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          cancelReason === preset
                            ? 'bg-rose-600 text-white border-rose-600'
                            : 'bg-white dark:bg-zinc-900 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={250}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder={isBangla ? 'বাতিলের কারণ লিখুন (ঐচ্ছিক)...' : 'Cancellation reason (optional)...'}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 text-xs"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleCancelBooking}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg font-bold cursor-pointer"
                    >
                      {isBangla ? 'হ্যাঁ, বাতিল করুন' : 'Yes, Cancel'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmCancelOpen(false);
                        setCancelReason('');
                      }}
                      className="px-3 py-1.5 bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-lg font-semibold cursor-pointer"
                    >
                      {isBangla ? 'ফিরে যান' : 'Keep'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancelOpen(true)}
                  className="w-full py-2.5 text-xs font-bold rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{isBangla ? 'বুকিং বাতিল করুন' : 'Cancel Booking'}</span>
                </button>
              )
            )}

            {!['CANCELLED', 'DISPUTED'].includes(booking.status) && (
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="w-full py-2.5 text-xs font-bold rounded-xl border border-zinc-900/20 dark:border-zinc-700 bg-zinc-900 hover:bg-orange-600 dark:bg-zinc-800 dark:hover:bg-orange-600 text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldAlert className="w-4 h-4 text-orange-400" />
                <span>
                  {isBangla
                    ? 'বিল বা সার্ভিস নিয়ে বিরোধ / ডিসপুট জানান'
                    : 'Open Dispute (Billing / Service Issue)'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Warranty Form Drawer */}
      {warrantyFormOpen && (
        <div className="bg-blue-50/50 dark:bg-blue-950/20 p-5 rounded-2xl border border-blue-200 dark:border-blue-900/50 space-y-3">
          <h4 className="font-bold text-xs text-blue-900 dark:text-blue-300">
            {isBangla
              ? 'সার্ভিস ওয়ারেন্টির আওতায় পুনরায় চেকআপের আবেদন'
              : 'Request Free Follow-up Check Under Service Warranty'}
          </h4>
          <form onSubmit={handleWarrantySubmit} className="space-y-3">
            <textarea
              rows={2}
              required
              value={warrantyDescription}
              onChange={(e) => setWarrantyDescription(e.target.value)}
              placeholder={
                isBangla
                  ? 'আগের কাজে কী সমস্যা আবার দেখা দিয়েছে বিস্তারিত লিখুন...'
                  : 'Describe what issue reappeared from the previous service...'
              }
              className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWarrantyFormOpen(false)}
                className="px-3 py-1.5 text-xs text-zinc-500"
              >
                {isBangla ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-bold rounded-lg bg-blue-600 text-white"
              >
                {isBangla ? 'ওয়ারেন্টি জমা দিন' : 'Submit Warranty Claim'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modals */}
      {booking.invoice && (
        <InvoiceModal
          invoice={booking.invoice}
          snapshot={snapshot}
          isOpen={invoiceModalOpen}
          onClose={() => setInvoiceModalOpen(false)}
        />
      )}

      {reviewModalOpen && (
        <ReviewModal
          booking={booking}
          existingReview={bookingReview}
          isOpen={reviewModalOpen}
          onClose={() => setReviewModalOpen(false)}
        />
      )}

      {reportModalOpen && (
        <ReportModal
          booking={booking}
          isOpen={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
        />
      )}

      {chatModalOpen && (
        <ChatModal
          booking={booking}
          isOpen={chatModalOpen}
          onClose={() => setChatModalOpen(false)}
        />
      )}

      <DemoPaymentGatewayModal
        isOpen={gatewayModalOpen}
        onClose={() => setGatewayModalOpen(false)}
        booking={booking}
        amount={payableAmount}
        initialMethod={selectedPayMethod}
        customerId={currentUser?.id || booking.customerId}
        customerName={currentUser?.name || booking.customerName}
        activeMethods={activeMethods}
        onSubmitted={(tx) => {
          setFinanceActionMsg({
            type: 'success',
            text: isBangla
              ? `পেমেন্ট (${tx.providerTxId}) অ্যাডমিন এসক্রোতে জমা হয়েছে। অ্যাডমিন একসেপ্ট করলে ৯০% টেকনিশিয়ানের ওয়ালেটে যোগ হবে।`
              : `Payment (${tx.providerTxId}) submitted to Admin Escrow.`,
          });
        }}
      />

      {previewImageUrl && (
        <div
          className="fixed inset-0 z-[10070] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewImageUrl(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              className="absolute -top-3 -right-3 p-2 rounded-full bg-zinc-900 text-white border border-zinc-700 hover:bg-orange-600 cursor-pointer shadow-lg"
              aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewImageUrl}
              alt="Evidence preview"
              className="max-w-full max-h-[82vh] rounded-2xl border-2 border-orange-500/60 shadow-2xl object-contain bg-zinc-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
