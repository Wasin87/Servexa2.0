import React, { useState, useEffect } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Users,
  ShieldCheck,
  Calendar,
  AlertTriangle,
  Award,
  CheckCircle2,
  XCircle,
  TrendingUp,
  DollarSign,
  Search,
  Filter,
  Layers,
  Wrench,
  Check,
  X,
  Phone,
  ArrowRight,
  Sparkles,
  Zap,
  Tag,
  Trash2,
  Eye,
  FileCheck2,
  MapPin,
  Sliders,
  Banknote,
  Map,
  Flame,
  Plus,
  Edit3,
  Mail,
  Lock,
  EyeOff,
  Ban,
  Flag,
  Unlock,
  Droplets,
  Wind,
  Snowflake,
  RefreshCw,
  Hammer,
  Key,
  Paintbrush,
  Monitor,
  BatteryCharging,
  Wifi,
  Tv,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { StatusBadge } from '../components/common/StatusBadge';
import { DashboardShell, DashboardNavGroup, DashboardKpiItem } from '../components/common/DashboardShell';
import { calculateTechnicianCompletion } from '../utils/profileCompletion';
import { toBengaliNumber } from '../utils/geoUtils';
import { Technician, Booking, ReportItem, WarrantyClaim, ServiceCategory } from '../types';
import { AdminRulesManagement } from '../components/admin/AdminRulesManagement';
import { AdminFinancialDashboard } from '../components/admin/AdminFinancialDashboard';
import { ImageUploader } from '../components/common/ImageUploader';
import { fetchAdminFinanceOverview } from '../services/financeApi';
import {
  subscribeToFinanceTransactions,
  subscribeToWalletLedger,
  subscribeToWithdrawals,
} from '../services/firestoreFinanceService';
import { TechnicianMap } from '../components/map/TechnicianMap';

const ADMIN_CATEGORY_ICON_MAP: Record<string, React.ElementType> = {
  Zap,
  Droplets,
  Wind,
  Snowflake,
  RefreshCw,
  ShieldCheck,
  Hammer,
  Key,
  Paintbrush,
  Sparkles,
  Monitor,
  BatteryCharging,
  Wifi,
  Tv,
  Wrench,
  Tool: Wrench,
};

const ADMIN_LEGACY_SKILL_ALIASES: Record<string, string[]> = {
  appliance_repair: ['appliance'],
  generator_service: ['generator'],
  cctv_installation: ['cctv'],
  home_cleaning: ['water_purifier'],
};

const techMatchesCategory = (tech: Technician, cat: ServiceCategory) => {
  const aliases = ADMIN_LEGACY_SKILL_ALIASES[cat.id] || [];
  return (tech.skills || []).some(
    (s) =>
      s === cat.id ||
      aliases.includes(s) ||
      s.toLowerCase() === (cat.nameEn || '').toLowerCase() ||
      s === cat.nameBn
  );
};

