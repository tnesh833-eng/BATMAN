import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Circle,
  ExternalLink,
  ListChecks,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Workflow,
} from 'lucide-react';
import type { FeaturedProjectItem } from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface RathimaTask {
  id: string;
  title: string;
  category: string;
  done: boolean;
}

interface RathimaResponse {
  reply: string;
  voiceOverScript: string;
  workflowSteps: string[];
  suggestedTaskAction?: {
    actionType?: string;
    taskTitle?: string;
    category?: string;
  };
}

interface RathimaProjectPageProps {
  project: FeaturedProjectItem;
  onNavigate: (path: string) => void;
}

const DEFAULT_TASKS: RathimaTask[] = [
  {
    id: 'rt-1',
    title: 'Summarize daily verified internship updates for student digest',
    category: 'Automation Workflow',
    done: false,
  },
  {
    id: 'rt-2',
    title: 'Generate voice-over walkthrough script for website launch checklist',
    category: 'Voice-Over Task',
    done: false,
  },
];

export const RathimaProjectPage: React.FC<RathimaProjectPageProps> = ({
  project,
  onNavigate,
}) => {
  const { t } = useLanguage();
  const [activeShot, setActiveShot] = useState(0);
  const [tasks, setTasks] = useState<RathimaTask[]>(() => {
    try {
      const saved = localStorage.getItem('ideabridge_rathima_tasks');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_TASKS;
  });

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [promptInput, setPromptInput] = useState('');
  const [voiceOverTopic, setVoiceOverTopic] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState(1);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [aiResult, setAiResult] = useState<RathimaResponse | null>(null);
  const [actionBanner, setActionBanner] = useState('');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    try {
      localStorage.setItem('ideabridge_rathima_tasks', JSON.stringify(tasks));
    } catch {
      // ignore storage errors
    }
  }, [tasks]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakText = (text: string) => {
    if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = speechRate;
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const toggleDictation = () => {
    setError('');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice recognition is unavailable in this browser. Type your command below instead.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setPromptInput(transcript);
        runRathima('workflow', transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const runRathima = async (mode: 'workflow' | 'voiceover', customPrompt?: string) => {
    const prompt = (customPrompt ?? (mode === 'voiceover' ? voiceOverTopic : promptInput)).trim();
    if (!prompt) return;

    setLoading(true);
    setError('');
    setActionBanner('');

    try {
      const res = await fetch('/api/ai/rathima', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, prompt, tasks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to execute automation request.');

      const result = data.result as RathimaResponse;
      setAiResult(result);

      if (mode === 'workflow' && result.suggestedTaskAction?.actionType) {
        const act = result.suggestedTaskAction.actionType.toLowerCase();
        const title = (result.suggestedTaskAction.taskTitle || '').trim();
        if (act === 'add' && title) {
          const added: RathimaTask = {
            id: `rt-${Date.now()}`,
            title,
            category: result.suggestedTaskAction.category || 'Voice-Triggered Task',
            done: false,
          };
          setTasks((prev) => [added, ...prev]);
          setActionBanner(`Voice/AI triggered task added: "${title}"`);
        } else if (act === 'complete' && title) {
          setTasks((prev) =>
            prev.map((t) =>
              t.title.toLowerCase().includes(title.toLowerCase()) || title.toLowerCase().includes(t.title.toLowerCase())
                ? { ...t, done: true }
                : t,
            ),
          );
          setActionBanner(`Voice/AI triggered task completed matching: "${title}"`);
        }
      }

      if (voiceEnabled && (result.voiceOverScript || result.reply)) {
        speakText(result.voiceOverScript || result.reply);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach RATHIMA service.');
    } finally {
      setLoading(false);
    }
  };

  const addManualTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setTasks((prev) => [
      {
        id: `rt-${Date.now()}`,
        title: newTaskTitle.trim(),
        category: 'Manual Task',
        done: false,
      },
      ...prev,
    ]);
    setNewTaskTitle('');
  };

  const screenshots = Array.isArray(project.screenshots) ? project.screenshots : [];
  const safeDemoUrl = sanitizeHttpUrl(project.demoUrl || project.websiteUrl);

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-10 lg:py-14">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Top Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/about')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {t.rathima.backLink}
          </button>

          {safeDemoUrl && (
            <a
              href={safeDemoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
            >
              {t.rathima.openLiveApp}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Project Presentation Header & Screenshots */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl border border-[#CBD5E1]/30 bg-[#F7F9FC] overflow-hidden shrink-0">
                {project.logoUrl ? (
                  <img
                    src={project.logoUrl}
                    alt={`${project.name} logo`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1.5"
                  />
                ) : (
                  <Sparkles className="w-7 h-7 text-[#0F766E] m-4" />
                )}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#0F766E]">
                  {project.category}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0F172A]">
                  {project.name}
                </h1>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#334155]/85 leading-relaxed">
              {project.fullDescription}
            </p>

            <div className="bg-[#F7F9FC] border border-[#CBD5E1]/30 rounded-xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E] mb-1">
                {t.rathima.techOverview}
              </p>
              <p className="font-mono text-xs text-[#0F172A] leading-relaxed">
                {project.technologyOverview}
              </p>
            </div>
          </div>

          <div className="lg:col-span-6 space-y-3">
            {screenshots.length > 0 && (
              <>
                <div className="rounded-xl overflow-hidden border border-[#CBD5E1]/30 aspect-[16/10] bg-[#0B1320]">
                  <img
                    src={screenshots[activeShot] || screenshots[0]}
                    alt={`${project.name} interface view`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                {screenshots.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {screenshots.map((shot, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveShot(idx)}
                        className={`w-28 aspect-video rounded-lg overflow-hidden border-2 shrink-0 ${
                          activeShot === idx ? 'border-[#0F766E]' : 'border-transparent opacity-75'
                        }`}
                      >
                        <img
                          src={shot}
                          alt={`Thumbnail ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* Interactive RATHIMA AI Automation + Voice Experience */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Voice Interaction + Voice-Over Generation */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Workflow className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                  <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                    {t.rathima.demoTitle}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (voiceEnabled) stopSpeaking();
                    setVoiceEnabled(!voiceEnabled);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                    voiceEnabled
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-[#F7F9FC] text-[#0F172A] border-[#CBD5E1]/40'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  {voiceEnabled ? t.rathima.voiceOn : t.rathima.voiceMuted}
                </button>
              </div>

              <p className="text-xs text-[#334155]/75 leading-relaxed">
                {t.rathima.demoDesc}
              </p>

              {/* Quick Voice-Triggered Presets */}
              <div className="flex flex-wrap gap-2">
                {[
                  'Add task: Automate weekly student project review reminder',
                  'Build a 4-step student hackathon onboarding workflow',
                  'Complete the internship digest task',
                ].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setPromptInput(preset);
                      runRathima('workflow', preset);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#F7F9FC] border border-[#CBD5E1]/35 text-[11px] font-medium text-[#0F172A] hover:bg-[#E2E8F0]"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={toggleDictation}
                  aria-label={listening ? 'Stop voice input' : 'Start voice command'}
                  className={`px-3.5 py-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                    listening
                      ? 'bg-red-600 text-white border-red-600'
                      : 'border-[#0F766E]/35 text-[#0F766E] hover:bg-[#EEF3F8]'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {listening ? t.rathima.listeningBtn : t.rathima.speakBtn}
                </button>
                <input
                  type="text"
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      runRathima('workflow');
                    }
                  }}
                  placeholder={t.rathima.inputPh}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runRathima('workflow')}
                  className="px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {loading ? t.rathima.runningBtn : t.rathima.runBtn}
                </button>
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
                  {error}
                </div>
              )}

              {actionBanner && (
                <div className="bg-[#EEF3F8] border border-[#0F766E]/30 text-[#0F172A] rounded-lg px-4 py-2.5 text-xs font-semibold">
                  {actionBanner}
                </div>
              )}

              {aiResult && (
                <div className="bg-[#F7F9FC]/80 border border-[#CBD5E1]/30 rounded-xl p-5 space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                      {t.rathima.outputLabel}
                    </p>
                    <p className="text-sm text-[#0F172A] leading-relaxed">{aiResult.reply}</p>
                  </div>

                  {aiResult.workflowSteps && aiResult.workflowSteps.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[#0F172A]">
                        {t.rathima.stepsLabel}
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-xs text-[#334155]/85">
                        {aiResult.workflowSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                  {aiResult.voiceOverScript && (
                    <div className="bg-white border border-[#CBD5E1]/30 rounded-lg p-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                          {t.rathima.scriptLabel}
                        </span>
                        <div className="flex items-center gap-2">
                          <select
                            value={speechRate}
                            onChange={(e) => setSpeechRate(Number(e.target.value))}
                            className="px-2 py-1 rounded border border-[#CBD5E1]/40 text-[11px] bg-white"
                            aria-label="Speech playback speed"
                          >
                            <option value={0.85}>0.85x</option>
                            <option value={1}>1.0x</option>
                            <option value={1.15}>1.15x</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => speakText(aiResult.voiceOverScript)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#0F766E] text-white text-[11px] font-semibold"
                          >
                            <Play className="w-3 h-3" aria-hidden="true" />
                            {t.rathima.playBtn}
                          </button>
                          <button
                            type="button"
                            onClick={stopSpeaking}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#CBD5E1]/40 text-[11px] font-semibold"
                          >
                            <Square className="w-3 h-3" aria-hidden="true" />
                            {t.rathima.stopBtn}
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-[#334155]/85 leading-relaxed italic">
                        &ldquo;{aiResult.voiceOverScript}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dedicated Voice-Over Generation Studio */}
            <div className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-4">
              <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                {t.rathima.studioTitle}
              </h3>
              <p className="text-xs text-[#334155]/75">
                {t.rathima.studioDesc}
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={voiceOverTopic}
                  onChange={(e) => setVoiceOverTopic(e.target.value)}
                  placeholder={t.rathima.studioPh}
                  className="flex-1 px-3 py-2.5 rounded-lg border border-[#CBD5E1]/40 text-sm"
                />
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => runRathima('voiceover')}
                  className="px-4 py-2.5 rounded-lg bg-[#EEF3F8] text-[#0F172A] text-xs font-semibold hover:bg-[#dcd0b6] shrink-0"
                >
                  {t.rathima.studioBtn}
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Automation Task Management */}
          <div className="lg:col-span-5 bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-5 h-fit">
            <div className="flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
                {t.rathima.taskTitle}
              </h2>
            </div>

            <form onSubmit={addManualTask} className="flex gap-2">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder={t.rathima.taskPh}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                {t.rathima.addBtn}
              </button>
            </form>

            <div className="divide-y divide-[#DCE3EE]">
              {tasks.map((task) => (
                <div key={task.id} className="py-3 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setTasks((prev) =>
                        prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
                      )
                    }
                    className="flex items-start gap-2.5 text-left flex-1"
                  >
                    {task.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
                    )}
                    <div>
                      <p
                        className={`text-xs font-medium leading-snug ${
                          task.done ? 'line-through text-[#334155]/50' : 'text-[#0F172A]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <span className="text-[10px] text-[#0F766E]/80 font-mono">
                        {task.category}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                    aria-label="Delete task"
                    className="p-1 text-red-700 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
