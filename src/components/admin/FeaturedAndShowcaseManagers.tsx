import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Download,
  Edit3,
  FileText,
  Globe,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  APTITUDE_TOPICS,
  GLOBAL_FREELANCE_PLATFORMS,
  SHOWCASE_CATEGORIES,
  type AptitudeQuestion,
  type FeaturedProjectItem,
  type FeaturedProjectsConfig,
  type FreelanceDistributionConfig,
  type RazorpayAdminStatus,
  type ShowcaseInquiry,
  type ShowcasePaymentPassRecord,
  type ShowcaseProject,
} from '../../types/platform';
import { DEFAULT_FREELANCE_DISTRIBUTION_CONFIG } from '../../lib/defaults';
import { authFetch } from '../../lib/firebase';
import { sanitizeLocalOrHttpUrl } from '../../lib/validation';
import { downloadProtectedExport } from './RequirementsAndSheetsManagers';

export const RazorpayGatewayCard: React.FC = () => {
  const [status, setStatus] = useState<RazorpayAdminStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/razorpay/status');
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status) {
        setStatus(data.status as RazorpayAdminStatus);
      }
    } catch {
      // ignore transient status load failure
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await authFetch('/api/admin/razorpay/test', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (data.status) setStatus(data.status as RazorpayAdminStatus);
      setTestResult({
        ok: Boolean(data.ok),
        message:
          data.message ||
          (res.ok ? 'Razorpay connection verified.' : 'Unable to verify Razorpay credentials.'),
      });
    } catch {
      setTestResult({
        ok: false,
        message: 'Network error while testing Razorpay server connection.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="bg-[#F7F9FC] border border-[#CBD5E1]/40 rounded-xl p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0F766E]/10 text-[#0F766E] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                Razorpay Payment Gateway &amp; API Key Status
              </h3>
              {loading ? (
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-semibold">
                  Checking...
                </span>
              ) : status?.configured ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  Connected ({status.mode} Mode)
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-semibold">
                  Keys Pending Attachment
                </span>
              )}
            </div>
            <p className="text-xs text-[#334155]/80 mt-0.5">
              Powers automatic Razorpay ₹{status?.batchFeeInr ?? 10} loop checkout after {status?.freeLimit ?? 10} free Project Showcase uploads (+{status?.paidBatchSize ?? 5} uploads per payment).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadStatus()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Status
          </button>
          <button
            type="button"
            disabled={testing || loading}
            onClick={() => void handleTestConnection()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {testing ? 'Testing...' : 'Test Razorpay Connection'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-white rounded-lg border border-[#CBD5E1]/35 p-3">
          <div className="text-[11px] font-semibold text-[#334155]/70 uppercase tracking-wide">
            RAZORPAY_KEY_ID
          </div>
          <div className="font-mono font-semibold text-[#0F172A] mt-1">
            {status?.keyIdConfigured ? status.maskedKeyId || 'Attached' : 'Not Attached Yet'}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-[#CBD5E1]/35 p-3">
          <div className="text-[11px] font-semibold text-[#334155]/70 uppercase tracking-wide">
            RAZORPAY_KEY_SECRET
          </div>
          <div className="font-mono font-semibold text-[#0F172A] mt-1">
            {status?.keySecretConfigured ? 'Attached (Server-Protected)' : 'Not Attached Yet'}
          </div>
        </div>
        <div className="bg-white rounded-lg border border-[#CBD5E1]/35 p-3">
          <div className="text-[11px] font-semibold text-[#334155]/70 uppercase tracking-wide">
            Showcase Loop Plan
          </div>
          <div className="font-semibold text-[#0F766E] mt-1">
            {status?.freeLimit ?? 10} Free &rarr; ₹{status?.batchFeeInr ?? 10} / {status?.paidBatchSize ?? 5} Projects
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-[#CBD5E1]/35 p-3.5 text-xs text-[#334155]/85 space-y-1">
        <p className="font-semibold text-[#0F172A]">How to attach your Razorpay API Keys securely:</p>
        <p>
          For security, secret API keys are stored on the server rather than entered in browser forms. When you are ready, open AI Studio{' '}
          <strong className="text-[#0F172A]">Settings &gt; Secrets</strong> (or your server <code className="font-mono">.env</code>) and add{' '}
          <code className="font-mono">RAZORPAY_KEY_ID</code> and <code className="font-mono">RAZORPAY_KEY_SECRET</code>, then click{' '}
          <strong className="text-[#0F172A]">Test Razorpay Connection</strong> above.
        </p>
      </div>

      {testResult && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
            testResult.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {testResult.message}
        </div>
      )}
    </div>
  );
};

function readImageAsDataUrl(
  file: File,
  onDone: (dataUrl: string) => void,
  onError: (msg: string) => void,
) {
  if (file.size > 900_000) {
    onError('Please choose an image smaller than 900 KB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onDone(reader.result);
    }
  };
  reader.onerror = () => onError('Unable to read image file.');
  reader.readAsDataURL(file);
}

export const ShowcaseManager: React.FC<{
  projects: ShowcaseProject[];
  inquiries: ShowcaseInquiry[];
  onRefresh: () => Promise<void>;
}> = ({ projects, inquiries, onRefresh }) => {
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [exportError, setExportError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteFeedback, setDeleteFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [editingProject, setEditingProject] = useState<ShowcaseProject | null>(null);
  const [freelanceConfig, setFreelanceConfig] = useState<FreelanceDistributionConfig>(
    DEFAULT_FREELANCE_DISTRIBUTION_CONFIG,
  );
  const [showConnectorPanel, setShowConnectorPanel] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configNotice, setConfigNotice] = useState('');
  const [configError, setConfigError] = useState('');
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<Record<number, string>>({});
  const [paymentPasses, setPaymentPasses] = useState<ShowcasePaymentPassRecord[]>([]);
  const [paymentSummary, setPaymentSummary] = useState<{
    paidPassesCount: number;
    totalRevenueInr: number;
    totalCreditsGranted: number;
  }>({ paidPassesCount: 0, totalRevenueInr: 0, totalCreditsGranted: 0 });
  const [editDraft, setEditDraft] = useState({
    title: '',
    category: '',
    technologiesUsed: '',
    institutionName: '',
    collegeName: '',
    githubUrl: '',
    demoUrl: '',
    linkedinUrl: '',
    summary: '',
    documentation: '',
    moderationStatus: 'Approved',
  });

  useEffect(() => {
    let cancelled = false;
    authFetch('/api/admin/freelance-config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.config) {
          setFreelanceConfig(data.config as FreelanceDistributionConfig);
        }
      })
      .catch(() => {
        // Keep defaults if unavailable
      });

    authFetch('/api/admin/showcase-payments')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setPaymentPasses(Array.isArray(data.items) ? data.items : []);
          if (data.summary) setPaymentSummary(data.summary);
        }
      })
      .catch(() => {
        // Keep empty passes on transient failure
      });
    return () => {
      cancelled = true;
    };
  }, [projects.length]);

  const saveFreelanceConfig = async () => {
    setSavingConfig(true);
    setConfigNotice('');
    setConfigError('');
    try {
      const res = await authFetch('/api/admin/freelance-config', {
        method: 'PUT',
        body: JSON.stringify(freelanceConfig),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setConfigError(data.error || 'Unable to save freelance connector settings.');
        return;
      }
      if (data.config) {
        setFreelanceConfig(data.config as FreelanceDistributionConfig);
      }
      setConfigNotice('Global freelance connector settings saved.');
    } catch {
      setConfigError('Network error while saving freelance connector settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const retryFreelanceSync = async (proj: ShowcaseProject) => {
    if (!proj.freelancePermissionGranted) return;
    setSyncingId(proj.id);
    setSyncFeedback((prev) => ({ ...prev, [proj.id]: '' }));
    try {
      const res = await authFetch(`/api/admin/showcase/${proj.id}/freelance-sync`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSyncFeedback((prev) => ({
          ...prev,
          [proj.id]: data.error || 'Unable to dispatch project to freelance connectors.',
        }));
        return;
      }
      setSyncFeedback((prev) => ({
        ...prev,
        [proj.id]: `Updated status: ${data.freelanceSyncStatus || 'Processed'}`,
      }));
      await onRefresh();
    } catch {
      setSyncFeedback((prev) => ({
        ...prev,
        [proj.id]: 'Network error while dispatching freelance sync.',
      }));
    } finally {
      setSyncingId(null);
    }
  };

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.moderationStatus !== statusFilter) return false;
      if (!q) return true;
      return `${p.submissionCode || ''} ${p.title} ${p.displayName} ${p.institutionName} ${p.collegeName || ''} ${p.technologiesUsed || ''} ${p.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [projects, search, statusFilter]);

  const moderate = async (proj: ShowcaseProject, moderationStatus: 'Approved' | 'Rejected') => {
    await authFetch(`/api/admin/showcase/${proj.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        moderationStatus,
        adminNotes: notesDraft[proj.id] ?? proj.adminNotes ?? '',
      }),
    });
    await onRefresh();
  };

  const openEdit = (p: ShowcaseProject) => {
    setEditingProject(p);
    setEditDraft({
      title: p.title || '',
      category: p.category || SHOWCASE_CATEGORIES[0],
      technologiesUsed: p.technologiesUsed || '',
      institutionName: p.institutionName || '',
      collegeName: p.collegeName || '',
      githubUrl: p.githubUrl || '',
      demoUrl: p.demoUrl || '',
      linkedinUrl: p.linkedinUrl || '',
      summary: p.summary || '',
      documentation: p.documentation || '',
      moderationStatus: p.moderationStatus || 'Approved',
    });
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    await authFetch(`/api/admin/showcase/${editingProject.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...editDraft,
        adminNotes: notesDraft[editingProject.id] ?? editingProject.adminNotes ?? '',
      }),
    });
    setEditingProject(null);
    await onRefresh();
  };

  const remove = async (id: number) => {
    setDeletingId(id);
    setDeleteFeedback(null);
    try {
      const res = await authFetch(`/api/admin/showcase/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to delete showcase project.');
      }
      setConfirmDeleteId(null);
      setDeleteFeedback({ ok: true, text: 'Showcase project permanently deleted.' });
      await onRefresh();
    } catch (err) {
      setDeleteFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to delete showcase project.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    setExportError('');
    try {
      await downloadProtectedExport('showcase', format, { search });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Project Showcase Management ({filteredProjects.length})
          </h2>
          <p className="text-xs text-[#334155]/75 mt-1">
            Review documentation, manage published public showcase listings, edit details, and export records. Contact numbers and unpublished drafts remain private.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => handleExport('csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0F766E]/35 bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#EEF3F8] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {exportError && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-900 p-3 text-xs">
          {exportError}
        </div>
      )}

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A]">
              <Globe className="w-4 h-4 text-[#0F766E]" />
              Global Freelance Marketplace Connectors &amp; Permitted Feed
            </div>
            <p className="text-xs text-[#334155]/75 mt-0.5">
              Only projects where the customer or student explicitly granted permission are exposed on{' '}
              <span className="font-mono text-[#0F766E]">/api/showcase/freelance-feed</span> or dispatched to webhooks.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowConnectorPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8] cursor-pointer shrink-0"
          >
            {showConnectorPanel ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Hide Connectors
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Configure Webhooks ({GLOBAL_FREELANCE_PLATFORMS.length})
              </>
            )}
          </button>
        </div>

        {showConnectorPanel && (
          <div className="pt-3 border-t border-[#DCE3EE] space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block font-semibold text-[#0F172A] mb-1">
                  Global Automation Webhook URL (Zapier / Make / n8n / Custom Bridge)
                </label>
                <input
                  type="url"
                  value={freelanceConfig.globalWebhookUrl}
                  onChange={(e) =>
                    setFreelanceConfig((prev) => ({
                      ...prev,
                      globalWebhookUrl: e.target.value,
                    }))
                  }
                  placeholder="https://hooks.zapier.com/hooks/catch/..."
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/45 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2 font-semibold text-[#0F172A] pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={freelanceConfig.autoDispatchEnabled}
                  onChange={(e) =>
                    setFreelanceConfig((prev) => ({
                      ...prev,
                      autoDispatchEnabled: e.target.checked,
                    }))
                  }
                />
                Auto-dispatch permitted projects immediately upon Showcase upload
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {GLOBAL_FREELANCE_PLATFORMS.map((plat) => {
                const entry = freelanceConfig.platforms?.[plat.id] ?? {
                  enabled: true,
                  webhookUrl: '',
                };
                return (
                  <div
                    key={plat.id}
                    className="rounded-lg border border-[#CBD5E1]/35 bg-[#F8FAFC] p-2.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={entry.enabled !== false}
                          onChange={(e) =>
                            setFreelanceConfig((prev) => ({
                              ...prev,
                              platforms: {
                                ...prev.platforms,
                                [plat.id]: {
                                  ...entry,
                                  enabled: e.target.checked,
                                },
                              },
                            }))
                          }
                        />
                        {plat.name}
                      </label>
                      <span className="text-[10px] text-[#334155]/70">{plat.tier}</span>
                    </div>
                    <input
                      type="url"
                      value={entry.webhookUrl || ''}
                      onChange={(e) =>
                        setFreelanceConfig((prev) => ({
                          ...prev,
                          platforms: {
                            ...prev.platforms,
                            [plat.id]: {
                              ...entry,
                              webhookUrl: e.target.value,
                            },
                          },
                        }))
                      }
                      placeholder={`Optional ${plat.name} webhook URL`}
                      className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1]/40 bg-white text-[11px]"
                    />
                  </div>
                );
              })}
            </div>

            {configNotice && (
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 text-xs font-semibold">
                {configNotice}
              </div>
            )}
            {configError && (
              <div className="rounded-lg bg-red-50 border border-red-200 text-red-900 px-3 py-2 text-xs">
                {configError}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <a
                href="/api/showcase/freelance-feed"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-semibold text-[#0F766E] hover:underline"
              >
                Inspect Permitted JSON Feed (/api/showcase/freelance-feed)
              </a>
              <button
                type="button"
                disabled={savingConfig}
                onClick={saveFreelanceConfig}
                className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
              >
                {savingConfig ? 'Saving Connectors...' : 'Save Freelance Connectors'}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#334155]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Submission ID, project name, developer, college, or tech..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white sm:w-52"
          aria-label="Filter showcase by moderation status"
        >
          <option value="all">All Statuses</option>
          <option value="Approved">Published (Public)</option>
          <option value="Draft">Draft (Unpublished)</option>
          <option value="Pending Review">Pending Review</option>
          <option value="Rejected">Rejected</option>
          <option value="Cancelled">Cancelled (Hidden)</option>
        </select>
      </div>

      {deleteFeedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            deleteFeedback.ok
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {deleteFeedback.text}
        </div>
      )}

      <div className="space-y-4">
        {filteredProjects.length === 0 ? (
          <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 text-sm text-[#334155]/70">
            No showcase project submissions match your filter.
          </div>
        ) : (
          filteredProjects.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-[#CBD5E1]/30 rounded-xl p-5 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#DCE3EE]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {p.submissionCode && (
                      <span className="font-mono font-bold text-[#0F172A]">
                        {p.submissionCode}
                      </span>
                    )}
                    <span className="font-semibold text-[#0F766E]">{p.category}</span>
                    <span>·</span>
                    <span
                      className={`font-semibold ${
                        p.moderationStatus === 'Approved'
                          ? 'text-emerald-800'
                          : p.moderationStatus === 'Rejected'
                            ? 'text-red-700'
                            : 'text-amber-800'
                      }`}
                    >
                      {p.moderationStatus}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        p.sheetsSyncStatus === 'Synced'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      Sheet: {p.sheetsSyncStatus || 'Pending'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        p.freelancePermissionGranted
                          ? 'bg-indigo-50 text-indigo-800 border border-indigo-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {p.freelancePermissionGranted
                        ? `Freelance: Opted In (${p.freelanceSyncStatus || 'Queued'})`
                        : 'Freelance: Not Granted (IDEA BRIDGE Only)'}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#0F172A] mt-0.5">
                    {p.title}
                  </h3>
                  <p className="text-xs text-[#334155]/75">
                    Developer: <strong>{p.displayName}</strong> · Institution: {p.institutionName || 'N/A'}
                    {p.collegeName ? ` · College: ${p.collegeName}` : ''} · Email:{' '}
                    <span className="font-mono">{p.contactEmail}</span>
                    {p.contactNumber ? ` · Phone (Private): ${p.contactNumber}` : ''}
                  </p>
                  {p.technologiesUsed && (
                    <p className="text-xs font-mono text-[#0F766E] mt-1">
                      Tech: {p.technologiesUsed}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {p.freelancePermissionGranted && (
                    <button
                      type="button"
                      disabled={syncingId === p.id}
                      onClick={() => retryFreelanceSync(p)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-900 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncingId === p.id ? 'animate-spin' : ''}`} />
                      {syncingId === p.id ? 'Syncing...' : 'Push / Retry Freelance Sync'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => moderate(p, 'Approved')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(p)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/45 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => moderate(p, 'Rejected')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-900 text-xs font-semibold cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(p.id)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-700 cursor-pointer"
                    aria-label="Delete project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-xs sm:text-sm text-[#334155]/85">{p.summary}</p>

              {p.freelancePermissionGranted && (
                <div className="rounded-lg bg-indigo-50/60 border border-indigo-200/70 px-3 py-2 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-indigo-950">
                      Authorized Global Freelance Targets (
                      {Array.isArray(p.freelancePlatforms) ? p.freelancePlatforms.length : 0}):
                    </span>
                    {syncFeedback[p.id] && (
                      <span className="font-mono text-[11px] text-indigo-900">
                        {syncFeedback[p.id]}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(p.freelanceSyncDetails && p.freelanceSyncDetails.length > 0
                      ? p.freelanceSyncDetails
                      : (p.freelancePlatforms || []).map((id) => ({
                          platformId: id,
                          platformName:
                            GLOBAL_FREELANCE_PLATFORMS.find((g) => g.id === id)?.name || id,
                          status: p.freelanceSyncStatus || 'Queued',
                        }))
                    ).map((item) => (
                      <span
                        key={item.platformId}
                        className="px-2 py-0.5 rounded bg-white border border-indigo-200/80 text-[11px] text-[#0F172A]"
                      >
                        {item.platformName}: <strong>{item.status}</strong>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-4 text-xs text-[#0F766E]">
                {p.demoUrl && <span>Live Project: {p.demoUrl}</span>}
                {p.githubUrl && <span>GitHub: {p.githubUrl}</span>}
                {p.linkedinUrl && <span>LinkedIn: {p.linkedinUrl}</span>}
              </div>

              {Array.isArray(p.documentationFiles) && p.documentationFiles.length > 0 && (
                <div className="flex flex-wrap gap-3 text-xs bg-[#F7F9FC] px-3 py-2 rounded-lg border border-[#CBD5E1]/25">
                  <span className="font-semibold text-[#0F172A]">Documentation / PDFs:</span>
                  {p.documentationFiles.map((file, idx) => {
                    const safeUrl = sanitizeLocalOrHttpUrl(file.url);
                    if (!safeUrl) return null;
                    return (
                      <a
                        key={idx}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#0F766E] font-semibold hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {file.name || `Document ${idx + 1}`}
                      </a>
                    );
                  })}
                </div>
              )}

              {p.screenshots && p.screenshots.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pt-1">
                  {p.screenshots.map((s, idx) => (
                    <img
                      key={idx}
                      src={s}
                      alt={`${p.title} ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-16 w-28 object-cover rounded border border-[#CBD5E1]/30 shrink-0"
                    />
                  ))}
                </div>
              )}

              <input
                type="text"
                value={notesDraft[p.id] ?? p.adminNotes ?? ''}
                onChange={(e) => setNotesDraft({ ...notesDraft, [p.id]: e.target.value })}
                placeholder="Optional admin moderation notes..."
                className="w-full px-3 py-1.5 rounded-lg border border-[#CBD5E1]/35 text-xs"
              />
            </div>
          ))
        )}
      </div>

      {/* Razorpay API Key & Connection Panel */}
      <RazorpayGatewayCard />

      {/* Showcase Razorpay Payment Passes (10 Free -> ₹10 per 5 Loop) */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Showcase Razorpay Upload Passes (10 Free · ₹10 per 5 Projects Loop)
            </h3>
            <p className="text-xs text-[#334155]/75">
              Tracks every customer/student ₹10 Razorpay checkout unlocking 5 additional Showcase upload slots.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="px-2.5 py-1 rounded bg-[#EEF3F8] text-[#0F172A] font-semibold">
              Paid Passes: {paymentSummary.paidPassesCount}
            </span>
            <span className="px-2.5 py-1 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
              Revenue: ₹{paymentSummary.totalRevenueInr}
            </span>
            <span className="px-2.5 py-1 rounded bg-indigo-50 border border-indigo-200 text-indigo-900 font-semibold">
              Slots Unlocked: +{paymentSummary.totalCreditsGranted}
            </span>
          </div>
        </div>

        {paymentPasses.length === 0 ? (
          <p className="text-sm text-[#334155]/70">
            No Razorpay showcase upload passes recorded yet (first 10 uploads per customer/student are free).
          </p>
        ) : (
          <div className="divide-y divide-[#DCE3EE]">
            {paymentPasses.map((pass) => (
              <div key={pass.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#0F172A]">{pass.passCode}</span>
                    <span className="px-2 py-0.5 rounded bg-[#EEF3F8] text-[#0F172A] font-semibold">
                      Cycle #{pass.cycleNumber} · ₹{pass.amountInr} (+{pass.creditsGranted} projects)
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold ${
                        pass.status === 'Paid'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : pass.status === 'Failed'
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {pass.status}
                    </span>
                  </div>
                  <p className="text-[#334155]/75">
                    Customer: <span className="font-mono">{pass.normalizedEmail || pass.normalizedPhone || pass.actorSub}</span>
                    {pass.razorpayOrderId ? ` · Order: ${pass.razorpayOrderId}` : ''}
                    {pass.razorpayPaymentId ? ` · Payment: ${pass.razorpayPaymentId}` : ''}
                  </p>
                </div>
                <span className="text-[11px] text-[#334155]/65 font-mono shrink-0">
                  {new Date(pass.paidAt || pass.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Project Inquiries Log */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Project Inquiries Log
        </h3>
        {inquiries.length === 0 ? (
          <p className="text-sm text-[#334155]/70">No project inquiries submitted yet.</p>
        ) : (
          <div className="divide-y divide-[#DCE3EE]">
            {inquiries.map((inq) => (
              <div key={inq.id} className="py-3 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    Project: {inq.projectTitle || `#${inq.projectId}`}
                  </span>
                  <span className="text-[#0F766E] font-mono">{inq.emailDeliveryStatus}</span>
                </div>
                <p className="text-xs text-[#334155]/75">
                  From {inq.senderName} ({inq.senderEmail})
                  {inq.organization ? ` · ${inq.organization}` : ''}
                </p>
                <p className="text-xs text-[#334155]/90">{inq.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Showcase Project Modal */}
      {editingProject && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={saveEdit}
            className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-3">
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                Edit Showcase Project ({editingProject.submissionCode || `#${editingProject.id}`})
              </h3>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="p-1.5 rounded-lg hover:bg-[#EEF3F8]"
                aria-label="Close edit modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Project Name</label>
                <input
                  type="text"
                  required
                  value={editDraft.title}
                  onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Category</label>
                <select
                  value={editDraft.category}
                  onChange={(e) => setEditDraft({ ...editDraft, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white"
                >
                  {SHOWCASE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Institution Name</label>
                <input
                  type="text"
                  value={editDraft.institutionName}
                  onChange={(e) => setEditDraft({ ...editDraft, institutionName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">College Name</label>
                <input
                  type="text"
                  value={editDraft.collegeName}
                  onChange={(e) => setEditDraft({ ...editDraft, collegeName: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Live Project URL</label>
                <input
                  type="url"
                  value={editDraft.demoUrl}
                  onChange={(e) => setEditDraft({ ...editDraft, demoUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">GitHub URL</label>
                <input
                  type="url"
                  value={editDraft.githubUrl}
                  onChange={(e) => setEditDraft({ ...editDraft, githubUrl: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Technologies Used</label>
                <input
                  type="text"
                  value={editDraft.technologiesUsed}
                  onChange={(e) => setEditDraft({ ...editDraft, technologiesUsed: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Moderation Status</label>
                <select
                  value={editDraft.moderationStatus}
                  onChange={(e) => setEditDraft({ ...editDraft, moderationStatus: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white"
                >
                  <option value="Approved">Approved (Public)</option>
                  <option value="Draft">Draft (Unpublished)</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Short Description</label>
              <textarea
                rows={3}
                value={editDraft.summary}
                onChange={(e) => setEditDraft({ ...editDraft, summary: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
              />
            </div>

            <div className="text-xs">
              <label className="block font-semibold mb-1">Project Details / Documentation</label>
              <textarea
                rows={4}
                value={editDraft.documentation}
                onChange={(e) => setEditDraft({ ...editDraft, documentation: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#DCE3EE]">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#0F172A]">
              Delete Showcase Project?
            </h3>
            <p className="text-xs text-[#334155]/80">
              This permanently removes the project submission from the website database.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={deletingId === confirmDeleteId}
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId === confirmDeleteId}
                onClick={() => void remove(confirmDeleteId)}
                className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
              >
                {deletingId === confirmDeleteId ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const FeaturedProjectsManager: React.FC<{
  config: FeaturedProjectsConfig;
  onRefresh: () => Promise<void>;
}> = ({ config, onRefresh }) => {
  const [draft, setDraft] = useState<FeaturedProjectsConfig>(config);
  const [savedNote, setSavedNote] = useState('');
  const [error, setError] = useState('');
  const [newShotUrl, setNewShotUrl] = useState<{ rathima: string; rankholder: string }>({
    rathima: '',
    rankholder: '',
  });

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const updateProjectField = (
    key: 'rathima' | 'rankholder',
    patch: Partial<FeaturedProjectItem>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const addScreenshot = (key: 'rathima' | 'rankholder', url: string) => {
    const clean = url.trim();
    if (!clean) return;
    setDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        screenshots: [...(prev[key].screenshots || []), clean],
      },
    }));
  };

  const removeScreenshot = (key: 'rathima' | 'rankholder', idx: number) => {
    setDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        screenshots: (prev[key].screenshots || []).filter((_, i) => i !== idx),
      },
    }));
  };

  const handleSave = async () => {
    setError('');
    setSavedNote('');
    const companies = (draft.rankholderCompanies || []).map((c) => c.trim()).filter(Boolean);
    if (companies.length !== 5) {
      setError('RANKHOLDER must have exactly 5 configured companies (4 core + 1 configurable).');
      return;
    }
    const res = await authFetch('/api/admin/settings/featured_projects_config', {
      method: 'PUT',
      body: JSON.stringify({ ...draft, rankholderCompanies: companies }),
    });
    if (!res.ok) {
      setError('Unable to save featured projects settings.');
      return;
    }
    setSavedNote('Founder Featured Projects, screenshots, companies, and AI settings saved.');
    await onRefresh();
  };

  const renderProjectEditor = (key: 'rathima' | 'rankholder', label: string) => {
    const proj = draft[key];
    return (
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-xl font-semibold text-[#0F172A]">{label}</h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Project Name</label>
            <input
              type="text"
              value={proj.name}
              onChange={(e) => updateProjectField(key, { name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Category</label>
            <input
              type="text"
              value={proj.category}
              onChange={(e) => updateProjectField(key, { category: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Project Demo URL</label>
            <input
              type="url"
              value={proj.demoUrl}
              onChange={(e) => updateProjectField(key, { demoUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Website URL</label>
            <input
              type="url"
              value={proj.websiteUrl}
              onChange={(e) => updateProjectField(key, { websiteUrl: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Project Logo (URL or Upload)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={proj.logoUrl}
                onChange={(e) => updateProjectField(key, { logoUrl: e.target.value })}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
              <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E] cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                Upload
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readImageAsDataUrl(
                        f,
                        (dataUrl) => updateProjectField(key, { logoUrl: dataUrl }),
                        (msg) => setError(msg),
                      );
                    }
                  }}
                />
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Technology Overview</label>
            <input
              type="text"
              value={proj.technologyOverview}
              onChange={(e) => updateProjectField(key, { technologyOverview: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Short Description</label>
          <textarea
            rows={2}
            value={proj.shortDescription}
            onChange={(e) => updateProjectField(key, { shortDescription: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1">Full Project Description</label>
          <textarea
            rows={3}
            value={proj.fullDescription}
            onChange={(e) => updateProjectField(key, { fullDescription: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
        </div>

        {/* Screenshots management */}
        <div className="space-y-2 pt-2 border-t border-[#DCE3EE]">
          <label className="block text-xs font-semibold text-[#0F172A]">
            Project Screenshots
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newShotUrl[key]}
              onChange={(e) => setNewShotUrl({ ...newShotUrl, [key]: e.target.value })}
              placeholder="Paste screenshot URL or /assets/..."
              className="flex-1 min-w-[200px] px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                addScreenshot(key, newShotUrl[key]);
                setNewShotUrl({ ...newShotUrl, [key]: '' });
              }}
              className="px-3.5 py-2 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E]"
            >
              Add URL
            </button>
            <label className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#EEF3F8] text-[#0F172A] text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Upload Screenshot
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    readImageAsDataUrl(
                      f,
                      (dataUrl) => addScreenshot(key, dataUrl),
                      (msg) => setError(msg),
                    );
                  }
                }}
              />
            </label>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {(proj.screenshots || []).map((shot, idx) => (
              <div key={idx} className="relative rounded-lg overflow-hidden border border-[#CBD5E1]/30 aspect-video bg-[#0B1320]">
                <img
                  src={shot}
                  alt={`${proj.name} ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
                <button
                  type="button"
                  onClick={() => removeScreenshot(key, idx)}
                  className="absolute top-1 right-1 p-1 rounded bg-white/90 text-red-700"
                  aria-label="Remove screenshot"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Founder Featured Projects (RATHIMA & RANKHOLDER)
          </h2>
          <p className="text-xs text-[#334155]/75 mt-1">
            Manage logos, descriptions, screenshots, demo URLs, the 5 supported companies, and AI preparation settings.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
        >
          Save Featured Project Settings
        </button>
      </div>

      {savedNote && (
        <div className="bg-[#EEF3F8] text-[#0F172A] rounded-lg px-4 py-2.5 text-xs font-semibold">
          {savedNote}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-2.5 text-xs">
          {error}
        </div>
      )}

      {renderProjectEditor('rathima', 'Project 1: RATHIMA Project Management')}

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-3">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          RATHIMA AI Automation & Voice Instructions
        </h3>
        <textarea
          rows={2}
          value={draft.rathimaWorkflowInstructions}
          onChange={(e) => setDraft({ ...draft, rathimaWorkflowInstructions: e.target.value })}
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
        />
      </div>

      {renderProjectEditor('rankholder', 'Project 2: RANKHOLDER Project Management')}

      {/* RANKHOLDER 5 Companies + AI Interview Question Settings */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-5">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            RANKHOLDER Company Configuration (5 Supported Companies)
          </h3>
          <p className="text-xs text-[#334155]/75 mt-0.5">
            First four companies default to Google, Microsoft, Zoho, and Tata. Company 5 is customizable by the administrator.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 mt-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx}>
                <label className="block text-[11px] font-semibold mb-1">
                  Company {idx + 1} {idx === 4 ? '(Configurable)' : ''}
                </label>
                <input
                  type="text"
                  value={draft.rankholderCompanies[idx] || ''}
                  onChange={(e) => {
                    const next = [...(draft.rankholderCompanies || ['', '', '', '', ''])];
                    next[idx] = e.target.value;
                    setDraft({ ...draft, rankholderCompanies: next });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-[#DCE3EE] space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            RANKHOLDER AI Interview & Question Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Default Questions per Aptitude Timed Quiz (3–6)
              </label>
              <input
                type="number"
                min={3}
                max={6}
                value={draft.rankholderAiQuestionSettings.defaultQuestionCount}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    rankholderAiQuestionSettings: {
                      ...draft.rankholderAiQuestionSettings,
                      defaultQuestionCount: Math.min(6, Math.max(3, Number(e.target.value) || 4)),
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm font-mono tabular-nums"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <input
                  type="checkbox"
                  checked={draft.rankholderAiQuestionSettings.enableVoiceInteraction}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      rankholderAiQuestionSettings: {
                        ...draft.rankholderAiQuestionSettings,
                        enableVoiceInteraction: e.target.checked,
                      },
                    })
                  }
                />
                Enable Voice Interaction by Default in RANKHOLDER
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              AI Preparation Agent Instructions
            </label>
            <textarea
              rows={2}
              value={draft.rankholderAiQuestionSettings.customInstructions}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  rankholderAiQuestionSettings: {
                    ...draft.rankholderAiQuestionSettings,
                    customInstructions: e.target.value,
                  },
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSave}
          className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
        >
          Save Featured Project Settings
        </button>
      </div>
    </div>
  );
};

export const AptitudeManager: React.FC<{
  questions: AptitudeQuestion[];
  companies: string[];
  onRefresh: () => Promise<void>;
}> = ({ questions, companies, onRefresh }) => {
  const emptyForm = {
    companyName: 'General',
    topic: APTITUDE_TOPICS[0] as string,
    difficulty: 'Medium',
    questionText: '',
    opt0: '',
    opt1: '',
    opt2: '',
    opt3: '',
    correctOptionIndex: 0,
    explanation: '',
    isActive: true,
  };

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const options = [form.opt0, form.opt1, form.opt2, form.opt3]
      .map((s) => s.trim())
      .filter(Boolean);
    if (!form.questionText.trim() || options.length < 2) {
      setError('Question text and at least 2 answer options are required.');
      return;
    }

    const url = editingId ? `/api/admin/aptitude/${editingId}` : '/api/admin/aptitude';
    const method = editingId ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify({
        companyName: form.companyName,
        topic: form.topic,
        difficulty: form.difficulty,
        questionText: form.questionText,
        options,
        correctOptionIndex: form.correctOptionIndex,
        explanation: form.explanation,
        isActive: form.isActive,
      }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error || 'Unable to save question.');
      return;
    }
    setForm(emptyForm);
    setEditingId(null);
    await onRefresh();
  };

  const startEdit = (q: AptitudeQuestion) => {
    setEditingId(q.id);
    setForm({
      companyName: q.companyName,
      topic: q.topic,
      difficulty: q.difficulty,
      questionText: q.questionText,
      opt0: q.options[0] || '',
      opt1: q.options[1] || '',
      opt2: q.options[2] || '',
      opt3: q.options[3] || '',
      correctOptionIndex: q.correctOptionIndex,
      explanation: q.explanation,
      isActive: q.isActive,
    });
  };

  const remove = async (id: number) => {
    await authFetch(`/api/admin/aptitude/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          Aptitude Question Management (RANKHOLDER)
        </h2>
        <p className="text-xs text-[#334155]/75 mt-1">
          Curate original quantitative, logical, verbal, and problem-solving practice questions for RANKHOLDER&apos;s Aptitude Round.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            {editingId ? 'Edit Aptitude Question' : 'Add Original Practice Question'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="text-xs underline text-[#334155]/70"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={form.companyName}
            onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            <option value="General">General (All Companies)</option>
            {companies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={form.topic}
            onChange={(e) => setForm({ ...form, topic: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            {APTITUDE_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={form.difficulty}
            onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            <option value="Easy">Easy</option>
            <option value="Medium">Medium</option>
            <option value="Hard">Hard</option>
          </select>
        </div>

        <textarea
          rows={2}
          required
          value={form.questionText}
          onChange={(e) => setForm({ ...form, questionText: e.target.value })}
          placeholder="Practice Question Text *"
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <input
            type="text"
            required
            value={form.opt0}
            onChange={(e) => setForm({ ...form, opt0: e.target.value })}
            placeholder="Option A *"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
          <input
            type="text"
            required
            value={form.opt1}
            onChange={(e) => setForm({ ...form, opt1: e.target.value })}
            placeholder="Option B *"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
          <input
            type="text"
            value={form.opt2}
            onChange={(e) => setForm({ ...form, opt2: e.target.value })}
            placeholder="Option C"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
          <input
            type="text"
            value={form.opt3}
            onChange={(e) => setForm({ ...form, opt3: e.target.value })}
            placeholder="Option D"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
          <select
            value={form.correctOptionIndex}
            onChange={(e) => setForm({ ...form, correctOptionIndex: Number(e.target.value) })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white"
          >
            <option value={0}>Correct Answer: Option A</option>
            <option value={1}>Correct Answer: Option B</option>
            <option value={2}>Correct Answer: Option C</option>
            <option value={3}>Correct Answer: Option D</option>
          </select>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            Active in Practice Bank
          </label>
        </div>

        <textarea
          rows={2}
          value={form.explanation}
          onChange={(e) => setForm({ ...form, explanation: e.target.value })}
          placeholder="Step-by-step Answer Explanation"
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
        />

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {editingId ? 'Save Question Changes' : 'Add Aptitude Question'}
        </button>
      </form>

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl divide-y divide-[#DCE3EE]">
        {questions.length === 0 ? (
          <p className="p-6 text-sm text-[#334155]/70">No curated aptitude questions added yet.</p>
        ) : (
          questions.map((q) => (
            <div key={q.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-[#0F766E]">
                  {q.companyName} · {q.topic} · {q.difficulty} · {q.isActive ? 'Active' : 'Hidden'}
                </p>
                <p className="text-xs font-medium text-[#0F172A]">{q.questionText}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(q)}
                  className="px-3 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(q.id)}
                  className="p-1.5 rounded border border-red-200 text-red-700"
                  aria-label="Delete aptitude question"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
