import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Building2,
  CheckCircle2,
  Code2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  GitBranch,
  Globe2,
  GraduationCap,
  Linkedin,
  Mail,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import {
  DEFAULT_GLOBAL_MARKETPLACE_IDS,
  GLOBAL_FREELANCE_PLATFORMS,
  SHOWCASE_CATEGORIES,
  type FreelancePlatformSyncItem,
  type ShowcaseProject,
  type ShowcaseQuotaSummary,
} from '../types/platform';
import {
  sanitizeHttpUrl,
  sanitizeLinkedInProfileUrl,
  sanitizeLocalOrHttpUrl,
} from '../lib/validation';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface RazorpayCheckoutInstance {
  open: () => void;
  on: (event: string, handler: (err: unknown) => void) => void;
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayCheckoutInstance;
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor;
  }
}

const SHOWCASE_ACTOR_TOKEN_KEY = 'ib_showcase_actor_token';

function getStoredShowcaseActorHeaders(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const token = window.localStorage.getItem(SHOWCASE_ACTOR_TOKEN_KEY) || '';
    return token ? { 'X-Showcase-Actor': token } : {};
  } catch {
    return {};
  }
}

function saveShowcaseActorToken(token?: unknown): void {
  if (typeof window === 'undefined' || typeof token !== 'string' || !token.trim()) return;
  try {
    window.localStorage.setItem(SHOWCASE_ACTOR_TOKEN_KEY, token.trim());
  } catch {
    // ignore storage quota errors
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener('error', () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface ShowcasePageProps {
  onNavigate?: (path: string) => void;
}

export const ShowcasePage: React.FC<ShowcasePageProps> = ({ onNavigate }) => {
  const { user, connected, startLinkedInAuth } = useLinkedInAuth();
  const { t } = useLanguage();
  const s = t.showcase;

  const [tab, setTab] = useState<'browse' | 'submit'>('browse');
  const [projects, setProjects] = useState<ShowcaseProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [riskAccepted, setRiskAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  // View Project Modal (Details, Screenshots & Documentation PDF)
  const [docProject, setDocProject] = useState<ShowcaseProject | null>(null);
  const [firebaseUid, setFirebaseUid] = useState<string | null>(() => auth.currentUser?.uid ?? null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Submission Form State (Public by Default)
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [payingRazorpay, setPayingRazorpay] = useState(false);
  const [quota, setQuota] = useState<ShowcaseQuotaSummary | null>(null);
  const [uploadingShot, setUploadingShot] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{
    ok: boolean;
    text: string;
    submissionCode?: string;
    createdAt?: string;
    freelancePermissionGranted?: boolean;
    freelanceSyncStatus?: string;
    freelanceSyncDetails?: FreelancePlatformSyncItem[];
  } | null>(null);
  const [copiedListingKey, setCopiedListingKey] = useState<string>('');
  const [screenshotInput, setScreenshotInput] = useState('');
  const [form, setForm] = useState({
    title: '',
    category: SHOWCASE_CATEGORIES[0] as string,
    technologiesUsed: '',
    displayName: '',
    institutionName: '',
    collegeName: '',
    contactEmail: '',
    contactNumber: '',
    linkedinUrl: '',
    githubUrl: '',
    demoUrl: '',
    summary: '',
    documentation: '',
    screenshots: [] as string[],
    documentationFiles: [] as Array<{ name: string; url: string }>,
    freelancePermissionGranted: false,
    freelancePlatforms: [...DEFAULT_GLOBAL_MARKETPLACE_IDS] as string[],
  });

  useEffect(() => {
    if (connected && user) {
      setForm((prev) => ({
        ...prev,
        displayName: prev.displayName || user.fullName || '',
        contactEmail: prev.contactEmail || user.email || '',
        linkedinUrl: prev.linkedinUrl || user.linkedinProfileUrl || '',
        contactNumber: prev.contactNumber || user.phone || '',
      }));
    }
  }, [connected, user]);

  const loadQuota = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (form.contactEmail.trim()) params.set('email', form.contactEmail.trim());
      if (form.contactNumber.trim()) params.set('phone', form.contactNumber.trim());
      if (form.linkedinUrl.trim()) params.set('linkedinUrl', form.linkedinUrl.trim());
      const res = await fetch(`/api/showcase/quota?${params.toString()}`, {
        credentials: 'include',
        headers: getStoredShowcaseActorHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.quota?.actorToken) saveShowcaseActorToken(data.quota.actorToken);
        if (data.quota) setQuota(data.quota as ShowcaseQuotaSummary);
      }
    } catch {
      // ignore transient quota check failure
    }
  }, [form.contactEmail, form.contactNumber, form.linkedinUrl]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadQuota();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loadQuota, connected]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUid(fbUser?.uid ?? null);
    });
    return () => unsub();
  }, []);

  const getOptionalAuthHeaders = useCallback(async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { ...getStoredShowcaseActorHeaders() };
    try {
      await auth.authStateReady();
      if (auth.currentUser) {
        const token = await auth.currentUser.getIdToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      }
    } catch {
      // ignore firebase auth token error for public browsing
    }
    return headers;
  }, []);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (search.trim()) params.set('search', search.trim());
      const headers = await getOptionalAuthHeaders();
      const res = await fetch(`/api/showcase?${params.toString()}`, {
        credentials: 'include',
        headers,
      });
      if (res.ok) {
        const data = await res.json();
        if (data.actorToken) saveShowcaseActorToken(data.actorToken);
        setProjects(data.items || []);
      }
    } catch {
      // ignore network flicker
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search, getOptionalAuthHeaders]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects, connected, firebaseUid]);

  const handleDeleteProject = async (projectId: number) => {
    setDeletingId(projectId);
    setDeleteFeedback(null);
    try {
      const headers = await getOptionalAuthHeaders();
      const res = await fetch(`/api/showcase/${projectId}`, {
        method: 'DELETE',
        credentials: 'include',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to delete project.');
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      if (docProject?.id === projectId) {
        setDocProject(null);
      }
      setConfirmDeleteId(null);
      if (data.quota) {
        setQuota(data.quota as ShowcaseQuotaSummary);
      } else {
        void loadQuota();
      }
      setDeleteFeedback({
        ok: true,
        text: 'Project permanently deleted from Project Showcase.',
      });
      void loadProjects();
    } catch (err) {
      setDeleteFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to delete project.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleCancelProject = async (projectId: number) => {
    setCancellingId(projectId);
    setDeleteFeedback(null);
    try {
      const headers = await getOptionalAuthHeaders();
      const res = await fetch(`/api/showcase/${projectId}/cancel`, {
        method: 'POST',
        credentials: 'include',
        headers,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to cancel project.');
      }
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setConfirmDeleteId(null);
      setDocProject(null);
      if (data.quota) {
        setQuota(data.quota as ShowcaseQuotaSummary);
      } else {
        void loadQuota();
      }
      setDeleteFeedback({
        ok: true,
        text: 'Project closed and cancelled. It is no longer displayed to anyone.',
      });
      void loadProjects();
    } catch (err) {
      setDeleteFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to cancel project.',
      });
    } finally {
      setCancellingId(null);
    }
  };

  const addScreenshotUrl = () => {
    const trimmed = screenshotInput.trim();
    if (!trimmed) return;
    if (form.screenshots.length >= 4) {
      setSubmitMessage({ ok: false, text: 'Maximum 4 project screenshots allowed.' });
      return;
    }
    setForm((prev) => ({ ...prev, screenshots: [...prev.screenshots, trimmed] }));
    setScreenshotInput('');
  };

  const handleUploadScreenshot = async (file: File) => {
    if (form.screenshots.length >= 4) {
      setSubmitMessage({ ok: false, text: 'Maximum 4 screenshots allowed per showcase project.' });
      return;
    }
    setUploadingShot(true);
    setSubmitMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=image', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Screenshot upload failed.');
      }
      setForm((prev) => ({ ...prev, screenshots: [...prev.screenshots, data.url] }));
    } catch (err) {
      setSubmitMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to upload screenshot.',
      });
    } finally {
      setUploadingShot(false);
    }
  };

  const handleUploadDoc = async (file: File) => {
    if (form.documentationFiles.length >= 4) {
      setSubmitMessage({ ok: false, text: 'Maximum 4 documentation files allowed.' });
      return;
    }
    setUploadingDoc(true);
    setSubmitMessage(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=document', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Document upload failed.');
      }
      setForm((prev) => ({
        ...prev,
        documentationFiles: [
          ...prev.documentationFiles,
          { name: data.name || file.name, url: data.url },
        ],
      }));
    } catch (err) {
      setSubmitMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to upload documentation file.',
      });
    } finally {
      setUploadingDoc(false);
    }
  };

  const toggleFreelancePlatform = (platformId: string) => {
    setForm((prev) => {
      const exists = prev.freelancePlatforms.includes(platformId);
      return {
        ...prev,
        freelancePlatforms: exists
          ? prev.freelancePlatforms.filter((id) => id !== platformId)
          : [...prev.freelancePlatforms, platformId],
      };
    });
  };

  const copyMarketplaceSummary = async (
    key: string,
    proj: {
      title: string;
      category: string;
      technologiesUsed?: string;
      summary: string;
      demoUrl?: string;
      githubUrl?: string;
      linkedinUrl?: string;
    },
  ) => {
    const text = [
      `Project: ${proj.title}`,
      `Category: ${proj.category}`,
      proj.technologiesUsed ? `Tech Stack: ${proj.technologiesUsed}` : '',
      `Summary: ${proj.summary}`,
      proj.demoUrl ? `Live Demo: ${proj.demoUrl}` : '',
      proj.githubUrl ? `GitHub: ${proj.githubUrl}` : '',
      proj.linkedinUrl ? `Creator LinkedIn: ${proj.linkedinUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedListingKey(key);
      setTimeout(() => setCopiedListingKey(''), 2500);
    } catch {
      // clipboard blocked fallback ignored
    }
  };

  const submitProjectNow = async (): Promise<{ ok: boolean; paymentRequired?: boolean; quota?: ShowcaseQuotaSummary }> => {
    const authHeaders = await getOptionalAuthHeaders();
    const res = await fetch('/api/showcase', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      credentials: 'include',
      body: JSON.stringify({
        ...form,
        freelancePermissionGranted: form.freelancePermissionGranted,
        freelancePlatforms: form.freelancePermissionGranted ? form.freelancePlatforms : [],
        termsAccepted,
        riskAccepted,
        isDraft: false,
        isAnonymous: false,
        showContactEmailPublicly: false,
      }),
    });
    const data = await res.json();
    if (data.actorToken) saveShowcaseActorToken(data.actorToken);
    if (data.quota?.actorToken) saveShowcaseActorToken(data.quota.actorToken);
    if (res.status === 402 && data.code === 'SHOWCASE_PAYMENT_REQUIRED') {
      if (data.quota) setQuota(data.quota as ShowcaseQuotaSummary);
      return { ok: false, paymentRequired: true, quota: data.quota as ShowcaseQuotaSummary };
    }
    if (!res.ok) throw new Error(data.error || 'Submission failed.');

    if (data.quota) setQuota(data.quota as ShowcaseQuotaSummary);
    setSubmitMessage({
      ok: true,
      submissionCode: data.submissionCode,
      createdAt: data.createdAt,
      freelancePermissionGranted: Boolean(data.freelancePermissionGranted),
      freelanceSyncStatus: data.freelanceSyncStatus,
      freelanceSyncDetails: Array.isArray(data.freelanceSyncDetails)
        ? data.freelanceSyncDetails
        : [],
      text: data.message || 'Project published to Project Showcase.',
    });
    setForm({
      title: '',
      category: SHOWCASE_CATEGORIES[0] as string,
      technologiesUsed: '',
      displayName: user?.fullName || '',
      institutionName: '',
      collegeName: '',
      contactEmail: user?.email || '',
      contactNumber: user?.phone || '',
      linkedinUrl: user?.linkedinProfileUrl || '',
      githubUrl: '',
      demoUrl: '',
      summary: '',
      documentation: '',
      screenshots: [],
      documentationFiles: [],
      freelancePermissionGranted: false,
      freelancePlatforms: [...DEFAULT_GLOBAL_MARKETPLACE_IDS],
    });
    setTermsAccepted(false);
    setRiskAccepted(false);
    await loadProjects();
    return { ok: true };
  };

  const openRazorpayCheckoutAndVerify = async (autoSubmitAfterPay: boolean) => {
    setPayingRazorpay(true);
    setSubmitMessage(null);
    try {
      const actorHeaders = getStoredShowcaseActorHeaders();
      const orderRes = await fetch('/api/showcase/razorpay/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...actorHeaders },
        credentials: 'include',
        body: JSON.stringify({
          email: form.contactEmail,
          phone: form.contactNumber,
          linkedinUrl: form.linkedinUrl,
          name: form.displayName,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        throw new Error(orderData.error || 'Unable to start Razorpay ₹10 checkout.');
      }
      if (orderData.quota) setQuota(orderData.quota as ShowcaseQuotaSummary);

      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error(
          'Unable to load Razorpay Checkout SDK. Please check your network connection and retry.',
        );
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'IDEA BRIDGE',
        description: `Project Showcase Pass · +${orderData.creditsGranted || 5} Projects (Cycle #${orderData.cycleNumber || 1})`,
        order_id: orderData.orderId,
        prefill: {
          name: form.displayName || user?.fullName || undefined,
          email: form.contactEmail || user?.email || undefined,
          contact: form.contactNumber || user?.phone || undefined,
        },
        theme: { color: '#0F766E' },
        modal: {
          ondismiss: () => {
            setPayingRazorpay(false);
            setSubmitting(false);
            submittingRef.current = false;
          },
        },
        handler: async (rzpResponse: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          try {
            const verifyRes = await fetch('/api/showcase/razorpay/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', ...getStoredShowcaseActorHeaders() },
              credentials: 'include',
              body: JSON.stringify({
                ...rzpResponse,
                email: form.contactEmail,
                phone: form.contactNumber,
                linkedinUrl: form.linkedinUrl,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || 'Razorpay payment verification failed.');
            }
            if (verifyData.quota) setQuota(verifyData.quota as ShowcaseQuotaSummary);

            if (autoSubmitAfterPay) {
              const submitted = await submitProjectNow();
              if (!submitted.ok && submitted.paymentRequired) {
                setSubmitMessage({
                  ok: false,
                  text: 'Payment verified, please click Submit Project once more to finish uploading.',
                });
              }
            } else {
              setSubmitMessage({
                ok: true,
                text:
                  verifyData.message ||
                  '₹10 Razorpay payment verified! Unlocked 5 additional Project Showcase uploads.',
              });
            }
          } catch (verifyErr) {
            setSubmitMessage({
              ok: false,
              text:
                verifyErr instanceof Error
                  ? verifyErr.message
                  : 'Razorpay payment verification failed.',
            });
          } finally {
            setPayingRazorpay(false);
            setSubmitting(false);
            submittingRef.current = false;
          }
        },
      });

      rzp.on('payment.failed', () => {
        setSubmitMessage({
          ok: false,
          text: 'Razorpay payment was not completed. Please try the ₹10 payment again to unlock 5 project uploads.',
        });
        setPayingRazorpay(false);
        setSubmitting(false);
        submittingRef.current = false;
      });

      rzp.open();
    } catch (err) {
      setSubmitMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to initiate Razorpay payment.',
      });
      setPayingRazorpay(false);
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || submitting || payingRazorpay) return;

    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      setSubmitMessage({
        ok: false,
        text: 'Please enter your Project Name before publishing.',
      });
      return;
    }
    if (!form.summary.trim() && !form.documentation.trim()) {
      setSubmitMessage({
        ok: false,
        text: 'Please enter Project Details (Short Description or Architecture & Usage Notes) before publishing.',
      });
      return;
    }
    const hasCreatorDetails = Boolean(
      form.displayName.trim() ||
        form.contactEmail.trim() ||
        form.institutionName.trim() ||
        form.collegeName.trim() ||
        form.linkedinUrl.trim() ||
        user?.fullName ||
        user?.email,
    );
    if (!hasCreatorDetails) {
      setSubmitMessage({
        ok: false,
        text: 'Please enter your Creator Details (Full Name or Contact Email) before publishing.',
      });
      return;
    }
    if (!termsAccepted || !riskAccepted) {
      setSubmitMessage({
        ok: false,
        text: 'Please read and accept the Project Showcase Terms & Conditions and Risk Declaration before publishing.',
      });
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      if (quota?.paymentRequired) {
        await openRazorpayCheckoutAndVerify(true);
        return;
      }
      const result = await submitProjectNow();
      if (result.paymentRequired) {
        await openRazorpayCheckoutAndVerify(true);
        return;
      }
      setSubmitting(false);
      submittingRef.current = false;
    } catch (err) {
      setSubmitMessage({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to submit project.',
      });
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
              <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
              <span>{t.nav.showcase}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#0F172A]">
              {s.title}
            </h1>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => onNavigate?.('/videos')}
                className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
              >
                {t.nav.tutorials}
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.('/community')}
                className="px-3.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
              >
                {t.nav.community}
              </button>
            </div>
          </div>

          <div className="inline-flex bg-white border border-[#DCE3EE] rounded-xl p-1 shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setTab('browse')}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'browse'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#0F172A] hover:bg-[#EEF3F8]'
              }`}
            >
              {s.browseTab} ({projects.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('submit')}
              className={`px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                tab === 'submit'
                  ? 'bg-[#0F766E] text-white'
                  : 'text-[#0F172A] hover:bg-[#EEF3F8]'
              }`}
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              {s.submitTab}
            </button>
          </div>
        </header>

        {tab === 'browse' ? (
          <div className="space-y-8">
            {/* Search & Category Filter */}
            <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-4 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-[#334155]/50 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={s.searchPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white md:w-64"
                aria-label={s.allCategories}
              >
                <option value="all">{s.allCategories}</option>
                {SHOWCASE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {deleteFeedback && (
              <div
                className={`rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3 ${
                  deleteFeedback.ok
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border border-red-200 text-red-900'
                }`}
              >
                <span>{deleteFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setDeleteFeedback(null)}
                  className="p-1 rounded hover:bg-black/5 cursor-pointer"
                  aria-label="Dismiss message"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-80 rounded-2xl bg-white/70 border border-[#CBD5E1]/20 animate-pulse"
                  />
                ))}
              </div>
            ) : projects.length === 0 ? (
              <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-10 text-center space-y-4">
                <ShieldCheck className="w-8 h-8 text-[#0F766E] mx-auto" aria-hidden="true" />
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  {s.emptyTitle}
                </h2>
                <p className="text-sm text-[#334155]/75 max-w-xl mx-auto">
                  {s.emptyDesc}
                </p>
                <button
                  type="button"
                  onClick={() => setTab('submit')}
                  className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                >
                  {s.submitNow}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {projects.map((proj) => {
                  const firstShot = sanitizeLocalOrHttpUrl(proj.screenshots?.[0]);
                  const safeDemo = sanitizeHttpUrl(proj.demoUrl);
                  const safeGithub = sanitizeHttpUrl(proj.githubUrl);
                  const safeLinkedin =
                    sanitizeLinkedInProfileUrl(proj.linkedinUrl) || sanitizeHttpUrl(proj.linkedinUrl);

                  return (
                    <article
                      key={proj.id}
                      className="bg-white border border-[#CBD5E1]/30 rounded-2xl overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        {firstShot ? (
                          <div className="aspect-[16/10] bg-[#0B1320] overflow-hidden border-b border-[#CBD5E1]/20">
                            <img
                              src={firstShot}
                              alt={`${proj.title}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <div className="aspect-[16/10] bg-[#EEF3F8]/45 border-b border-[#CBD5E1]/20 flex items-center justify-center p-6 text-center">
                            <span className="font-display text-lg text-[#0F172A]/70">
                              {proj.title}
                            </span>
                          </div>
                        )}

                        <div className="p-6 space-y-3">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#0F766E] font-semibold">
                            <span>{proj.category}</span>
                            {proj.screenshots && proj.screenshots.length > 1 && (
                              <span className="font-mono text-[#334155]/60">
                                {proj.screenshots.length} {s.shotsCount}
                              </span>
                            )}
                          </div>

                          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                            {proj.title}
                          </h2>

                          <p className="text-sm text-[#334155]/80 leading-relaxed line-clamp-3">
                            {proj.summary}
                          </p>

                          {proj.technologiesUsed && (
                            <p className="text-xs font-mono text-[#0F172A] bg-[#F7F9FC] border border-[#CBD5E1]/25 rounded-lg px-3 py-1.5 flex items-start gap-1.5">
                              <Code2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                              <span className="line-clamp-2">{proj.technologiesUsed}</span>
                            </p>
                          )}

                          <div className="pt-1 space-y-1 text-xs text-[#334155]/75">
                            {proj.displayName && (
                              <p className="flex items-center gap-1.5 font-medium text-[#0F172A]">
                                <UserCheck className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                                {proj.displayName}
                              </p>
                            )}
                            {proj.institutionName && (
                              <p className="flex items-center gap-1.5">
                                <Building2 className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                                {proj.institutionName}
                              </p>
                            )}
                            {proj.collegeName && (
                              <p className="flex items-center gap-1.5">
                                <GraduationCap className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
                                {proj.collegeName}
                              </p>
                            )}
                            {proj.freelancePermissionGranted &&
                              Array.isArray(proj.freelancePlatforms) &&
                              proj.freelancePlatforms.length > 0 && (
                                <p className="flex items-center gap-1.5 text-[#0F766E] font-medium pt-0.5">
                                  <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                  <span>
                                    {s.freelanceOptedInLabel}: {proj.freelancePlatforms.length} platforms
                                  </span>
                                </p>
                              )}
                          </div>
                        </div>
                      </div>

                      <div className="px-6 pb-6 pt-3 border-t border-[#DCE3EE] space-y-3">
                        {(safeDemo || safeGithub || safeLinkedin || proj.contactEmail) && (
                          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                            {safeDemo && (
                              <a
                                href={safeDemo}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                              >
                                {s.liveLink}
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            )}
                            {safeGithub && (
                              <a
                                href={safeGithub}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0F172A] hover:underline"
                              >
                                <GitBranch className="w-3 h-3" aria-hidden="true" />
                                {s.githubLink}
                              </a>
                            )}
                            {safeLinkedin ? (
                              <a
                                href={safeLinkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#0A66C2] hover:underline"
                              >
                                <Linkedin className="w-3 h-3" aria-hidden="true" />
                                Contact via LinkedIn
                              </a>
                            ) : proj.contactEmail ? (
                              <a
                                href={`mailto:${proj.contactEmail}?subject=Inquiry regarding project: ${encodeURIComponent(proj.title)}`}
                                className="inline-flex items-center gap-1 text-[#0F766E] hover:underline"
                              >
                                <Mail className="w-3 h-3" aria-hidden="true" />
                                Contact via Email
                              </a>
                            ) : null}
                          </div>
                        )}

                        {proj.canDelete && confirmDeleteId === proj.id ? (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-2.5 space-y-2">
                            <p className="text-[11px] font-medium text-red-900">
                              {s.deleteConfirmPrompt}
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={deletingId === proj.id}
                                onClick={() => void handleDeleteProject(proj.id)}
                                className="flex-1 px-2.5 py-1.5 rounded bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                              >
                                {deletingId === proj.id ? s.deletingBtn : s.confirmDeleteBtn}
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === proj.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
                              >
                                {s.cancelDeleteBtn}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDocProject(proj)}
                              className="flex-1 px-3 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              {s.viewProject}
                            </button>
                            {proj.canDelete && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(proj.id)}
                                aria-label={`${s.deleteBtn} ${proj.title}`}
                                className="px-3 py-2.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                {s.deleteBtn}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* Public Project Submission Form */
          <form
            noValidate
            onSubmit={handleSubmitProject}
            className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-8 max-w-4xl"
          >
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                {s.formHeading}
              </h2>
              <p className="text-xs text-[#334155]/75 mt-1">{s.formSub}</p>
            </div>

            {quota?.paymentRequired && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2.5 text-xs text-amber-950">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-semibold">
                      <CreditCard className="w-4 h-4 text-[#0F766E] shrink-0" />
                      <span>Razorpay Payment Required to Unlock +{quota.paidBatchSize} Projects</span>
                    </div>
                    <p className="text-xs leading-relaxed">
                      You have used all {quota.totalAllowedUploads} showcase upload slots. Pay{' '}
                      <strong>₹{quota.batchFeeInr}</strong> via Razorpay to unlock{' '}
                      <strong>+{quota.paidBatchSize} more project uploads</strong> (Loop Cycle #
                      {quota.nextCycleNumber}). Clicking Submit will open Razorpay automatically.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={payingRazorpay || submitting}
                    onClick={() => openRazorpayCheckoutAndVerify(false)}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60 shrink-0 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    {payingRazorpay
                      ? 'Processing Razorpay...'
                      : `Pay ₹${quota.batchFeeInr} via Razorpay (+${quota.paidBatchSize} Projects)`}
                  </button>
                </div>

                {!quota.razorpayConfigured && (
                  <p className="text-[11px] text-amber-900 font-medium">
                    Note: Server Razorpay keys (RAZORPAY_KEY_ID &amp; RAZORPAY_KEY_SECRET) must be
                    configured in Settings &gt; Secrets to complete ₹10 checkout.
                  </p>
                )}
              </div>
            )}

            {submitMessage && (
              <div
                className={`rounded-xl p-4 text-xs font-medium space-y-2 ${
                  submitMessage.ok
                    ? 'bg-[#EEF3F8]/75 border border-[#0F766E]/35 text-[#0F172A]'
                    : 'bg-red-50 border border-red-200 text-red-900'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  {submitMessage.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" aria-hidden="true" />
                  )}
                  <span>{submitMessage.text}</span>
                </div>
                {submitMessage.submissionCode && (
                  <div className="pl-6 flex flex-wrap gap-4 font-mono text-[11px]">
                    <span>
                      {s.submissionIdLabel} <strong>{submitMessage.submissionCode}</strong>
                    </span>
                    {submitMessage.createdAt && (
                      <span>
                        {s.recordedLabel} {new Date(submitMessage.createdAt).toLocaleString()}
                      </span>
                    )}
                    {submitMessage.freelancePermissionGranted ? (
                      <span className="text-[#0F766E] font-semibold">
                        Freelance Sync: {submitMessage.freelanceSyncStatus || 'Queued'}
                      </span>
                    ) : (
                      <span className="text-[#334155]/75">{s.freelanceIdeaBridgeOnly}</span>
                    )}
                  </div>
                )}
                {submitMessage.freelancePermissionGranted &&
                  Array.isArray(submitMessage.freelanceSyncDetails) &&
                  submitMessage.freelanceSyncDetails.length > 0 && (
                    <div className="pl-6 pt-2 space-y-2 border-t border-[#CBD5E1]/35">
                      <p className="text-[11px] font-semibold text-[#0F172A]">
                        Selected Global Freelance Platforms (Creator Permission Verified):
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {submitMessage.freelanceSyncDetails.map((item) => (
                          <div
                            key={item.platformId}
                            className="bg-white border border-[#CBD5E1]/40 rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[#0F172A] truncate">
                                {item.platformName}
                              </p>
                              <p className="text-[10px] text-[#334155]/75 truncate">
                                {item.status}
                              </p>
                            </div>
                            {item.portalUrl && (
                              <a
                                href={item.portalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#0F766E] font-semibold hover:underline shrink-0 inline-flex items-center gap-0.5"
                              >
                                Open
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* Section 1: PROJECT DETAILS */}
            <section className="space-y-4">
              <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-[#0F766E] border-b border-[#DCE3EE] pb-2">
                {s.section1}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.projectName}
                  </label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder={s.projectNamePh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.category}
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  >
                    {SHOWCASE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  {s.technologies}
                </label>
                <input
                  type="text"
                  value={form.technologiesUsed}
                  onChange={(e) => setForm({ ...form, technologiesUsed: e.target.value })}
                  placeholder={s.technologiesPh}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  {s.shortDesc}
                </label>
                <textarea
                  rows={3}
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  placeholder={s.shortDescPh}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                  {s.projectDetails}
                </label>
                <textarea
                  rows={4}
                  value={form.documentation}
                  onChange={(e) => setForm({ ...form, documentation: e.target.value })}
                  placeholder={s.projectDetailsPh}
                  className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>

              {/* Project Screenshots */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-[#0F172A]">
                  {s.screenshotsLabel}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={screenshotInput}
                    onChange={(e) => setScreenshotInput(e.target.value)}
                    placeholder={s.screenshotUrlPh}
                    className="flex-1 min-w-[220px] px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                  <button
                    type="button"
                    onClick={addScreenshotUrl}
                    disabled={form.screenshots.length >= 4}
                    className="px-4 py-2 rounded-lg border border-[#0F766E]/40 text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8] disabled:opacity-50"
                  >
                    {s.addUrl}
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EEF3F8] text-[#0F172A] text-xs font-semibold cursor-pointer hover:bg-[#dcd0b6]">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadingShot ? s.uploadingShot : s.uploadShot}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      disabled={uploadingShot || form.screenshots.length >= 4}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadScreenshot(f);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
                {form.screenshots.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 max-w-xl">
                    {form.screenshots.map((shot, idx) => (
                      <div
                        key={idx}
                        className="relative rounded-lg overflow-hidden border border-[#CBD5E1]/30 aspect-video bg-[#0B1320]"
                      >
                        <img
                          src={sanitizeLocalOrHttpUrl(shot)}
                          alt={`Screenshot ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              screenshots: prev.screenshots.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove screenshot"
                          className="absolute top-1.5 right-1.5 p-1 rounded bg-white/90 text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Project Documentation / PDF Upload */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    {s.docsLabel}
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#EEF3F8] text-[#0F172A] text-xs font-semibold cursor-pointer hover:bg-[#dcd0b6]">
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    {uploadingDoc ? s.uploadingDoc : s.uploadDoc}
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md"
                      className="sr-only"
                      disabled={uploadingDoc || form.documentationFiles.length >= 4}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadDoc(f);
                        e.currentTarget.value = '';
                      }}
                    />
                  </label>
                </div>
                {form.documentationFiles.length > 0 && (
                  <ul className="space-y-1.5">
                    {form.documentationFiles.map((doc, idx) => (
                      <li
                        key={doc.url + idx}
                        className="flex items-center justify-between gap-2 bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-lg px-3 py-2 text-xs"
                      >
                        <span className="truncate font-medium text-[#0F172A]">{doc.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              documentationFiles: prev.documentationFiles.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-red-700 hover:underline shrink-0"
                          aria-label="Remove document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Section 2: CREATOR DETAILS */}
            <section className="bg-[#F7F9FC]/80 border border-[#CBD5E1]/30 rounded-xl p-5 space-y-4">
              <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-[#0F766E]">
                {s.section2}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.fullName}
                  </label>
                  <input
                    type="text"
                    value={form.displayName}
                    onChange={(e) => setForm({ ...form, displayName: e.target.value })}
                    placeholder={s.fullNamePh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.institution}
                  </label>
                  <input
                    type="text"
                    value={form.institutionName}
                    onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
                    placeholder={s.institutionPh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.college}
                  </label>
                  <input
                    type="text"
                    value={form.collegeName}
                    onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
                    placeholder={s.collegePh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.email}
                  </label>
                  <input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    placeholder={s.emailPh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.phone}
                  </label>
                  <input
                    type="tel"
                    value={form.contactNumber}
                    onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                    placeholder={s.phonePh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.linkedinUrl}
                  </label>
                  <input
                    type="url"
                    value={form.linkedinUrl}
                    onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
                    placeholder={s.linkedinUrlPh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: PROJECT URLS */}
            <section className="space-y-4">
              <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-[#0F766E] border-b border-[#DCE3EE] pb-2">
                {s.section3}
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.liveUrlLabel}
                  </label>
                  <input
                    type="url"
                    value={form.demoUrl}
                    onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
                    placeholder="https://your-live-project.vercel.app"
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {s.githubUrlLabel}
                  </label>
                  <input
                    type="url"
                    value={form.githubUrl}
                    onChange={(e) => setForm({ ...form, githubUrl: e.target.value })}
                    placeholder="https://github.com/username/project"
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Section 4: Optional Global Freelance Companies Distribution (Permission Only) */}
            <section className="bg-[#F7F9FC] border border-[#0F766E]/25 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#DCE3EE] pb-3">
                <div className="flex items-center gap-2">
                  <Globe2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                  <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-[#0F766E]">
                    {s.freelanceSectionTitle}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-[#334155]/75">
                  Optional · Permission-Gated
                </span>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={form.freelancePermissionGranted}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      freelancePermissionGranted: e.target.checked,
                      freelancePlatforms:
                        e.target.checked && prev.freelancePlatforms.length === 0
                          ? [...DEFAULT_GLOBAL_MARKETPLACE_IDS]
                          : prev.freelancePlatforms,
                    }))
                  }
                  className="mt-0.5 rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E]"
                />
                <span>
                  <strong className="block">{s.freelanceToggleLabel}</strong>
                  <span className="text-[#334155]/75 leading-relaxed block mt-0.5">
                    {s.freelanceToggleHint}
                  </span>
                </span>
              </label>

              {form.freelancePermissionGranted && (
                <div className="space-y-4 pt-2 border-t border-[#DCE3EE]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0F172A]">
                      Select Platforms ({form.freelancePlatforms.length} selected)
                    </span>
                    <div className="flex flex-wrap gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            freelancePlatforms: [...DEFAULT_GLOBAL_MARKETPLACE_IDS],
                          }))
                        }
                        className="px-2.5 py-1 rounded border border-[#0F766E]/35 bg-white text-[#0F766E] font-semibold hover:bg-[#EEF3F8] cursor-pointer"
                      >
                        {s.freelanceSelectGlobalTop}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            freelancePlatforms: GLOBAL_FREELANCE_PLATFORMS.map((p) => p.id),
                          }))
                        }
                        className="px-2.5 py-1 rounded border border-[#CBD5E1] bg-white text-[#0F172A] font-semibold hover:bg-[#EEF3F8] cursor-pointer"
                      >
                        {s.freelanceSelectAll}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            freelancePlatforms: [],
                          }))
                        }
                        className="px-2.5 py-1 rounded border border-[#CBD5E1] bg-white text-[#334155] font-medium hover:bg-[#EEF3F8] cursor-pointer"
                      >
                        {s.freelanceClearAll}
                      </button>
                    </div>
                  </div>

                  {(
                    [
                      'Global General Marketplaces',
                      'Vetted Networks',
                      'India-Focused & Regional',
                    ] as const
                  ).map((tierName) => {
                    const tierItems = GLOBAL_FREELANCE_PLATFORMS.filter(
                      (p) => p.tier === tierName,
                    );
                    return (
                      <div key={tierName} className="space-y-2">
                        <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155]/80">
                          {tierName}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                          {tierItems.map((platform) => {
                            const checked = form.freelancePlatforms.includes(platform.id);
                            return (
                              <label
                                key={platform.id}
                                className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                                  checked
                                    ? 'bg-white border-[#0F766E] shadow-2xs'
                                    : 'bg-white/70 border-[#CBD5E1]/45 hover:bg-white'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleFreelancePlatform(platform.id)}
                                  className="mt-0.5 rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E]"
                                />
                                <span className="min-w-0">
                                  <span className="font-semibold text-[#0F172A] block">
                                    {platform.name}
                                  </span>
                                  <span className="text-[11px] text-[#334155]/70 line-clamp-2 block">
                                    {platform.description}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 5: Optional LinkedIn Auth & T&C Acceptance */}
            <div className="space-y-6 pt-4 border-t border-[#DCE3EE]">
              {!connected || !user ? (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-slate-700 font-semibold text-xs uppercase tracking-wider">
                    <ShieldCheck className="w-4 h-4 text-slate-500" />
                    <span>Optional Creator Verification (LinkedIn)</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Connecting with LinkedIn is entirely optional. You can sign in to verify your creator profile or submit your project directly as a guest.
                  </p>
                  <button
                    type="button"
                    onClick={() => startLinkedInAuth()}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0A66C2] text-white text-xs font-semibold hover:bg-[#004182] cursor-pointer"
                  >
                    <Linkedin className="w-3.5 h-3.5" />
                    Connect with LinkedIn (Optional)
                  </button>
                </div>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                    <span>LinkedIn Connected: {user.fullName} ({user.email || user.linkedinProfileUrl || 'Verified Profile'})</span>
                  </div>
                  <span className="font-mono text-emerald-700 font-bold px-2 py-0.5 rounded bg-emerald-100">
                    Verified Creator
                  </span>
                </div>
              )}

              <div className="bg-[#F7F9FC] border border-[#CBD5E1]/40 rounded-xl p-5 space-y-4">
                <h3 className="text-xs font-mono font-bold uppercase tracking-widest text-[#0F766E]">
                  Project Showcase Terms & Conditions & Creator Declarations
                </h3>
                <div className="space-y-3 text-xs text-[#334155] leading-relaxed">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    <span>
                      <strong className="text-[#0F172A]">Terms & Conditions Acceptance *:</strong> I have read and agree to the <button type="button" onClick={() => setShowTermsModal(true)} className="text-[#0F766E] font-semibold underline cursor-pointer">Project Showcase Terms & Conditions</button>. I confirm that I am the creator or have explicit permission to showcase this project, that IP ownership remains with the creator, and that IDEA BRIDGE may display approved projects publicly.
                    </span>
                  </label>

                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={riskAccepted}
                      onChange={(e) => setRiskAccepted(e.target.checked)}
                      className="mt-0.5 rounded border-[#CBD5E1] text-[#0F766E] focus:ring-[#0F766E]"
                    />
                    <span>
                      <strong className="text-[#0F172A]">Risk & Responsibility Declaration *:</strong> I understand that showcasing my project is my choice. I am responsible for the information, files, content, and intellectual property rights associated with my submission. I understand that external individuals, recruiters, or organizations may contact me regarding my project via my LinkedIn profile.
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || payingRazorpay || uploadingShot || uploadingDoc}
              className="px-6 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {payingRazorpay
                ? 'Waiting for Razorpay ₹10 Payment...'
                : submitting
                  ? s.submittingBtn
                  : quota?.paymentRequired
                    ? `Pay ₹${quota.batchFeeInr} via Razorpay (+${quota.paidBatchSize} Projects) & Submit`
                    : s.submitBtn}
            </button>
          </form>
        )}
      </div>

      {/* View Project Details Modal */}
      {docProject && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE3EE] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#0F766E] uppercase tracking-wider">
                  {docProject.category}
                  {docProject.submissionCode ? ` · ${docProject.submissionCode}` : ''}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                  {docProject.title}
                </h3>
                <p className="text-xs text-[#334155]/75 mt-1">
                  {docProject.displayName}
                  {docProject.institutionName ? ` · ${docProject.institutionName}` : ''}
                  {docProject.collegeName ? ` · ${docProject.collegeName}` : ''}
                </p>
                {docProject.technologiesUsed && (
                  <p className="text-xs font-mono text-[#0F766E] mt-1">
                    {s.modalTech} {docProject.technologiesUsed}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDocProject(null)}
                className="p-2 rounded-lg hover:bg-[#EEF3F8]"
                aria-label={s.closeDetails}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {docProject.screenshots && docProject.screenshots.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {docProject.screenshots.map((src, i) => (
                  <img
                    key={i}
                    src={sanitizeLocalOrHttpUrl(src)}
                    alt={`${docProject.title} ${i + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full rounded-xl border border-[#CBD5E1]/30 object-cover aspect-video"
                  />
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                {s.modalDetailsTitle}
              </h4>
              <p className="text-sm text-[#334155]/85 leading-relaxed whitespace-pre-line">
                {docProject.documentation || docProject.summary}
              </p>
            </div>

            {Array.isArray(docProject.documentationFiles) &&
              docProject.documentationFiles.length > 0 && (
                <div className="space-y-2 bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">
                    {s.modalPdfsTitle}
                  </h4>
                  <ul className="space-y-1.5">
                    {docProject.documentationFiles.map((file, idx) => {
                      const safeUrl = sanitizeLocalOrHttpUrl(file.url);
                      if (!safeUrl) return null;
                      return (
                        <li key={idx}>
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download
                            className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F766E] hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {file.name || s.downloadDoc}
                          </a>
                        </li>
                      );
                    })}
                    </ul>
                  </div>
                )}

            {docProject.freelancePermissionGranted && (
              <div className="bg-[#F7F9FC] border border-[#0F766E]/25 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E] uppercase tracking-wider">
                    <Globe2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Global Freelance Distribution · {docProject.freelanceSyncStatus || 'Opted In'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyMarketplaceSummary(`modal-${docProject.id}`, docProject)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F766E]/35 bg-white text-[11px] font-semibold text-[#0F766E] hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedListingKey === `modal-${docProject.id}`
                      ? 'Listing Copied'
                      : 'Copy Listing Summary'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {(Array.isArray(docProject.freelanceSyncDetails) &&
                  docProject.freelanceSyncDetails.length > 0
                    ? docProject.freelanceSyncDetails
                    : (docProject.freelancePlatforms || []).map((pid) => {
                        const found = GLOBAL_FREELANCE_PLATFORMS.find((p) => p.id === pid);
                        return {
                          platformId: pid,
                          platformName: found?.name || pid,
                          tier: found?.tier || '',
                          status: docProject.freelanceSyncStatus || 'Queued',
                          portalUrl: found?.portalUrl || '',
                          externalUrl: '',
                        };
                      })
                  ).map((item) => (
                    <div
                      key={item.platformId}
                      className="bg-white border border-[#CBD5E1]/40 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F172A] truncate">{item.platformName}</p>
                        <p className="text-[11px] text-[#334155]/70 truncate">{item.status}</p>
                      </div>
                      {(item.externalUrl || item.portalUrl) && (
                        <a
                          href={sanitizeHttpUrl(item.externalUrl || item.portalUrl || '')}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-[#0F766E] hover:underline shrink-0 inline-flex items-center gap-0.5"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-[#DCE3EE]">
              <div className="flex flex-wrap gap-3 text-xs font-semibold">
                {sanitizeHttpUrl(docProject.demoUrl) && (
                  <a
                    href={sanitizeHttpUrl(docProject.demoUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0F766E] hover:underline inline-flex items-center gap-1"
                  >
                    {s.openLiveProject} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
                {sanitizeHttpUrl(docProject.githubUrl) && (
                  <a
                    href={sanitizeHttpUrl(docProject.githubUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0F172A] hover:underline inline-flex items-center gap-1"
                  >
                    {s.viewGithub} <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                )}
                {(() => {
                  const modalLinkedin = sanitizeLinkedInProfileUrl(docProject.linkedinUrl) || sanitizeHttpUrl(docProject.linkedinUrl);
                  const modalEmail = docProject.contactEmail;
                  return modalLinkedin ? (
                    <a
                      href={modalLinkedin}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0A66C2] hover:underline inline-flex items-center gap-1"
                    >
                      <Linkedin className="w-3.5 h-3.5" aria-hidden="true" /> Contact via LinkedIn
                    </a>
                  ) : modalEmail ? (
                    <a
                      href={`mailto:${modalEmail}?subject=Inquiry regarding project: ${encodeURIComponent(docProject.title)}`}
                      className="text-[#0F766E] hover:underline inline-flex items-center gap-1"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" /> Contact via Email
                    </a>
                  ) : null;
                })()}
              </div>
              {deleteFeedback && !deleteFeedback.ok && (
                <div className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900 flex items-center gap-1.5 mb-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{deleteFeedback.text}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {docProject.canDelete && (
                  <>
                    {confirmDeleteId === docProject.id ? (
                      <div className="flex flex-wrap items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                        <span className="text-[11px] font-semibold text-red-900">
                          {s.deleteConfirmPrompt}
                        </span>
                        <button
                          type="button"
                          disabled={deletingId === docProject.id}
                          onClick={() => void handleDeleteProject(docProject.id)}
                          className="px-2.5 py-1 rounded bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                        >
                          {deletingId === docProject.id ? s.deletingBtn : s.confirmDeleteBtn}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === docProject.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] cursor-pointer"
                        >
                          {s.cancelDeleteBtn}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={cancellingId === docProject.id || deletingId === docProject.id}
                        onClick={() => setConfirmDeleteId(docProject.id)}
                        className="px-3.5 py-2 rounded-lg border border-red-300 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        {s.deleteBtn}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cancellingId === docProject.id || deletingId === docProject.id}
                      onClick={() => void handleCancelProject(docProject.id)}
                      className="px-3.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      {cancellingId === docProject.id
                        ? s.cancellingProject
                        : s.closeAndCancelProject}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteId(null);
                    setDocProject(null);
                  }}
                  className="px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#EEF3F8] cursor-pointer"
                >
                  {s.closeDetails}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Terms & Conditions Modal */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#DCE3EE] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#0F766E] uppercase tracking-wider">
                  IDEA BRIDGE · Legal Policy
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#0F172A] mt-1">
                  Project Showcase Terms & Conditions
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="p-2 rounded-lg hover:bg-[#EEF3F8] text-[#334155]"
                aria-label="Close terms modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs sm:text-sm text-[#334155]/85 leading-relaxed">
              <div className="space-y-2">
                <h4 className="font-semibold text-[#0F172A] text-sm">1. Mandatory LinkedIn Authentication</h4>
                <p>
                  To ensure accountability and prevent unauthorized uploads, all project submitters must authenticate securely via official LinkedIn OAuth. IDEA BRIDGE never collects or stores your LinkedIn password.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-[#0F172A] text-sm">2. Project Ownership & Intellectual Property</h4>
                <p>
                  You confirm that you are the original creator or have explicit authorization to showcase the submitted project. Intellectual property and ownership remain fully with the creator. IDEA BRIDGE does not automatically acquire ownership of your work.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-[#0F172A] text-sm">3. External Contact & Career Opportunities</h4>
                <p>
                  Recruiters, companies, or interested collaborators viewing your showcased project may contact you directly through your linked LinkedIn profile. IDEA BRIDGE does not guarantee employment, offers, or commercial opportunities.
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-[#0F172A] text-sm">4. Prohibited Content & Removal</h4>
                <p>
                  Submitters must not upload copyrighted third-party assets without permission. IDEA BRIDGE reserves the right to review, approve, reject, or remove any project submission at its sole discretion.
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#DCE3EE]">
              <button
                type="button"
                onClick={() => {
                  setTermsAccepted(true);
                  setShowTermsModal(false);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
              >
                Accept Terms & Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
