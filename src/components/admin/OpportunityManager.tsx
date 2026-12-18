import React, { useState } from 'react';
import { ExternalLink, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  VIDEO_CATEGORIES,
  type Opportunity,
  type OpportunityCategory,
} from '../../types/platform';
import { authFetch } from '../../lib/firebase';
import { sanitizeHttpUrl } from '../../lib/validation';

interface OpportunityManagerProps {
  opportunities: Opportunity[];
  categories: OpportunityCategory[];
  filterMode?: 'all' | 'internships' | 'courses' | 'scholarships' | 'hackathons';
  onRefresh: () => Promise<void>;
  onPreview: (slug: string) => void;
}

const emptyOppForm = (defaultCatSlug: string) => ({
  title: '',
  organizationName: '',
  organizationLogo: '',
  categorySlug: defaultCatSlug,
  shortDescription: '',
  overview: '',
  eligibility: '',
  qualification: '',
  requiredSkills: '',
  applicationProcess: '',
  documentsRequired: '',
  location: 'Online / Remote',
  applicationMode: 'Online',
  openingDate: '',
  deadline: '',
  officialApplicationUrl: '',
  officialSourceUrl: '',
  lastVerifiedDate: new Date().toISOString().split('T')[0],
  status: 'Open',
  publicationStatus: 'Draft',
  isFeatured: false,
  // Optional inline guidance video attachment
  attachedVideoUrl: '',
  attachedVideoTitle: '',
  attachedVideoDescription: '',
  attachedVideoCategory: VIDEO_CATEGORIES[0] as string,
  attachedVideoDuration: '',
  attachedVideoThumbnailUrl: '',
});

