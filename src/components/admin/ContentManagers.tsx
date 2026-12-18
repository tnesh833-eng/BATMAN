import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileText, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  DIGITAL_SERVICE_OPTIONS,
  PROGRAM_CATEGORIES,
  VIDEO_CATEGORIES,
  type AiAgentSettings,
  type Announcement,
  type ClientInquiry,
  type CommunityPost,
  type ContactMessage,
  type FounderProfile,
  type HomepageConfig,
  type Opportunity,
  type PortfolioProject,
  type SiteConfig,
  type VideoTutorial,
  type WebService,
  type WebsiteProject,
} from '../../types/platform';
import { authFetch } from '../../lib/firebase';
import { sanitizeLocalOrHttpUrl } from '../../lib/validation';
import { downloadProtectedExport } from './RequirementsAndSheetsManagers';
import { RazorpayGatewayCard } from './FeaturedAndShowcaseManagers';

function readImageAsDataUrl(file: File, onDone: (dataUrl: string) => void, onError: (msg: string) => void) {
  if (file.size > 1_000_000) {
    onError('Please choose an image smaller than 1 MB.');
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

export const VideoManager: React.FC<{
  videos: VideoTutorial[];
  opportunities: Opportunity[];
  onRefresh: () => Promise<void>;
}> = ({ videos, opportunities, onRefresh }) => {
  const [form, setForm] = useState({
    title: '',
    youtubeUrl: '',
    videoFileUrl: '',
    description: '',
    category: VIDEO_CATEGORIES[0] as string,
    duration: '',
    thumbnailUrl: '',
    opportunityId: '',
    publishedDate: new Date().toISOString().split('T')[0],
    publicationStatus: 'Published',
    isFeatured: false,
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await authFetch('/api/admin/videos', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          opportunityId: form.opportunityId ? Number(form.opportunityId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save video.');
      setForm({
        ...form,
        title: '',
        youtubeUrl: '',
        videoFileUrl: '',
        description: '',
        duration: '',
        thumbnailUrl: '',
        opportunityId: '',
      });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save video.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (v: VideoTutorial) => {
    await authFetch(`/api/admin/videos/${v.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...v,
        publicationStatus: v.publicationStatus === 'Published' ? 'Draft' : 'Published',
      }),
    });
    await onRefresh();
  };

  const removeVideo = async (id: number) => {
    await authFetch(`/api/admin/videos/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
        Video Management
      </h2>

      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4"
      >
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Publish Tutorial or Community Video
        </h3>
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Video Title *"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="url"
            value={form.youtubeUrl}
            onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
            placeholder="YouTube URL (optional if uploading video file)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="text"
            value={form.videoFileUrl}
            onChange={(e) => setForm({ ...form, videoFileUrl: e.target.value })}
            placeholder="Uploaded Video File URL (/uploads/... or https://...)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            {VIDEO_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={form.opportunityId}
            onChange={(e) => setForm({ ...form, opportunityId: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            <option value="">Independent Tutorial</option>
            {opportunities.map((o) => (
              <option key={o.id} value={o.id}>
                Link to: {o.title} ({o.organizationName})
              </option>
            ))}
          </select>
          <input
            type="text"
            value={form.duration}
            onChange={(e) => setForm({ ...form, duration: e.target.value })}
            placeholder="Duration (e.g. 09:20)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="date"
            value={form.publishedDate}
            onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="url"
            value={form.thumbnailUrl}
            onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
            placeholder="Custom Thumbnail URL (optional)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <select
            value={form.publicationStatus}
            onChange={(e) => setForm({ ...form, publicationStatus: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            <option value="Published">Published</option>
            <option value="Draft">Draft</option>
          </select>
        </div>
        <textarea
          rows={3}
          required
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          placeholder="Video Description (steps covered, eligibility notes, official navigation) *"
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Add Video Guide'}
        </button>
      </form>

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl divide-y divide-[#DCE3EE]">
        {videos.length === 0 ? (
          <p className="p-6 text-sm text-[#334155]/70">No video guides added yet.</p>
        ) : (
          videos.map((v) => (
            <div key={v.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-medium text-sm text-[#0F172A]">{v.title}</p>
                <p className="text-xs text-[#334155]/65">
                  {v.category} · {v.publicationStatus} · {v.publishedDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleStatus(v)}
                  className="px-3 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium"
                >
                  {v.publicationStatus === 'Published' ? 'Set Draft' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => removeVideo(v.id)}
                  className="p-1.5 rounded border border-red-200 text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AnnouncementsManager: React.FC<{
  announcements: Announcement[];
  onRefresh: () => Promise<void>;
}> = ({ announcements, onRefresh }) => {
  const today = new Date().toISOString().split('T')[0];
  const emptyForm = {
    title: '',
    organizationName: '',
    content: '',
    category: PROGRAM_CATEGORIES[0] as string,
    eligibility: '',
    importantDates: '',
    linkUrl: '',
    youtubeUrl: '',
    lastVerifiedDate: today,
    publishedDate: today,
    expiresAt: '',
    isPublished: true,
  };

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = editingId ? `/api/admin/announcements/${editingId}` : '/api/admin/announcements';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save program announcement.');
      setForm(emptyForm);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save program announcement.');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (a: Announcement) => {
    setEditingId(a.id);
    setForm({
      title: a.title,
      organizationName: a.organizationName || '',
      content: a.content,
      category: a.category,
      eligibility: a.eligibility || '',
      importantDates: a.importantDates || '',
      linkUrl: a.linkUrl || '',
      youtubeUrl: a.youtubeUrl || '',
      lastVerifiedDate: a.lastVerifiedDate || today,
      publishedDate: a.publishedDate || today,
      expiresAt: a.expiresAt || '',
      isPublished: a.isPublished,
    });
  };

  const togglePub = async (a: Announcement) => {
    await authFetch(`/api/admin/announcements/${a.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...a, isPublished: !a.isPublished }),
    });
    await onRefresh();
  };

  const remove = async (id: number) => {
    await authFetch(`/api/admin/announcements/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          Latest Programs Management
        </h2>
        <p className="text-xs text-[#334155]/75 mt-1">
          Manually add and verify internship announcements, certifications, educational programs, student programs, and technology opportunities.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            {editingId ? 'Edit Program Announcement' : 'Add Verified Program Announcement'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="text-xs text-[#334155]/70 underline"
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Program / Announcement Title *"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="text"
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            placeholder="Organization / Provider Name"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            {PROGRAM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={form.importantDates}
            onChange={(e) => setForm({ ...form, importantDates: e.target.value })}
            placeholder="Important Dates (e.g. Apply by 30 May; Cohort starts June)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="url"
            value={form.linkUrl}
            onChange={(e) => setForm({ ...form, linkUrl: e.target.value })}
            placeholder="Official Application Link (https://...)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="url"
            value={form.youtubeUrl}
            onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })}
            placeholder="YouTube Application Guidance Video URL (optional)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <div>
            <label className="block text-[11px] font-semibold text-[#334155]/75 mb-1">
              Last Verified Date
            </label>
            <input
              type="date"
              value={form.lastVerifiedDate}
              onChange={(e) => setForm({ ...form, lastVerifiedDate: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#334155]/75 mb-1">
              Published Date & Optional Expiry
            </label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={form.publishedDate}
                onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
                className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
              <input
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                title="Optional Expiry Date"
                className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
          </div>
        </div>

        <textarea
          rows={2}
          value={form.eligibility}
          onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
          placeholder="Eligibility Details (degree, year of study, skills, region)"
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
        />

        <textarea
          rows={3}
          required
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          placeholder="Program Overview & Key Instructions *"
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
        />

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
          <input
            type="checkbox"
            checked={form.isPublished}
            onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
          />
          Verified & Published publicly in Latest Programs
        </label>

        <div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
          >
            {saving ? 'Saving...' : editingId ? 'Save Program Updates' : 'Publish Program Announcement'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl divide-y divide-[#DCE3EE]">
        {announcements.length === 0 ? (
          <p className="p-6 text-sm text-[#334155]/70">No program announcements published yet.</p>
        ) : (
          announcements.map((a) => (
            <div key={a.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-medium text-sm text-[#0F172A]">
                  {a.title} {a.organizationName ? `· ${a.organizationName}` : ''}
                </p>
                <p className="text-xs text-[#334155]/65">
                  {a.category} · Verified {a.lastVerifiedDate || a.publishedDate}
                  {a.expiresAt ? ` · Expires ${a.expiresAt}` : ''} · {a.isPublished ? 'Published' : 'Hidden'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(a)}
                  className="px-3 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => togglePub(a)}
                  className="px-3 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium"
                >
                  {a.isPublished ? 'Hide' : 'Publish'}
                </button>
                <button
                  type="button"
                  onClick={() => remove(a.id)}
                  className="p-1.5 rounded border border-red-200 text-red-700"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const ClientsAndProjectsManager: React.FC<{
  mode: 'clients' | 'projects';
  inquiries: ClientInquiry[];
  projects: WebsiteProject[];
  defaultPaidPrice: number;
  onRefresh: () => Promise<void>;
}> = ({ mode, inquiries, projects, defaultPaidPrice, onRefresh }) => {
  const [priceDrafts, setPriceDrafts] = useState<Record<number, string>>({});
  const [search, setSearch] = useState('');
  const [serviceFilter, setServiceFilter] = useState('all');
  const [exportError, setExportError] = useState('');

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter((inq) => {
      if (
        serviceFilter !== 'all' &&
        inq.websiteCategory.toLowerCase() !== serviceFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return `${inq.inquiryCode} ${inq.name} ${inq.email} ${inq.phone} ${inq.projectTitle} ${inq.websiteCategory}`
        .toLowerCase()
        .includes(q);
    });
  }, [inquiries, search, serviceFilter]);

  const reviewInquiry = async (
    inq: ClientInquiry,
    eligibilityStatus: string,
    createProject: boolean,
  ) => {
    const customPrice = Number(priceDrafts[inq.id] ?? defaultPaidPrice) || defaultPaidPrice;
    await authFetch(`/api/admin/inquiries/${inq.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        eligibilityStatus,
        adminNotes: inq.adminNotes,
        createProject,
        totalPriceInr: eligibilityStatus === 'Approved Free (₹0)' ? 0 : customPrice,
      }),
    });
    await onRefresh();
  };

  const updateMilestone = async (milestoneId: number, status: string) => {
    await authFetch(`/api/admin/milestones/${milestoneId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  const updateProjectStatus = async (proj: WebsiteProject, status: string) => {
    await authFetch(`/api/admin/projects/${proj.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...proj, status }),
    });
    await onRefresh();
  };

  const handleExportOrders = async (format: 'xlsx' | 'csv') => {
    setExportError('');
    try {
      await downloadProtectedExport('orders', format, {
        search,
        category: serviceFilter,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    }
  };

  if (mode === 'clients') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              Services Orders &amp; Project Inquiries ({filteredInquiries.length})
            </h2>
            <p className="text-xs text-[#334155]/75 mt-1">
              Manage all 6 digital service orders, filter by service category, search by Order ID, update order status, or export to Excel/CSV.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => handleExportOrders('xlsx')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => handleExportOrders('csv')}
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

        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#334155]/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Order ID (ORD-... / IB-INQ-...), customer name, or email..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
            />
          </div>
          <select
            value={serviceFilter}
            onChange={(e) => setServiceFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white sm:w-64"
            aria-label="Filter orders by service"
          >
            <option value="all">All 6 Digital Services</option>
            {DIGITAL_SERVICE_OPTIONS.map((svc) => (
              <option key={svc} value={svc}>
                {svc}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-4">
          {filteredInquiries.length === 0 ? (
            <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-8 text-sm text-[#334155]/70">
              No service orders or project inquiries match your current filter.
            </div>
          ) : (
            filteredInquiries.map((inq) => (
              <div
                key={inq.id}
                className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#DCE3EE]">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#0F766E]">
                        {inq.inquiryCode}
                      </span>
                      <span className="text-[11px] font-mono text-[#334155]/60">
                        · {new Date(inq.createdAt).toLocaleString()}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          inq.sheetsSyncStatus === 'Synced'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        Sheet: {inq.sheetsSyncStatus || 'Pending'}
                      </span>
                      {inq.emailDeliveryStatus && (
                        <span className="text-[11px] text-[#334155]/65">
                          · Email: {inq.emailDeliveryStatus}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                      {inq.projectTitle}
                    </h3>
                    <p className="text-xs text-[#334155]/75">
                      {inq.name} · {inq.email}
                      {inq.educationBackground ? ` · ${inq.educationBackground}` : ''}
                      {inq.phone ? ` · ${inq.phone}` : ''}
                      {inq.city ? ` · ${inq.city}` : ''}
                    </p>
                  </div>
                  <select
                    value={inq.eligibilityStatus}
                    onChange={(e) => reviewInquiry(inq, e.target.value, false)}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/45 bg-[#F7F9FC] text-xs font-semibold text-[#0F172A] shrink-0"
                    aria-label="Order status"
                  >
                    {[
                      'New',
                      'Pending Review',
                      'Approved Free (₹0)',
                      'Paid Project',
                      'In Progress',
                      'Completed',
                      'Declined',
                    ].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <p className="text-sm text-[#334155]/85 whitespace-pre-line">{inq.projectDescription}</p>

                {inq.projectSummary && (
                  <div className="bg-[#F7F9FC] border border-[#CBD5E1]/25 rounded-lg p-3 text-xs text-[#334155]/85 whitespace-pre-line">
                    <strong className="text-[#0F172A] block mb-1">Summary Snapshot:</strong>
                    {inq.projectSummary}
                  </div>
                )}

                <div className="text-xs text-[#334155]/75 flex flex-wrap gap-x-5 gap-y-1.5">
                  <span>
                    Service: <strong>{inq.websiteCategory}</strong>
                  </span>
                  <span>
                    Order #{inq.orderNumberForCustomer ?? (inq.isFirstProject ? 1 : 2)} ·{' '}
                    <strong>
                      {inq.calculatedPriceInr === 0 || inq.pricingTier === 'FREE_FIRST_ORDER'
                        ? 'FREE (₹0)'
                        : `₹${inq.calculatedPriceInr ?? defaultPaidPrice}`}
                    </strong>
                  </span>
                  {inq.linkedinProfileUrl && (
                    <a
                      href={inq.linkedinProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0A66C2] font-semibold hover:underline"
                    >
                      LinkedIn Profile
                    </a>
                  )}
                  {inq.githubUrl && (
                    <a
                      href={inq.githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0F766E] hover:underline"
                    >
                      GitHub
                    </a>
                  )}
                  {inq.portfolioUrl && (
                    <a
                      href={inq.portfolioUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0F766E] hover:underline"
                    >
                      Portfolio
                    </a>
                  )}
                  {inq.requiredPages && <span>Pages: {inq.requiredPages}</span>}
                  {(inq.requiredFeatures || inq.requiredFunctionality) && (
                    <span>Features: {inq.requiredFeatures || inq.requiredFunctionality}</span>
                  )}
                  {inq.pptTopic && (
                    <span>
                      PPT: {inq.pptTopic} ({inq.slideCount || 10} slides)
                    </span>
                  )}
                  {inq.preferredDeliveryDate && <span>Target Date: {inq.preferredDeliveryDate}</span>}
                </div>

                {Array.isArray(inq.referenceFiles) && inq.referenceFiles.length > 0 && (
                  <div className="flex flex-wrap gap-3 text-xs">
                    {inq.referenceFiles.map((f, idx) => {
                      const safeUrl = sanitizeLocalOrHttpUrl(f.url);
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
                          {f.name || `Attachment ${idx + 1}`}
                        </a>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => reviewInquiry(inq, 'Approved Free (₹0)', true)}
                    className="px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
                  >
                    Approve Free (₹0) &amp; Create Project
                  </button>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={priceDrafts[inq.id] ?? String(defaultPaidPrice)}
                      onChange={(e) =>
                        setPriceDrafts({ ...priceDrafts, [inq.id]: e.target.value })
                      }
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1]/40 text-xs font-mono tabular-nums"
                      aria-label="Project total INR"
                    />
                    <button
                      type="button"
                      onClick={() => reviewInquiry(inq, 'Paid Project', true)}
                      className="px-3.5 py-2 rounded-lg border border-[#0F766E]/40 text-xs font-semibold text-[#0F766E] cursor-pointer"
                    >
                      Approve Paid (3 Milestones)
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => reviewInquiry(inq, 'Declined', false)}
                    className="px-3 py-2 rounded-lg border border-red-200 text-xs font-medium text-red-700 cursor-pointer"
                  >
                    Decline
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
        Website Projects & 3-Milestone Billing
      </h2>
      {projects.length === 0 ? (
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-8 text-sm text-[#334155]/70">
          No active website projects yet. Approve an inquiry under &ldquo;Project Inquiries&rdquo; to create a project.
        </div>
      ) : (
        <div className="space-y-5">
          {projects.map((proj) => (
            <div
              key={proj.id}
              className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="font-mono text-xs text-[#0F766E]">{proj.projectCode}</span>
                  <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                    {proj.title}
                  </h3>
                  <p className="text-xs text-[#334155]/70">
                    {proj.clientName} ({proj.clientEmail}) · {proj.category} ·{' '}
                    {proj.isFreeFirstProject
                      ? 'First Eligible Free Project (₹0)'
                      : `Total: ₹${proj.totalPriceInr}`}
                  </p>
                </div>
                <select
                  value={proj.status}
                  onChange={(e) => updateProjectStatus(proj, e.target.value)}
                  className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold bg-white"
                >
                  {['Discovery', 'In Progress', 'Review', 'Completed', 'On Hold'].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {proj.milestones && proj.milestones.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
                  {proj.milestones.map((m) => (
                    <div
                      key={m.id}
                      className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-lg p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F172A]">
                          Milestone {m.milestoneNumber}
                        </span>
                        <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                          ₹{m.amountInr}
                        </span>
                      </div>
                      <p className="text-xs text-[#334155]/75">{m.title}</p>
                      <select
                        value={m.status}
                        onChange={(e) => updateMilestone(m.id, e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1]/40 bg-white text-xs"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Invoiced">Invoiced</option>
                        <option value="Paid">Paid</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PortfolioManager: React.FC<{
  portfolio: PortfolioProject[];
  services: WebService[];
  onRefresh: () => Promise<void>;
}> = ({ portfolio, services, onRefresh }) => {
  const defaultCat = services[0]?.title || 'Educational Website Development';
  const emptyForm = {
    title: '',
    category: defaultCat,
    clientName: '',
    summary: '',
    liveUrl: '',
    demoUrl: '',
    imageUrl: '',
    techStack: '',
    deliveryYear: String(new Date().getFullYear()),
    isPublished: true,
  };

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const url = editingId ? `/api/admin/portfolio/${editingId}` : '/api/admin/portfolio';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save portfolio project.');
      setForm(emptyForm);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save portfolio project.');
    }
  };

  const startEdit = (p: PortfolioProject) => {
    setEditingId(p.id);
    setForm({
      title: p.title,
      category: p.category,
      clientName: p.clientName || '',
      summary: p.summary,
      liveUrl: p.liveUrl || '',
      demoUrl: p.demoUrl || '',
      imageUrl: p.imageUrl || '',
      techStack: p.techStack || '',
      deliveryYear: p.deliveryYear || String(new Date().getFullYear()),
      isPublished: p.isPublished,
    });
  };

  const remove = async (id: number) => {
    setDeletingId(id);
    setError('');
    try {
      const res = await authFetch(`/api/admin/portfolio/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Unable to delete portfolio project.');
      }
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete portfolio project.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          Portfolio Management
        </h2>
        <p className="text-xs text-[#334155]/75 mt-1">
          Publish only actual delivered websites with real screenshots, project URLs, and live demo links.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-[#0F172A]">
            {editingId ? 'Edit Portfolio Project' : 'Add Real Portfolio Project'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
              className="text-xs text-[#334155]/70 underline"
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input
            type="text"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Project Title *"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
          >
            {(services.length > 0
              ? services.map((s) => s.title)
              : [
                  'Educational Website Development',
                  'Student Project Website Development',
                  'Personal Portfolio Development',
                  'Business Website Development',
                  'Custom Website Development',
                ]
            ).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={form.clientName}
            onChange={(e) => setForm({ ...form, clientName: e.target.value })}
            placeholder="Client / Initiative"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="text"
            value={form.deliveryYear}
            onChange={(e) => setForm({ ...form, deliveryYear: e.target.value })}
            placeholder="Delivery Year"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="url"
            value={form.liveUrl}
            onChange={(e) => setForm({ ...form, liveUrl: e.target.value })}
            placeholder="Project URL (https://...)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="url"
            value={form.demoUrl}
            onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
            placeholder="Demo Link (https://...)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <input
            type="text"
            value={form.techStack}
            onChange={(e) => setForm({ ...form, techStack: e.target.value })}
            placeholder="Tech Stack (e.g. React, TypeScript, Tailwind)"
            className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
              placeholder="Screenshot URL or upload file"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
            <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E] cursor-pointer hover:bg-[#EEF3F8] shrink-0">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Upload
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    readImageAsDataUrl(
                      file,
                      (dataUrl) => setForm((prev) => ({ ...prev, imageUrl: dataUrl })),
                      (msg) => setError(msg),
                    );
                  }
                }}
              />
            </label>
          </div>
        </div>
        <textarea
          rows={2}
          required
          value={form.summary}
          onChange={(e) => setForm({ ...form, summary: e.target.value })}
          placeholder="Project Summary *"
          className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
        />
        <button
          type="submit"
          className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
        >
          {editingId ? 'Save Portfolio Updates' : 'Add Portfolio Project'}
        </button>
      </form>

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl divide-y divide-[#DCE3EE]">
        {portfolio.length === 0 ? (
          <p className="p-6 text-sm text-[#334155]/70">No portfolio projects published yet.</p>
        ) : (
          portfolio.map((p) => (
            <div key={p.id} className="p-4 flex items-center justify-between gap-4">
              <div>
                <p className="font-medium text-sm text-[#0F172A]">{p.title}</p>
                <p className="text-xs text-[#334155]/65">
                  {p.category} · {p.deliveryYear}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="px-3 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium cursor-pointer"
                >
                  Edit
                </button>
                {confirmDeleteId === p.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => void remove(p.id)}
                      className="px-2.5 py-1.5 rounded bg-red-700 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                    >
                      {deletingId === p.id ? 'Deleting...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === p.id}
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-2.5 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(p.id)}
                    aria-label={`Delete ${p.title}`}
                    className="p-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const AgentSettingsEditor: React.FC<{
  aiAgent: AiAgentSettings;
  onRefresh: () => Promise<void>;
}> = ({ aiAgent, onRefresh }) => {
  const [ai, setAi] = useState<AiAgentSettings>(aiAgent);
  const [savedNote, setSavedNote] = useState('');

  useEffect(() => {
    setAi(aiAgent);
  }, [aiAgent]);

  const saveAgent = async () => {
    setSavedNote('');
    await authFetch('/api/admin/settings/ai_agent_settings', {
      method: 'PUT',
      body: JSON.stringify(ai),
    });
    setSavedNote('BridgeMate settings saved.');
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
        AI Agent Settings (BridgeMate)
      </h2>
      {savedNote && (
        <div className="bg-[#EEF3F8] text-[#0F172A] rounded-lg px-4 py-2.5 text-xs font-semibold">
          {savedNote}
        </div>
      )}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">Assistant Mascot Name</label>
            <input
              type="text"
              value={ai.assistantName}
              onChange={(e) => setAi({ ...ai, assistantName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Guidance Tone</label>
            <input
              type="text"
              value={ai.guidanceTone}
              onChange={(e) => setAi({ ...ai, guidanceTone: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Welcome Greeting Message</label>
          <textarea
            rows={2}
            value={ai.welcomeMessage}
            onChange={(e) => setAi({ ...ai, welcomeMessage: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Custom System Instructions</label>
          <textarea
            rows={3}
            value={ai.customInstructions}
            onChange={(e) => setAi({ ...ai, customInstructions: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={ai.enabled}
              onChange={(e) => setAi({ ...ai, enabled: e.target.checked })}
            />
            Enable BridgeMate Assistant
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={ai.voiceEnabledByDefault}
              onChange={(e) => setAi({ ...ai, voiceEnabledByDefault: e.target.checked })}
            />
            Enable Voice Read-Aloud by Default
          </label>
        </div>
        <button
          type="button"
          onClick={saveAgent}
          className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
        >
          Save AI Agent Settings
        </button>
      </div>
    </div>
  );
};

export interface CustomerOrderRecord {
  id: number;
  inquiryId: number | null;
  linkedinSub: string;
  normalizedLinkedinUrl: string;
  normalizedEmail: string;
  normalizedPhone: string;
  serviceCategory: string;
  orderNumber: number;
  isFreeOrder: boolean;
  priceInr: number;
  status: string;
  createdAt: string;
}

export const CommunityAndOrdersManager: React.FC<{
  communityPosts: CommunityPost[];
  customerOrders: CustomerOrderRecord[];
  onRefresh: () => Promise<void>;
}> = ({ communityPosts, customerOrders, onRefresh }) => {
  const removeCommunityPost = async (id: number) => {
    await authFetch(`/api/admin/community/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          Community Moderation & Order History Audit
        </h2>
        <p className="text-xs text-[#334155]/75 mt-1">
          Moderate published Community Feed updates and audit anti-duplicate first-order history across LinkedIn accounts, emails, and phones.
        </p>
      </div>

      {/* Customer Orders Duplicate-Check Audit */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Customer Orders & Free-First-Order Tracking ({customerOrders.length})
        </h3>
        {customerOrders.length === 0 ? (
          <p className="text-sm text-[#334155]/70">No customer service orders logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#DCE3EE] text-[#334155]/70">
                  <th className="py-2 pr-4">Order #</th>
                  <th className="py-2 pr-4">Service Category</th>
                  <th className="py-2 pr-4">Price</th>
                  <th className="py-2 pr-4">Normalized Email</th>
                  <th className="py-2 pr-4">LinkedIn Handle</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE3EE]">
                {customerOrders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold text-[#0F172A]">
                      #{ord.orderNumber}
                    </td>
                    <td className="py-2.5 pr-4">{ord.serviceCategory}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {ord.isFreeOrder ? 'FREE (₹0)' : `₹${ord.priceInr}`}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{ord.normalizedEmail || '—'}</td>
                    <td className="py-2.5 pr-4 font-mono">{ord.normalizedLinkedinUrl || ord.linkedinSub || '—'}</td>
                    <td className="py-2.5">{ord.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Community Feed Moderation */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Community Social Feed Moderation ({communityPosts.length})
        </h3>
        {communityPosts.length === 0 ? (
          <p className="text-sm text-[#334155]/70">No community posts published yet.</p>
        ) : (
          <div className="divide-y divide-[#DCE3EE]">
            {communityPosts.map((post) => (
              <div key={post.id} className="py-3.5 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-[#0F766E]">
                    {post.authorName} · {post.category}
                  </p>
                  <p className="text-xs text-[#334155]/85 line-clamp-2">{post.content}</p>
                </div>
                <button
                  type="button"
                  onClick={() => removeCommunityPost(post.id)}
                  className="p-1.5 rounded border border-red-200 text-red-700 shrink-0"
                  aria-label="Delete community post"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const SettingsEditors: React.FC<{
  mode: 'homepage' | 'founder' | 'settings';
  homepage: HomepageConfig;
  founder: FounderProfile;
  site: SiteConfig;
  services: WebService[];
  messages: ContactMessage[];
  onRefresh: () => Promise<void>;
}> = ({ mode, homepage, founder, site, services, messages, onRefresh }) => {
  const [hp, setHp] = useState<HomepageConfig>(homepage);
  const [fp, setFp] = useState<FounderProfile>(founder);
  const [sc, setSc] = useState<SiteConfig>(site);
  const [savedNote, setSavedNote] = useState('');
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    setHp(homepage);
  }, [homepage]);

  useEffect(() => {
    setFp(founder);
  }, [founder]);

  useEffect(() => {
    setSc(site);
  }, [site]);

  const saveSetting = async (key: 'homepage' | 'founder_profile' | 'site', payload: unknown) => {
    setSavedNote('');
    await authFetch(`/api/admin/settings/${key}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    setSavedNote('Changes saved and published.');
    await onRefresh();
  };

  const moveSection = (idx: number, dir: -1 | 1) => {
    const sorted = [...hp.sections].sort((a, b) => a.order - b.order);
    const target = idx + dir;
    if (target < 0 || target >= sorted.length) return;
    const temp = sorted[idx];
    sorted[idx] = sorted[target];
    sorted[target] = temp;
    const reordered = sorted.map((s, i) => ({ ...s, order: i + 1 }));
    setHp({ ...hp, sections: reordered });
  };

  const updateServicePrice = async (svc: WebService, basePriceInr: number) => {
    await authFetch(`/api/admin/services/${svc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...svc, basePriceInr }),
    });
    await onRefresh();
  };

  const markMessage = async (id: number, status: string) => {
    await authFetch(`/api/admin/messages/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    await onRefresh();
  };

  if (mode === 'homepage') {
    const sortedSections = [...hp.sections].sort((a, b) => a.order - b.order);
    return (
      <div className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">Homepage Editor</h2>
        {savedNote && (
          <div className="bg-[#EEF3F8] text-[#0F172A] rounded-lg px-4 py-2.5 text-xs font-semibold">
            {savedNote}
          </div>
        )}
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Hero Headline</label>
              <input
                type="text"
                value={hp.heroHeadline}
                onChange={(e) => setHp({ ...hp, heroHeadline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Hero Banner Image URL</label>
              <input
                type="text"
                value={hp.heroImageUrl}
                onChange={(e) => setHp({ ...hp, heroImageUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Primary CTA Label</label>
              <input
                type="text"
                value={hp.primaryCtaLabel}
                onChange={(e) => setHp({ ...hp, primaryCtaLabel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Primary CTA Link</label>
              <input
                type="text"
                value={hp.primaryCtaLink}
                onChange={(e) => setHp({ ...hp, primaryCtaLink: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Secondary CTA Label</label>
              <input
                type="text"
                value={hp.secondaryCtaLabel}
                onChange={(e) => setHp({ ...hp, secondaryCtaLabel: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Secondary CTA Link</label>
              <input
                type="text"
                value={hp.secondaryCtaLink}
                onChange={(e) => setHp({ ...hp, secondaryCtaLink: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Hero Subheading</label>
            <textarea
              rows={2}
              value={hp.heroSubheading}
              onChange={(e) => setHp({ ...hp, heroSubheading: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>

          <div className="space-y-2 pt-3 border-t border-[#DCE3EE]">
            <p className="text-xs font-semibold text-[#0F172A]">
              Homepage Section Order & Visibility
            </p>
            {sortedSections.map((sec, idx) => (
              <div
                key={sec.id}
                className="flex items-center justify-between gap-3 bg-[#F7F9FC]/60 border border-[#CBD5E1]/25 rounded-lg px-3.5 py-2"
              >
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={sec.visible}
                    onChange={(e) => {
                      const next = sortedSections.map((s) =>
                        s.id === sec.id ? { ...s, visible: e.target.checked } : s,
                      );
                      setHp({ ...hp, sections: next });
                    }}
                  />
                  {sec.label}
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveSection(idx, -1)}
                    className="px-2 py-1 rounded border border-[#CBD5E1]/40 bg-white text-xs"
                  >
                    Up
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, 1)}
                    className="px-2 py-1 rounded border border-[#CBD5E1]/40 bg-white text-xs"
                  >
                    Down
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => saveSetting('homepage', hp)}
            className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
          >
            Save Homepage Configuration
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'founder') {
    return (
      <div className="space-y-6">
        <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
          Founder Profile
        </h2>
        {savedNote && (
          <div className="bg-[#EEF3F8] text-[#0F172A] rounded-lg px-4 py-2.5 text-xs font-semibold">
            {savedNote}
          </div>
        )}
        {uploadError && (
          <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg px-4 py-2.5 text-xs">
            {uploadError}
          </div>
        )}
        <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Founder Name</label>
              <input
                type="text"
                value={fp.fullName}
                onChange={(e) => setFp({ ...fp, fullName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Designation</label>
              <input
                type="text"
                value={fp.designation}
                onChange={(e) => setFp({ ...fp, designation: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">GitHub URL</label>
              <input
                type="url"
                value={fp.githubUrl}
                onChange={(e) => setFp({ ...fp, githubUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">LinkedIn URL</label>
              <input
                type="url"
                value={fp.linkedinUrl}
                onChange={(e) => setFp({ ...fp, linkedinUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">YouTube Channel URL</label>
              <input
                type="url"
                value={fp.youtubeUrl}
                onChange={(e) => setFp({ ...fp, youtubeUrl: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Founder Photograph (URL or Upload)</label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={fp.photoUrl}
                  onChange={(e) => setFp({ ...fp, photoUrl: e.target.value })}
                  className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E] cursor-pointer hover:bg-[#EEF3F8] shrink-0">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  Upload
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      setUploadError('');
                      const file = e.target.files?.[0];
                      if (file) {
                        readImageAsDataUrl(
                          file,
                          (dataUrl) => setFp((prev) => ({ ...prev, photoUrl: dataUrl })),
                          (msg) => setUploadError(msg),
                        );
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Brand Statement</label>
            <input
              type="text"
              value={fp.brandStatement || ''}
              onChange={(e) => setFp({ ...fp, brandStatement: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Founder Introduction</label>
            <textarea
              rows={3}
              value={fp.bio}
              onChange={(e) => setFp({ ...fp, bio: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">About Me (Detailed Profile Story)</label>
            <textarea
              rows={3}
              value={fp.aboutMe || ''}
              onChange={(e) => setFp({ ...fp, aboutMe: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                My Skills (one per line)
              </label>
              <textarea
                rows={4}
                value={(fp.skills ?? fp.technicalSkills ?? []).join('\n')}
                onChange={(e) => {
                  const arr = e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean);
                  setFp({ ...fp, skills: arr, technicalSkills: arr });
                }}
                placeholder="React & TypeScript&#10;Node.js & Express&#10;PostgreSQL"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                My Achievements (one per line)
              </label>
              <textarea
                rows={4}
                value={(fp.achievements ?? []).join('\n')}
                onChange={(e) =>
                  setFp({
                    ...fp,
                    achievements: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Add milestones, awards, or key accomplishments"
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-[#DCE3EE] pt-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#0F172A]">My Experience</label>
              <button
                type="button"
                onClick={() =>
                  setFp({
                    ...fp,
                    experience: [
                      ...(fp.experience ?? []),
                      { role: '', organization: '', period: '', summary: '' },
                    ],
                  })
                }
                className="px-3 py-1 rounded border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8]"
              >
                + Add Experience
              </button>
            </div>
            {(fp.experience ?? []).map((exp, idx) => (
              <div
                key={idx}
                className="bg-[#F7F9FC]/55 border border-[#CBD5E1]/30 rounded-xl p-4 space-y-2.5"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...(fp.experience ?? [])];
                      next[idx] = { ...exp, role: e.target.value };
                      setFp({ ...fp, experience: next });
                    }}
                    placeholder="Role / Title"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={exp.organization}
                    onChange={(e) => {
                      const next = [...(fp.experience ?? [])];
                      next[idx] = { ...exp, organization: e.target.value };
                      setFp({ ...fp, experience: next });
                    }}
                    placeholder="Organization"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={exp.period}
                    onChange={(e) => {
                      const next = [...(fp.experience ?? [])];
                      next[idx] = { ...exp, period: e.target.value };
                      setFp({ ...fp, experience: next });
                    }}
                    placeholder="Period (e.g. 2024 – Present)"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={exp.summary}
                    onChange={(e) => {
                      const next = [...(fp.experience ?? [])];
                      next[idx] = { ...exp, summary: e.target.value };
                      setFp({ ...fp, experience: next });
                    }}
                    placeholder="Brief description of work"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFp({
                        ...fp,
                        experience: (fp.experience ?? []).filter((_, i) => i !== idx),
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-medium bg-white"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3 border-t border-[#DCE3EE] pt-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-[#0F172A]">
                My Completed Projects (Personal Portfolio Section)
              </label>
              <button
                type="button"
                onClick={() =>
                  setFp({
                    ...fp,
                    completedProjects: [
                      ...(fp.completedProjects ?? []),
                      {
                        title: '',
                        category: '',
                        summary: '',
                        techStack: '',
                        demoUrl: '',
                        repoUrl: '',
                        screenshotUrl: '',
                      },
                    ],
                  })
                }
                className="px-3 py-1 rounded border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8]"
              >
                + Add Project
              </button>
            </div>
            {(fp.completedProjects ?? []).map((proj, idx) => (
              <div
                key={idx}
                className="bg-[#F7F9FC]/55 border border-[#CBD5E1]/30 rounded-xl p-4 space-y-2.5"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, title: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="Project Title"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={proj.category}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, category: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="Category"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={proj.techStack}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, techStack: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="Tech Stack"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="url"
                    value={proj.demoUrl}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, demoUrl: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="Live Demo URL"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="url"
                    value={proj.repoUrl}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, repoUrl: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="GitHub URL"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <input
                    type="text"
                    value={proj.screenshotUrl}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, screenshotUrl: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="Screenshot Path or URL"
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={proj.summary}
                    onChange={(e) => {
                      const next = [...(fp.completedProjects ?? [])];
                      next[idx] = { ...proj, summary: e.target.value };
                      setFp({ ...fp, completedProjects: next });
                    }}
                    placeholder="Short Project Summary"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFp({
                        ...fp,
                        completedProjects: (fp.completedProjects ?? []).filter((_, i) => i !== idx),
                      })
                    }
                    className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-medium bg-white"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Development Journey</label>
              <textarea
                rows={3}
                value={fp.developmentJourney || ''}
                onChange={(e) => setFp({ ...fp, developmentJourney: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">IDEA BRIDGE Vision</label>
              <textarea
                rows={3}
                value={fp.vision || ''}
                onChange={(e) => setFp({ ...fp, vision: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
          </div>

          <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4 space-y-3">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
              <input
                type="checkbox"
                checked={fp.showContactPublicly}
                onChange={(e) => setFp({ ...fp, showContactPublicly: e.target.checked })}
              />
              Explicitly approve publishing public contact details below (kept private when unchecked)
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="email"
                value={fp.publicEmail}
                onChange={(e) => setFp({ ...fp, publicEmail: e.target.value })}
                placeholder="Public Contact Email"
                className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
              />
              <input
                type="text"
                value={fp.publicPhone}
                onChange={(e) => setFp({ ...fp, publicPhone: e.target.value })}
                placeholder="Public Phone"
                className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
              />
              <input
                type="text"
                value={fp.publicLocation}
                onChange={(e) => setFp({ ...fp, publicLocation: e.target.value })}
                placeholder="Public City / Region"
                className="px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => saveSetting('founder_profile', fp)}
            className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
          >
            Save Founder Profile
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
        Website Settings, Admin Email & Pricing
      </h2>
      {savedNote && (
        <div className="bg-[#EEF3F8] text-[#0F172A] rounded-lg px-4 py-2.5 text-xs font-semibold">
          {savedNote}
        </div>
      )}

      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Platform Notification Email, Domain & Pricing
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Administrator Inquiry Email
            </label>
            <input
              type="email"
              value={sc.adminNotificationEmail || ''}
              onChange={(e) => setSc({ ...sc, adminNotificationEmail: e.target.value })}
              placeholder="db7059858@gmail.com"
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Footer & Contact Public Email
            </label>
            <input
              type="email"
              value={sc.officialContactEmail || ''}
              onChange={(e) => setSc({ ...sc, officialContactEmail: e.target.value })}
              placeholder="db7059858@gmail.com"
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">Configured Domain / Subdomain</label>
            <input
              type="text"
              value={sc.domainName}
              onChange={(e) => setSc({ ...sc, domainName: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Default Paid Project Price (₹ INR, 3 milestones)
            </label>
            <input
              type="number"
              min={0}
              value={sc.defaultPaidProjectPriceInr}
              onChange={(e) =>
                setSc({ ...sc, defaultPaidProjectPriceInr: Number(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm font-mono tabular-nums"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold mb-1">Independent Platform Disclaimer</label>
          <textarea
            rows={2}
            value={sc.independentDisclaimer}
            onChange={(e) => setSc({ ...sc, independentDisclaimer: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
          />
        </div>
        <button
          type="button"
          onClick={() => saveSetting('site', sc)}
          className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
        >
          Save Website Settings
        </button>
      </div>

      <div className="bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-6 space-y-2.5">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          LinkedIn OAuth 2.0 Developer Setup (Optional Single Sign-On)
        </h3>
        <p className="text-xs text-[#334155]/80 leading-relaxed">
          To enable one-click LinkedIn OAuth sign-in across Project Requests, Community, and Tutorials, configure <code className="font-mono">LINKEDIN_CLIENT_ID</code> and <code className="font-mono">LINKEDIN_CLIENT_SECRET</code> in AI Studio Settings &gt; Secrets with these authorized redirect URIs:
        </p>
        <div className="font-mono text-[11px] bg-white rounded-lg p-3 border border-[#CBD5E1]/30 space-y-1 break-all text-[#0F172A]">
          <div>Dev Callback: https://ais-dev-hndlf7owxjtl3u5i7xunvt-731965770015.asia-northeast1.run.app/auth/callback</div>
          <div>Shared Callback: https://ais-pre-hndlf7owxjtl3u5i7xunvt-731965770015.asia-northeast1.run.app/auth/callback</div>
        </div>
      </div>

      {/* Razorpay API Key & Connection Panel */}
      <RazorpayGatewayCard />

      {/* Service Base Prices */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Service Category Base Prices (INR)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {services.map((svc) => (
            <div
              key={svc.id}
              className="flex items-center justify-between gap-3 border border-[#DCE3EE] rounded-lg px-3.5 py-2.5"
            >
              <span className="text-xs font-medium text-[#0F172A]">{svc.title}</span>
              <input
                type="number"
                defaultValue={svc.basePriceInr}
                onBlur={(e) => updateServicePrice(svc, Number(e.target.value) || 0)}
                className="w-24 px-2 py-1 rounded border border-[#CBD5E1]/40 text-xs font-mono tabular-nums text-right"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Contact Messages */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-lg font-semibold text-[#0F172A]">
          Contact Messages Inbox
        </h3>
        {messages.length === 0 ? (
          <p className="text-sm text-[#334155]/70">No contact messages received yet.</p>
        ) : (
          <div className="divide-y divide-[#DCE3EE]">
            {messages.map((m) => (
              <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {m.subject} <span className="text-xs font-normal text-[#334155]/65">({m.status})</span>
                  </p>
                  <p className="text-xs text-[#334155]/70">
                    From {m.name} ({m.email})
                  </p>
                  <p className="text-xs text-[#334155]/85 mt-1">{m.message}</p>
                </div>
                {m.status === 'Unread' && (
                  <button
                    type="button"
                    onClick={() => markMessage(m.id, 'Replied')}
                    className="px-3 py-1.5 rounded border border-[#CBD5E1]/40 text-xs font-medium shrink-0"
                  >
                    Mark Reviewed
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
