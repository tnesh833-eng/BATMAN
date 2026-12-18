import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardList,
  FileText,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  DIGITAL_SERVICE_OPTIONS,
  REQUIREMENT_CATEGORIES,
} from '../types/platform';
import { useLanguage } from '../lib/i18n';

interface ProjectRequirementPageProps {
  onNavigate: (path: string) => void;
}

export const ProjectRequirementPage: React.FC<ProjectRequirementPageProps> = ({
  onNavigate,
}) => {
  const { t } = useLanguage();
  const initialParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const preselectedService = initialParams.get('service') || '';

  const [sameAsContact, setSameAsContact] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState<{
    customerName: string;
    createdAt: string;
    projectName: string;
    requiredServices: string[];
    sheetsSyncStatus: string;
  } | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    contactNumber: '',
    whatsappNumber: '',
    projectName: '',
    projectCategory: REQUIREMENT_CATEGORIES[0] as string,
    projectDescription: '',
    requiredServices: preselectedService ? [preselectedService] : ([] as string[]),
    technologies: '',
    projectFeatures: '',
    budget: '',
    expectedDeliveryDate: '',
    additionalRequirements: '',
    referenceFiles: [] as Array<{ name: string; url: string }>,
  });

  const toggleService = (service: string) => {
    setError('');
    setForm((prev) => {
      const exists = prev.requiredServices.includes(service);
      return {
        ...prev,
        requiredServices: exists
          ? prev.requiredServices.filter((s) => s !== service)
          : [...prev.requiredServices, service],
      };
    });
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setError('');
    setUploading(true);
    try {
      const uploaded: Array<{ name: string; url: string }> = [];
      for (const file of files.slice(0, 4)) {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/uploads?kind=document', {
          method: 'POST',
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `Failed uploading ${file.name}`);
        uploaded.push({ name: data.name || file.name, url: data.url });
      }
      setForm((prev) => ({
        ...prev,
        referenceFiles: [...prev.referenceFiles, ...uploaded].slice(0, 8),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload attachment.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    const effectiveWhatsapp = sameAsContact
      ? form.contactNumber.trim()
      : form.whatsappNumber.trim();

    setSubmitting(true);
    try {
      const res = await fetch('/api/requirements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          whatsappNumber: effectiveWhatsapp || form.contactNumber.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }
      setSubmitted({
        customerName: String(data.customerName || form.fullName || 'Valued Client').trim(),
        createdAt: data.createdAt,
        projectName: form.projectName.trim() || 'Project Requirements',
        requiredServices:
          form.requiredServices.length > 0
            ? form.requiredServices
            : ['Web Development Services'],
        sheetsSyncStatus: data.sheetsSyncStatus || 'Pending',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit requirement.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="bg-[#F7F9FC] min-h-screen py-16">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-white border border-[#CBD5E1]/35 rounded-2xl p-8 sm:p-10 text-center space-y-6">
            <CheckCircle2 className="w-12 h-12 text-[#0F766E] mx-auto" aria-hidden="true" />
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                {t.requirement.successBadge}
              </p>
              <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
                {t.requirement.successTitle}
              </h1>
              <p className="text-sm text-[#334155]/80 leading-relaxed">
                {t.requirement.successDescPrefix} <strong>{submitted.projectName}</strong>{' '}
                {t.requirement.successDescSuffix}
              </p>
            </div>

            <div className="bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-5 space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#334155]/65">
                {t.requirement.successIdLabel}
              </p>
              <p className="font-display text-2xl font-bold text-[#0F766E]">
                {submitted.customerName}
              </p>
              <p className="text-xs text-[#334155]/75">
                {t.requirement.servicesSummaryLabel} {submitted.requiredServices.join(', ')}
              </p>
              <p className="text-xs text-[#334155]/65">
                {t.requirement.submittedAtLabel} {new Date(submitted.createdAt).toLocaleString()}
              </p>
            </div>

            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="px-5 py-2.5 rounded-lg border border-[#0F766E]/35 text-sm font-semibold text-[#0F766E] hover:bg-[#EEF3F8]"
              >
                {t.requirement.exploreServices}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59]"
              >
                {t.requirement.returnHome}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
        <header className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
            <ClipboardList className="w-4 h-4" aria-hidden="true" />
            <span>{t.requirement.badge}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0F172A]">
            {t.requirement.title}
          </h1>
          <p className="text-sm sm:text-base text-[#334155]/80 max-w-2xl leading-relaxed">
            {t.requirement.subtitle}
          </p>
        </header>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-8 shadow-xs"
        >
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-xl p-4 text-sm">
              {error}
            </div>
          )}

          {/* Section 1 */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#0F172A] border-b border-[#DCE3EE] pb-2">
              {t.requirement.section1}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.fullName}
                </label>
                <input
                  type="text"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  placeholder={t.requirement.fullNamePh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.email}
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder={t.requirement.emailPh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.phone}
                </label>
                <input
                  type="tel"
                  value={form.contactNumber}
                  onChange={(e) => setForm({ ...form, contactNumber: e.target.value })}
                  placeholder={t.requirement.phonePh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#0F172A]">
                    {t.requirement.whatsapp}
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0F766E] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sameAsContact}
                      onChange={(e) => setSameAsContact(e.target.checked)}
                    />
                    {t.requirement.sameAsPhone}
                  </label>
                </div>
                <input
                  type="tel"
                  disabled={sameAsContact}
                  value={sameAsContact ? form.contactNumber : form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder={t.requirement.whatsappPh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm disabled:bg-[#F7F9FC]/70"
                />
              </div>
            </div>
          </section>

          {/* Section 2 */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#0F172A] border-b border-[#DCE3EE] pb-2">
              {t.requirement.section2}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.projectName}
                </label>
                <input
                  type="text"
                  value={form.projectName}
                  onChange={(e) => setForm({ ...form, projectName: e.target.value })}
                  placeholder={t.requirement.projectNamePh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.category}
                </label>
                <select
                  value={form.projectCategory}
                  onChange={(e) => setForm({ ...form, projectCategory: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                >
                  {REQUIREMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#0F172A]">
                {t.requirement.servicesLabel}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DIGITAL_SERVICE_OPTIONS.map((service) => {
                  const selected = form.requiredServices.includes(service);
                  return (
                    <button
                      key={service}
                      type="button"
                      onClick={() => toggleService(service)}
                      aria-pressed={selected}
                      className={`text-left px-3.5 py-3 rounded-xl border text-xs font-semibold transition-colors flex items-center gap-2.5 ${
                        selected
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-[#F7F9FC]/55 text-[#0F172A] border-[#CBD5E1]/35 hover:bg-[#E2E8F0]/60'
                      }`}
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                          selected
                            ? 'bg-[#EEF3F8] text-[#0F172A] border-[#DCE3EE]'
                            : 'bg-white border-[#CBD5E1]/60'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" aria-hidden="true" />}
                      </span>
                      <span>{service}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                {t.requirement.description}
              </label>
              <textarea
                rows={4}
                value={form.projectDescription}
                onChange={(e) => setForm({ ...form, projectDescription: e.target.value })}
                placeholder={t.requirement.descriptionPh}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.features}
                </label>
                <input
                  type="text"
                  value={form.projectFeatures}
                  onChange={(e) => setForm({ ...form, projectFeatures: e.target.value })}
                  placeholder={t.requirement.featuresPh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.technologies}
                </label>
                <input
                  type="text"
                  value={form.technologies}
                  onChange={(e) => setForm({ ...form, technologies: e.target.value })}
                  placeholder={t.requirement.technologiesPh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Section 3 */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#0F172A] border-b border-[#DCE3EE] pb-2">
              {t.requirement.section3}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.budget}
                </label>
                <input
                  type="text"
                  value={form.budget}
                  onChange={(e) => setForm({ ...form, budget: e.target.value })}
                  placeholder={t.requirement.budgetPh}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                  {t.requirement.deliveryDate}
                </label>
                <input
                  type="date"
                  value={form.expectedDeliveryDate}
                  onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                {t.requirement.additional}
              </label>
              <textarea
                rows={3}
                value={form.additionalRequirements}
                onChange={(e) => setForm({ ...form, additionalRequirements: e.target.value })}
                placeholder={t.requirement.additionalPh}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#0F172A]">
                {t.requirement.attachments}
              </label>
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#CBD5E1]/45 bg-[#F7F9FC] text-xs font-semibold text-[#0F172A] cursor-pointer hover:bg-[#E2E8F0]">
                <Upload className="w-4 h-4" aria-hidden="true" />
                {uploading ? t.requirement.uploadingFile : t.requirement.uploadFile}
                <input
                  type="file"
                  multiple
                  accept=".png,.jpg,.jpeg,.webp,.pdf,.doc,.docx,.ppt,.pptx,.txt"
                  onChange={handleUploadFile}
                  className="hidden"
                />
              </label>

              {form.referenceFiles.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {form.referenceFiles.map((f, idx) => (
                    <li
                      key={`${f.url}-${idx}`}
                      className="flex items-center justify-between gap-3 bg-[#F7F9FC] px-3 py-2 rounded-lg text-xs"
                    >
                      <span className="inline-flex items-center gap-2 truncate text-[#0F172A]">
                        <FileText className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />
                        {f.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            referenceFiles: prev.referenceFiles.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-red-700 font-semibold shrink-0"
                      >
                        {t.requirement.removeFile}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <div className="pt-4 border-t border-[#DCE3EE] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#334155]/70 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#0F766E]" aria-hidden="true" />
              {t.requirement.footerNote}
            </p>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="px-7 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-55 transition-colors"
            >
              {submitting ? t.requirement.submittingBtn : t.requirement.submitBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
