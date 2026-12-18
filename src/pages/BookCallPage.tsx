import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  PhoneCall,
  Video,
} from 'lucide-react';
import {
  CALL_BOOKING_TOPICS,
  CALL_MEETING_MODES,
  CALL_TIME_SLOTS,
} from '../types/platform';
import { useLanguage } from '../lib/i18n';

interface BookCallPageProps {
  onNavigate: (path: string) => void;
}

export const BookCallPage: React.FC<BookCallPageProps> = ({ onNavigate }) => {
  const { t } = useLanguage();
  const b = t.bookCall;

  const todayIso = useMemo(() => new Date().toISOString().split('T')[0], []);
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    whatsappNumber: '',
    callTopic: CALL_BOOKING_TOPICS[0] as string,
    meetingMode: CALL_MEETING_MODES[0] as string,
    preferredDate: todayIso,
    preferredTimeSlot: CALL_TIME_SLOTS[0] as string,
    notes: '',
  });

  const [confirmed, setConfirmed] = useState<{
    bookingCode: string;
    preferredDate: string;
    preferredTimeSlot: string;
    meetingMode: string;
    callTopic: string;
  } | null>(null);

  const modeIcons: Record<string, React.ComponentType<{ className?: string }>> = {
    'Google Meet': Video,
    'Phone Call': Phone,
    'WhatsApp Call': MessageCircle,
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');

    setSubmitting(true);
    try {
      const res = await fetch('/api/call-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          whatsappNumber: sameAsPhone
            ? form.phone.trim()
            : form.whatsappNumber.trim(),
          callTopic: form.callTopic,
          meetingMode: form.meetingMode,
          preferredDate: form.preferredDate,
          preferredTimeSlot: form.preferredTimeSlot,
          notes: form.notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to book call right now.');
      }

      setConfirmed({
        bookingCode: data.bookingCode,
        preferredDate: data.preferredDate || form.preferredDate,
        preferredTimeSlot: data.preferredTimeSlot || form.preferredTimeSlot,
        meetingMode: data.meetingMode || form.meetingMode,
        callTopic: form.callTopic,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to schedule your call.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-12 lg:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Header */}
        <header className="max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
            <span className="h-px w-8 bg-[#0F766E]" aria-hidden="true" />
            <span>{b.eyebrow}</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#0F172A]">
            {b.title}
          </h1>
          <p className="text-sm sm:text-base text-[#475569] leading-relaxed">
            {b.subtitle}
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Consultation Info */}
          <aside className="lg:col-span-5 space-y-6">
            <div className="bg-[#0B1320] text-white rounded-2xl p-6 sm:p-8 space-y-6 border border-[#1E293B]">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#121E30] border border-[#2DD4BF]/30 flex items-center justify-center text-[#2DD4BF]">
                  <PhoneCall className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#2DD4BF]">
                    IDEA BRIDGE
                  </p>
                  <h2 className="font-display text-xl font-semibold">
                    {b.highlightsTitle}
                  </h2>
                </div>
              </div>

              <ul className="space-y-3.5 text-sm text-[#CBD5E1] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{b.highlight1}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{b.highlight2}</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#2DD4BF] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{b.highlight3}</span>
                </li>
              </ul>

              <div className="pt-4 border-t border-white/15 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                  {b.modesHeading}
                </p>
                <div className="flex flex-wrap gap-2">
                  {CALL_MEETING_MODES.map((mode) => {
                    const ModeIcon = modeIcons[mode] || Video;
                    return (
                      <span
                        key={mode}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121E30] border border-[#1E293B] text-xs font-medium text-white"
                      >
                        <ModeIcon className="w-3.5 h-3.5 text-[#2DD4BF]" aria-hidden="true" />
                        <span>{mode}</span>
                      </span>
                    );
                  })}
                </div>
                <p className="inline-flex items-center gap-1.5 text-xs text-[#2DD4BF] pt-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{b.hoursLabel}</span>
                </p>
              </div>
            </div>

            <div className="bg-white border border-[#DCE3EE] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EEF3F8] text-[#0F766E] flex items-center justify-center font-bold">
                  📞
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#0F766E] uppercase tracking-wider">
                    Direct Admin Helpline
                  </p>
                  <a
                    href="tel:+916381076215"
                    className="text-base font-bold text-[#0F172A] hover:text-[#0F766E] tabular-nums transition-colors"
                  >
                    +91 6381076215
                  </a>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF3F8]">
                <a
                  href="tel:+916381076215"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold text-center hover:bg-[#115E59] transition-colors"
                >
                  Call Now
                </a>
                <a
                  href="https://wa.me/916381076215?text=Hi%20IDEA%20BRIDGE,%20I%20would%20like%20to%20book%20a%20consultation%20call."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 px-3 py-2 rounded-lg bg-[#25D366] text-white text-xs font-semibold text-center hover:bg-[#20ba5a] transition-colors"
                >
                  WhatsApp Call
                </a>
              </div>
            </div>

            <div className="bg-white border border-[#DCE3EE] rounded-2xl p-6 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                {t.nav.projectRequirement}
              </p>
              <p className="text-sm text-[#475569] leading-relaxed">
                {t.welcome.description}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/project-requirement')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline cursor-pointer"
              >
                <span>{b.submitReqBtn}</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </aside>

          {/* Right Column: Booking Form / Confirmation */}
          <div className="lg:col-span-7">
            {confirmed ? (
              <div className="bg-white border border-[#DCE3EE] rounded-2xl p-8 sm:p-10 text-center space-y-6 shadow-xs">
                <div className="w-14 h-14 rounded-2xl bg-[#EEF3F8] border border-[#DCE3EE] flex items-center justify-center mx-auto text-[#0F766E]">
                  <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                </div>
                <div className="space-y-2">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A]">
                    {b.successTitle}
                  </h2>
                  <p className="text-sm text-[#475569] max-w-md mx-auto">
                    {b.successSub}
                  </p>
                </div>

                <div className="bg-[#F7F9FC] border border-[#DCE3EE] rounded-xl p-5 max-w-md mx-auto text-left space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#64748B]">{b.refIdLabel}</span>
                    <span className="font-mono font-bold text-[#0F766E]">
                      {confirmed.bookingCode}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#64748B]">{b.dateSummaryLabel}</span>
                    <span className="font-semibold text-[#0F172A] tabular-nums">
                      {confirmed.preferredDate} · {confirmed.preferredTimeSlot}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-[#64748B]">{b.modeSummaryLabel}</span>
                    <span className="font-semibold text-[#0F172A]">
                      {confirmed.meetingMode}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmed(null);
                      setForm((prev) => ({ ...prev, notes: '' }));
                    }}
                    className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] text-xs font-semibold hover:bg-[#EEF3F8] cursor-pointer"
                  >
                    {b.bookAnotherBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('/project-requirement')}
                    className="px-5 py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                  >
                    {b.submitReqBtn}
                  </button>
                </div>
              </div>
            ) : (
              <form
                noValidate
                onSubmit={handleSubmit}
                className="bg-white border border-[#DCE3EE] rounded-2xl p-6 sm:p-8 space-y-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#EEF3F8]">
                  <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                    {b.formHeading}
                  </h2>
                  <Calendar className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-900 rounded-xl p-3.5 text-sm">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {b.fullNameLabel}
                    </label>
                    <input
                      type="text"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder={b.fullNamePh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {b.emailLabel}
                    </label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      placeholder={b.emailPh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {b.phoneLabel}
                    </label>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      placeholder={b.phonePh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <label className="block text-xs font-semibold text-[#334155]">
                        {b.whatsappLabel}
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#475569] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={sameAsPhone}
                          onChange={(e) => setSameAsPhone(e.target.checked)}
                          className="accent-[#0F766E]"
                        />
                        <span>{b.sameAsPhone}</span>
                      </label>
                    </div>
                    <input
                      type="tel"
                      disabled={sameAsPhone}
                      value={sameAsPhone ? form.phone : form.whatsappNumber}
                      onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                      placeholder={b.phonePh}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm disabled:bg-[#F7F9FC] disabled:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {b.topicLabel}
                  </label>
                  <select
                    value={form.callTopic}
                    onChange={(e) => setForm({ ...form, callTopic: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  >
                    {CALL_BOOKING_TOPICS.map((topic) => (
                      <option key={topic} value={topic}>
                        {topic}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {b.dateLabel}
                    </label>
                    <input
                      type="date"
                      min={todayIso}
                      value={form.preferredDate}
                      onChange={(e) => setForm({ ...form, preferredDate: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                      {b.modeLabel}
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {CALL_MEETING_MODES.map((mode) => {
                        const active = form.meetingMode === mode;
                        const ModeIcon = modeIcons[mode] || Video;
                        return (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setForm({ ...form, meetingMode: mode })}
                            className={`px-2 py-2.5 rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#0F766E] text-white border-[#0F766E]'
                                : 'bg-[#F7F9FC] text-[#0F172A] border-[#CBD5E1] hover:bg-[#EEF3F8]'
                            }`}
                          >
                            <ModeIcon className="w-3.5 h-3.5" />
                            <span className="truncate max-w-full">{mode.replace(' Call', '')}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-2">
                    {b.slotLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {CALL_TIME_SLOTS.map((slot) => {
                      const active = form.preferredTimeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => setForm({ ...form, preferredTimeSlot: slot })}
                          className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold text-left transition-colors tabular-nums cursor-pointer ${
                            active
                              ? 'bg-[#0B1320] text-[#2DD4BF] border-[#0B1320]'
                              : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:bg-[#EEF3F8]'
                          }`}
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                    {b.notesLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder={b.notesPh}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  <span>{submitting ? b.submittingBtn : b.submitBtn}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