export const AdminDashboard: React.FC = () => {
  const {
    technicians,
    bookings,
    reports,
    warranties,
    categories,
    addCategory,
    updateCategory,
    deleteCategory,
    verifyTechnicianField,
    resolveReport,
    deleteReport,
    updateWarrantyStatus,
    deleteWarrantyClaim,
    updateBookingStatus,
    deleteBooking,
    deleteTechnician,
    toggleBlockTechnician,
    adminReportTechnician,
    updateTechnicianProfile
  } = useApp();
  const { t, isBangla } = useLanguage();
  const { authTokenReady, currentUser, updateProfile, updateCredentials } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const validTabs = ['overview', 'bookings', 'fleet_map', 'disputes', 'warranties', 'categories', 'rules', 'finance', 'profile'] as const;
  const resolveTabFromLocation = (): typeof validTabs[number] => {
    const tabParam = searchParams.get('tab');
    if (tabParam && validTabs.includes(tabParam as any)) {
      return tabParam as typeof validTabs[number];
    }
    if (location.pathname.endsWith('/bookings')) return 'bookings';
    if (location.pathname.endsWith('/reports')) return 'disputes';
    if (location.pathname.endsWith('/technicians')) return 'overview';
    return 'overview';
  };

  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'fleet_map' | 'disputes' | 'warranties' | 'categories' | 'rules' | 'finance' | 'profile'>(resolveTabFromLocation);
  const [adminName, setAdminName] = useState(currentUser?.name || 'Wasin Ahmed');
  const [adminEmail, setAdminEmail] = useState(currentUser?.email || '');
  const [adminPhone, setAdminPhone] = useState(currentUser?.phone || '+8801700000000');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [adminAvatar, setAdminAvatar] = useState(currentUser?.avatar || '');
  const [adminCity, setAdminCity] = useState(currentUser?.city || 'Dhaka');
  const [adminArea, setAdminArea] = useState(currentUser?.area || 'Uttara');
  const [profileToast, setProfileToast] = useState<string | null>(null);
  const [profileErrorToast, setProfileErrorToast] = useState<string | null>(null);
  const [savingAdminProfile, setSavingAdminProfile] = useState(false);

  const handleAdminAvatarChange = async (nextAvatar: string) => {
    const cleaned = nextAvatar.trim();
    setAdminAvatar(cleaned);
    setProfileErrorToast(null);
    const saved = await updateProfile({ avatar: cleaned });
    if (saved) {
      setProfileToast(
        cleaned
          ? isBangla
            ? 'অ্যাডমিন প্রোফাইল ছবি ডাটাবেসে সংরক্ষিত হয়েছে!'
            : 'Admin profile photo saved to database!'
          : isBangla
          ? 'প্রোফাইল ছবি সরানো হয়েছে।'
          : 'Profile photo removed.'
      );
      setTimeout(() => setProfileToast(null), 3500);
    } else {
      setProfileErrorToast(
        isBangla
          ? 'ছবি ডাটাবেসে সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'
          : 'Could not save photo to database. Please try again.'
      );
    }
  };

  const handleSaveAdminProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErrorToast(null);
    setProfileToast(null);

    const cleanEmail = adminEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setProfileErrorToast(
        isBangla ? 'সঠিক ইমেইল ঠিকানা লিখুন।' : 'Please enter a valid email address.'
      );
      return;
    }

    const trimmedNewPass = adminNewPassword.trim();
    const trimmedConfirmPass = adminConfirmPassword.trim();
    if (trimmedNewPass || trimmedConfirmPass) {
      if (trimmedNewPass.length < 6) {
        setProfileErrorToast(
          isBangla
            ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'
            : 'New password must be at least 6 characters.'
        );
        return;
      }
      if (trimmedNewPass !== trimmedConfirmPass) {
        setProfileErrorToast(
          isBangla
            ? 'নতুন পাসওয়ার্ড ও নিশ্চিত পাসওয়ার্ড মেলেনি।'
            : 'New password and confirm password do not match.'
        );
        return;
      }
    }

    setSavingAdminProfile(true);
    const res = await updateCredentials({
      name: adminName.trim(),
      email: cleanEmail,
      phone: adminPhone.trim(),
      ...(trimmedNewPass ? { password: trimmedNewPass } : {}),
      avatar: adminAvatar.trim(),
      city: adminCity.trim(),
      area: adminArea.trim()
    });
    setSavingAdminProfile(false);

    if (res.success) {
      setAdminNewPassword('');
      setAdminConfirmPassword('');
      setProfileToast(
        trimmedNewPass
          ? isBangla
            ? 'অ্যাডমিন প্রোফাইল, ইমেইল ও নতুন পাসওয়ার্ড সফলভাবে আপডেট হয়েছে!'
            : 'Admin profile, email & new password updated successfully!'
          : isBangla
          ? 'অ্যাডমিন প্রোফাইল ও ক্রেডেনশিয়াল সফলভাবে আপডেট হয়েছে!'
          : 'Admin profile & credentials successfully updated!'
      );
      setTimeout(() => setProfileToast(null), 4000);
    } else {
      setProfileErrorToast(
        res.error ||
          (isBangla
            ? 'অ্যাডমিন প্রোফাইল ডাটাবেসে সংরক্ষণ করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Could not save admin profile to database. Please try again.')
      );
    }
  };
  const [techSearch, setTechSearch] = useState('');
  const [bookingFilterStatus, setBookingFilterStatus] = useState<string>('ALL');
  const [techToDelete, setTechToDelete] = useState<Technician | null>(null);
  const [techToReport, setTechToReport] = useState<Technician | null>(null);
  const [reportReasonInput, setReportReasonInput] = useState('গ্রাহকের সাথে অসদাচরণ / নীতিমালা ভঙ্গ');
  const [reportDescInput, setReportDescInput] = useState('');
  const [techToBlock, setTechToBlock] = useState<Technician | null>(null);
  const [blockReasonInput, setBlockReasonInput] = useState('');
  const [techActionSubmitting, setTechActionSubmitting] = useState(false);
  const [bookingToDelete, setBookingToDelete] = useState<Booking | null>(null);
  const [reportToDelete, setReportToDelete] = useState<ReportItem | null>(null);
  const [warrantyToDelete, setWarrantyToDelete] = useState<WarrantyClaim | null>(null);
  const [catToDelete, setCatToDelete] = useState<ServiceCategory | null>(null);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catForm, setCatForm] = useState({
    nameEn: '',
    nameBn: '',
    descriptionEn: '',
    descriptionBn: '',
    icon: '🔧',
    startingPrice: 400,
    emergencyAvailable: true,
  });
  const [inspectTechId, setInspectTechId] = useState<string | null>(null);
  const [deleteToast, setDeleteToast] = useState<string | null>(null);
  const [livePlatformCommission, setLivePlatformCommission] = useState<number | null>(null);
  const [pendingFinanceActionsCount, setPendingFinanceActionsCount] = useState<number>(0);

  // Dispute Resolution State
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [resolutionInput, setResolutionInput] = useState('');
  const [resolutionOutcome, setResolutionOutcome] = useState<'COMPLETED' | 'CANCELLED' | 'DISPUTED'>('COMPLETED');

  // Warranty Admin Note State
  const [warrantyNotes, setWarrantyNotes] = useState<Record<string, string>>({});

  const openAddCategoryModal = () => {
    setEditingCatId(null);
    setCatForm({
      nameEn: '',
      nameBn: '',
      descriptionEn: '',
      descriptionBn: '',
      icon: '🔧',
      startingPrice: 400,
      emergencyAvailable: true,
    });
    setCatModalOpen(true);
  };

  const openEditCategoryModal = (cat: ServiceCategory) => {
    setEditingCatId(cat.id);
    setCatForm({
      nameEn: cat.nameEn || '',
      nameBn: cat.nameBn || '',
      descriptionEn: cat.descriptionEn || '',
      descriptionBn: cat.descriptionBn || '',
      icon: cat.icon || '🔧',
      startingPrice: cat.startingPrice || 400,
      emergencyAvailable: cat.emergencyAvailable ?? true,
    });
    setCatModalOpen(true);
  };

  const handleSaveCategoryForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.nameEn.trim() || !catForm.nameBn.trim()) return;
    if (editingCatId) {
      updateCategory(editingCatId, {
        nameEn: catForm.nameEn.trim(),
        nameBn: catForm.nameBn.trim(),
        descriptionEn: catForm.descriptionEn.trim(),
        descriptionBn: catForm.descriptionBn.trim(),
        icon: catForm.icon.trim() || '🔧',
        startingPrice: Number(catForm.startingPrice) || 0,
        emergencyAvailable: catForm.emergencyAvailable,
      });
      setDeleteToast(
        isBangla ? `ক্যাটাগরি "${catForm.nameBn}" ফায়ারবেসে আপডেট হয়েছে।` : `Category "${catForm.nameEn}" updated in Firestore.`
      );
    } else {
      addCategory({
        id: catForm.nameEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_') || `cat-${Date.now()}`,
        nameEn: catForm.nameEn.trim(),
        nameBn: catForm.nameBn.trim(),
        descriptionEn: catForm.descriptionEn.trim() || 'Professional home repair & maintenance service.',
        descriptionBn: catForm.descriptionBn.trim() || 'দক্ষ টেকনিশিয়ান দ্বারা নির্ভরযোগ্য হোম সার্ভিস।',
        icon: catForm.icon.trim() || '🔧',
        startingPrice: Number(catForm.startingPrice) || 400,
        emergencyAvailable: catForm.emergencyAvailable,
        tags: [catForm.nameEn.trim(), catForm.nameBn.trim()],
      });
      setDeleteToast(
        isBangla ? `নতুন ক্যাটাগরি "${catForm.nameBn}" ফায়ারবেসে যোগ হয়েছে।` : `New category "${catForm.nameEn}" added to Firestore.`
      );
    }
    setCatModalOpen(false);
    setTimeout(() => setDeleteToast(null), 3500);
  };

  const handleConfirmReportTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techToReport) return;
    setTechActionSubmitting(true);
    await adminReportTechnician(
      techToReport,
      reportReasonInput.trim(),
      reportDescInput.trim() || reportReasonInput.trim()
    );
    setTechActionSubmitting(false);
    setDeleteToast(
      isBangla
        ? `${techToReport.name}-এর বিরুদ্ধে অফিশিয়াল রিপোর্ট ও সতর্কবার্তা পাঠানো হয়েছে।`
        : `Official report & warning issued for ${techToReport.name}.`
    );
    setTechToReport(null);
    setReportDescInput('');
    setTimeout(() => setDeleteToast(null), 3500);
  };

  const handleConfirmBlockToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!techToBlock) return;
    setTechActionSubmitting(true);
    const nextBlocked = !techToBlock.isBlocked;
    await toggleBlockTechnician(techToBlock.id, nextBlocked, blockReasonInput.trim());
    setTechActionSubmitting(false);
    setDeleteToast(
      nextBlocked
        ? isBangla
          ? `টেকনিশিয়ান ${techToBlock.name}-কে ব্লক করা হয়েছে।`
          : `Technician ${techToBlock.name} has been blocked.`
        : isBangla
        ? `টেকনিশিয়ান ${techToBlock.name}-কে আনব্লক করা হয়েছে।`
        : `Technician ${techToBlock.name} has been unblocked.`
    );
    setTechToBlock(null);
    setBlockReasonInput('');
    setTimeout(() => setDeleteToast(null), 3500);
  };

  const handleToggleInspectedTechSkill = async (tech: Technician, cat: ServiceCategory) => {
    const currentlyHas = techMatchesCategory(tech, cat);
    const aliases = ADMIN_LEGACY_SKILL_ALIASES[cat.id] || [];
    const nextSkills = currentlyHas
      ? (tech.skills || []).filter(
          (s) =>
            s !== cat.id &&
            !aliases.includes(s) &&
            s.toLowerCase() !== cat.nameEn.toLowerCase() &&
            s !== cat.nameBn
        )
      : [...(tech.skills || []), cat.id];

    await updateTechnicianProfile(tech.id, { skills: nextSkills });
    setDeleteToast(
      isBangla
        ? `${tech.name}-এর সার্ভিস ক্যাটাগরি আপডেট হয়েছে।`
        : `Updated service categories for ${tech.name}.`
    );
    setTimeout(() => setDeleteToast(null), 3000);
  };

  useEffect(() => {
    if (currentUser) {
      setAdminName(currentUser.name || 'Wasin Ahmed');
      setAdminEmail(currentUser.email || '');
      setAdminPhone(currentUser.phone || '+8801700000000');
      setAdminAvatar(currentUser.avatar || '');
      setAdminCity(currentUser.city || 'Dhaka');
      setAdminArea(currentUser.area || 'Uttara');
    }
  }, [currentUser?.id, currentUser?.name, currentUser?.email, currentUser?.phone, currentUser?.avatar, currentUser?.city, currentUser?.area]);

  useEffect(() => {
    const param = searchParams.get('tab');
    if (param && validTabs.includes(param as any)) {
      setActiveTab(param as typeof validTabs[number]);
    } else if (location.pathname.endsWith('/bookings')) {
      setActiveTab('bookings');
    } else if (location.pathname.endsWith('/reports')) {
      setActiveTab('disputes');
    } else if (location.pathname.endsWith('/technicians')) {
      setActiveTab('overview');
    }
  }, [searchParams, location.pathname]);

  useEffect(() => {
    if (currentUser?.role !== 'ADMIN') return;
    let pendingEscrow = 0;
    let pendingWithdrawals = 0;
    const syncBadge = () => setPendingFinanceActionsCount(pendingEscrow + pendingWithdrawals);

    const unsubTx = subscribeToFinanceTransactions((list) => {
      pendingEscrow = list.filter(
        (tx) => tx.status === 'PENDING_ADMIN_APPROVAL' || tx.status === 'PENDING'
      ).length;
      syncBadge();
    });
    const unsubWithdrawals = subscribeToWithdrawals((list) => {
      pendingWithdrawals = list.filter((w) =>
        ['PENDING', 'UNDER_REVIEW', 'PROCESSING'].includes(w.status)
      ).length;
      syncBadge();
    });
    const unsubLedger = subscribeToWalletLedger((entries) => {
      const commSum = entries
        .filter((l) => l.entryType === 'COMMISSION_DEDUCTED')
        .reduce((s, l) => s + Number(l.amount || 0), 0);
      if (commSum > 0) setLivePlatformCommission(Math.round(commSum));
    });

    if (authTokenReady) {
      fetchAdminFinanceOverview()
        .then((res) => {
          setLivePlatformCommission((prev) => prev ?? res.summary.totalPlatformCommission);
        })
        .catch(() => {});
    }

    return () => {
      unsubTx();
      unsubWithdrawals();
      unsubLedger();
    };
  }, [authTokenReady, currentUser?.role]);

  // Stats
  const totalBookings = bookings.length;
  const totalVerifiedTechs = technicians.filter(t => t.platformVerified).length;
  const openDisputes = reports.filter(r => r.status === 'OPEN').length;
  const pendingWarrantiesCount = warranties.filter(w => w.status === 'REQUESTED').length;
  const platformRevenue = livePlatformCommission ?? Math.round((bookings.reduce((sum, b) => sum + (b.finalTotal || b.estimatedTotalMax || 0), 0)) * 0.1);

  const inspectedTech = inspectTechId ? technicians.find(t => t.id === inspectTechId) || null : null;

  const filteredTechs = technicians.filter(t =>
    t.name.toLowerCase().includes(techSearch.toLowerCase()) ||
    t.primaryArea.toLowerCase().includes(techSearch.toLowerCase()) ||
    (t.district || '').toLowerCase().includes(techSearch.toLowerCase()) ||
    (t.city || '').toLowerCase().includes(techSearch.toLowerCase()) ||
    t.phone.includes(techSearch)
  );

  const filteredBookings = bookings.filter(b => {
    if (bookingFilterStatus === 'ALL') return true;
    return b.status === bookingFilterStatus;
  });

  const handleResolveReportSubmit = (reportId: string) => {
    if (!resolutionInput.trim()) return;
    resolveReport(reportId, resolutionInput.trim(), resolutionOutcome);
    setActiveReportId(null);
    setResolutionInput('');
    setResolutionOutcome('COMPLETED');
  };

  const handleApproveWarranty = (claim: WarrantyClaim) => {
    const defaultNote = isBangla
      ? 'অনুমোদিত - টেকনিশিয়ানকে ফ্রি ওয়ারেন্টি সার্ভিসের জন্য পাঠানো হয়েছে।'
      : 'Approved - Dispatched to the original technician for free warranty service.';
    const note = (warrantyNotes[claim.id] || '').trim() || defaultNote;
    updateWarrantyStatus(claim.id, 'APPROVED', note);
    const assignedTech =
      technicians.find(t => t.id === claim.technicianId)?.name ||
      claim.technicianName ||
      (isBangla ? 'টেকনিশিয়ান' : 'Technician');
    setDeleteToast(
      isBangla
        ? `ওয়ারেন্টি ক্লেইম #${claim.id} অনুমোদন করে শুধু ${assignedTech}-এর ড্যাশবোর্ডে পাঠানো হয়েছে!`
        : `Warranty claim #${claim.id} approved and dispatched exclusively to ${assignedTech}'s dashboard!`
    );
    setTimeout(() => setDeleteToast(null), 4000);
  };

  const handleRejectWarranty = (claim: WarrantyClaim) => {
    const defaultNote = isBangla
      ? 'অভিযোগ পর্যালোচনা শেষে ওয়ারেন্টি শর্তের আওতাধীন পাওয়া যায়নি।'
      : 'Reviewed and found outside free warranty coverage policy.';
    const note = (warrantyNotes[claim.id] || '').trim() || defaultNote;
    updateWarrantyStatus(claim.id, 'REJECTED', note);
    setDeleteToast(
      isBangla ? `ওয়ারেন্টি ক্লেইম #${claim.id} প্রত্যাখ্যান করা হয়েছে।` : `Warranty claim #${claim.id} rejected.`
    );
    setTimeout(() => setDeleteToast(null), 3500);
  };

  const adminNavGroups: DashboardNavGroup[] = [
    {
      id: 'operations.',
      label: isBangla ? 'অপারেশন ও মনিটরিং' : 'Operations & Oversight',
      items: [
        {
          id: 'overview',
          label: isBangla ? 'মিস্ত্রি ভেরিফিকেশন ও KYC' : 'Technician KYC',
          icon: <Award className="w-4 h-4" />,
          count: technicians.length
        },
        {
          id: 'bookings',
          label: isBangla ? 'সকল বুকিং মনিটর' : 'All Bookings',
          icon: <Calendar className="w-4 h-4" />,
          count: bookings.length
        },
        {
          id: 'fleet_map',
          label: isBangla ? 'লাইভ ফ্লিট ম্যাপ' : 'Live Fleet Map',
          icon: <Map className="w-4 h-4" />,
          count: technicians.length
        },
        {
          id: 'warranties',
          label: isBangla ? 'ওয়ারেন্টি অনুমোদন' : 'Warranty Approvals',
          icon: <ShieldCheck className="w-4 h-4" />,
          count: pendingWarrantiesCount > 0 ? pendingWarrantiesCount : warranties.length,
          highlightCount: pendingWarrantiesCount > 0
        },
        {
          id: 'disputes',
          label: isBangla ? 'অভিযোগ ও ডিসপুট' : 'Disputes & Reports',
          icon: <AlertTriangle className="w-4 h-4" />,
          count: openDisputes > 0 ? openDisputes : reports.length,
          highlightCount: openDisputes > 0
        }
      ]
    },
    {
      id: 'governance',
      label: isBangla ? 'ফাইন্যান্স ও নীতিমালা' : 'Platform & Finance',
      items: [
        {
          id: 'finance',
          label: isBangla ? 'ফাইন্যান্স ও রিকনসিলিয়েশন' : 'Financial Management',
          icon: <Banknote className="w-4 h-4" />,
          count: pendingFinanceActionsCount > 0 ? pendingFinanceActionsCount : undefined,
          highlightCount: pendingFinanceActionsCount > 0,
        },
        {
          id: 'rules',
          label: isBangla ? 'রুলেস ও প্রাইসিং কন্ট্রোল' : 'Rules & Pricing',
          icon: <Sliders className="w-4 h-4" />
        },
        {
          id: 'categories',
          label: isBangla ? 'ক্যাটাগরি ও রেট কার্ড' : 'Categories & Tariffs',
          icon: <Layers className="w-4 h-4" />,
          count: categories.length
        },
        {
          id: 'profile',
          label: isBangla ? 'অ্যাডমিন প্রোফাইল এডিট' : 'Admin Profile Edit',
          icon: <Users className="w-4 h-4" />
        }
      ]
    }
  ];

  const adminSectionMeta: Record<typeof activeTab, { title: string; subtitle: string }> = {
    overview: {
      title: isBangla ? 'টেকনিশিয়ান ভেরিফিকেশন ও KYC কেন্দ্র' : 'Technician KYC & Verification',
      subtitle: isBangla
        ? 'এনআইডি, ফোন ও স্কিল টেস্ট যাচাই করে ভেরিফায়েড প্রো ব্যাজ ও কাজের অনুমোদন দিন।'
        : 'Inspect technician biodata, NID photos, and grant verification or skill approval.'
    },
    bookings: {
      title: isBangla ? 'সকল বুকিং ও লাইভ ডিসপ্যাচ মনিটর' : 'All Bookings Dispatch Monitor',
      subtitle: isBangla
        ? 'সারা বাংলাদেশের চলমান ও সম্পন্ন সকল সার্ভিস বুকিংয়ের অবস্থা পর্যবেক্ষণ করুন।'
        : 'Track active dispatches, service billing status, and regional booking flow.'
    },
    fleet_map: {
      title: isBangla ? 'সারা বাংলাদেশ লাইভ টেকনিশিয়ান ফ্লিট ম্যাপ' : 'All-Bangladesh Live Technician Fleet Map',
      subtitle: isBangla
        ? 'সকল নিবন্ধিত টেকনিশিয়ানের রিয়েল-টাইম অবস্থান, উপলব্ধতা ও সার্ভিস কভারেজ এক ম্যাপে পর্যবেক্ষণ করুন।'
        : 'Monitor real-time locations, availability status, and coverage zones across all registered technicians.'
    },
    warranties: {
      title: isBangla ? '৭-দিনের ওয়ারেন্টি ক্লেইম অনুমোদন' : 'Warranty Claim Approvals',
      subtitle: isBangla
        ? 'গ্রাহকের ওয়ারেন্টি আবেদন পর্যালোচনা করে সংশ্লিষ্ট টেকনিশিয়ানের কাছে ডিসপ্যাচ করুন।'
        : 'Review customer warranty claims and route approved re-service jobs to technicians.'
    },
    disputes: {
      title: isBangla ? 'গ্রাহক অভিযোগ ও ডিসপুট সমাধান' : 'Disputes & Complaint Resolution',
      subtitle: isBangla
        ? 'গ্রাহক ও টেকনিশিয়ানের মধ্যকার বিরোধ পর্যালোচনা করে প্রশাসনিক সিদ্ধান্ত দিন।'
        : 'Investigate open complaints and record administrative dispute resolutions.'
    },
    finance: {
      title: isBangla ? 'ফাইন্যান্স, কমিশন ও ক্যাশ রিকনসিলিয়েশন' : 'Financial Operations & Payouts',
      subtitle: isBangla
        ? 'প্ল্যাটফর্ম কমিশন, উইথড্রয়াল রিকোয়েস্ট, নগদ বকেয়া ও লেজার অডিট পরিচালনা করুন।'
        : 'Manage platform commissions, payout approvals, cash reconciliation, and reserve balances.'
    },
    rules: {
      title: isBangla ? 'কেন্দ্রীয় নীতিমালা ও প্রাইসিং কন্ট্রোল' : 'Platform Rules & Pricing Control',
      subtitle: isBangla
        ? 'সার্ভিস ক্যাটালগ, কমিশন হার, রিজার্ভ ব্যালেন্স সীমা ও পেমেন্ট মেথড নির্ধারণ করুন।'
        : 'Configure service pricing rules, commission tiers, reserve limits, and payment settings.'
    },
    categories: {
      title: isBangla ? 'সার্ভিস ক্যাটাগরি ও স্ট্যান্ডার্ড ট্যারিফ' : 'Service Categories & Tariff Matrix',
      subtitle: isBangla
        ? 'প্রতিটি সার্ভিস ক্যাটাগরির প্রারম্ভিক মূল্য এবং সক্রিয় টেকনিশিয়ান কাভারেজ দেখুন।'
        : 'Monitor service category baseline pricing and active technician distribution.'
    },
    profile: {
      title: isBangla ? 'অ্যাডমিন প্রোফাইল ও সিকিউরিটি সেটিংস' : 'Admin Profile & Security Settings',
      subtitle: isBangla
        ? 'আপনার অ্যাডমিন নাম, ফোন, ইমেইল, ছবি এবং পাসওয়ার্ড রিয়েল-টাইমে আপডেট করুন।'
        : 'Manage your admin credentials, profile photo, contact info, and security credentials.'
    }
  };

  const adminKpis: DashboardKpiItem[] = [
    {
      id: 'total-bookings',
      label: isBangla ? 'মোট সার্ভিস বুকিং' : 'Total Bookings',
      value: totalBookings,
      sublabel: isBangla ? 'সারা বাংলাদেশ (৬৪ জেলা)' : 'All-Bangladesh network',
      accent: 'neutral'
    },
    {
      id: 'verified-techs',
      label: isBangla ? 'ভেরিফায়েড মিস্ত্রি' : 'Verified Technicians',
      value: totalVerifiedTechs,
      sublabel: isBangla ? `মোট ${technicians.length} জনের মধ্যে` : `of ${technicians.length} registered`,
      accent: 'orange'
    },
    {
      id: 'open-disputes',
      label: isBangla ? 'বিচারাধীন অভিযোগ' : 'Open Complaints',
      value: openDisputes,
      sublabel: openDisputes > 0 ? (isBangla ? 'নিষ্পত্তি প্রয়োজন' : 'Needs review') : (isBangla ? 'সব নিষ্পন্ন' : 'All clear'),
      accent: 'rose'
    },
    {
      id: 'platform-revenue',
      label: isBangla ? 'প্ল্যাটফর্ম কমিশন আয়' : 'Platform Revenue',
      value: `৳${platformRevenue.toLocaleString()}`,
      sublabel: isBangla ? 'মোট সার্ভিস ভলিউম থেকে' : 'From gross volume',
      accent: 'emerald'
    }
  ];

  return (
    <>
      <DashboardShell
        portalLabel={isBangla ? 'অ্যাডমিন কন্ট্রোল' : 'Admin Operations'}
        userName={currentUser?.name || (isBangla ? 'প্ল্যাটফর্ম অ্যাডমিন' : 'Platform Admin')}
        userMeta={isBangla ? '৬৪ জেলা অপারেশনস হাব' : '64-District Operations Hub'}
        userAvatar={currentUser?.avatar}
        verifiedLabel={isBangla ? 'সুপার অ্যাডমিন' : 'Administrator'}
        isVerified
        navGroups={adminNavGroups}
        activeTab={activeTab}
        onSelectTab={(id) => setActiveTab(id as typeof activeTab)}
        activeSectionTitle={adminSectionMeta[activeTab].title}
        activeSectionSubtitle={adminSectionMeta[activeTab].subtitle}
        kpis={adminKpis}
        mobileStickyTopSlot={
          <div className="flex items-center justify-between gap-2 text-xs py-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="font-bold text-zinc-900 dark:text-white truncate text-[11px]">
                {isBangla ? 'অ্যাডমিন কন্ট্রোল প্যানেল' : 'Admin Operations Hub'}
              </span>
            </div>
            <span className="text-[10px] font-mono font-bold text-orange-600 dark:text-orange-400 tabular-nums">
              {bookings.length} {isBangla ? 'বুকিং' : 'Bookings'}
            </span>
          </div>
        }
        headerActions={
          <>
            <Link
              to="/map"
              className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-semibold text-xs hover:border-orange-500 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Map className="w-4 h-4 text-orange-500" />
              <span>{isBangla ? 'লাইভ ফ্লিট ম্যাপ' : 'Live Fleet Map'}</span>
            </Link>
            <Link
              to="/heatmap"
              className="px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-orange-600 hover:bg-zinc-800 dark:hover:bg-orange-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Flame className="w-4 h-4" />
              <span>{isBangla ? 'ডিমান্ড হিটম্যাপ' : 'Demand Heatmap'}</span>
            </Link>
          </>
        }
      >

      {/* TAB 1: TECHNICIAN VERIFICATION & KYC */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white">
                {isBangla ? 'মিস্ত্রি ভেরিফিকেশন ও এনআইডি অনুমোদন কেন্দ্র' : 'Technician KYC & Badge Management'}
              </h3>
              <p className="text-xs text-zinc-500">
                {isBangla ? 'এনআইডি, ফোন ও স্কিল যাচাই করে প্ল্যাটফর্ম ট্রাস্ট ব্যাজ প্রদান করুন।' : 'Toggle verification status for phone, NID, and skill testing.'}
              </p>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
              <input
                type="text"
                value={techSearch}
                onChange={(e) => setTechSearch(e.target.value)}
                placeholder={isBangla ? 'নাম বা এলাকা দিয়ে খুঁজুন...' : 'Search pro by name/area...'}
                className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-stone-50 dark:bg-zinc-800/60 border-b border-zinc-200 dark:border-zinc-800 font-bold text-zinc-600 dark:text-zinc-400">
                    <th className="p-2.5 sm:p-4">{isBangla ? 'টেকনিশিয়ান' : 'Technician'}</th>
                    <th className="p-2.5 sm:p-4">{isBangla ? 'বায়োডাটা %' : 'Profile %'}</th>
                    <th className="p-2.5 sm:p-4">{isBangla ? 'ফোন যাচাই' : 'Phone'}</th>
                    <th className="p-2.5 sm:p-4">{isBangla ? 'এনআইডি (NID)' : 'NID'}</th>
                    <th className="p-2.5 sm:p-4">{isBangla ? 'স্কিল টেস্ট' : 'Skill Test'}</th>
                    <th className="p-2.5 sm:p-4">{isBangla ? 'প্ল্যাটফর্ম ব্যাজ' : 'Platform Badge'}</th>
                    <th className="p-2.5 sm:p-4 text-right">{isBangla ? 'রেটিং / কাজ' : 'Rating / Jobs'}</th>
                    <th className="p-2.5 sm:p-4 text-center">{isBangla ? 'তথ্য ও অ্যাকশন' : 'Inspect & Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {filteredTechs.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-xs text-zinc-500">
                        {isBangla ? 'কোনো টেকনিশিয়ান পাওয়া যায়নি।' : 'No technicians found.'}
                      </td>
                    </tr>
                  ) : filteredTechs.map((tech) => {
                    const comp = calculateTechnicianCompletion(tech);
                    const hasBothNid = !!(tech.nidFrontImage && tech.nidBackImage);
                    return (
                      <tr key={tech.id} className="hover:bg-stone-50/50 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            {tech.avatar?.trim() ? (
                              <img src={tech.avatar.trim()} alt={tech.name} referrerPolicy="no-referrer" className="w-10 h-10 rounded-xl object-cover border border-orange-500/20 shrink-0" />
                            ) : (
                              <div className="w-10 h-10 rounded-xl bg-orange-600 text-white font-black flex items-center justify-center border border-orange-500/20 shrink-0">
                                {(tech.name || 'T').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-zinc-900 dark:text-white flex flex-wrap items-center gap-1.5">
                                <span>{tech.name}</span>
                                {tech.platformVerified && <span className="text-blue-500 font-bold">✓</span>}
                                {!tech.skillVerified && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 text-[9px] font-black">
                                    {isBangla ? 'নতুন' : 'New'}
                                  </span>
                                )}
                                {tech.isBlocked && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-[9px] font-black">
                                    🚫 {isBangla ? 'ব্লককৃত' : 'Blocked'}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-400">
                                📍 {tech.primaryArea ? `${tech.primaryArea}, ` : ''}
                                {tech.district || tech.city || (isBangla ? 'ঠিকানা নেই' : 'No address')} · 📞 {tech.phone}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Biodata Completion % */}
                        <td className="p-4">
                          <div className="w-24 space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-black tabular-nums">
                              <span className={comp.isMinReady ? 'text-emerald-600' : 'text-amber-600'}>
                                {comp.percent}%
                              </span>
                              <span className="text-[9px] text-zinc-400">
                                {hasBothNid || tech.nidVerified ? 'NID ✓' : isBangla ? 'NID বাকি' : 'NID Pending'}
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${comp.isMinReady ? 'bg-emerald-500' : 'bg-orange-500'}`}
                                style={{ width: `${comp.percent}%` }}
                              />
                            </div>
                          </div>
                        </td>

                        {/* Phone Verified Toggle */}
                        <td className="p-4">
                          <button
                            onClick={() => verifyTechnicianField(tech.id, 'phoneVerified', !tech.phoneVerified)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                              tech.phoneVerified ? 'bg-emerald-500/15 text-emerald-600' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {tech.phoneVerified ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            <span>
                              {tech.phoneVerified
                                ? isBangla
                                  ? 'যাচাইকৃত'
                                  : 'Verified'
                                : isBangla
                                ? 'অননুমোদিত'
                                : 'Unverified'}
                            </span>
                          </button>
                        </td>

                        {/* NID Verified Toggle */}
                        <td className="p-4">
                          <button
                            onClick={() => verifyTechnicianField(tech.id, 'nidVerified', !tech.nidVerified)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                              tech.nidVerified ? 'bg-emerald-500/15 text-emerald-600' : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400'
                            }`}
                          >
                            {tech.nidVerified ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            <span>
                              {tech.nidVerified
                                ? isBangla
                                  ? 'NID ভেরিফায়েড'
                                  : 'NID Verified'
                                : isBangla
                                ? 'পেন্ডিং'
                                : 'Pending'}
                            </span>
                          </button>
                        </td>

                        {/* Skill Verified Toggle */}
                        <td className="p-4">
                          <button
                            onClick={() => verifyTechnicianField(tech.id, 'skillVerified', !tech.skillVerified)}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                              tech.skillVerified ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'
                            }`}
                          >
                            {tech.skillVerified ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                            <span>
                              {tech.skillVerified
                                ? isBangla
                                  ? 'দক্ষতা উত্তীর্ণ'
                                  : 'Skill Passed'
                                : isBangla
                                ? 'পরীক্ষা বাকি'
                                : 'Pending Test'}
                            </span>
                          </button>
                        </td>

                        {/* Platform Verified Badge Toggle */}
                        <td className="p-4">
                          <button
                            onClick={() => verifyTechnicianField(tech.id, 'platformVerified', !tech.platformVerified)}
                            className={`px-3 py-1 rounded-xl font-black text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                              tech.platformVerified
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>
                              {tech.platformVerified
                                ? isBangla
                                  ? 'ভেরিফায়েড প্রো'
                                  : 'Verified Pro'
                                : isBangla
                                ? 'ব্যাজ নেই'
                                : 'No Badge'}
                            </span>
                          </button>
                        </td>

                        <td className="p-4 text-right">
                          <div className="font-bold text-amber-500">★ {tech.rating}</div>
                          <div className="text-[10px] text-zinc-400">
                            {tech.completedJobs} {isBangla ? 'কাজ সম্পন্ন' : 'jobs done'}
                          </div>
                        </td>

                        {/* Inspect, Report, Block/Unblock & Delete Action Buttons */}
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setInspectTechId(tech.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 font-bold text-[11px] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
                              title={isBangla ? 'সম্পূর্ণ বায়োডাটা ও NID দেখুন' : 'Inspect Full Biodata & NID'}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{isBangla ? 'বিস্তারিত ও NID' : 'Inspect'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTechToReport(tech);
                                setReportReasonInput(isBangla ? 'গ্রাহকের সাথে অসদাচরণ / নীতিমালা ভঙ্গ' : 'Policy Violation / Misconduct');
                                setReportDescInput('');
                              }}
                              className="p-2 rounded-xl text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 border border-amber-200/70 dark:border-amber-900/40 transition-colors cursor-pointer"
                              title={isBangla ? 'রিপোর্ট / সতর্কবার্তা পাঠান' : 'Report / Warn Technician'}
                              aria-label={isBangla ? 'রিপোর্ট' : 'Report Technician'}
                            >
                              <Flag className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTechToBlock(tech);
                                setBlockReasonInput(tech.blockedReason || '');
                              }}
                              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                                tech.isBlocked
                                  ? 'text-emerald-600 border-emerald-200 dark:border-emerald-900/40 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                  : 'text-rose-600 border-rose-200 dark:border-rose-900/40 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                              }`}
                              title={
                                tech.isBlocked
                                  ? isBangla ? 'টেকনিশিয়ান আনব্লক করুন' : 'Unblock Technician'
                                  : isBangla ? 'টেকনিশিয়ান ব্লক করুন' : 'Block Technician'
                              }
                              aria-label={tech.isBlocked ? 'Unblock Technician' : 'Block Technician'}
                            >
                              {tech.isBlocked ? <Unlock className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setTechToDelete(tech)}
                              className="p-2 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title={isBangla ? 'মিস্ত্রি মুছে ফেলুন' : 'Delete Technician'}
                              aria-label={isBangla ? 'মিস্ত্রি মুছে ফেলুন' : 'Delete Technician'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ALL BOOKINGS MONITOR */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white">
                {isBangla ? 'প্ল্যাটফর্মের সকল ডিসপ্যাচ ও বুকিং লাইভ মনিটর' : 'All Bookings Live Monitor'}
              </h3>
              <p className="text-xs text-zinc-500">
                {isBangla ? `মোট ${bookings.length}টি ডিসপ্যাচ রেকর্ড করা হয়েছে` : `${bookings.length} total dispatches recorded`}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <select
                value={bookingFilterStatus}
                onChange={(e) => setBookingFilterStatus(e.target.value)}
                className="px-3 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              >
                <option value="ALL">{isBangla ? 'সকল স্ট্যাটাস' : 'All Statuses'}</option>
                <option value="REQUESTED">{isBangla ? 'অনুরোধকৃত' : 'Requested'}</option>
                <option value="IN_PROGRESS">{isBangla ? 'চলমান' : 'In Progress'}</option>
                <option value="COMPLETED">{isBangla ? 'সম্পন্ন' : 'Completed'}</option>
                <option value="CANCELLED">{isBangla ? 'বাতিলকৃত' : 'Cancelled'}</option>
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {filteredBookings.length === 0 ? (
                <div className="p-8 text-center text-xs text-zinc-500">
                  {isBangla ? 'এখনো কোনো বুকিং পাওয়া যায়নি।' : 'No bookings found.'}
                </div>
              ) : filteredBookings.map((b) => (
                <div key={b.id} className="p-4 sm:p-5 flex flex-col sm:flex-row justify-between sm:items-center gap-3 hover:bg-stone-50 dark:hover:bg-zinc-800/40">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-xs text-orange-600">
                        #{b.bookingNumber}
                      </span>
                      <StatusBadge status={b.status} />
                    </div>
                    <h4 className="font-black text-xs sm:text-sm text-zinc-900 dark:text-white">
                      {isBangla ? b.serviceNameBn : b.serviceNameEn}
                    </h4>
                    <p className="text-xs text-zinc-500">
                      {isBangla ? 'গ্রাহক:' : 'Customer:'}{' '}
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">{b.customerName}</span> ({b.customerArea}) ·{' '}
                      {isBangla ? 'টেকনিশিয়ান:' : 'Technician:'}{' '}
                      <span className="font-bold text-zinc-800 dark:text-zinc-200">{b.technicianName}</span>
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0">
                    <div className="text-right">
                      <div className="font-black text-emerald-600 text-sm">৳{b.finalTotal || b.estimatedTotalMax}</div>
                      <div className="text-[10px] text-zinc-400">{b.paymentStatus}</div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/booking/${b.id}`}
                        className="px-3 py-1.5 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        {isBangla ? 'বিস্তারিত' : 'View'}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setBookingToDelete(b)}
                        title={isBangla ? 'বুকিং মুছুন' : 'Delete Booking'}
                        aria-label={isBangla ? 'বুকিং মুছুন' : 'Delete Booking'}
                        className="p-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: DISPUTES & COMPLAINTS */}
      {activeTab === 'disputes' && (
        <div className="space-y-4">
          <div>
            <h3 className="text-base font-black text-zinc-900 dark:text-white">
              {isBangla ? 'গ্রাহক ও টেকনিশিয়ান বিরোধ নিষ্পত্তি কেন্দ্র' : 'Dispute & Complaint Resolution'}
            </h3>
            <p className="text-xs text-zinc-500">
              {isBangla ? 'অভিযোগ পর্যালোচনা করে সমাধান দিন বা রিফান্ড ইস্যু করুন।' : 'Review customer dispute cases and issue administrative resolution.'}
            </p>
          </div>

          <div className="space-y-3">
            {reports.length === 0 ? (
              <div className="p-8 text-center rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-500">
                {isBangla ? 'বর্তমানে কোনো অভিযোগ বা ডিসপুট নেই।' : 'No open disputes or reports.'}
              </div>
            ) : reports.map((rep) => (
              <div
                key={rep.id}
                className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-rose-600">
                      {isBangla ? `অভিযোগ #${rep.id}` : `Dispute #${rep.id}`}
                    </span>
                    <span className="text-xs text-zinc-400 font-mono">
                      ({isBangla ? `বুকিং #${rep.bookingNumber}` : `Booking #${rep.bookingNumber}`})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                      rep.status === 'OPEN' ? 'bg-rose-500/20 text-rose-600 border border-rose-500/30' : 'bg-emerald-500/15 text-emerald-600'
                    }`}>
                      {rep.status === 'OPEN'
                        ? isBangla
                          ? 'চলমান'
                          : 'OPEN'
                        : isBangla
                        ? 'নিষ্পত্তি হয়েছে'
                        : 'RESOLVED'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setReportToDelete(rep)}
                      title={isBangla ? 'অভিযোগ মুছুন' : 'Delete Dispute'}
                      aria-label={isBangla ? 'অভিযোগ মুছুন' : 'Delete Dispute'}
                      className="p-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-xs space-y-1">
                  <div>
                    {isBangla ? 'অভিযোগকারী:' : 'Complainant:'}{' '}
                    <span className="font-bold text-zinc-900 dark:text-white">{rep.reporterName}</span> ({rep.reporterRole})
                  </div>
                  <div>
                    {isBangla ? 'যার বিরুদ্ধে অভিযোগ:' : 'Reported Against:'}{' '}
                    <span className="font-bold text-zinc-900 dark:text-white">{rep.targetName}</span> ({rep.targetRole})
                  </div>
                  <div className="text-zinc-500">
                    {isBangla ? 'অভিযোগের কারণ:' : 'Reason:'}{' '}
                    <span className="font-semibold text-rose-600">{rep.reason}</span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-stone-50 dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 italic border border-zinc-200 dark:border-zinc-700">
                  "{rep.description}"
                </div>

                {rep.evidenceUrls && rep.evidenceUrls.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-zinc-500">
                      {isBangla ? 'সংযুক্ত প্রমাণ:' : 'Evidence:'}
                    </span>
                    {rep.evidenceUrls.map((url, idx) => (
                      <a key={idx} href={url} target="_blank" rel="noreferrer" className="w-14 h-14 rounded-xl overflow-hidden border border-orange-500/40 block">
                        <img src={url} alt={`Dispute evidence ${idx + 1}`} className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <Link
                    to={`/booking/${rep.bookingId}`}
                    className="text-xs font-bold text-orange-600 dark:text-orange-400 hover:underline"
                  >
                    {isBangla ? 'পূর্ণ অডিট টাইমলাইন দেখুন →' : 'View Immutable Timeline →'}
                  </Link>

                  {rep.adminResolution ? (
                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-bold w-full">
                      ✅ {isBangla ? 'নিষ্পত্তি নোট:' : 'Resolution Note:'} {rep.adminResolution}
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setResolutionOutcome('COMPLETED');
                        setActiveReportId(rep.id);
                      }}
                      className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-xs cursor-pointer"
                    >
                      {isBangla ? 'অভিযোগ সমাধান করুন' : 'Resolve Dispute'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: WARRANTY CLAIMS APPROVAL */}
      {activeTab === 'warranties' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white">
                {isBangla ? '৭-দিনের ফ্রি সার্ভিসিং ওয়ারেন্টি ক্লেইম অনুমোদন ও ডিসপ্যাচ' : 'Warranty Claims Approval & Technician Dispatch'}
              </h3>
              <p className="text-xs text-zinc-500">
                {isBangla
                  ? 'অ্যাপ্রুভ করলে ক্লেইমটি সরাসরি মূল টেকনিশিয়ানের ড্যাশবোর্ডে "ওয়ারেন্টি ক্লেইম" হিসেবে চলে যাবে।'
                  : 'Approving a claim routes it directly to the original technician for free warranty service.'}
              </p>
            </div>
            {pendingWarrantiesCount > 0 && (
              <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-xs font-black self-start">
                ⏳{' '}
                {isBangla
                  ? `${pendingWarrantiesCount} টি ক্লেইম অনুমোদনের অপেক্ষায়`
                  : `${pendingWarrantiesCount} claim(s) pending approval`}
              </span>
            )}
          </div>

          {warranties.length === 0 ? (
            <div className="p-7 sm:p-10 text-center bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 space-y-2">
              <ShieldCheck className="w-10 h-10 text-zinc-400 mx-auto" />
              <h4 className="font-bold text-sm text-zinc-900 dark:text-white">
                {isBangla ? 'কোনো ওয়ারেন্টি ক্লেইম জমা পড়েনি' : 'No warranty claims submitted yet'}
              </h4>
              <p className="text-xs text-zinc-500">
                {isBangla ? 'গ্রাহকরা কোনো সম্পন্ন কাজের ওপর ওয়ারেন্টি ক্লেইম করলে এখানে অনুমোদনের জন্য প্রদর্শিত হবে।' : 'Customer warranty claims will appear here for review.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {warranties.map((w) => {
                const relatedBooking = bookings.find(b => b.id === w.bookingId);
                const relatedTech = technicians.find(t => t.id === w.technicianId);
                const customerName = w.customerName || relatedBooking?.customerName || (isBangla ? 'গ্রাহক' : 'Customer');
                const customerPhone = w.customerPhone || relatedBooking?.customerPhone || '';
                const customerAddress = w.customerAddress || relatedBooking?.customerAddress || w.customerArea || relatedBooking?.customerArea || '';
                const techName = w.technicianName || relatedBooking?.technicianName || relatedTech?.name || (isBangla ? 'টেকনিশিয়ান' : 'Technician');
                const techPhone = w.technicianPhone || relatedBooking?.technicianPhone || relatedTech?.phone || '';

                const statusBadgeLabel: Record<WarrantyClaim['status'], string> = {
                  REQUESTED: isBangla ? 'অনুমোদনের অপেক্ষায় (Pending)' : 'Pending Approval',
                  APPROVED: isBangla ? 'অনুমোদিত · টেকনিশিয়ানের কাছে পাঠানো হয়েছে' : 'Approved · Sent to Technician',
                  ACCEPTED: isBangla ? 'টেকনিশিয়ান পিক করেছেন' : 'Accepted by Technician',
                  ON_THE_WAY: isBangla ? 'টেকনিশিয়ান পথে আছেন' : 'Technician On The Way',
                  RESOLVED: isBangla ? 'সার্ভিস সম্পন্ন (Resolved)' : 'Resolved',
                  REJECTED: isBangla ? 'প্রত্যাখ্যাত' : 'Rejected',
                };

                const statusBadgeStyle: Record<WarrantyClaim['status'], string> = {
                  REQUESTED: 'bg-amber-500/15 text-amber-600 border border-amber-500/30',
                  APPROVED: 'bg-blue-500/15 text-blue-600 border border-blue-500/30',
                  ACCEPTED: 'bg-indigo-500/15 text-indigo-600 border border-indigo-500/30',
                  ON_THE_WAY: 'bg-orange-500/15 text-orange-600 border border-orange-500/30',
                  RESOLVED: 'bg-emerald-500/15 text-emerald-600 border border-emerald-500/30',
                  REJECTED: 'bg-rose-500/15 text-rose-600 border border-rose-500/30'
                };

                const defaultApprovalPlaceholder = isBangla
                  ? 'অনুমোদিত - টেকনিশিয়ানকে ফ্রি ওয়ারেন্টি সার্ভিসের জন্য পাঠানো হয়েছে।'
                  : 'Approved - Dispatched to the original technician for free warranty service.';

                return (
                  <div key={w.id} className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-3.5 sm:space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 rounded-lg bg-orange-500/10 text-orange-600 font-mono text-xs font-black">
                          {isBangla ? `ওয়্যারেন্টি আইডি: #${w.id}` : `Warranty ID: #${w.id}`}
                        </span>
                        <span className="text-xs text-zinc-500 font-mono font-bold">
                          {isBangla ? `সার্ভিস নং: #${w.bookingNumber}` : `Booking No: #${w.bookingNumber}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <span className={`px-3 py-1 rounded-full text-[11px] font-black ${statusBadgeStyle[w.status]}`}>
                          {statusBadgeLabel[w.status]}
                        </span>
                        <button
                          type="button"
                          onClick={() => setWarrantyToDelete(w)}
                          title={isBangla ? 'ক্লেইম মুছুন' : 'Delete Claim'}
                          aria-label={isBangla ? 'ক্লেইম মুছুন' : 'Delete Claim'}
                          className="p-1.5 rounded-xl border border-rose-200 dark:border-rose-900/50 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/60 space-y-1">
                        <div className="text-[11px] font-bold text-zinc-400 uppercase">
                          {isBangla ? 'গ্রাহকের তথ্য' : 'Customer Info'}
                        </div>
                        <div className="font-black text-zinc-900 dark:text-white">{customerName}</div>
                        {customerPhone && <div className="text-zinc-600 dark:text-zinc-300">📞 {customerPhone}</div>}
                        {customerAddress && <div className="text-zinc-500">📍 {customerAddress}</div>}
                      </div>

                      <div className="p-3.5 rounded-2xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900/40 space-y-1">
                        <div className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase flex items-center gap-1">
                          <Wrench className="w-3.5 h-3.5" />
                          <span>
                            {isBangla
                              ? 'নির্ধারিত টেকনিশিয়ান (যার কাছে কাজ যাবে)'
                              : 'Assigned Technician (Direct Dispatch)'}
                          </span>
                        </div>
                        <div className="font-black text-zinc-900 dark:text-white">{techName}</div>
                        {techPhone && <div className="text-zinc-600 dark:text-zinc-300">📞 {techPhone}</div>}
                        <div className="text-[11px] text-zinc-500">
                          {isBangla ? 'সার্ভিস:' : 'Service:'}{' '}
                          <span className="font-bold text-zinc-800 dark:text-zinc-200">{w.serviceName}</span> ·{' '}
                          {isBangla ? 'তারিখ:' : 'Date:'} {w.requestDate}
                        </div>
                      </div>
                    </div>

                    <p className="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 italic border border-zinc-200 dark:border-zinc-700">
                      {isBangla ? 'সমস্যার বিবরণ:' : 'Issue Description:'} "{w.issueDescription}"
                    </p>

                    {w.status === 'REQUESTED' ? (
                      <div className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                        <div>
                          <label className="block text-[11px] font-bold text-zinc-600 dark:text-zinc-400 mb-1">
                            {isBangla
                              ? 'অ্যাডমিন অনুমোদন নোট / টেকনিশিয়ানের জন্য নির্দেশনা:'
                              : 'Admin Approval Note / Technician Instructions:'}
                          </label>
                          <input
                            type="text"
                            value={warrantyNotes[w.id] ?? ''}
                            placeholder={defaultApprovalPlaceholder}
                            onChange={(e) => setWarrantyNotes(prev => ({ ...prev, [w.id]: e.target.value }))}
                            className="w-full px-3 py-2 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            onClick={() => handleRejectWarranty(w)}
                            className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            {isBangla ? 'প্রত্যাখ্যান' : 'Reject'}
                          </button>
                          <button
                            onClick={() => handleApproveWarranty(w)}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black shadow-md shadow-emerald-600/20 cursor-pointer flex items-center gap-1.5"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>
                              {isBangla ? `অ্যাপ্রুভ ও ${techName}-কে পাঠান` : `Approve & Dispatch to ${techName}`}
                            </span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs">
                        {w.adminNote && (
                          <div className="text-emerald-600 dark:text-emerald-400 font-bold">
                            ✅ {isBangla ? 'অ্যাডমিন নোট:' : 'Admin Note:'} {w.adminNote}
                          </div>
                        )}
                        {w.technicianNote && (
                          <div className="text-blue-600 dark:text-blue-400 font-bold">
                            🔧 {isBangla ? 'টেকনিশিয়ান আপডেট:' : 'Technician Update:'} {w.technicianNote}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CATEGORIES & TARIFFS */}
      {activeTab === 'categories' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white">
                {isBangla ? 'সার্ভিস ক্যাটাগরি ও স্ট্যান্ডার্ড ট্যারিফ রেট' : 'Service Categories & Tariff Matrix'}
              </h3>
              <p className="text-xs text-zinc-500">
                {isBangla ? 'প্ল্যাটফর্মের ক্যাটাগরি যোগ, আপডেট এবং ডিলিট করুন (রিয়েল-টাইম ফায়ারবেস সিঙ্ক)।' : 'Create, update, or delete service categories synced live with Firebase Firestore.'}
              </p>
            </div>
            <button
              type="button"
              onClick={openAddCategoryModal}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isBangla ? 'নতুন ক্যাটাগরি যোগ করুন' : 'Add Category'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {categories.map((cat) => {
              const IconComp = ADMIN_CATEGORY_ICON_MAP[cat.icon];
              const liveTechCount = technicians.filter(
                (t) => !t.isBlocked && techMatchesCategory(t, cat)
              ).length;
              return (
                <div key={cat.id} className="p-3.5 sm:p-5 rounded-2xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-2.5 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="w-9 h-9 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xl">
                        {IconComp ? <IconComp className="w-5 h-5" /> : (cat.icon || '🔧')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                          liveTechCount > 0
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
                        }`}>
                          {isBangla ? `${toBengaliNumber(liveTechCount)} মিস্ত্রি` : `${liveTechCount} Pros`}
                        </span>
                        <button
                          type="button"
                          onClick={() => openEditCategoryModal(cat)}
                          title={isBangla ? 'সম্পাদনা' : 'Edit Category'}
                          aria-label={isBangla ? 'সম্পাদনা' : 'Edit Category'}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-zinc-800 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setCatToDelete(cat)}
                          title={isBangla ? 'ডিলিট' : 'Delete Category'}
                          aria-label={isBangla ? 'ডিলিট' : 'Delete Category'}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <h4 className="font-extrabold text-sm text-zinc-900 dark:text-white">
                      {isBangla ? cat.nameBn : cat.nameEn}
                    </h4>
                    <p className="text-xs text-zinc-500 line-clamp-2">
                      {isBangla ? cat.descriptionBn : cat.descriptionEn}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <span className="text-zinc-500">{isBangla ? 'শুরু মূল্য:' : 'Starting at:'}</span>
                    <span className="font-black text-emerald-600">৳{cat.startingPrice}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 8: ADMIN PROFILE EDIT */}
      {activeTab === 'profile' && (
        <div className="max-w-2xl bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-6 shadow-xs space-y-6">
          <div className="flex items-center gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
            {adminAvatar?.trim() ? (
              <img src={adminAvatar.trim()} alt={adminName} referrerPolicy="no-referrer" className="w-16 h-16 rounded-2xl object-cover border-2 border-orange-500 shadow-sm shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-orange-600 text-white font-black text-xl flex items-center justify-center border-2 border-orange-500 shadow-sm shrink-0">
                {(adminName || 'A').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h3 className="text-base font-black text-zinc-900 dark:text-white">{adminName}</h3>
              <p className="text-xs text-zinc-500">{currentUser?.email} · <span className="text-orange-600 font-bold">System Administrator</span></p>
            </div>
          </div>

          <form onSubmit={handleSaveAdminProfile} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                {isBangla ? 'অ্যাডমিনের নাম (Full Name)' : 'Admin Full Name'}
              </label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-white font-semibold"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {isBangla ? 'অ্যাডমিন লগইন ইমেইল' : 'Admin Login Email'}
                </label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="admin@servexa.com"
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-white font-semibold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {isBangla ? 'মোবাইল নম্বর' : 'Phone Number'}
                </label>
                <input
                  type="text"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder="+8801700000000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-white font-semibold"
                />
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-black text-zinc-800 dark:text-zinc-200">
                  <Lock className="w-3.5 h-3.5 text-orange-500" />
                  <span>{isBangla ? 'লগইন পাসওয়ার্ড পরিবর্তন (ঐচ্ছিক)' : 'Change Login Password (Optional)'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAdminPassword((prev) => !prev)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500 hover:text-orange-600 cursor-pointer"
                >
                  {showAdminPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showAdminPassword ? (isBangla ? 'লুকান' : 'Hide') : (isBangla ? 'দেখুন' : 'Show')}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    {isBangla ? 'নতুন পাসওয়ার্ড' : 'New Password'}
                  </label>
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminNewPassword}
                    onChange={(e) => setAdminNewPassword(e.target.value)}
                    placeholder={isBangla ? 'কমপক্ষে ৬ অক্ষর' : 'Minimum 6 characters'}
                    autoComplete="new-password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                    {isBangla ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm New Password'}
                  </label>
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminConfirmPassword}
                    onChange={(e) => setAdminConfirmPassword(e.target.value)}
                    placeholder={isBangla ? 'পুনরায় নতুন পাসওয়ার্ড লিখুন' : 'Re-enter new password'}
                    autoComplete="new-password"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {isBangla ? 'শহর / জেলা' : 'City / District'}
                </label>
                <input
                  type="text"
                  value={adminCity}
                  onChange={(e) => setAdminCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {isBangla ? 'এলাকা' : 'Area'}
                </label>
                <input
                  type="text"
                  value={adminArea}
                  onChange={(e) => setAdminArea(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-3">
              <ImageUploader
                currentImage={adminAvatar}
                onImageChange={(url) => void handleAdminAvatarChange(url)}
                onRemove={() => void handleAdminAvatarChange('')}
                label={isBangla ? 'অ্যাডমিন প্রোফাইল ছবি আপলোড করুন' : 'Upload Admin Profile Photo'}
                shape="circle"
              />
              <div>
                <label className="block font-bold text-zinc-700 dark:text-zinc-300 mb-1">
                  {isBangla ? 'অথবা ছবির URL দিন (ঐচ্ছিক)' : 'Or Profile Photo URL (Optional)'}
                </label>
                <input
                  type="text"
                  value={adminAvatar}
                  onChange={(e) => setAdminAvatar(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-white font-mono text-[11px]"
                />
              </div>
            </div>

            {profileToast && (
              <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 font-bold">
                ✓ {profileToast}
              </div>
            )}

            {profileErrorToast && (
              <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 font-bold">
                ⚠️ {profileErrorToast}
              </div>
            )}

            <div className="flex justify-end pt-3">
              <button
                type="submit"
                disabled={savingAdminProfile}
                className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-60 text-white font-black shadow-md cursor-pointer"
              >
                {savingAdminProfile
                  ? isBangla
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : isBangla
                  ? 'প্রোফাইল পরিবর্তন সংরক্ষণ করুন'
                  : 'Save Profile Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 6: CENTRAL RULES, PRICING & GOVERNANCE */}
      {activeTab === 'rules' && <AdminRulesManagement />}

      {/* TAB 7: FINANCIAL MANAGEMENT, WITHDRAWALS & CASH RECONCILIATION */}
      {activeTab === 'finance' && <AdminFinancialDashboard />}

      {/* TAB 8: LIVE FLEET MAP */}
      {activeTab === 'fleet_map' && (
        <div className="bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
          <TechnicianMap mode="embedded" height="600px" />
        </div>
      )}

      {/* Dispute Resolution Modal */}
      {activeReportId && (
        <div className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-lg max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in fade-in">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="font-black text-sm text-zinc-900 dark:text-white">
                {isBangla ? 'অ্যাডমিন বিরোধ নিষ্পত্তি নোট' : 'Admin Dispute Resolution Note'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveReportId(null)}
                aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs">
              <div>
                <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1.5">
                  {isBangla ? 'বুকিংয়ের পরবর্তী স্ট্যাটাস:' : 'Resulting Booking Status:'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'COMPLETED' as const, labelBn: 'সম্পন্ন (Completed)', labelEn: 'Mark Completed' },
                    { value: 'CANCELLED' as const, labelBn: 'বাতিল (Cancelled)', labelEn: 'Cancel Booking' },
                    { value: 'DISPUTED' as const, labelBn: 'ডিসপুট বহাল রাখুন', labelEn: 'Keep Disputed' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setResolutionOutcome(opt.value)}
                      className={`px-2.5 py-2 rounded-xl border font-bold text-[11px] cursor-pointer transition-colors ${
                        resolutionOutcome === opt.value
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-stone-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {isBangla ? opt.labelBn : opt.labelEn}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                  {isBangla ? 'অ্যাডমিন সিদ্ধান্ত ও সমঝোতা নোট:' : 'Admin Decision & Settlement Note:'}
                </label>
                <textarea
                  rows={4}
                  required
                  value={resolutionInput}
                  onChange={(e) => setResolutionInput(e.target.value)}
                  placeholder={
                    isBangla
                      ? 'উভয় পক্ষের সাথে কথা বলে মিস্ত্রিকে অতিরিক্ত ২০০ টাকা গ্রাহককে ফেরত দেওয়ার নির্দেশ প্রদান করা হয়েছে এবং বিষয়টি মীমাংসিত...'
                      : 'Spoke with both parties, instructed a ৳200 refund to the customer, and marked the dispute resolved...'
                  }
                  className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                />
              </div>
            </div>

            <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900 text-xs">
              <button type="button" onClick={() => setActiveReportId(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer">
                {isBangla ? 'বন্ধ করুন' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => handleResolveReportSubmit(activeReportId)}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black shadow-md cursor-pointer"
              >
                {isBangla ? 'মীমাংসা নিশ্চিত করুন (Resolve)' : 'Confirm Resolution'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report / Warn Technician Modal */}
      {techToReport && (
        <div className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in fade-in">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2 text-amber-600">
                <Flag className="w-4 h-4 shrink-0" />
                <h3 className="font-black text-sm text-zinc-900 dark:text-white">
                  {isBangla ? 'টেকনিশিয়ানের বিরুদ্ধে রিপোর্ট / সতর্কবার্তা' : 'Report / Warn Technician'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTechToReport(null)}
                aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReportTechnician} className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 font-semibold">
                  {isBangla ? 'লক্ষ্য টেকনিশিয়ান:' : 'Target Technician:'} <span className="font-black">{techToReport.name}</span> ({techToReport.phone})
                </div>
                <div>
                  <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                    {isBangla ? 'রিপোর্টের কারণ:' : 'Report Reason:'}
                  </label>
                  <select
                    value={reportReasonInput}
                    onChange={(e) => setReportReasonInput(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 font-bold"
                  >
                    <option value={isBangla ? 'গ্রাহকের সাথে অসদাচরণ / নীতিমালা ভঙ্গ' : 'Customer Misconduct / Policy Violation'} className="bg-white dark:bg-zinc-900">
                      {isBangla ? 'গ্রাহকের সাথে অসদাচরণ / নীতিমালা ভঙ্গ' : 'Customer Misconduct / Policy Violation'}
                    </option>
                    <option value={isBangla ? 'অতিরিক্ত টাকা দাবি / অননুমোদিত চার্জ' : 'Overcharging / Unauthorized Fee'} className="bg-white dark:bg-zinc-900">
                      {isBangla ? 'অতিরিক্ত টাকা দাবি / অননুমোদিত চার্জ' : 'Overcharging / Unauthorized Fee'}
                    </option>
                    <option value={isBangla ? 'ভুয়া বা অসম্পূর্ণ NID তথ্য' : 'Invalid or Suspicious NID Document'} className="bg-white dark:bg-zinc-900">
                      {isBangla ? 'ভুয়া বা অসম্পূর্ণ NID তথ্য' : 'Invalid or Suspicious NID Document'}
                    </option>
                    <option value={isBangla ? 'কাজ অসম্পূর্ণ রাখা / দেরিতে উপস্থিতি' : 'Incomplete Work / Repeated Delay'} className="bg-white dark:bg-zinc-900">
                      {isBangla ? 'কাজ অসম্পূর্ণ রাখা / দেরিতে উপস্থিতি' : 'Incomplete Work / Repeated Delay'}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                    {isBangla ? 'বিস্তারিত বিবরণ ও সতর্কবার্তা:' : 'Detailed Note / Warning Message:'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={reportDescInput}
                    onChange={(e) => setReportDescInput(e.target.value)}
                    placeholder={
                      isBangla
                        ? 'অভিযোগের বিস্তারিত লিখুন যা টেকনিশিয়ান নোটিফিকেশন ও ডিসপুট কেন্দ্রে সংরক্ষিত থাকবে...'
                        : 'Write details of this administrative report or warning...'
                    }
                    className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                  />
                </div>
              </div>
              <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900">
                <button type="button" onClick={() => setTechToReport(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer">
                  {isBangla ? 'বন্ধ করুন' : 'Close'}
                </button>
                <button type="submit" disabled={techActionSubmitting} className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-black cursor-pointer">
                  {techActionSubmitting
                    ? isBangla ? 'পাঠানো হচ্ছে...' : 'Submitting...'
                    : isBangla ? 'রিপোর্ট দাখিল করুন' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Block / Unblock Technician Modal */}
      {techToBlock && (
        <div className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in fade-in">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <div className={`flex items-center gap-2 ${techToBlock.isBlocked ? 'text-emerald-600' : 'text-rose-600'}`}>
                {techToBlock.isBlocked ? <Unlock className="w-4 h-4 shrink-0" /> : <Ban className="w-4 h-4 shrink-0" />}
                <h3 className="font-black text-sm text-zinc-900 dark:text-white">
                  {techToBlock.isBlocked
                    ? isBangla ? 'টেকনিশিয়ান আনব্লক করুন' : 'Unblock Technician'
                    : isBangla ? 'টেকনিশিয়ান ব্লক করুন' : 'Block Technician'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTechToBlock(null)}
                aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmBlockToggle} className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                <p className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  {techToBlock.isBlocked ? (
                    isBangla
                      ? `আপনি কি "${techToBlock.name}"-কে আনব্লক করতে চান? আনব্লক করলে তিনি পুনরায় বুকিং ও সার্চ তালিকায় প্রদর্শিত হবেন এবং কাজ করতে পারবেন।`
                      : `Restore "${techToBlock.name}" so they reappear in search/booking and can accept jobs again?`
                  ) : (
                    isBangla
                      ? `আপনি কি "${techToBlock.name}"-কে ব্লক করতে চান? ব্লক করলে তিনি নতুন কোনো কাজ নিতে পারবেন না এবং গ্রাহকের তালিকা থেকে লুকানো থাকবে।`
                      : `Block "${techToBlock.name}"? They will be hidden from customer discovery/booking and prevented from accepting jobs.`
                  )}
                </p>

                {!techToBlock.isBlocked && (
                  <div>
                    <label className="font-bold text-zinc-700 dark:text-zinc-300 block mb-1">
                      {isBangla ? 'ব্লক করার কারণ (টেকনিশিয়ান দেখতে পাবেন):' : 'Reason for Blocking (visible to technician):'}
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={blockReasonInput}
                      onChange={(e) => setBlockReasonInput(e.target.value)}
                      placeholder={
                        isBangla
                          ? 'যেমন: একাধিক গ্রাহকের অভিযোগ ও নীতিমালা লঙ্ঘন...'
                          : 'e.g., Multiple customer complaints & policy violation...'
                      }
                      className="w-full p-3 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                    />
                  </div>
                )}
              </div>
              <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900">
                <button type="button" onClick={() => setTechToBlock(null)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer">
                  {isBangla ? 'বন্ধ করুন' : 'Close'}
                </button>
                <button
                  type="submit"
                  disabled={techActionSubmitting}
                  className={`px-5 py-2 rounded-xl text-white font-black cursor-pointer ${
                    techToBlock.isBlocked ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                  }`}
                >
                  {techActionSubmitting
                    ? isBangla ? 'প্রক্রিয়াধীন...' : 'Processing...'
                    : techToBlock.isBlocked
                    ? isBangla ? 'হ্যাঁ, আনব্লক করুন' : 'Confirm Unblock'
                    : isBangla ? 'হ্যাঁ, ব্লক করুন' : 'Confirm Block'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Technician Confirmation Modal */}
      {techToDelete && (
        <div className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in fade-in">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5 text-rose-600">
                <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h3 className="font-black text-sm text-zinc-900 dark:text-white">
                  {isBangla ? 'টেকনিশিয়ান স্থায়ীভাবে ডিলিট করুন' : 'Delete Technician'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTechToDelete(null)}
                aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {isBangla ? (
                <>
                  আপনি কি নিশ্চিতভাবে <span className="font-bold text-zinc-900 dark:text-white">"{techToDelete.name}"</span> কে প্ল্যাটফর্ম থেকে মুছে ফেলতে চান? এটি মুছে ফেললে তার সকল তথ্য এবং সার্ভিস কভারেজ অপসারিত হবে।
                </>
              ) : (
                <>
                  Are you sure you want to permanently remove <span className="font-bold text-zinc-900 dark:text-white">"{techToDelete.name}"</span> from the platform? This removes their profile and service coverage.
                </>
              )}
            </div>

            <div className="shrink-0 flex items-center justify-end gap-2 px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900 text-xs">
              <button
                type="button"
                onClick={() => setTechToDelete(null)}
                className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 cursor-pointer"
              >
                {isBangla ? 'বন্ধ করুন' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const deletedName = techToDelete.name;
                  deleteTechnician(techToDelete.id);
                  setDeleteToast(
                    isBangla
                      ? `টেকনিশিয়ান ${deletedName} সফলভাবে প্ল্যাটফর্ম থেকে মুছে ফেলা হয়েছে।`
                      : `Technician ${deletedName} successfully removed from the platform.`
                  );
                  setTechToDelete(null);
                  setTimeout(() => setDeleteToast(null), 3500);
                }}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black shadow-md shadow-rose-600/20 cursor-pointer"
              >
                {isBangla ? 'হ্যাঁ, ডিলিট করুন' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Technician Full Biodata & NID Inspection Modal */}
      {inspectedTech && (() => {
        const comp = calculateTechnicianCompletion(inspectedTech);
        const missingLabels = isBangla ? comp.missingLabelsBn : comp.missingLabelsEn;
        return (
          <div className="fixed inset-0 z-[10050] bg-black/70 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
            <div className="w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in fade-in zoom-in-95">
              <div className="shrink-0 flex items-start justify-between gap-4 px-4 sm:px-6 py-4 border-b border-zinc-100 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <div className="flex items-center gap-3.5 min-w-0">
                  {inspectedTech.avatar?.trim() ? (
                    <img
                      src={inspectedTech.avatar.trim()}
                      alt={inspectedTech.name}
                      referrerPolicy="no-referrer"
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-orange-500 shadow-sm shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-orange-600 text-white font-black text-xl flex items-center justify-center border-2 border-orange-500 shadow-sm shrink-0">
                      {(inspectedTech.name || 'T').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black text-zinc-900 dark:text-white truncate">
                        {inspectedTech.name}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                        comp.isMinReady ? 'bg-emerald-500/15 text-emerald-600' : 'bg-amber-500/15 text-amber-600'
                      }`}>
                        {isBangla ? `বায়োডাটা ${comp.percent}% সম্পূর্ণ` : `Biodata ${comp.percent}% Complete`}
                      </span>
                      {inspectedTech.isBlocked && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 text-[10px] font-black">
                          🚫 {isBangla ? 'ব্লককৃত' : 'Blocked'}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5 truncate">
                      📞 {inspectedTech.phone} {inspectedTech.email ? `· ✉️ ${inspectedTech.email}` : ''}
                    </div>
                    <div className="text-xs text-zinc-500 mt-0.5 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                      <span className="truncate">
                        {[inspectedTech.primaryArea, inspectedTech.district || inspectedTech.city, inspectedTech.division].filter(Boolean).join(', ') ||
                          (isBangla ? 'লোকেশন যুক্ত করা হয়নি' : 'Location not added')}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectTechId(null)}
                  aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                  className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-5">
                {/* Completion Bar & Missing fields */}
                <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {isBangla ? 'প্রোফাইল ও কাগজপত্রের অগ্রগতি:' : 'Profile & Document Progress:'}
                    </span>
                    <span className={comp.isMinReady ? 'text-emerald-600' : 'text-orange-600'}>
                      {comp.completedCount}/{comp.totalCount} {isBangla ? 'ধাপ' : 'steps'} ({comp.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${comp.isComplete ? 'bg-emerald-500' : 'bg-orange-500'}`}
                      style={{ width: `${comp.percent}%` }}
                    />
                  </div>
                  {missingLabels.length > 0 && (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                      {isBangla ? 'বাকি থাকা তথ্য:' : 'Missing fields:'} {missingLabels.join(', ')}
                    </div>
                  )}
                </div>

                {/* Biodata & Tariff Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-2">
                    <div className="font-black text-zinc-800 dark:text-zinc-200">
                      {isBangla ? 'পেশাগত বায়োডাটা' : 'Professional Biodata'}
                    </div>
                    <div>
                      {isBangla ? 'অভিজ্ঞতা:' : 'Experience:'}{' '}
                      <span className="font-bold">
                        {inspectedTech.experienceYears || 0} {isBangla ? 'বছর' : 'years'}
                      </span>
                    </div>
                    <div>
                      {isBangla ? 'কাজের সময়সীমা:' : 'Working Hours:'}{' '}
                      <span className="font-bold">
                        {inspectedTech.workingHours || (isBangla ? 'নির্ধারিত নয়' : 'Not specified')}
                      </span>
                    </div>
                    <div>
                      {isBangla ? 'ভিজিটিং ফি:' : 'Visiting Fee:'}{' '}
                      <span className="font-bold">৳{inspectedTech.visitingFee || 0}</span> ·{' '}
                      {isBangla ? 'প্রারম্ভিক মূল্য:' : 'Starting Price:'}{' '}
                      <span className="font-bold">৳{inspectedTech.startingPrice || 0}</span>
                    </div>
                    <div>
                      {isBangla ? 'কভারেজ ব্যাসার্ধ:' : 'Coverage Radius:'}{' '}
                      <span className="font-bold">
                        {inspectedTech.serviceRadiusKm || 0} {isBangla ? 'কিমি' : 'km'}
                      </span>
                    </div>
                    <div>
                      {isBangla ? 'পোর্টফোলিও ছবি:' : 'Portfolio Photos:'}{' '}
                      <span className="font-bold">
                        {inspectedTech.portfolio?.length || 0}
                        {isBangla ? 'টি' : ''}
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 space-y-2">
                    <div className="font-black text-zinc-800 dark:text-zinc-200">
                      {isBangla ? 'বায়ো ও নির্ধারিত ক্যাটাগরি' : 'Bio & Assigned Categories'}
                    </div>
                    <p className="text-zinc-700 dark:text-zinc-300 font-semibold">
                      {(isBangla ? inspectedTech.bioBn : inspectedTech.bioEn || inspectedTech.bioBn) ||
                        (isBangla ? 'বায়ো যুক্ত করা হয়নি' : 'Bio not added')}
                    </p>
                    {(inspectedTech.aboutBn || inspectedTech.aboutEn) && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                        "{isBangla ? inspectedTech.aboutBn || inspectedTech.aboutEn : inspectedTech.aboutEn || inspectedTech.aboutBn}"
                      </p>
                    )}
                    <div className="pt-1">
                      <div className="text-[11px] font-bold text-zinc-500 mb-1.5">
                        {isBangla ? 'ক্যাটাগরি নির্ধারণ / পরিবর্তন করুন:' : 'Assign / Toggle Service Categories:'}
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                        {categories.map((cat) => {
                          const assigned = techMatchesCategory(inspectedTech, cat);
                          return (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => void handleToggleInspectedTechSkill(inspectedTech, cat)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                assigned
                                  ? 'bg-orange-600 text-white border-orange-600'
                                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700 hover:border-orange-500'
                              }`}
                            >
                              {assigned ? '✓ ' : '+ '}
                              {isBangla ? cat.nameBn : cat.nameEn}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* NID Front & Back Images */}
                <div className="space-y-2">
                  <div className="text-xs font-black text-zinc-900 dark:text-white flex items-center gap-1.5">
                    <FileCheck2 className="w-4 h-4 text-orange-500" />
                    <span>{isBangla ? 'জাতীয় পরিচয়পত্র (NID) যাচাইকরণ ছবি' : 'National ID (NID) Verification Photos'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800/50 space-y-2">
                      <div className="font-bold text-zinc-700 dark:text-zinc-300">
                        {isBangla ? 'NID সামনের অংশ (Front)' : 'NID Front Side'}
                      </div>
                      {inspectedTech.nidFrontImage?.trim() ? (
                        <img
                          src={inspectedTech.nidFrontImage.trim()}
                          alt="NID Front"
                          className="w-full h-40 object-cover rounded-xl border border-zinc-300 dark:border-zinc-700"
                        />
                      ) : (
                        <div className="h-32 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-400">
                          {isBangla ? 'সামনের অংশ আপলোড করা হয়নি' : 'Front image not uploaded'}
                        </div>
                      )}
                    </div>

                    <div className="p-3 rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800/50 space-y-2">
                      <div className="font-bold text-zinc-700 dark:text-zinc-300">
                        {isBangla ? 'NID পেছনের অংশ (Back)' : 'NID Back Side'}
                      </div>
                      {inspectedTech.nidBackImage?.trim() ? (
                        <img
                          src={inspectedTech.nidBackImage.trim()}
                          alt="NID Back"
                          className="w-full h-40 object-cover rounded-xl border border-zinc-300 dark:border-zinc-700"
                        />
                      ) : (
                        <div className="h-32 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-center text-zinc-400">
                          {isBangla ? 'পেছনের অংশ আপলোড করা হয়নি' : 'Back image not uploaded'}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Admin Verification Toggles & 1-Click Pass */}
                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => verifyTechnicianField(inspectedTech.id, 'nidVerified', !inspectedTech.nidVerified)}
                      className={`px-3 py-2 rounded-xl font-bold cursor-pointer border ${
                        inspectedTech.nidVerified
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      {inspectedTech.nidVerified
                        ? isBangla ? '✓ NID ভেরিফায়েড' : '✓ NID Verified'
                        : isBangla ? 'NID ভেরিফাই করুন' : 'Verify NID'}
                    </button>

                    <button
                      type="button"
                      onClick={() => verifyTechnicianField(inspectedTech.id, 'skillVerified', !inspectedTech.skillVerified)}
                      className={`px-3 py-2 rounded-xl font-bold cursor-pointer border ${
                        inspectedTech.skillVerified
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-amber-500 text-white border-amber-500'
                      }`}
                    >
                      {inspectedTech.skillVerified
                        ? isBangla ? '✓ দক্ষতা উত্তীর্ণ' : '✓ Skill Passed'
                        : isBangla ? 'দক্ষতা উত্তীর্ণ করুন' : 'Pass Skill Test'}
                    </button>

                    <button
                      type="button"
                      onClick={() => verifyTechnicianField(inspectedTech.id, 'platformVerified', !inspectedTech.platformVerified)}
                      className={`px-3 py-2 rounded-xl font-bold cursor-pointer border ${
                        inspectedTech.platformVerified
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      {inspectedTech.platformVerified
                        ? isBangla ? '✓ ভেরিফায়েড প্রো' : '✓ Verified Pro'
                        : isBangla ? 'ভেরিফায়েড ব্যাজ দিন' : 'Grant Verified Badge'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      verifyTechnicianField(inspectedTech.id, 'phoneVerified', true);
                      verifyTechnicianField(inspectedTech.id, 'nidVerified', true);
                      verifyTechnicianField(inspectedTech.id, 'skillVerified', true);
                      verifyTechnicianField(inspectedTech.id, 'platformVerified', true);
                      setDeleteToast(
                        isBangla
                          ? `${inspectedTech.name}-কে "দক্ষতা উত্তীর্ণ" ও সম্পূর্ণ অনুমোদন দেওয়া হয়েছে! এখন তিনি কাজ পিক করতে পারবেন।`
                          : `${inspectedTech.name} has been marked "Skill Passed" and fully verified! They can now accept jobs.`
                      );
                      setTimeout(() => setDeleteToast(null), 4000);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isBangla ? '১-ক্লিকে সম্পূর্ণ অনুমোদন ও দক্ষতা উত্তীর্ণ' : 'Approve All & Pass Skill Test'}</span>
                  </button>
                </div>
              </div>

              <div className="shrink-0 flex justify-end px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900 text-xs">
                <button
                  type="button"
                  onClick={() => setInspectTechId(null)}
                  className="px-5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {isBangla ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Create / Edit Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl animate-in fade-in">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <h4 className="text-sm font-black text-zinc-900 dark:text-white">
                {editingCatId
                  ? isBangla ? 'ক্যাটাগরি আপডেট করুন' : 'Update Category'
                  : isBangla ? 'নতুন সার্ভিস ক্যাটাগরি যোগ করুন' : 'Add Service Category'}
              </h4>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCategoryForm} className="flex-1 min-h-0 flex flex-col overflow-hidden text-xs">
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-3">
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="font-bold block mb-1">{isBangla ? 'আইকন' : 'Icon'}</label>
                    <input
                      type="text"
                      value={catForm.icon}
                      onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                      className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 text-center text-base"
                    />
                  </div>
                  <div className="col-span-3">
                    <label className="font-bold block mb-1">{isBangla ? 'শুরুর মূল্য (৳)' : 'Starting Price (৳)'}</label>
                    <input
                      type="number"
                      required
                      min={50}
                      value={catForm.startingPrice}
                      onChange={(e) => setCatForm({ ...catForm, startingPrice: Number(e.target.value) })}
                      className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 font-bold"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold block mb-1">{isBangla ? 'নাম (বাংলা)' : 'Name (Bengali)'}</label>
                  <input
                    type="text"
                    required
                    value={catForm.nameBn}
                    onChange={(e) => setCatForm({ ...catForm, nameBn: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">{isBangla ? 'নাম (ইংরেজি)' : 'Name (English)'}</label>
                  <input
                    type="text"
                    required
                    value={catForm.nameEn}
                    onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">{isBangla ? 'বিবরণ (বাংলা)' : 'Description (Bengali)'}</label>
                  <textarea
                    rows={2}
                    value={catForm.descriptionBn}
                    onChange={(e) => setCatForm({ ...catForm, descriptionBn: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                  />
                </div>
                <div>
                  <label className="font-bold block mb-1">{isBangla ? 'বিবরণ (ইংরেজি)' : 'Description (English)'}</label>
                  <textarea
                    rows={2}
                    value={catForm.descriptionEn}
                    onChange={(e) => setCatForm({ ...catForm, descriptionEn: e.target.value })}
                    className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800"
                  />
                </div>
                <label className="flex items-center gap-2 font-semibold p-2.5 rounded-xl bg-stone-50 dark:bg-zinc-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catForm.emergencyAvailable}
                    onChange={(e) => setCatForm({ ...catForm, emergencyAvailable: e.target.checked })}
                    className="accent-orange-600"
                  />
                  <span>{isBangla ? 'জরুরি সার্ভিস সাপোর্ট করে' : 'Supports Emergency Dispatch'}</span>
                </label>
              </div>
              <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900">
                <button type="button" onClick={() => setCatModalOpen(false)} className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer">
                  {isBangla ? 'বন্ধ করুন' : 'Close'}
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-black cursor-pointer">
                  {isBangla ? 'সংরক্ষণ করুন' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generic Delete Confirmation Modal for Booking / Dispute / Warranty / Category */}
      {(bookingToDelete || reportToDelete || warrantyToDelete || catToDelete) && (
        <div className="fixed inset-0 z-[10050] bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
          <div className="w-full max-w-md max-h-[88vh] flex flex-col overflow-hidden bg-white dark:bg-zinc-900 rounded-2xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 shadow-2xl">
            <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
              <div className="flex items-center gap-2.5 text-rose-600">
                <div className="p-2 rounded-xl bg-rose-500/15 border border-rose-500/30">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h3 className="font-black text-sm text-zinc-900 dark:text-white">
                  {isBangla ? 'ডাটাবেজ থেকে স্থায়ীভাবে ডিলিট করুন' : 'Confirm Permanent Deletion'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBookingToDelete(null);
                  setReportToDelete(null);
                  setWarrantyToDelete(null);
                  setCatToDelete(null);
                }}
                aria-label={isBangla ? 'বন্ধ করুন' : 'Close'}
                className="p-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="flex-1 overflow-y-auto p-4 sm:p-6 text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {bookingToDelete && (isBangla
                ? `আপনি কি নিশ্চিতভাবে বুকিং #${bookingToDelete.bookingNumber} ফায়ারবেস ডাটাবেজ থেকে মুছে ফেলতে চান?`
                : `Are you sure you want to permanently delete Booking #${bookingToDelete.bookingNumber} from Firebase?`)}
              {reportToDelete && (isBangla
                ? `আপনি কি নিশ্চিতভাবে অভিযোগ #${reportToDelete.id} ফায়ারবেস ডাটাবেজ থেকে মুছে ফেলতে চান?`
                : `Are you sure you want to permanently delete Dispute #${reportToDelete.id} from Firebase?`)}
              {warrantyToDelete && (isBangla
                ? `আপনি কি নিশ্চিতভাবে ওয়ারেন্টি ক্লেইম #${warrantyToDelete.id} ফায়ারবেস ডাটাবেজ থেকে মুছে ফেলতে চান?`
                : `Are you sure you want to permanently delete Warranty Claim #${warrantyToDelete.id} from Firebase?`)}
              {catToDelete && (isBangla
                ? `আপনি কি নিশ্চিতভাবে ক্যাটাগরি "${catToDelete.nameBn}" ফায়ারবেস ডাটাবেজ থেকে মুছে ফেলতে চান?`
                : `Are you sure you want to permanently delete Category "${catToDelete.nameEn}" from Firebase?`)}
            </p>
            <div className="shrink-0 flex justify-end gap-2 px-4 sm:px-6 py-3 border-t border-zinc-100 dark:border-zinc-800 bg-stone-50/80 dark:bg-zinc-900 text-xs">
              <button
                type="button"
                onClick={() => {
                  setBookingToDelete(null);
                  setReportToDelete(null);
                  setWarrantyToDelete(null);
                  setCatToDelete(null);
                }}
                className="px-4 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                {isBangla ? 'বন্ধ করুন' : 'Close'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (bookingToDelete) {
                    deleteBooking(bookingToDelete.id);
                    setDeleteToast(isBangla ? `বুকিং #${bookingToDelete.bookingNumber} ডিলিট করা হয়েছে।` : `Booking #${bookingToDelete.bookingNumber} deleted.`);
                    setBookingToDelete(null);
                  } else if (reportToDelete) {
                    deleteReport(reportToDelete.id);
                    setDeleteToast(isBangla ? `অভিযোগ #${reportToDelete.id} ডিলিট করা হয়েছে।` : `Dispute #${reportToDelete.id} deleted.`);
                    setReportToDelete(null);
                  } else if (warrantyToDelete) {
                    deleteWarrantyClaim(warrantyToDelete.id);
                    setDeleteToast(isBangla ? `ওয়ারেন্টি ক্লেইম #${warrantyToDelete.id} ডিলিট করা হয়েছে।` : `Warranty #${warrantyToDelete.id} deleted.`);
                    setWarrantyToDelete(null);
                  } else if (catToDelete) {
                    deleteCategory(catToDelete.id);
                    setDeleteToast(isBangla ? `ক্যাটাগরি "${catToDelete.nameBn}" ডিলিট করা হয়েছে।` : `Category "${catToDelete.nameEn}" deleted.`);
                    setCatToDelete(null);
                  }
                  setTimeout(() => setDeleteToast(null), 3500);
                }}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer"
              >
                {isBangla ? 'হ্যাঁ, ডিলিট করুন' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Toast Notification */}
      {deleteToast && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-6 left-3 sm:left-auto z-[10060] px-4 py-3 rounded-2xl bg-zinc-900 text-white text-xs font-bold shadow-2xl border border-zinc-700 flex items-center gap-2 animate-in slide-in-from-bottom-3">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{deleteToast}</span>
        </div>
      )}
      </DashboardShell>
    </>
  );
};