export const OpportunityManager: React.FC<OpportunityManagerProps> = ({
  opportunities,
  categories,
  filterMode = 'all',
  onRefresh,
  onPreview,
}) => {
  const defaultSlug =
    filterMode === 'courses'
      ? 'free-online-courses'
      : filterMode === 'scholarships'
        ? 'scholarships'
        : filterMode === 'hackathons'
          ? 'hackathons'
          : categories[0]?.slug || 'software-development-internships';

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(() => emptyOppForm(defaultSlug));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredOpps = opportunities.filter((o) => {
    if (filterMode === 'internships') {
      return o.categorySlug.includes('internship') || o.categorySlug === 'amazon-opportunities';
    }
    if (filterMode === 'courses') return o.categorySlug === 'free-online-courses';
    if (filterMode === 'scholarships') return o.categorySlug === 'scholarships';
    if (filterMode === 'hackathons') return o.categorySlug === 'hackathons';
    return true;
  });

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyOppForm(defaultSlug));
    setError('');
    setShowForm(true);
  };

  const openEdit = (opp: Opportunity) => {
    setEditingId(opp.id);
    setForm({
      ...emptyOppForm(opp.categorySlug),
      title: opp.title,
      organizationName: opp.organizationName,
      organizationLogo: opp.organizationLogo,
      categorySlug: opp.categorySlug,
      shortDescription: opp.shortDescription,
      overview: opp.overview,
      eligibility: opp.eligibility,
      qualification: opp.qualification,
      requiredSkills: opp.requiredSkills,
      applicationProcess: opp.applicationProcess,
      documentsRequired: opp.documentsRequired,
      location: opp.location,
      applicationMode: opp.applicationMode,
      openingDate: opp.openingDate,
      deadline: opp.deadline,
      officialApplicationUrl: opp.officialApplicationUrl,
      officialSourceUrl: opp.officialSourceUrl,
      lastVerifiedDate: opp.lastVerifiedDate,
      status: opp.status,
      publicationStatus: opp.publicationStatus,
      isFeatured: opp.isFeatured,
    });
    setError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const url = editingId
        ? `/api/admin/opportunities/${editingId}`
        : '/api/admin/opportunities';
      const method = editingId ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save opportunity.');
      setShowForm(false);
      setEditingId(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save opportunity.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (opp: Opportunity) => {
    const nextStatus = opp.publicationStatus === 'Published' ? 'Draft' : 'Published';
    await authFetch(`/api/admin/opportunities/${opp.id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...opp, publicationStatus: nextStatus }),
    });
    await onRefresh();
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/admin/opportunities/${id}`, { method: 'DELETE' });
    await onRefresh();
  };

  const headingLabel =
    filterMode === 'internships'
      ? 'Manage Internships'
      : filterMode === 'courses'
        ? 'Manage Free Courses'
        : filterMode === 'scholarships'
          ? 'Manage Scholarships'
          : filterMode === 'hackathons'
            ? 'Manage Hackathons'
            : 'Manage All Opportunities';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#0F172A]">{headingLabel}</h2>
          <p className="text-xs text-[#334155]/70 mt-1">
            All published listings require a valid official application URL, source URL, and verification date.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Opportunity
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-[#CBD5E1]/35 rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#DCE3EE]">
            <h3 className="font-display text-xl font-semibold text-[#0F172A]">
              {editingId ? 'Edit Verified Opportunity' : 'Add Verified Opportunity'}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="text-xs font-semibold text-[#334155]/70 hover:text-[#0F172A]"
            >
              Cancel
            </button>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Opportunity Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Organization Name *</label>
              <input
                type="text"
                required
                value={form.organizationName}
                onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category *</label>
              <select
                value={form.categorySlug}
                onChange={(e) => setForm({ ...form, categorySlug: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Organization Logo URL</label>
              <input
                type="url"
                value={form.organizationLogo}
                onChange={(e) => setForm({ ...form, organizationLogo: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Official Application URL *</label>
              <input
                type="url"
                required
                value={form.officialApplicationUrl}
                onChange={(e) => setForm({ ...form, officialApplicationUrl: e.target.value })}
                placeholder="https://careers.example.com/..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Official Source URL *</label>
              <input
                type="url"
                required
                value={form.officialSourceUrl}
                onChange={(e) => setForm({ ...form, officialSourceUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Location *</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Application Mode</label>
              <select
                value={form.applicationMode}
                onChange={(e) => setForm({ ...form, applicationMode: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
              >
                <option value="Online">Online</option>
                <option value="Offline">Offline</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Opening Date</label>
              <input
                type="date"
                value={form.openingDate}
                onChange={(e) => setForm({ ...form, openingDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Application Deadline</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Last Verified Date *</label>
              <input
                type="date"
                required
                value={form.lastVerifiedDate}
                onChange={(e) => setForm({ ...form, lastVerifiedDate: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Intake Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                >
                  <option value="Open">Open</option>
                  <option value="Closing Soon">Closing Soon</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Publication Status</label>
                <select
                  value={form.publicationStatus}
                  onChange={(e) => setForm({ ...form, publicationStatus: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
                >
                  <option value="Draft">Draft</option>
                  <option value="Published">Published</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Short Card Summary *</label>
              <input
                type="text"
                required
                value={form.shortDescription}
                onChange={(e) => setForm({ ...form, shortDescription: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Full Overview</label>
              <textarea
                rows={3}
                value={form.overview}
                onChange={(e) => setForm({ ...form, overview: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Eligibility *</label>
                <textarea
                  rows={2}
                  required
                  value={form.eligibility}
                  onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Qualification</label>
                <textarea
                  rows={2}
                  value={form.qualification}
                  onChange={(e) => setForm({ ...form, qualification: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Required Skills</label>
                <textarea
                  rows={2}
                  value={form.requiredSkills}
                  onChange={(e) => setForm({ ...form, requiredSkills: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Documents Required</label>
                <textarea
                  rows={2}
                  value={form.documentsRequired}
                  onChange={(e) => setForm({ ...form, documentsRequired: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Application Process Steps</label>
              <textarea
                rows={2}
                value={form.applicationProcess}
                onChange={(e) => setForm({ ...form, applicationProcess: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
            <input
              type="checkbox"
              checked={form.isFeatured}
              onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
              className="rounded border-[#CBD5E1]"
            />
            Feature on Homepage
          </label>

          {/* Optional Video Guide Attachment when creating */}
          {!editingId && (
            <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4 space-y-3">
              <p className="text-xs font-semibold text-[#0F172A]">
                Attach Step-by-Step Application Guidance Video (Optional)
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input
                  type="url"
                  value={form.attachedVideoUrl}
                  onChange={(e) => setForm({ ...form, attachedVideoUrl: e.target.value })}
                  placeholder="YouTube Video URL (https://youtube.com/...)"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                />
                <input
                  type="text"
                  value={form.attachedVideoTitle}
                  onChange={(e) => setForm({ ...form, attachedVideoTitle: e.target.value })}
                  placeholder="Video Title (e.g. How to Apply Step by Step)"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                />
                <select
                  value={form.attachedVideoCategory}
                  onChange={(e) => setForm({ ...form, attachedVideoCategory: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                >
                  {VIDEO_CATEGORIES.map((vc) => (
                    <option key={vc} value={vc}>
                      {vc}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={form.attachedVideoDuration}
                  onChange={(e) => setForm({ ...form, attachedVideoDuration: e.target.value })}
                  placeholder="Duration (e.g. 08:45)"
                  className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Update Opportunity' : 'Save Opportunity'}
            </button>
          </div>
        </form>
      )}

      {/* Table */}
      <div className="bg-white border border-[#CBD5E1]/30 rounded-xl overflow-x-auto">
        {filteredOpps.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#334155]/70">
            No opportunities in this view yet. Click &ldquo;Add Opportunity&rdquo; to publish a verified listing.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DCE3EE] text-xs text-[#334155]/70">
                <th className="py-3 px-4 font-semibold">Title & Organization</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold">Verified</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredOpps.map((opp) => (
                <tr key={opp.id} className="border-b border-[#DCE3EE]/60 hover:bg-[#EEF3F8]/40">
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#0F172A]">{opp.title}</p>
                    <p className="text-xs text-[#334155]/65">{opp.organizationName}</p>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155]/80">{opp.categorySlug}</td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-[#334155]/75">
                    {opp.lastVerifiedDate}
                  </td>
                  <td className="py-3 px-4 text-xs">
                    <span className="font-medium text-[#0F766E]">{opp.publicationStatus}</span>
                    <span className="text-[#334155]/50"> · {opp.status}</span>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => togglePublish(opp)}
                        className="px-2.5 py-1 rounded border border-[#CBD5E1]/40 text-xs font-medium hover:bg-[#E2E8F0]/50"
                      >
                        {opp.publicationStatus === 'Published' ? 'Unpublish' : 'Publish'}
                      </button>
                      {opp.publicationStatus === 'Published' && (
                        <button
                          type="button"
                          onClick={() => onPreview(opp.slug)}
                          title="Preview Live Page"
                          className="p-1.5 rounded border border-[#CBD5E1]/40 hover:bg-[#E2E8F0]/50"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <a
                        href={sanitizeHttpUrl(opp.officialSourceUrl) || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Official Source"
                        className="p-1.5 rounded border border-[#CBD5E1]/40 hover:bg-[#E2E8F0]/50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => openEdit(opp)}
                        title="Edit"
                        className="p-1.5 rounded border border-[#CBD5E1]/40 hover:bg-[#E2E8F0]/50"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(opp.id)}
                        title="Delete"
                        className="p-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
