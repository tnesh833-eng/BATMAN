import React, { useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Globe,
  Linkedin,
  Mail,
  MapPin,
  PhoneCall,
  Send,
  Youtube,
} from 'lucide-react';
import type { FounderProfile, SiteConfig } from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface ContactPageProps {
  founder: FounderProfile;
  site?: SiteConfig;
  onNavigate: (path: string) => void;
}

export const ContactPage: React.FC<ContactPageProps> = ({ founder, site, onNavigate }) => {
  const { t } = useLanguage();
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [deliveryStatus, setDeliveryStatus] = useState('');

  const officialEmail =
    site?.officialContactEmail ||
    site?.adminNotificationEmail ||
    founder.publicEmail ||
    'db7059858@gmail.com';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send message.');
      setDeliveryStatus(String(data.emailDeliveryStatus || ''));
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-3 text-xs font-semibold tracking-widest uppercase text-[#0F766E]">
            <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
            <span>{t.contact.eyebrow}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#0F172A]">
            {t.contact.title}
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {t.contact.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Direct Contact & Enquiry Info */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#DCE3EE] rounded-2xl p-6 space-y-4 shadow-xs">
              <div className="flex items-center gap-4">
                <div className="w-16 h-20 rounded-xl overflow-hidden border border-[#DCE3EE] bg-[#0B1320] shrink-0">
                  <img
                    src={
                      founder.photoUrl ||
                      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_6.49.42_PM_c38f62ac.jpeg'
                    }
                    alt={`${founder.fullName} — Founder of IDEA BRIDGE`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                    {t.contact.channelsEyebrow}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-[#0F172A] mt-1">
                    {founder.fullName}
                  </h2>
                  <p className="text-xs text-[#475569]">{founder.designation} · IDEA BRIDGE</p>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-[#EEF3F8] text-sm text-[#0F172A]">
                <a
                  href={`mailto:${officialEmail}`}
                  className="flex items-center gap-2.5 font-medium text-[#0F766E] hover:underline"
                >
                  <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{officialEmail}</span>
                </a>

                {founder.publicLocation && (
                  <p className="flex items-center gap-2.5 text-xs text-[#475569]">
                    <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                    <span>{founder.publicLocation}</span>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#EEF3F8] space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">
                  {t.contact.socialHeading}
                </p>
                <div className="flex flex-wrap gap-2">
                  {sanitizeHttpUrl(founder.linkedinUrl) ? (
                    <a
                      href={sanitizeHttpUrl(founder.linkedinUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0A66C2] text-white text-xs font-semibold hover:bg-[#004182]"
                    >
                      <Linkedin className="w-3.5 h-3.5" aria-hidden="true" />
                      LinkedIn
                    </a>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF3F8] text-xs font-medium text-[#0F172A]">
                      <Linkedin className="w-3.5 h-3.5 text-[#0A66C2]" aria-hidden="true" />
                      {t.contact.linkedInConnected}
                    </span>
                  )}
                  {sanitizeHttpUrl(founder.githubUrl) && (
                    <a
                      href={sanitizeHttpUrl(founder.githubUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                    >
                      GitHub
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                  {sanitizeHttpUrl(founder.youtubeUrl) && (
                    <a
                      href={sanitizeHttpUrl(founder.youtubeUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                    >
                      <Youtube className="w-3.5 h-3.5" aria-hidden="true" />
                      YouTube
                    </a>
                  )}
                  {sanitizeHttpUrl(founder.websiteUrl) && (
                    <a
                      href={sanitizeHttpUrl(founder.websiteUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8]"
                    >
                      <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                      Website
                    </a>
                  )}
                </div>
              </div>

              {/* Founder Personal Profile & Flagship Projects */}
              <div className="pt-3 border-t border-[#EEF3F8] space-y-2">
                <p className="text-xs font-semibold text-[#0F172A]">
                  {t.nav.founder} & {t.founder.projectsTitle}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('/founder')}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F7F9FC] text-xs font-semibold text-[#0F766E] hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    {t.nav.founder}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/projects/rathima')}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F7F9FC] text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    RATHIMA
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/projects/rankholder')}
                    className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F7F9FC] text-xs font-semibold text-[#0F172A] hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    RANKHOLDER
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-[#0B1320] text-white rounded-2xl p-6 space-y-3 border border-[#1E293B]">
              <div className="flex items-center gap-2 text-[#2DD4BF]">
                <Briefcase className="w-4 h-4" aria-hidden="true" />
                <h2 className="font-display text-lg font-semibold">
                  {t.contact.businessHeading}
                </h2>
              </div>
              <ul className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed">
                <li>• {t.contact.businessLine1}</li>
                <li>• {t.contact.businessLine2}</li>
                <li>• {t.contact.businessLine3}</li>
              </ul>
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/book-a-call')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14B8A6] text-[#06121A] text-xs font-bold hover:bg-[#2DD4BF] cursor-pointer"
                >
                  <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.nav.bookCall}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/project-requirement')}
                  className="px-4 py-2 rounded-xl border border-white/25 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  {t.contact.openReqForm}
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/services')}
                  className="px-4 py-2 rounded-xl border border-white/25 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
                >
                  {t.contact.viewPricing}
                </button>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            {sent ? (
              <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-8 text-center space-y-4">
                <CheckCircle2 className="w-10 h-10 text-[#0F766E] mx-auto" aria-hidden="true" />
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  {t.contact.successTitle}
                </h2>
                <p className="text-sm text-[#334155]/80">
                  {t.contact.successMsg}
                </p>
                <p className="text-xs font-medium text-[#0F766E] bg-[#EEF3F8] border border-[#0F766E]/25 rounded-lg px-3 py-2 inline-block">
                  {deliveryStatus === 'Sent'
                    ? `Notification email sent automatically to ${officialEmail}.`
                    : `Founder notification (${officialEmail}) recorded in inbox.`}
                </p>
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setSent(false);
                      setDeliveryStatus('');
                      setForm({ name: '', email: '', subject: '', message: '' });
                    }}
                    className="px-5 py-2 rounded-lg border border-[#0F766E]/35 text-xs font-semibold text-[#0F766E]"
                  >
                    {t.contact.sendAnother}
                  </button>
                </div>
              </div>
            ) : (
              <form
                noValidate
                onSubmit={handleSubmit}
                className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-5"
              >
                <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                  {t.contact.formHeading}
                </h2>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3.5 text-sm">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {t.contact.nameLabel}
                    </label>
                    <input
                      type="text"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {t.contact.emailInputLabel}
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.contact.subjectLabel}
                  </label>
                  <input
                    type="text"
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {t.contact.messageLabel}
                  </label>
                  <textarea
                    rows={5}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-50"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  {submitting ? t.contact.sendingBtn : t.contact.sendBtn}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
