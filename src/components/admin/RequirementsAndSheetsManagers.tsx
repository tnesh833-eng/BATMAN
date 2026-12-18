import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  CloudUpload,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  PhoneCall,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  authFetch,
  connectGoogleSheets,
  getAuthErrorMessage,
  getGoogleAccessToken,
} from '../../lib/firebase';
import { sanitizeLocalOrHttpUrl } from '../../lib/validation';
import {
  CALL_BOOKING_STATUSES,
  REQUIREMENT_STATUSES,
  type AdminNotification,
  type CallBooking,
  type GoogleSheetsConfig,
  type ProjectRequirement,
} from '../../types/platform';

export async function downloadProtectedExport(
  dataset: 'orders' | 'showcase' | 'requirements',
  format: 'xlsx' | 'csv',
  filters?: { search?: string; category?: string },
) {
  const params = new URLSearchParams({ format });
  if (filters?.search?.trim()) params.set('search', filters.search.trim());
  if (filters?.category && filters.category !== 'all') params.set('category', filters.category);

  const res = await authFetch(`/api/admin/export/${dataset}?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to export dataset.');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `idea-bridge-${dataset}-${today}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const GoogleConnectButton: React.FC<{
  label: string;
  onClick: () => void;
  disabled?: boolean;
}> = ({ label, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center justify-center gap-2.5 bg-white text-[#1f1f1f] border border-[#747775] hover:bg-[#f8f9fa] rounded px-4 py-2 text-xs font-medium shadow-xs disabled:opacity-60 cursor-pointer"
  >
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
    <span>{label}</span>
  </button>
);

export const ProjectRequirementsManager: React.FC<{
  requirements: ProjectRequirement[];
  onRefresh: () => Promise<void>;
}> = ({ requirements, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [exportError, setExportError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requirements.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return `${r.requirementCode} ${r.fullName} ${r.email} ${r.projectName} ${r.projectCategory} ${r.requiredServices.join(' ')}`
        .toLowerCase()
        .includes(q);
    });
  }, [requirements, search, statusFilter]);

  const updateRequirement = async (reqItem: ProjectRequirement, status: string) => {
    await authFetch(`/api/admin/requirements/${reqItem.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status,
        adminNotes: notesDraft[reqItem.id] ?? reqItem.adminNotes ?? '',
      }),
    });
    await onRefresh();
  };

  const deleteRequirement = async (id: number) => {
    await authFetch(`/api/admin/requirements/${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    await onRefresh();
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    setExportError('');
    try {
      await downloadProtectedExport('requirements', format, {
        search,
        category: statusFilter,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
            Project Requirements Management ({filtered.length})
          </h2>
          <p className="text-xs text-[#334155]/75 mt-1">
            Review visitor project requirement submissions, inspect attachments, update progress status, and export to Excel or CSV.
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

      {/* Search & Status Filter */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#334155]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Requirement ID, name, email, project title, or service..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white sm:w-52"
          aria-label="Filter requirements by status"
        >
          <option value="all">All Statuses</option>
          {REQUIREMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-8 text-sm text-[#334155]/70">
          No project requirements match your current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((reqItem) => (
            <article
              key={reqItem.id}
              className="bg-white border border-[#CBD5E1]/30 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#DCE3EE]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0F766E]">
                      {reqItem.requirementCode}
                    </span>
                    <span className="text-[#334155]/55">·</span>
                    <span className="text-[#334155]/70">{reqItem.projectCategory}</span>
                    <span className="text-[#334155]/55">·</span>
                    <span className="font-mono text-[11px] text-[#334155]/65">
                      {new Date(reqItem.createdAt).toLocaleString()}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                        reqItem.sheetsSyncStatus === 'Synced'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      Sheet: {reqItem.sheetsSyncStatus || 'Pending'}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-semibold text-[#0F172A] mt-1">
                    {reqItem.projectName}
                  </h3>
                  <p className="text-xs text-[#334155]/80 mt-0.5">
                    <strong>{reqItem.fullName}</strong> · {reqItem.email} · Tel: {reqItem.contactNumber}
                    {reqItem.whatsappNumber ? ` · WhatsApp: ${reqItem.whatsappNumber}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={reqItem.status}
                    onChange={(e) => updateRequirement(reqItem, e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/45 bg-[#F7F9FC] text-xs font-semibold text-[#0F172A]"
                    aria-label="Update requirement status"
                  >
                    {REQUIREMENT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(reqItem.id)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                    aria-label="Delete requirement"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {Array.isArray(reqItem.requiredServices) && reqItem.requiredServices.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {reqItem.requiredServices.map((svc) => (
                    <span
                      key={svc}
                      className="px-2.5 py-1 rounded bg-[#EEF3F8]/75 text-[#0F172A] text-[11px] font-semibold"
                    >
                      {svc}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-sm text-[#334155]/85 whitespace-pre-line">
                {reqItem.projectDescription}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#334155]/80 bg-[#F7F9FC]/70 border border-[#CBD5E1]/25 rounded-lg p-3.5">
                {reqItem.technologies && (
                  <p>
                    <strong>Technologies:</strong> {reqItem.technologies}
                  </p>
                )}
                {reqItem.budget && (
                  <p>
                    <strong>Budget:</strong> {reqItem.budget}
                  </p>
                )}
                {reqItem.expectedDeliveryDate && (
                  <p>
                    <strong>Expected Delivery:</strong> {reqItem.expectedDeliveryDate}
                  </p>
                )}
                {reqItem.projectFeatures && (
                  <p className="md:col-span-2">
                    <strong>Features:</strong> {reqItem.projectFeatures}
                  </p>
                )}
                {reqItem.additionalRequirements && (
                  <p className="md:col-span-2">
                    <strong>Additional Notes:</strong> {reqItem.additionalRequirements}
                  </p>
                )}
              </div>

              {Array.isArray(reqItem.referenceFiles) && reqItem.referenceFiles.length > 0 && (
                <div className="flex flex-wrap gap-3 text-xs">
                  {reqItem.referenceFiles.map((file, idx) => {
                    const safeUrl = sanitizeLocalOrHttpUrl(file.url);
                    if (!safeUrl) return null;
                    return (
                      <a
                        key={idx}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-[#0F766E] font-semibold hover:underline"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {file.name || `Attachment ${idx + 1}`}
                      </a>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={notesDraft[reqItem.id] ?? reqItem.adminNotes ?? ''}
                  onChange={(e) => setNotesDraft({ ...notesDraft, [reqItem.id]: e.target.value })}
                  placeholder="Admin review notes..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/35 text-xs"
                />
                <button
                  type="button"
                  onClick={() => updateRequirement(reqItem, reqItem.status)}
                  className="px-4 py-1.5 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8] shrink-0"
                >
                  Save Notes
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#0F172A]">
              Delete Project Requirement?
            </h3>
            <p className="text-xs text-[#334155]/80 leading-relaxed">
              This will permanently remove this requirement record from the database. Previously synced rows inside Google Sheets remain untouched.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteRequirement(confirmDeleteId)}
                className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold"
              >
                Delete Requirement
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const NotificationsPanel: React.FC<{
  notifications: AdminNotification[];
  onRefresh: () => Promise<void>;
  onJumpToTab: (tab: 'requirements' | 'call-bookings' | 'inquiries' | 'showcase') => void;
}> = ({ notifications, onRefresh, onJumpToTab }) => {
  const [filterType, setFilterType] = useState<'all' | 'requirement' | 'call_booking' | 'service_order' | 'showcase'>('all');

  const visible = useMemo(() => {
    if (filterType === 'all') return notifications;
    return notifications.filter((n) => n.type === filterType);
  }, [notifications, filterType]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const markRead = async (id: number) => {
    await authFetch(`/api/admin/notifications/${id}/read`, { method: 'PUT' });
    await onRefresh();
  };

  const markAllRead = async () => {
    await authFetch('/api/admin/notifications/read-all', { method: 'POST' });
    await onRefresh();
  };

  const typeLabel = (t: string) => {
    if (t === 'requirement') return 'Project Requirement';
    if (t === 'call_booking') return 'Call Booking';
    if (t === 'service_order') return 'Service Order';
    if (t === 'showcase') return 'Showcase Submission';
    return t;
  };

  const targetTab = (t: string): 'requirements' | 'call-bookings' | 'inquiries' | 'showcase' => {
    if (t === 'requirement') return 'requirements';
    if (t === 'call_booking') return 'call-bookings';
    if (t === 'showcase') return 'showcase';
    return 'inquiries';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A] flex items-center gap-2">
            <Bell className="w-5 h-5 text-[#0F766E]" />
            Submission Notifications ({unreadCount} Unread)
          </h2>
          <p className="text-xs text-[#334155]/75 mt-1">
            Real-time log of new visitor requirements, call bookings, service orders, and showcase project submissions.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
        >
          <CheckCheck className="w-4 h-4" />
          Mark All as Read
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'all', label: 'All Notifications' },
            { id: 'requirement', label: 'Project Requirements' },
            { id: 'call_booking', label: 'Call Bookings' },
            { id: 'service_order', label: 'Services Orders' },
            { id: 'showcase', label: 'Showcase Submissions' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilterType(item.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              filterType === item.id
                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                : 'bg-white text-[#0F172A] border-[#CBD5E1]/40'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-8 text-sm text-[#334155]/70">
          No submission notifications in this view.
        </div>
      ) : (
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl divide-y divide-[#DCE3EE]">
          {visible.map((n) => (
            <div
              key={n.id}
              className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.isRead ? 'bg-white' : 'bg-[#F7F9FC]/70'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#0F766E] shrink-0" aria-label="Unread" />
                  )}
                  <span className="px-2 py-0.5 rounded bg-[#EEF3F8] text-[#0F172A] text-[10px] font-semibold">
                    {typeLabel(n.type)}
                  </span>
                  <span className="font-mono font-bold text-[#0F766E]">{n.referenceCode}</span>
                  <span className="text-[#334155]/60 text-[11px]">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#0F172A] truncate">
                  {n.personName} — {n.summary}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 text-xs font-medium hover:bg-white cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Mark Read
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    if (!n.isRead) {
                      await markRead(n.id);
                    }
                    onJumpToTab(targetTab(n.type));
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                >
                  Open
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface SheetsStatusPayload {
  config: GoogleSheetsConfig;
  counts: {
    orders: { total: number; pending: number };
    showcase: { total: number; pending: number };
    requirements: { total: number; pending: number };
  };
}

export const GoogleSheetsSyncPanel: React.FC<{
  onRefresh: () => Promise<void>;
}> = ({ onRefresh }) => {
  const [status, setStatus] = useState<SheetsStatusPayload | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(Boolean(getGoogleAccessToken()));
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRecreateOpen, setConfirmRecreateOpen] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await authFetch('/api/admin/sheets/status');
      if (res.ok) {
        const data = (await res.json()) as SheetsStatusPayload;
        setStatus(data);
      }
    } catch {
      // ignore transient error
    }
  }, []);

  useEffect(() => {
    loadStatus();
    setHasToken(Boolean(getGoogleAccessToken()));
  }, [loadStatus]);

  const handleConnect = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      await connectGoogleSheets();
      setHasToken(true);
      setFeedback({
        ok: true,
        text: 'Google Sheets permission authorized for this session. You can now provision and sync spreadsheets.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: getAuthErrorMessage(err, 'Google Sheets authorization failed.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSetupSpreadsheets = async (forceRecreate = false) => {
    setFeedback(null);
    setBusy(true);
    setConfirmRecreateOpen(false);
    try {
      const res = await authFetch('/api/admin/sheets/setup', {
        method: 'POST',
        body: JSON.stringify({ forceRecreate }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to provision Google Spreadsheets.');
      setFeedback({
        ok: true,
        text: 'All 3 IDEA BRIDGE Google Spreadsheets are ready and linked.',
      });
      await loadStatus();
      await onRefresh();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to create Google Spreadsheets.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSyncNow = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await authFetch('/api/admin/sheets/sync', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google Sheets sync failed.');
      const a = data.appended || { orders: 0, showcase: 0, requirements: 0 };
      setFeedback({
        ok: true,
        text: `Synced to Google Sheets — Appended ${a.orders} Service Order(s), ${a.showcase} Showcase row(s), and ${a.requirements} Requirement(s).`,
      });
      await loadStatus();
      await onRefresh();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to sync pending records.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async (
    dataset: 'orders' | 'showcase' | 'requirements',
    format: 'xlsx' | 'csv',
  ) => {
    setFeedback(null);
    try {
      await downloadProtectedExport(dataset, format);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Download failed.',
      });
    }
  };

  const sheetsProvisioned = Boolean(
    status?.config?.orders?.spreadsheetId &&
      status?.config?.showcase?.spreadsheetId &&
      status?.config?.requirements?.spreadsheetId,
  );

  const cards = [
    {
      key: 'orders' as const,
      title: 'Idea Bridge – Services Orders',
      subtitle: 'All Service Orders & Inquiry Codes (ORD-... / IB-INQ-...)',
      link: status?.config?.orders,
      counts: status?.counts?.orders || { total: 0, pending: 0 },
    },
    {
      key: 'showcase' as const,
      title: 'Idea Bridge – Project Showcase',
      subtitle: 'Developer Submissions, Screenshots & Documentation PDFs (SHW-...)',
      link: status?.config?.showcase,
      counts: status?.counts?.showcase || { total: 0, pending: 0 },
    },
    {
      key: 'requirements' as const,
      title: 'Idea Bridge – Project Requirements',
      subtitle: 'Visitor Requirement Submissions & Multi-Service Scopes (REQ-...)',
      link: status?.config?.requirements,
      counts: status?.counts?.requirements || { total: 0, pending: 0 },
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A] flex items-center gap-2">
            <FileSpreadsheet className="w-6 h-6 text-[#0F766E]" />
            Google Sheets Storage &amp; Spreadsheet Exports
          </h2>
          <p className="text-xs text-[#334155]/75 mt-1">
            Automatically append new submissions without overwriting existing rows across three dedicated Google Spreadsheets, or download local Excel (.xlsx) and CSV files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!hasToken ? (
            <GoogleConnectButton
              label="Connect Google Sheets"
              onClick={handleConnect}
              disabled={busy}
            />
          ) : (
            <>
              {!sheetsProvisioned ? (
                <button
                  type="button"
                  onClick={() => handleSetupSpreadsheets(false)}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5" />
                  Create 3 Google Spreadsheets
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleSyncNow}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    Sync Pending Rows to Sheets
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmRecreateOpen(true)}
                    disabled={busy}
                    className="px-3.5 py-2 rounded-lg border border-[#CBD5E1]/45 bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    Recreate Spreadsheets
                  </button>
                </>
              )}
              <GoogleConnectButton
                label="Reconnect Google Account"
                onClick={handleConnect}
                disabled={busy}
              />
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl p-4 text-xs font-medium ${
            feedback.ok
              ? 'bg-[#EEF3F8]/75 border border-[#0F766E]/35 text-[#0F172A]'
              : 'bg-red-50 border border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {status?.config?.lastSyncedAt && (
        <p className="text-xs font-mono text-[#334155]/70">
          Last Google Sheets sync: {new Date(status.config.lastSyncedAt).toLocaleString()}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {cards.map((card) => (
          <div
            key={card.key}
            className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 flex flex-col justify-between space-y-5"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  {card.title}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-semibold shrink-0 ${
                    card.counts.pending === 0
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-amber-50 text-amber-800 border border-amber-200'
                  }`}
                >
                  {card.counts.pending} pending
                </span>
              </div>
              <p className="text-xs text-[#334155]/75">{card.subtitle}</p>
              <p className="text-xs font-mono text-[#0F172A]">
                Total records: <strong>{card.counts.total}</strong>
              </p>

              {card.link?.spreadsheetUrl ? (
                <a
                  href={card.link.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
                >
                  Open Live Google Sheet
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <p className="text-xs text-[#334155]/60 italic">
                  Spreadsheet not yet created. Connect Google Sheets above to provision.
                </p>
              )}
            </div>

            <div className="pt-4 border-t border-[#DCE3EE] flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleDownload(card.key, 'xlsx')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => handleDownload(card.key, 'csv')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1]/45 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                CSV
              </button>
            </div>
          </div>
        ))}
      </div>

      {confirmRecreateOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-xl font-semibold text-[#0F172A]">
              Recreate All 3 Google Spreadsheets?
            </h3>
            <p className="text-xs text-[#334155]/80 leading-relaxed">
              Existing IDEA BRIDGE spreadsheets are already linked. Creating a fresh set of 3 Google Spreadsheets in your Google Drive will switch future row appends to the newly created spreadsheets. Continue?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRecreateOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSetupSpreadsheets(true)}
                className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
              >
                Yes, Create Fresh Spreadsheets
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const CallBookingsManager: React.FC<{
  bookings: CallBooking[];
  onRefresh: () => Promise<void>;
}> = ({ bookings, onRefresh }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (!q) return true;
      return `${b.bookingCode} ${b.fullName} ${b.email} ${b.callTopic} ${b.meetingMode} ${b.preferredDate}`
        .toLowerCase()
        .includes(q);
    });
  }, [bookings, search, statusFilter]);

  const updateBooking = async (booking: CallBooking, status: string) => {
    await authFetch(`/api/admin/call-bookings/${booking.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        status,
        adminNotes: notesDraft[booking.id] ?? booking.adminNotes ?? '',
      }),
    });
    await onRefresh();
  };

  const deleteBooking = async (id: number) => {
    await authFetch(`/api/admin/call-bookings/${id}`, { method: 'DELETE' });
    setConfirmDeleteId(null);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F172A] flex items-center gap-2">
          <PhoneCall className="w-5 h-5 text-[#0F766E]" />
          Book a Call Requests ({filtered.length})
        </h2>
        <p className="text-xs text-[#334155]/75 mt-1">
          Review scheduled discovery calls, confirm slots, add consultation notes, or mark sessions completed.
        </p>
      </div>

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#334155]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Reference ID, name, email, topic, or date..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white sm:w-52"
          aria-label="Filter call bookings by status"
        >
          <option value="all">All Statuses</option>
          {CALL_BOOKING_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-8 text-sm text-[#334155]/70">
          No call bookings match your current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-white border border-[#CBD5E1]/30 rounded-xl p-5 sm:p-6 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-3 border-b border-[#DCE3EE]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#0F766E]">
                      {item.bookingCode}
                    </span>
                    <span className="text-[#334155]/55">·</span>
                    <span className="font-semibold text-[#0F172A]">
                      {item.preferredDate} · {item.preferredTimeSlot}
                    </span>
                    <span className="text-[#334155]/55">·</span>
                    <span className="px-2 py-0.5 rounded bg-[#EEF3F8] text-[#0F172A] text-[11px] font-medium">
                      {item.meetingMode}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#0F172A] mt-1">
                    {item.callTopic}
                  </h3>
                  <p className="text-xs text-[#334155]/80 mt-0.5">
                    <strong>{item.fullName}</strong> · {item.email} · Tel: {item.phone}
                    {item.whatsappNumber ? ` · WhatsApp: ${item.whatsappNumber}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <select
                    value={item.status}
                    onChange={(e) => updateBooking(item, e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/45 bg-[#F7F9FC] text-xs font-semibold text-[#0F172A]"
                    aria-label="Update call booking status"
                  >
                    {CALL_BOOKING_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(item.id)}
                    className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                    aria-label="Delete call booking"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {item.notes && (
                <p className="text-sm text-[#334155]/85 whitespace-pre-line">{item.notes}</p>
              )}

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={notesDraft[item.id] ?? item.adminNotes ?? ''}
                  onChange={(e) =>
                    setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Meeting link or admin follow-up notes..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 text-xs"
                />
                <button
                  type="button"
                  onClick={() => updateBooking(item, item.status)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {confirmDeleteId !== null && (
        <div className="fixed inset-0 z-50 bg-[#0B1320]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1]/40 rounded-2xl max-w-sm w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#0F172A]">
              Delete Call Booking?
            </h3>
            <p className="text-xs text-[#334155]/80">
              This removes the scheduled call request from the admin console.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => deleteBooking(confirmDeleteId)}
                className="px-4 py-2 rounded-lg bg-red-700 text-white text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

