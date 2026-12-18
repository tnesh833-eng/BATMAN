import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  FileUp,
  Info,
  Loader2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { SiteConfig, WebService } from '../types/platform';
import { PptStudioSection } from '../components/PptStudioSection';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface ServicesPageProps {
  services: WebService[];
  site: SiteConfig;
  onNavigate: (path: string) => void;
  onBuildWebsite?: () => void;
}

const ServiceCardVisual: React.FC<{ slug: string; index: number }> = ({ slug, index }) => {
  const s = slug.toLowerCase();
  if (s.includes('project-development')) {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#0B1320] border border-[#1E293B]" aria-hidden="true">
        <rect x="14" y="14" width="252" height="92" rx="8" fill="#121E30" stroke="#2DD4BF" strokeOpacity="0.35" />
        <rect x="26" y="26" width="88" height="68" rx="5" fill="#0B1320" />
        <line x1="36" y1="40" x2="96" y2="40" stroke="#2DD4BF" strokeWidth="3" strokeLinecap="round" />
        <line x1="36" y1="52" x2="84" y2="52" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="36" y1="64" x2="90" y2="64" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="36" y1="76" x2="72" y2="76" stroke="#2DD4BF" strokeOpacity="0.6" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="128" y="26" width="124" height="28" rx="5" fill="#14B8A6" fillOpacity="0.14" stroke="#2DD4BF" strokeOpacity="0.4" />
        <circle cx="144" cy="40" r="6" fill="#2DD4BF" />
        <line x1="158" y1="40" x2="236" y2="40" stroke="#F7F9FC" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="128" y="64" width="58" height="30" rx="5" fill="#14B8A6" />
        <rect x="194" y="64" width="58" height="30" rx="5" fill="#0B1320" stroke="#2DD4BF" strokeOpacity="0.45" />
        <text x="157" y="83" textAnchor="middle" fill="#06121A" fontSize="9" fontWeight="700" fontFamily="monospace">BUILD</text>
        <text x="223" y="83" textAnchor="middle" fill="#2DD4BF" fontSize="9" fontWeight="700" fontFamily="monospace">DEPLOY</text>
      </svg>
    );
  }
  if (s.includes('custom-website')) {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#0B1320] border border-[#1E293B]" aria-hidden="true">
        <rect x="18" y="16" width="244" height="88" rx="8" fill="#F7F9FC" />
        <rect x="18" y="16" width="244" height="18" rx="8" fill="#0F766E" />
        <circle cx="32" cy="25" r="3" fill="#2DD4BF" />
        <circle cx="42" cy="25" r="3" fill="#94A3B8" />
        <rect x="30" y="44" width="60" height="48" rx="4" fill="#EEF3F8" />
        <rect x="98" y="44" width="150" height="20" rx="4" fill="#0B1320" fillOpacity="0.1" />
        <rect x="98" y="70" width="70" height="22" rx="4" fill="#0F766E" />
        <rect x="176" y="70" width="72" height="22" rx="4" fill="#EEF3F8" />
        <text x="133" y="84" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700" fontFamily="monospace">CUSTOM API</text>
      </svg>
    );
  }
  if (s.includes('website-development')) {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#EEF3F8] border border-[#DCE3EE]" aria-hidden="true">
        <rect x="16" y="14" width="176" height="92" rx="7" fill="#FFFFFF" stroke="#0F766E" strokeOpacity="0.3" />
        <rect x="16" y="14" width="176" height="16" rx="7" fill="#0B1320" />
        <rect x="28" y="40" width="96" height="10" rx="2" fill="#0B1320" />
        <rect x="28" y="56" width="144" height="6" rx="2" fill="#94A3B8" fillOpacity="0.6" />
        <rect x="28" y="68" width="120" height="6" rx="2" fill="#94A3B8" fillOpacity="0.4" />
        <rect x="28" y="82" width="54" height="14" rx="4" fill="#0F766E" />
        <rect x="204" y="24" width="58" height="82" rx="8" fill="#0B1320" />
        <rect x="211" y="34" width="44" height="62" rx="4" fill="#F7F9FC" />
        <rect x="217" y="42" width="32" height="16" rx="3" fill="#0F766E" />
        <line x1="217" y1="68" x2="249" y2="68" stroke="#0B1320" strokeWidth="3" strokeLinecap="round" />
        <line x1="217" y1="78" x2="242" y2="78" stroke="#94A3B8" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  if (s.includes('portfolio')) {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#EEF3F8] border border-[#DCE3EE]" aria-hidden="true">
        <rect x="22" y="16" width="236" height="88" rx="8" fill="#FFFFFF" stroke="#0B1320" strokeOpacity="0.18" />
        <rect x="34" y="28" width="84" height="10" rx="2" fill="#0B1320" />
        <rect x="34" y="44" width="118" height="5" rx="2" fill="#94A3B8" />
        <rect x="34" y="58" width="64" height="34" rx="5" fill="#0F766E" />
        <rect x="106" y="58" width="64" height="34" rx="5" fill="#EEF3F8" />
        <rect x="178" y="58" width="66" height="34" rx="5" fill="#0B1320" />
        <text x="66" y="79" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontFamily="monospace">WORK 01</text>
        <text x="138" y="79" textAnchor="middle" fill="#0B1320" fontSize="8" fontFamily="monospace">CASE 02</text>
        <text x="211" y="79" textAnchor="middle" fill="#2DD4BF" fontSize="8" fontFamily="monospace">LIVE 03</text>
      </svg>
    );
  }
  if (s.includes('ppt')) {
    return (
      <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#0F766E] border border-[#0F766E]" aria-hidden="true">
        <rect x="20" y="16" width="166" height="88" rx="7" fill="#F7F9FC" />
        <rect x="32" y="28" width="90" height="9" rx="2" fill="#0B1320" />
        <circle cx="36" cy="50" r="3" fill="#0F766E" />
        <line x1="45" y1="50" x2="112" y2="50" stroke="#0B1320" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="36" cy="64" r="3" fill="#0F766E" />
        <line x1="45" y1="64" x2="104" y2="64" stroke="#0B1320" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="36" cy="78" r="3" fill="#0F766E" />
        <line x1="45" y1="78" x2="96" y2="78" stroke="#0B1320" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="124" y="44" width="48" height="46" rx="4" fill="#EEF3F8" stroke="#0F766E" strokeOpacity="0.3" />
        <rect x="198" y="20" width="62" height="24" rx="4" fill="#2DD4BF" />
        <rect x="198" y="50" width="62" height="24" rx="4" fill="#0B1320" stroke="#2DD4BF" strokeOpacity="0.4" />
        <rect x="198" y="80" width="62" height="24" rx="4" fill="#0B1320" stroke="#2DD4BF" strokeOpacity="0.4" />
        <text x="229" y="35" textAnchor="middle" fill="#06121A" fontSize="8" fontWeight="700" fontFamily="monospace">8–16 SLIDES</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 280 120" className="w-full h-28 rounded-xl bg-[#F7F9FC] border border-[#DCE3EE]" aria-hidden="true">
      <rect x="44" y="14" width="192" height="92" rx="7" fill="#FFFFFF" stroke="#0B1320" strokeOpacity="0.2" />
      <rect x="60" y="26" width="80" height="8" rx="2" fill="#0B1320" />
      <rect x="60" y="42" width="156" height="5" rx="2" fill="#94A3B8" fillOpacity="0.65" />
      <rect x="60" y="53" width="142" height="5" rx="2" fill="#94A3B8" fillOpacity="0.5" />
      <rect x="60" y="64" width="150" height="5" rx="2" fill="#94A3B8" fillOpacity="0.5" />
      <rect x="60" y="78" width="66" height="16" rx="4" fill="#EEF3F8" />
      <text x="93" y="89" textAnchor="middle" fill="#0F766E" fontSize="7.5" fontWeight="700" fontFamily="monospace">SRS / DOC {index + 1}</text>
    </svg>
  );
};

function getLocalizedServiceCopy(
  svc: WebService,
  lang: 'en' | 'ta',
  translatedServices: Record<string, { title: string; desc: string }>,
) {
  if (lang !== 'ta') {
    return { title: svc.title, description: svc.description };
  }
  const s = svc.slug.toLowerCase();
  const key = s.includes('project-development')
    ? 'project-development'
    : s.includes('custom-website')
      ? 'custom-website'
      : s.includes('website-development')
        ? 'website-development'
        : s.includes('portfolio')
          ? 'portfolio-development'
          : s.includes('ppt')
            ? 'ppt-presentation'
            : s.includes('document')
              ? 'document-creation'
              : '';
  const hit = key ? translatedServices[key] : undefined;
  return {
    title: hit?.title || svc.title,
    description: hit?.desc || svc.description,
  };
}

export const ServicesPage: React.FC<ServicesPageProps> = ({
  services,
  site,
  onNavigate,
}) => {
  const { lang, t } = useLanguage();
  const { user, connected } = useLinkedInAuth();
  const defaultPrice = site.defaultPaidProjectPriceInr || 900;
  const [selectedQuoteService, setSelectedQuoteService] = useState(
    services[0]?.title || 'Project Development',
  );
  const [quoteStatus, setQuoteStatus] = useState<{
    orderNumberForCustomer: number;
    isFreeOrder: boolean;
    calculatedPriceInr: number;
    matchedIdentityReason?: string;
  } | null>(null);

  const [orderService, setOrderService] = useState<WebService | null>(null);
  const [sameWhatsapp, setSameWhatsapp] = useState(true);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState<{
    orderCode: string;
    createdAt: string;
    serviceCategory: string;
    calculatedPriceInr: number;
    isFreeOrder: boolean;
  } | null>(null);

  const [orderForm, setOrderForm] = useState({
    fullName: '',
    email: '',
    contactNumber: '',
    whatsappNumber: '',
    linkedinProfileUrl: '',
    projectTitle: '',
    serviceRequirements: '',
    requiredPages: '',
    requiredFeatures: '',
    pptTopic: '',
    slideCount: 10,
    documentType: 'Project Report / Documentation',
    documentFormat: 'Clean Executive / IEEE Format',
    budget: '',
    preferredDeliveryDate: '',
    referenceWebsites: '',
    additionalRequirements: '',
    referenceFiles: [] as Array<{ name: string; url: string }>,
  });

  useEffect(() => {
    if (connected && user) {
      setOrderForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || '',
        email: prev.email || user.email || '',
        linkedinProfileUrl: prev.linkedinProfileUrl || user.linkedinProfileUrl || '',
        contactNumber: prev.contactNumber || user.phone || '',
      }));
    }
  }, [connected, user]);

  useEffect(() => {
    let active = true;
    fetch('/api/services/quote-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        serviceCategory: selectedQuoteService,
        linkedinProfileUrl: user?.linkedinProfileUrl || '',
        email: user?.email || '',
        phone: user?.phone || '',
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setQuoteStatus(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedQuoteService, user?.linkedinProfileUrl, user?.email, user?.phone]);

  const openOrderModal = (svc: WebService, extraParams?: { topic?: string; slideCount?: number }) => {
    setOrderService(svc);
    setOrderError('');
    setOrderSuccess(null);
    setOrderForm((prev) => ({
      ...prev,
      pptTopic: extraParams?.topic || prev.pptTopic,
      slideCount: extraParams?.slideCount || prev.slideCount || 10,
    }));
  };

  const handleUploadAttachment = async (file: File) => {
    if (orderForm.referenceFiles.length >= 4) {
      setOrderError('You can attach up to 4 reference files.');
      return;
    }
    setUploadingFile(true);
    setOrderError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=document', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'File upload failed.');
      setOrderForm((prev) => ({
        ...prev,
        referenceFiles: [...prev.referenceFiles, { name: data.name || file.name, url: data.url }],
      }));
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderService) return;
    setSubmittingOrder(true);
    setOrderError('');

    const isDoc = orderService.title.toLowerCase().includes('document');
    const isPpt = orderService.title.toLowerCase().includes('ppt');
    const finalNotes = [
      isDoc ? `Document Type: ${orderForm.documentType} (${orderForm.documentFormat})` : '',
      orderForm.additionalRequirements.trim(),
    ]
      .filter(Boolean)
      .join(' | ');

    try {
      const res = await fetch('/api/services/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          fullName: orderForm.fullName.trim(),
          email: orderForm.email.trim(),
          contactNumber: orderForm.contactNumber.trim(),
          whatsappNumber: sameWhatsapp
            ? orderForm.contactNumber.trim()
            : orderForm.whatsappNumber.trim(),
          linkedinProfileUrl: orderForm.linkedinProfileUrl.trim(),
          serviceCategory: orderService.title,
          projectTitle: orderForm.projectTitle.trim(),
          serviceRequirements: orderForm.serviceRequirements.trim(),
          requiredPages: orderForm.requiredPages.trim(),
          requiredFeatures: orderForm.requiredFeatures.trim(),
          pptTopic: isPpt ? orderForm.pptTopic.trim() : '',
          slideCount: isPpt ? orderForm.slideCount : 0,
          budget: orderForm.budget.trim(),
          preferredDeliveryDate: orderForm.preferredDeliveryDate,
          referenceWebsites: orderForm.referenceWebsites.trim(),
          additionalRequirements: finalNotes,
          referenceFiles: orderForm.referenceFiles,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to place service order.');
      }
      setOrderSuccess(data);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Unable to submit service order.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const resetAndCloseModal = () => {
    setOrderService(null);
    setOrderSuccess(null);
    setOrderError('');
    setOrderForm((prev) => ({
      ...prev,
      projectTitle: '',
      serviceRequirements: '',
      requiredPages: '',
      requiredFeatures: '',
      pptTopic: '',
      slideCount: 10,
      budget: '',
      preferredDeliveryDate: '',
      referenceWebsites: '',
      additionalRequirements: '',
      referenceFiles: [],
    }));
  };

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
        {/* Intro Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-3 text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
              <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
              <span>{t.services.eyebrow}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#0F172A] leading-tight [text-wrap:balance]">
              {t.services.title}
            </h1>
            <p className="text-base text-[#475569] leading-relaxed max-w-2xl">
              {t.services.subtitle}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/project-requirement')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] cursor-pointer"
              >
                {t.nav.projectRequirement}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/book-a-call')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#0F766E]/40 bg-[#EEF3F8] text-[#0F766E] text-sm font-semibold hover:bg-[#DCE3EE]/70 cursor-pointer"
              >
                {t.nav.bookCall}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/request-project')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-semibold hover:bg-[#EEF3F8] cursor-pointer"
              >
                {t.nav.buildWebsite}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/portfolio')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-semibold hover:bg-[#EEF3F8] cursor-pointer"
              >
                {t.nav.portfolio}
              </button>
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-2xl overflow-hidden border border-[#DCE3EE] aspect-[4/3] shadow-sm">
              <img
                src="/src/assets/images/services_craftsmanship_1797251771553.jpg"
                alt="Editorial web layout wireframes and project craftsmanship tools"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* All 6 Digital Services */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                {t.services.catalogHeading}
              </h2>
              <p className="text-sm sm:text-base text-[#475569] mt-1.5">
                {t.services.catalogSub}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.slice(0, 6).map((svc, idx) => {
              const localSvc = getLocalizedServiceCopy(svc, lang, t.services.translatedServices);
              return (
                <article
                  key={svc.id}
                  className="bg-white border border-[#DCE3EE] rounded-2xl p-6 flex flex-col justify-between space-y-5 shadow-xs hover:border-[#0F766E]/55 transition-colors"
                >
                  <div className="space-y-4">
                    <ServiceCardVisual slug={svc.slug} index={idx} />

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#0F766E] tabular-nums font-semibold">
                          {t.services.serviceLabel} {idx + 1}
                        </span>
                        <span className="text-[11px] font-mono text-[#475569] tabular-nums">
                          {t.services.freeLabel} · ₹{svc.basePriceInr}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                        {localSvc.title}
                      </h3>
                      <p className="text-sm text-[#475569] leading-relaxed">
                        {localSvc.description}
                      </p>
                    </div>

                    {Array.isArray(svc.deliverables) && svc.deliverables.length > 0 && (
                      <ul className="space-y-1.5 pt-2 border-t border-[#EEF3F8]">
                        {svc.deliverables.map((del) => (
                          <li key={del} className="text-xs text-[#334155] flex items-start gap-2">
                            <Check className="w-3.5 h-3.5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{del}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="pt-4 border-t border-[#EEF3F8] flex items-center justify-between gap-3">
                    <div className="text-xs">
                      <span className="font-semibold text-[#0F766E] block tabular-nums">
                        {t.services.firstOrderLabel} {t.services.freeLabel}
                      </span>
                      <span className="text-[#64748B] tabular-nums">
                        {t.services.repeatLabel} ₹{svc.basePriceInr}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openOrderModal(svc)}
                      className="px-4 py-2.5 rounded-xl bg-[#0B1320] text-white text-xs font-semibold hover:bg-[#0F766E] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      {t.services.orderNow}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Pricing Policy */}
        <section className="bg-white border border-[#DCE3EE] rounded-2xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                {t.services.policyHeading}
              </h2>
              <p className="text-sm sm:text-base text-[#475569]">
                {t.services.policySub}
              </p>
            </div>
            <div className="bg-[#F7F9FC] border border-[#DCE3EE] rounded-xl px-4 py-3 text-xs space-y-1">
              <p className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
                {connected ? `${t.services.liveEligibility} (${user?.fullName})` : t.services.checkEligibility}
              </p>
              <div className="flex items-center gap-2">
                <select
                  value={selectedQuoteService}
                  onChange={(e) => setSelectedQuoteService(e.target.value)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-2 py-1 text-xs"
                >
                  {services.map((s) => {
                    const localS = getLocalizedServiceCopy(s, lang, t.services.translatedServices);
                    return (
                      <option key={s.id} value={s.title}>
                        {localS.title}
                      </option>
                    );
                  })}
                </select>
                {quoteStatus && (
                  <span className="font-mono font-bold text-[#0F766E] tabular-nums">
                    {quoteStatus.isFreeOrder ? t.services.firstOrderPrice : `₹${quoteStatus.calculatedPriceInr}`}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#EEF3F8] border border-[#DCE3EE] rounded-xl p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                  {t.services.firstOrderCardTitle}
                </h3>
                <span className="font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                  {t.services.firstOrderPrice}
                </span>
              </div>
              <p className="text-sm text-[#334155] leading-relaxed">
                {t.services.firstOrderDesc}
              </p>
              <ul className="space-y-2 text-sm text-[#0F172A]">
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  {t.services.firstOrderPoint1}
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                  {t.services.firstOrderPoint2}
                </li>
              </ul>
            </div>

            <div className="bg-[#0B1320] text-white rounded-xl p-6 space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold">
                  {t.services.repeatOrderCardTitle}
                </h3>
                <span className="font-mono text-2xl font-bold text-[#2DD4BF] tabular-nums">
                  {t.services.repeatOrderRange}
                </span>
              </div>
              <p className="text-sm text-[#CBD5E1] leading-relaxed">
                {t.services.repeatOrderDescPrefix}
                {defaultPrice}
                {t.services.repeatOrderDescSuffix}
              </p>
              <div className="grid grid-cols-3 gap-3 pt-1">
                {services.slice(0, 3).map((svc) => {
                  const localS = getLocalizedServiceCopy(svc, lang, t.services.translatedServices);
                  return (
                    <div
                      key={svc.id}
                      className="bg-[#121E30] border border-[#1E293B] rounded-lg p-3 text-center"
                    >
                      <p className="text-[11px] text-[#94A3B8] truncate">{localS.title}</p>
                      <p className="font-mono text-base font-semibold text-white tabular-nums mt-0.5">
                        ₹{svc.basePriceInr}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-[#EEF3F8] border border-[#DCE3EE] rounded-xl p-5 flex items-start gap-3">
            <Info className="w-5 h-5 text-[#0F766E] shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-sm text-[#334155] leading-relaxed">
              <strong>{t.services.thirdPartyTitle}</strong> {t.services.thirdPartyNote}
            </p>
          </div>
        </section>

        {/* Interactive 8-16 Slide PPT Studio */}
        <PptStudioSection
          onOrderPpt={({ topic, slideCount }) => {
            const pptSvc =
              services.find((s) => s.title.toLowerCase().includes('ppt')) ||
              services[3] ||
              services[0];
            if (pptSvc) {
              openOrderModal(pptSvc, { topic, slideCount });
            }
          }}
        />
      </div>

      {/* Service Order Modal */}
      {orderService && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-order-modal-title"
          className="fixed inset-0 z-50 bg-[#0B1320]/70 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-[#F7F9FC] border border-[#DCE3EE] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="bg-[#0B1320] text-white px-6 py-5 flex items-start justify-between gap-4 sticky top-0 z-10">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-[#2DD4BF]">
                  {t.services.modalEyebrow}
                </p>
                <h3 id="service-order-modal-title" className="font-display text-2xl font-semibold mt-0.5">
                  {getLocalizedServiceCopy(orderService, lang, t.services.translatedServices).title}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetAndCloseModal}
                aria-label={t.services.closeModalLabel}
                className="p-2 rounded-lg text-[#CBD5E1] hover:bg-[#1E293B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {orderSuccess ? (
              <div className="p-6 sm:p-8 space-y-6 bg-white">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-[#EEF3F8] text-[#0F766E] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="font-display text-2xl font-semibold text-[#0F172A]">
                      {t.services.orderConfirmedTitle}
                    </h4>
                    <p className="text-sm text-[#334155]/80">
                      {t.services.orderConfirmedSub} <strong>{orderSuccess.serviceCategory}</strong>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#334155]/65">
                      {t.services.orderIdLabel}
                    </p>
                    <p className="font-mono font-bold text-[#0F172A] text-sm mt-0.5">
                      {orderSuccess.orderCode}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#334155]/65">
                      {t.services.orderTierLabel}
                    </p>
                    <p className="font-mono font-bold text-[#0F766E] text-sm mt-0.5">
                      {orderSuccess.isFreeOrder ? t.services.firstOrderPrice : `₹${orderSuccess.calculatedPriceInr}`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-[#334155]/65">
                      {t.services.recordedLabel}
                    </p>
                    <p className="text-xs font-medium text-[#0F172A] mt-1">
                      {new Date(orderSuccess.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={resetAndCloseModal}
                    className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
                  >
                    {t.services.doneBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      resetAndCloseModal();
                      onNavigate('/project-requirement');
                    }}
                    className="px-5 py-2.5 rounded-lg border border-[#0F766E]/35 text-[#0F766E] text-xs font-semibold hover:bg-[#EEF3F8]"
                  >
                    {t.services.multiServiceBtn}
                  </button>
                </div>
              </div>
            ) : (
              <form noValidate onSubmit={handleSubmitOrder} className="p-6 sm:p-7 space-y-5 bg-white">
                {orderError && (
                  <div className="rounded-xl bg-red-50 border border-red-200 text-red-900 p-3.5 text-xs font-medium">
                    {orderError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.yourName}
                    </label>
                    <input
                      type="text"
                      value={orderForm.fullName}
                      onChange={(e) => setOrderForm({ ...orderForm, fullName: e.target.value })}
                      placeholder={t.services.yourNamePh}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.yourEmail}
                    </label>
                    <input
                      type="email"
                      value={orderForm.email}
                      onChange={(e) => setOrderForm({ ...orderForm, email: e.target.value })}
                      placeholder={t.services.yourEmailPh}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.yourPhone}
                    </label>
                    <input
                      type="tel"
                      value={orderForm.contactNumber}
                      onChange={(e) => setOrderForm({ ...orderForm, contactNumber: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-[#0F172A]">
                        {t.services.whatsappLabel}
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#0F766E] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameWhatsapp}
                          onChange={(e) => setSameWhatsapp(e.target.checked)}
                        />
                        {t.services.sameAsContact}
                      </label>
                    </div>
                    <input
                      type="tel"
                      disabled={sameWhatsapp}
                      value={sameWhatsapp ? orderForm.contactNumber : orderForm.whatsappNumber}
                      onChange={(e) => setOrderForm({ ...orderForm, whatsappNumber: e.target.value })}
                      placeholder="+91 98765 43210"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm disabled:bg-[#F7F9FC]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.projectTitleLabel}
                    </label>
                    <input
                      type="text"
                      value={orderForm.projectTitle}
                      onChange={(e) => setOrderForm({ ...orderForm, projectTitle: e.target.value })}
                      placeholder={orderService.title}
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.linkedinUrlLabel}
                    </label>
                    <input
                      type="url"
                      value={orderForm.linkedinProfileUrl}
                      onChange={(e) => setOrderForm({ ...orderForm, linkedinProfileUrl: e.target.value })}
                      placeholder="https://www.linkedin.com/in/..."
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                    />
                  </div>
                </div>

                {orderService.title.toLowerCase().includes('ppt') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {t.services.pptTopicLabel}
                      </label>
                      <input
                        type="text"
                        value={orderForm.pptTopic}
                        onChange={(e) => setOrderForm({ ...orderForm, pptTopic: e.target.value })}
                        placeholder="e.g. Smart Campus Energy System"
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {t.services.slideCountLabel}
                      </label>
                      <select
                        value={orderForm.slideCount}
                        onChange={(e) => setOrderForm({ ...orderForm, slideCount: Number(e.target.value) })}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                      >
                        {[8, 9, 10, 11, 12, 13, 14, 15, 16].map((n) => (
                          <option key={n} value={n}>
                            {n} {t.services.slidesWord}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {orderService.title.toLowerCase().includes('document') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {t.services.docTypeLabel}
                      </label>
                      <select
                        value={orderForm.documentType}
                        onChange={(e) => setOrderForm({ ...orderForm, documentType: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                      >
                        <option>Project Report / Documentation</option>
                        <option>Software Requirements Specification (SRS)</option>
                        <option>Technical Case Study</option>
                        <option>Resume / Portfolio Bio</option>
                        <option>Business Proposal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {t.services.docFormatLabel}
                      </label>
                      <select
                        value={orderForm.documentFormat}
                        onChange={(e) => setOrderForm({ ...orderForm, documentFormat: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                      >
                        <option>Clean Executive / IEEE Format</option>
                        <option>Academic Standard (APA / University)</option>
                        <option>Editorial Modern PDF</option>
                      </select>
                    </div>
                  </div>
                )}

                {(orderService.title.toLowerCase().includes('website') ||
                  orderService.title.toLowerCase().includes('portfolio')) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {t.services.pagesNeededLabel}
                      </label>
                      <input
                        type="text"
                        value={orderForm.requiredPages}
                        onChange={(e) => setOrderForm({ ...orderForm, requiredPages: e.target.value })}
                        placeholder="Home, About, Projects, Contact..."
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        {t.services.refUrlLabel}
                      </label>
                      <input
                        type="url"
                        value={orderForm.referenceWebsites}
                        onChange={(e) => setOrderForm({ ...orderForm, referenceWebsites: e.target.value })}
                        placeholder="https://example.com"
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 bg-white text-sm"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {t.services.projectDetails}
                  </label>
                  <textarea
                    rows={4}
                    value={orderForm.serviceRequirements}
                    onChange={(e) => setOrderForm({ ...orderForm, serviceRequirements: e.target.value })}
                    placeholder={t.services.projectDetailsPh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.budgetLabel}
                    </label>
                    <input
                      type="text"
                      value={orderForm.budget}
                      onChange={(e) => setOrderForm({ ...orderForm, budget: e.target.value })}
                      placeholder="₹0 / ₹900 – ₹1,500"
                      className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      {t.services.deliveryDateLabel}
                    </label>
                    <div className="relative">
                      <Calendar className="w-4 h-4 text-[#334155]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        value={orderForm.preferredDeliveryDate}
                        onChange={(e) =>
                          setOrderForm({ ...orderForm, preferredDeliveryDate: e.target.value })
                        }
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                    {t.services.notesLabel}
                  </label>
                  <input
                    type="text"
                    value={orderForm.additionalRequirements}
                    onChange={(e) =>
                      setOrderForm({ ...orderForm, additionalRequirements: e.target.value })
                    }
                    placeholder={t.services.notesPh}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[#0F172A]">
                      {t.services.refFilesLabel}
                    </label>
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF3F8] text-[#0F172A] text-xs font-semibold cursor-pointer hover:bg-[#dcd0b6]">
                      <FileUp className="w-3.5 h-3.5" />
                      {uploadingFile ? t.services.uploading : t.services.attachFile}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp"
                        className="sr-only"
                        disabled={uploadingFile}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadAttachment(file);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                  </div>
                  {orderForm.referenceFiles.length > 0 && (
                    <ul className="space-y-1.5">
                      {orderForm.referenceFiles.map((f, idx) => (
                        <li
                          key={f.url + idx}
                          className="flex items-center justify-between gap-2 text-xs bg-[#F7F9FC] px-3 py-2 rounded-lg border border-[#CBD5E1]/30"
                        >
                          <span className="truncate font-medium text-[#0F172A]">{f.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setOrderForm((prev) => ({
                                ...prev,
                                referenceFiles: prev.referenceFiles.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-red-700 hover:underline shrink-0"
                            aria-label="Remove attachment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-end gap-3 border-t border-[#DCE3EE]">
                  <button
                    type="button"
                    onClick={resetAndCloseModal}
                    className="px-4 py-2.5 rounded-lg border border-[#CBD5E1]/45 text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                  >
                    {t.services.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingOrder || uploadingFile}
                    className="px-6 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    {submittingOrder ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {t.services.submittingOrder}
                      </>
                    ) : (
                      <>
                        {t.services.submitOrder}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
