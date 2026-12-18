import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  Presentation,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { WebService } from '../types/platform';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { LinkedInConnectCard } from '../components/LinkedInConnectCard';
import { useLanguage } from '../lib/i18n';

interface ProjectRequestPageProps {
  services: WebService[];
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

export const ProjectRequestPage: React.FC<ProjectRequestPageProps> = ({
  services,
  onNavigate,
}) => {
  const { t } = useLanguage();
  const { user: linkedinUser, connected: linkedinConnected } = useLinkedInAuth();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [summarizing, setSummarizing] = useState(false);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [generatingPpt, setGeneratingPpt] = useState(false);
  const [error, setError] = useState('');

  const [quoteStatus, setQuoteStatus] = useState<{
    orderNumberForCustomer: number;
    isFreeOrder: boolean;
    calculatedPriceInr: number;
    pricingTier: string;
    matchedIdentityReason?: string;
  } | null>(null);

  const [submittedResult, setSubmittedResult] = useState<{
    inquiryCode: string;
    eligibilityStatus: string;
    emailDeliveryStatus?: string;
    calculatedPriceInr?: number;
    orderNumberForCustomer?: number;
  } | null>(null);

  const initialParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const queryService = initialParams.get('service') || '';
  const queryPptTopic = initialParams.get('pptTopic') || '';
  const querySlideCount = Number(initialParams.get('slideCount') || 10);

  const [form, setForm] = useState({
    name: '',
    email: '',
    linkedinProfileUrl: '',
    phone: '',
    city: '',
    educationBackground: '',
    githubUrl: '',
    portfolioUrl: '',
    otherLinksText: '',
    projectTitle: queryPptTopic ? `PPT: ${queryPptTopic}` : '',
    websiteCategory: queryService || services[0]?.title || 'Website Development',
    projectDescription: '',
    additionalRequirements: '',
    requiredPages: '',
    requiredFeatures: '',
    referenceWebsites: '',
    referenceFiles: [] as Array<{ name: string; url: string }>,
    pptTopic: queryPptTopic,
    slideCount: Math.min(16, Math.max(8, Number.isFinite(querySlideCount) ? querySlideCount : 10)),
    preferredDeliveryDate: '',
    previousProjectRef: '',
    projectSummary: '',
  });

  useEffect(() => {
    if (linkedinConnected && linkedinUser) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || linkedinUser.fullName || '',
        email: prev.email || linkedinUser.email || '',
        linkedinProfileUrl: prev.linkedinProfileUrl || linkedinUser.linkedinProfileUrl || '',
        phone: prev.phone || linkedinUser.phone || '',
      }));
    }
  }, [linkedinConnected, linkedinUser]);

  useEffect(() => {
    if (queryService) {
      setForm((prev) => ({ ...prev, websiteCategory: queryService }));
    }
  }, [queryService]);

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setError('');
  };

  const isPptService = form.websiteCategory.toLowerCase().includes('ppt');

  const validateStep1 = () => '';

  const validateStep2 = () => '';

  const refreshQuote = async () => {
    try {
      const res = await fetch('/api/services/quote-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          serviceCategory: form.websiteCategory,
          linkedinProfileUrl: form.linkedinProfileUrl,
          email: form.email,
          phone: form.phone,
        }),
      });
      if (res.ok) {
        const qData = await res.json();
        setQuoteStatus(qData);
      }
    } catch {
      // non-blocking
    }
  };

  const handleUploadReferenceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingRef(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=document', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      updateField('referenceFiles', [...form.referenceFiles, { name: data.name || file.name, url: data.url }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploadingRef(false);
      e.target.value = '';
    }
  };

  const handleGenerateInlinePpt = async () => {
    const topic = (form.pptTopic || form.projectTitle || form.projectDescription).trim();
    if (!topic) {
      setError('Enter a PPT topic or project title first.');
      return;
    }
    setGeneratingPpt(true);
    setError('');
    try {
      const res = await fetch('/api/ai/ppt-outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          slideCount: Math.min(16, Math.max(8, form.slideCount)),
          referenceMaterials: form.additionalRequirements,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to generate slide plan.');
      const outlineText = (data.deck?.slides || [])
        .map((s: { slideNumber: number; heading: string; bullets: string[] }) => `${s.slideNumber}. ${s.heading}: ${s.bullets.join('; ')}`)
        .join('\n');
      updateField(
        'additionalRequirements',
        `${form.additionalRequirements ? form.additionalRequirements + '\n\n' : ''}Generated ${data.deck?.slideCount}-Slide Plan:\n${outlineText}`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate slide outline.');
    } finally {
      setGeneratingPpt(false);
    }
  };

  const handleNext = async () => {
    if (step === 1) {
      const err = validateStep1();
      if (err) {
        setError(err);
        return;
      }
      setStep(2);
    } else if (step === 2) {
      const err = validateStep2();
      if (err) {
        setError(err);
        return;
      }
      setStep(3);
      setSummarizing(true);
      await refreshQuote();
      if (!form.projectSummary.trim()) {
        try {
          const res = await fetch('/api/ai/project-summary', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form),
          });
          const data = await res.json();
          if (res.ok && data.summary) {
            setForm((prev) => ({ ...prev, projectSummary: data.summary }));
          }
        } catch {
          // non-blocking
        } finally {
          setSummarizing(false);
        }
      } else {
        setSummarizing(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err1 = validateStep1();
    const err2 = validateStep2();
    if (err1 || err2) {
      setError(err1 || err2);
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const otherLinks = form.otherLinksText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...form,
          otherLinks,
          projectTitle: form.projectTitle.trim() || `${form.websiteCategory} for ${form.name}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Submission failed.');
      }
      setSubmittedResult({
        inquiryCode: data.inquiryCode,
        eligibilityStatus: data.eligibilityStatus,
        emailDeliveryStatus: data.emailDeliveryStatus,
        calculatedPriceInr: data.calculatedPriceInr,
        orderNumberForCustomer: data.orderNumberForCustomer,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedResult) {
    return (
      <div className="bg-[#F7F9FC] min-h-screen py-16">
        <div className="max-w-2xl mx-auto px-4">
          <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-8 sm:p-10 space-y-6 text-center">
            <CheckCircle2 className="w-12 h-12 text-[#0F766E] mx-auto" aria-hidden="true" />
            <h1 className="font-display text-3xl font-semibold text-[#0F172A]">
              {t.request.confirmedTitle}
            </h1>
            <p className="text-sm sm:text-base text-[#334155]/80 leading-relaxed">
              {t.request.confirmedDesc}
            </p>
            <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-5 space-y-2">
              <p className="text-xs uppercase tracking-wider text-[#334155]/65">
                {t.request.orderRefLabel}
              </p>
              <p className="font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                {submittedResult.inquiryCode}
              </p>
              <p className="text-sm font-semibold text-[#0F172A]">
                {submittedResult.calculatedPriceInr === 0
                  ? t.services.firstOrderPrice
                  : `Order #${submittedResult.orderNumberForCustomer} — ₹${submittedResult.calculatedPriceInr}`}
              </p>
              <p className="text-xs text-[#334155]/75">
                {submittedResult.eligibilityStatus}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/services')}
                className="px-5 py-2.5 rounded-lg border border-[#0F766E]/35 text-sm font-semibold text-[#0F766E]"
              >
                {t.request.backToServices}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold"
              >
                {t.request.returnHome}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="space-y-3">
          <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
            {t.request.eyebrow}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            {t.request.title}
          </h1>
          <p className="text-sm sm:text-base text-[#334155]/75">
            {t.request.subtitle}
          </p>
        </div>

        <LinkedInConnectCard
          title="Connect LinkedIn (Optional)"
          subtitle="Optionally sign in with LinkedIn to autofill your profile, or continue directly as a guest."
          fallbackNotice="LinkedIn connection is optional — you can submit your project request directly."
          onProfileUrlChange={(url) => {
            if (url && !form.linkedinProfileUrl) {
              setForm((prev) => ({ ...prev, linkedinProfileUrl: url }));
            }
          }}
        />

        {/* Progress Indicator */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { num: 1, label: t.request.step1 },
            { num: 2, label: t.request.step2 },
            { num: 3, label: t.request.step3 },
          ].map((item) => (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                setStep(item.num as 1 | 2 | 3);
              }}
              className={`py-3 px-3 rounded-lg text-xs font-semibold text-left border transition-colors ${
                step === item.num
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : step > item.num
                    ? 'bg-[#EEF3F8] text-[#0F172A] border-[#CBD5E1]/40'
                    : 'bg-white text-[#334155]/60 border-[#CBD5E1]/25'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form
          noValidate
          onSubmit={handleSubmit}
          className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3.5 text-sm">
              {error}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.request.step1Heading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.fullName}
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    placeholder={t.requirement.fullNamePh}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.email}
                  </label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.linkedinUrl}
                  </label>
                  <input
                    type="url"
                    value={form.linkedinProfileUrl}
                    onChange={(e) => updateField('linkedinProfileUrl', e.target.value)}
                    placeholder="https://www.linkedin.com/in/your-username"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.phoneOptional}
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => updateField('phone', e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.cityOptional}
                  </label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => updateField('city', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.backgroundOptional}
                  </label>
                  <input
                    type="text"
                    value={form.educationBackground}
                    onChange={(e) => updateField('educationBackground', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[#DCE3EE] space-y-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                  {t.request.optionalLinksHeading}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {t.request.githubOptional}
                    </label>
                    <input
                      type="url"
                      value={form.githubUrl}
                      onChange={(e) => updateField('githubUrl', e.target.value)}
                      placeholder="https://github.com/username"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {t.request.portfolioOptional}
                    </label>
                    <input
                      type="url"
                      value={form.portfolioUrl}
                      onChange={(e) => updateField('portfolioUrl', e.target.value)}
                      placeholder="https://your-portfolio.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.otherLinksOptional}
                  </label>
                  <input
                    type="text"
                    value={form.otherLinksText}
                    onChange={(e) => updateField('otherLinksText', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.request.step2Heading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.serviceCategory}
                  </label>
                  <select
                    value={form.websiteCategory}
                    onChange={(e) => updateField('websiteCategory', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.title} (2nd+: ₹{s.basePriceInr})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.projectTitle}
                  </label>
                  <input
                    type="text"
                    value={form.projectTitle}
                    onChange={(e) => updateField('projectTitle', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
              </div>

              {isPptService && (
                <div className="bg-[#F7F9FC] border border-[#0F766E]/25 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[#0F172A] flex items-center gap-1.5">
                      <Presentation className="w-4 h-4 text-[#0F766E]" />
                      {t.request.pptSettings}
                    </p>
                    <span className="font-mono text-xs font-bold text-[#0F766E]">
                      {form.slideCount} {t.services.slidesWord}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        {t.request.pptTopic}
                      </label>
                      <input
                        type="text"
                        value={form.pptTopic}
                        onChange={(e) => updateField('pptTopic', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#334155] mb-1">
                        {t.request.slideCount}
                      </label>
                      <input
                        type="number"
                        min={8}
                        max={16}
                        value={form.slideCount}
                        onChange={(e) =>
                          updateField(
                            'slideCount',
                            Math.min(16, Math.max(8, Number(e.target.value) || 8)),
                          )
                        }
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-xs"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateInlinePpt}
                    disabled={generatingPpt}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {generatingPpt ? t.request.draftingPptBtn : t.request.draftPptBtn}
                  </button>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {t.request.projectDesc}
                </label>
                <textarea
                  rows={4}
                  value={form.projectDescription}
                  onChange={(e) => updateField('projectDescription', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {t.request.additionalReq}
                </label>
                <textarea
                  rows={3}
                  value={form.additionalRequirements}
                  onChange={(e) => updateField('additionalRequirements', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.requiredPages}
                  </label>
                  <input
                    type="text"
                    value={form.requiredPages}
                    onChange={(e) => updateField('requiredPages', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.deliveryDate}
                  </label>
                  <input
                    type="date"
                    value={form.preferredDeliveryDate}
                    onChange={(e) => updateField('preferredDeliveryDate', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.requiredFeatures}
                  </label>
                  <input
                    type="text"
                    value={form.requiredFeatures}
                    onChange={(e) => updateField('requiredFeatures', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.request.refWebsite}
                  </label>
                  <input
                    type="text"
                    value={form.referenceWebsites}
                    onChange={(e) => updateField('referenceWebsites', e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="block text-xs font-semibold text-[#334155]">
                  {t.request.uploadRefs}
                </label>
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/60 text-xs font-semibold text-[#0F172A] cursor-pointer hover:bg-[#E2E8F0]/60">
                  <Upload className="w-4 h-4" />
                  {uploadingRef ? t.request.uploadingFile : t.request.chooseFile}
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.pdf,.doc,.docx,.ppt,.pptx,.txt"
                    onChange={handleUploadReferenceFile}
                    className="hidden"
                  />
                </label>
                {form.referenceFiles.length > 0 && (
                  <ul className="space-y-1 text-xs text-[#0F766E]">
                    {form.referenceFiles.map((f, idx) => (
                      <li key={`${f.url}-${idx}`} className="flex items-center justify-between gap-2 bg-[#F7F9FC] px-3 py-1.5 rounded-lg">
                        <span className="inline-flex items-center gap-1.5 truncate">
                          <FileText className="w-3.5 h-3.5 shrink-0" />
                          {f.name}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'referenceFiles',
                              form.referenceFiles.filter((_, i) => i !== idx),
                            )
                          }
                          className="text-red-700 font-semibold"
                        >
                          {t.request.removeFile}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.request.step3Heading}
              </h2>

              {quoteStatus ? (
                <div
                  className={`rounded-xl p-5 border space-y-2 ${
                    quoteStatus.isFreeOrder
                      ? 'bg-[#0B1320] text-white border-[#0B1320]'
                      : 'bg-amber-50 text-amber-950 border-amber-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
                      <ShieldCheck className="w-4 h-4" />
                      #{quoteStatus.orderNumberForCustomer}
                    </span>
                    <span className="font-mono text-2xl font-bold tabular-nums">
                      {quoteStatus.isFreeOrder ? t.services.firstOrderPrice : `₹${quoteStatus.calculatedPriceInr}`}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed opacity-90">
                    {quoteStatus.isFreeOrder
                      ? t.request.freeOrderMsg
                      : quoteStatus.matchedIdentityReason || t.request.repeatOrderMsg}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl p-4 border border-[#CBD5E1]/30 bg-[#F7F9FC] text-xs">
                  {t.request.checkingEligibility}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {t.request.summaryLabel}
                </label>
                {summarizing ? (
                  <p className="text-xs text-[#334155]/65 py-3">{t.request.summarizingMsg}</p>
                ) : (
                  <textarea
                    rows={4}
                    value={form.projectSummary}
                    onChange={(e) => updateField('projectSummary', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm bg-[#F7F9FC]/40 focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                )}
              </div>

              <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4 text-xs text-[#334155]/85 space-y-1.5">
                <p className="font-semibold text-[#0F172A]">{t.request.reviewBoxTitle}</p>
                <p>
                  <strong>{t.request.applicantLabel}</strong> {form.name} ({form.email})
                </p>
                <p>
                  <strong>{t.request.linkedinLabel}</strong> {form.linkedinProfileUrl}
                </p>
                <p>
                  <strong>{t.request.phoneLabel}</strong> {form.phone || t.request.notProvided}
                </p>
                <p>
                  <strong>{t.request.categoryLabel}</strong> {form.websiteCategory}
                  {isPptService ? ` (${form.slideCount} ${t.services.slidesWord})` : ''}
                </p>
                <p>
                  <strong>{t.request.attachmentsLabel}</strong> {form.referenceFiles.length}
                </p>
              </div>
            </div>
          )}

          {/* Step Navigation */}
          <div className="pt-4 border-t border-[#DCE3EE] flex items-center justify-between gap-4">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm font-medium text-[#334155] hover:bg-[#EEF3F8]"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                {t.request.back}
              </button>
            ) : (
              <span />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59]"
              >
                {t.request.next}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting || summarizing}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-50"
              >
                {submitting
                  ? t.request.submitting
                  : quoteStatus?.isFreeOrder
                    ? t.request.confirmFree
                    : `${t.request.confirmPaid} (₹${quoteStatus?.calculatedPriceInr ?? 900})`}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
