import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Image as ImageIcon,
  Presentation,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { PptOutlineDeck } from '../types/platform';
import { useLanguage } from '../lib/i18n';

interface PptStudioSectionProps {
  onOrderPpt?: (payload: { topic: string; slideCount: number; summaryText: string }) => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const PptStudioSection: React.FC<PptStudioSectionProps> = ({ onOrderPpt }) => {
  const { t } = useLanguage();
  const [topic, setTopic] = useState('');
  const [audience, setAudience] = useState<string>(t.pptStudio.audienceDefault);
  const [slideCount, setSlideCount] = useState<number>(10);
  const [referenceNotes, setReferenceNotes] = useState('');
  const [uploadedRefs, setUploadedRefs] = useState<Array<{ name: string; url: string }>>([]);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [deck, setDeck] = useState<PptOutlineDeck | null>(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const clampedSlides = Math.min(16, Math.max(8, slideCount));

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads?kind=document', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setUploadedRefs((prev) => [...prev, { name: data.name || file.name, url: data.url }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload reference file.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleGenerate = async () => {
    if (!topic.trim()) {
      setError('Please enter a presentation topic first.');
      return;
    }
    setError('');
    setGenerating(true);
    try {
      const refSummary = [
        referenceNotes.trim(),
        uploadedRefs.length > 0 ? `Uploaded files: ${uploadedRefs.map((f) => f.name).join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const res = await fetch('/api/ai/ppt-outline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: topic.trim(),
          audience: audience.trim(),
          slideCount: clampedSlides,
          referenceMaterials: refSummary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to generate presentation deck.');
      setDeck(data.deck);
      setActiveSlide(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate PPT outline.');
    } finally {
      setGenerating(false);
    }
  };

  const downloadHtmlDeck = () => {
    if (!deck) return;
    const slidesHtml = deck.slides
      .map(
        (s) => `
      <section style="page-break-after:always;background:#F7F9FC;color:#0B1320;padding:48px;border:1px solid #CBD5E1;border-radius:16px;margin:24px auto;max-width:900px;font-family:system-ui,sans-serif;">
        <p style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#0F766E;margin:0 0 8px;">Slide ${s.slideNumber} of ${deck.slideCount}</p>
        <h2 style="font-size:28px;margin:0 0 20px;">${escapeHtml(s.heading)}</h2>
        <ul style="font-size:17px;line-height:1.7;margin:0 0 20px;padding-left:22px;">
          ${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}
        </ul>
        <p style="font-size:13px;background:#fff;padding:12px 16px;border-radius:10px;border:1px solid #EEF3F8;"><strong>Visual Suggestion:</strong> ${escapeHtml(s.visualCue)}</p>
        ${s.speakerNotes ? `<p style="font-size:12px;color:#334155;margin-top:12px;"><strong>Speaker Notes:</strong> ${escapeHtml(s.speakerNotes)}</p>` : ''}
      </section>`,
      )
      .join('\n');

    const fullHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${escapeHtml(deck.title)}</title></head><body style="background:#EEF3F8;padding:24px;margin:0;">
      <div style="max-width:900px;margin:0 auto 24px;font-family:system-ui,sans-serif;color:#0B1320;">
        <h1 style="margin:0 0 6px;">${escapeHtml(deck.title)}</h1>
        <p style="margin:0;">${escapeHtml(deck.subtitle)} · ${deck.slideCount} Slides · IDEA BRIDGE</p>
      </div>
      ${slidesHtml}
    </body></html>`;

    const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${deck.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'presentation'}-slides.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentSlide = deck?.slides[activeSlide] || null;

  return (
    <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 lg:p-10 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#DCE3EE] pb-6">
        <div className="space-y-2 max-w-2xl">
          <p className="text-xs font-semibold tracking-widest uppercase text-[#0F766E] flex items-center gap-1.5">
            <Presentation className="w-4 h-4" />
            {t.pptStudio.eyebrow}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0F172A]">
            {t.pptStudio.title}
          </h2>
          <p className="text-sm text-[#334155]/80 leading-relaxed">
            {t.pptStudio.subtitle}
          </p>
        </div>

        <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl px-4 py-3 text-xs text-[#0F172A] shrink-0">
          <span className="font-semibold block">{t.pptStudio.rangeLabel}</span>
          <span className="font-mono">{t.pptStudio.rangeValue}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              {t.pptStudio.topicLabel}
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t.pptStudio.topicPh}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              {t.pptStudio.audienceLabel}
            </label>
            <input
              type="text"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              placeholder={t.pptStudio.audiencePh}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] mb-1.5">
              <span>{t.pptStudio.slideCountLabel}</span>
              <span className="font-mono text-[#0F766E] tabular-nums">
                {clampedSlides} {t.services.slidesWord}
              </span>
            </div>
            <input
              type="range"
              min={8}
              max={16}
              value={clampedSlides}
              onChange={(e) => setSlideCount(Math.min(16, Math.max(8, Number(e.target.value) || 8)))}
              className="w-full accent-[#0F766E]"
            />
            <div className="flex items-center justify-between gap-2 mt-2">
              {[8, 10, 12, 14, 16].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSlideCount(n)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    clampedSlides === n
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-[#F7F9FC]/60 text-[#334155] border-[#CBD5E1]/30 hover:bg-[#E2E8F0]/60'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
              {t.pptStudio.notesLabel}
            </label>
            <textarea
              rows={3}
              value={referenceNotes}
              onChange={(e) => setReferenceNotes(e.target.value)}
              placeholder={t.pptStudio.notesPh}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
            />
          </div>

          <div className="space-y-2">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#CBD5E1]/40 bg-[#F7F9FC]/60 text-xs font-semibold text-[#0F172A] cursor-pointer hover:bg-[#E2E8F0]/60">
              <Upload className="w-3.5 h-3.5" />
              {uploading ? t.pptStudio.uploading : t.pptStudio.attachRef}
              <input
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            {uploadedRefs.length > 0 && (
              <ul className="space-y-1 text-xs text-[#0F766E]">
                {uploadedRefs.map((ref, idx) => (
                  <li key={`${ref.url}-${idx}`} className="flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{ref.name}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {error && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? t.pptStudio.generatingBtn : t.pptStudio.generateBtn}
            </button>
            {onOrderPpt && (
              <button
                type="button"
                onClick={() =>
                  onOrderPpt({
                    topic: topic.trim() || deck?.title || 'Custom PPT Presentation',
                    slideCount: deck?.slideCount || clampedSlides,
                    summaryText: deck
                      ? deck.slides.map((s) => `${s.slideNumber}. ${s.heading}: ${s.bullets.join('; ')}`).join('\n')
                      : referenceNotes.trim(),
                  })
                }
                className="px-4 py-2.5 rounded-lg border border-[#0F766E]/35 text-[#0F766E] text-xs font-semibold hover:bg-[#E2E8F0]/50"
              >
                {t.pptStudio.orderPptBtn} →
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-7">
          {deck && currentSlide ? (
            <div className="bg-[#F7F9FC]/70 border border-[#CBD5E1]/35 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#CBD5E1]/25">
                <div>
                  <h3 className="font-display text-lg font-semibold text-[#0F172A]">{deck.title}</h3>
                  <p className="text-xs text-[#334155]/75">
                    {deck.subtitle} · {deck.slideCount} {t.services.slidesWord}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadHtmlDeck}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1]/40 text-xs font-semibold text-[#0F766E] hover:bg-[#E2E8F0]/40"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.pptStudio.exportBtn}
                </button>
              </div>

              <div className="bg-white border border-[#CBD5E1]/30 rounded-xl p-6 min-h-[260px] flex flex-col justify-between space-y-4 shadow-xs">
                <div className="space-y-3">
                  <span className="font-mono text-xs text-[#0F766E] uppercase tracking-wider">
                    {t.pptStudio.slideWord} {currentSlide.slideNumber} {t.pptStudio.ofWord} {deck.slideCount}
                  </span>
                  <h4 className="font-display text-2xl font-semibold text-[#0F172A]">
                    {currentSlide.heading}
                  </h4>
                  <ul className="space-y-2 text-sm text-[#334155]/90">
                    {currentSlide.bullets.map((bullet, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="font-mono text-xs text-[#0F766E] mt-1">•</span>
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#DCE3EE] space-y-2 text-xs">
                  <p className="flex items-start gap-1.5 text-[#0F766E]">
                    <ImageIcon className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      <strong>{t.pptStudio.visualCue}</strong> {currentSlide.visualCue}
                    </span>
                  </p>
                  {currentSlide.speakerNotes && (
                    <p className="text-[#334155]/70">
                      <strong>{t.pptStudio.speakerNotes}</strong> {currentSlide.speakerNotes}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={activeSlide === 0}
                  onClick={() => setActiveSlide((s) => Math.max(0, s - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-xs font-semibold disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                  {t.pptStudio.prevBtn}
                </button>
                <div className="flex items-center gap-1 overflow-x-auto py-1">
                  {deck.slides.map((s, idx) => (
                    <button
                      key={s.slideNumber}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      className={`w-7 h-7 rounded-md text-xs font-mono font-semibold shrink-0 transition-colors ${
                        activeSlide === idx
                          ? 'bg-[#0F766E] text-white'
                          : 'bg-white border border-[#CBD5E1]/30 text-[#334155] hover:bg-[#E2E8F0]/50'
                      }`}
                    >
                      {s.slideNumber}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={activeSlide >= deck.slides.length - 1}
                  onClick={() => setActiveSlide((s) => Math.min(deck.slides.length - 1, s + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#CBD5E1]/40 bg-white text-xs font-semibold disabled:opacity-40"
                >
                  {t.pptStudio.nextBtn}
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-[#F7F9FC]/55 border border-dashed border-[#CBD5E1]/50 rounded-2xl p-8 text-center space-y-3 min-h-[340px] flex flex-col items-center justify-center">
              <Presentation className="w-10 h-10 text-[#0F766E]" />
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.pptStudio.emptyTitle}
              </h3>
              <p className="text-xs sm:text-sm text-[#334155]/75 max-w-md leading-relaxed">
                {t.pptStudio.emptyDesc}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
