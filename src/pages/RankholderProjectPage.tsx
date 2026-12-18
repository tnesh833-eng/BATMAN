import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Briefcase,
  CheckCircle2,
  Clock,
  Code2,
  ExternalLink,
  ListChecks,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  APTITUDE_TOPICS,
  type AptitudeQuestion,
  type FeaturedProjectsConfig,
} from '../types/platform';
import { sanitizeHttpUrl } from '../lib/validation';
import { useLanguage } from '../lib/i18n';

interface RankholderProjectPageProps {
  config: FeaturedProjectsConfig;
  onNavigate: (path: string) => void;
}

type ModuleId = 'aptitude' | 'technical' | 'interview' | 'agent';

interface QuizQuestion {
  topic: string;
  difficulty: string;
  questionText: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

interface PracticeEvaluation {
  score: number;
  verdict: string;
  explanation: string;
  corrections: string[];
  idealKeyPoints: string[];
  improvementSuggestions: string[];
}

interface SessionProgressEntry {
  id: string;
  company: string;
  jobRole: string;
  module: string;
  score: number;
  date: string;
}

export const RankholderProjectPage: React.FC<RankholderProjectPageProps> = ({
  config,
  onNavigate,
}) => {
  const { t } = useLanguage();
  const project = config.rankholder;
  const companies = (config.rankholderCompanies || ['Google', 'Microsoft', 'Zoho', 'Tata', 'Infosys']).slice(0, 5);

  const [activeShot, setActiveShot] = useState(0);
  const [selectedCompany, setSelectedCompany] = useState(companies[0] || 'Google');
  const [jobRole, setJobRole] = useState('Software Engineer');
  const [difficulty, setDifficulty] = useState('Intermediate');
  const [activeModule, setActiveModule] = useState<ModuleId>('aptitude');

  // Module A: Aptitude Round State
  const [aptitudeSource, setAptitudeSource] = useState<'curated' | 'ai'>('ai');
  const [aptitudeTopic, setAptitudeTopic] = useState<string>('Quantitative Aptitude');
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [aptitudeLoading, setAptitudeLoading] = useState(false);
  const [aptitudeError, setAptitudeError] = useState('');

  // Modules B, C, D: Technical, Interview, AI Prep Agent State
  const [subTrack, setSubTrack] = useState('Data Structures & Algorithms');
  const [currentPrompt, setCurrentPrompt] = useState<{
    roundLabel?: string;
    focusArea?: string;
    question: string;
    hint?: string;
  } | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<PracticeEvaluation | null>(null);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceError, setPracticeError] = useState('');
  const [qaHistory, setQaHistory] = useState<Array<{ question: string; score: number }>>([]);
  const [voiceEnabled, setVoiceEnabled] = useState(
    config.rankholderAiQuestionSettings?.enableVoiceInteraction ?? true,
  );
  const [listening, setListening] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  // Step 7: Persistent Progress Tracking
  const [progressLog, setProgressLog] = useState<SessionProgressEntry[]>(() => {
    try {
      const saved = localStorage.getItem('ideabridge_rankholder_progress');
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem('ideabridge_rankholder_progress', JSON.stringify(progressLog));
    } catch {
      // ignore
    }
  }, [progressLog]);

  useEffect(() => {
    if (!quizStarted || quizSubmitted) return;
    if (secondsLeft <= 0) {
      setQuizSubmitted(true);
      return;
    }
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [quizStarted, quizSubmitted, secondsLeft]);

  useEffect(() => {
    if (activeModule === 'technical') {
      setSubTrack('Programming Fundamentals & DSA');
    } else if (activeModule === 'interview') {
      setSubTrack('HR & Behavioral Interview');
    } else if (activeModule === 'agent') {
      setSubTrack('Comprehensive Role Coaching');
    }
    setCurrentPrompt(null);
    setEvaluation(null);
    setUserAnswer('');
    setPracticeError('');
  }, [activeModule]);

  const speakText = (text: string) => {
    if (!voiceEnabled || !text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };

  const toggleVoiceInput = () => {
    setPracticeError('');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setPracticeError('Browser voice dictation is unavailable here. Type your answer below.');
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
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setUserAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const recordProgress = (moduleLabel: string, score: number) => {
    const entry: SessionProgressEntry = {
      id: `rh-${Date.now()}`,
      company: selectedCompany,
      jobRole,
      module: moduleLabel,
      score,
      date: new Date().toLocaleDateString(),
    };
    setProgressLog((prev) => [entry, ...prev].slice(0, 12));
  };

  const startAptitudeQuiz = async () => {
    setAptitudeLoading(true);
    setAptitudeError('');
    setQuizSubmitted(false);
    setQuizAnswers({});
    try {
      if (aptitudeSource === 'curated') {
        const res = await fetch(
          `/api/rankholder/aptitude?company=${encodeURIComponent(selectedCompany)}&topic=${encodeURIComponent(aptitudeTopic)}`,
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load curated questions.');
        const items: AptitudeQuestion[] = data.items || [];
        if (items.length === 0) {
          throw new Error(
            'No admin-curated questions match this exact topic yet. Try "AI Timed Practice Test" or switch topic.',
          );
        }
        setQuizQuestions(
          items.map((q) => ({
            topic: q.topic,
            difficulty: q.difficulty,
            questionText: q.questionText,
            options: q.options,
            correctOptionIndex: q.correctOptionIndex,
            explanation: q.explanation,
          })),
        );
        setSecondsLeft(items.length * 60);
      } else {
        const res = await fetch('/api/ai/rankholder/aptitude', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            company: selectedCompany,
            jobRole,
            topic: aptitudeTopic,
            difficulty,
            count: config.rankholderAiQuestionSettings?.defaultQuestionCount || 4,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to generate AI aptitude quiz.');
        const qs: QuizQuestion[] = data.questions || [];
        if (qs.length === 0) throw new Error('No aptitude questions returned.');
        setQuizQuestions(qs);
        setSecondsLeft(qs.length * 75);
      }
      setQuizStarted(true);
    } catch (err) {
      setAptitudeError(err instanceof Error ? err.message : 'Unable to start aptitude round.');
    } finally {
      setAptitudeLoading(false);
    }
  };

  const submitAptitudeQuiz = () => {
    setQuizSubmitted(true);
    const correctCount = quizQuestions.filter(
      (q, idx) => quizAnswers[idx] === q.correctOptionIndex,
    ).length;
    const pct = quizQuestions.length > 0 ? Math.round((correctCount / quizQuestions.length) * 100) : 0;
    recordProgress(`Aptitude (${aptitudeTopic})`, pct);
  };

  const moduleLabelMap: Record<ModuleId, string> = {
    aptitude: t.rankholder.modules[0].title,
    technical: t.rankholder.modules[1].title,
    interview: t.rankholder.modules[2].title,
    agent: t.rankholder.modules[3].title,
  };

  const generatePracticeQuestion = async () => {
    if (!jobRole.trim()) {
      setPracticeError('Please enter your target job role first (Step 2).');
      return;
    }
    setPracticeLoading(true);
    setPracticeError('');
    setEvaluation(null);
    setUserAnswer('');
    try {
      const res = await fetch('/api/ai/rankholder/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          company: selectedCompany,
          jobRole,
          module: moduleLabelMap[activeModule],
          subTrack,
          difficulty,
          history: qaHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to generate practice question.');
      setCurrentPrompt(data.prompt);
      if (data.prompt?.question) {
        speakText(data.prompt.question);
      }
    } catch (err) {
      setPracticeError(err instanceof Error ? err.message : 'Unable to generate question.');
    } finally {
      setPracticeLoading(false);
    }
  };

  const evaluatePracticeAnswer = async () => {
    if (!currentPrompt?.question || !userAnswer.trim()) {
      setPracticeError('Please enter or dictate your answer before requesting evaluation.');
      return;
    }
    setPracticeLoading(true);
    setPracticeError('');
    try {
      const res = await fetch('/api/ai/rankholder/practice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'evaluate',
          company: selectedCompany,
          jobRole,
          module: moduleLabelMap[activeModule],
          subTrack,
          difficulty,
          question: currentPrompt.question,
          userAnswer,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to evaluate answer.');
      const ev = data.evaluation as PracticeEvaluation;
      setEvaluation(ev);
      setQaHistory((prev) => [...prev, { question: currentPrompt.question, score: ev.score }]);
      recordProgress(moduleLabelMap[activeModule], ev.score);
      if (ev.explanation) {
        speakText(`Score ${ev.score} out of 100. ${ev.explanation}`);
      }
    } catch (err) {
      setPracticeError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setPracticeLoading(false);
    }
  };

  const screenshots = Array.isArray(project.screenshots) ? project.screenshots : [];
  const safeDemoUrl = sanitizeHttpUrl(project.demoUrl || project.websiteUrl);
  const quizCorrectCount = quizQuestions.filter(
    (q, idx) => quizAnswers[idx] === q.correctOptionIndex,
  ).length;
  const currentStepNumber =
    evaluation || quizSubmitted
      ? 6
      : currentPrompt || quizStarted
        ? 5
        : jobRole.trim()
          ? 3
          : 1;

  return (
    <div className="bg-[#F7F9FC] min-h-screen py-10 lg:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Top Nav */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/about')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {t.rankholder.backLink}
          </button>

          {safeDemoUrl && (
            <a
              href={safeDemoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59]"
            >
              {t.rankholder.openLiveApp}
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Project Showcase Overview & Screenshots */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 space-y-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl border border-[#CBD5E1]/30 bg-[#F7F9FC] overflow-hidden shrink-0">
                {project.logoUrl ? (
                  <img
                    src={project.logoUrl}
                    alt={`${project.name} logo`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <Briefcase className="w-7 h-7 text-[#0F766E] m-4" />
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
                {t.rankholder.techOverview}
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
                    alt={`${project.name} screenshot`}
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

        {/* Mandatory Independent Preparation Disclaimer */}
        <section className="bg-[#0B1320] text-white border border-[#0F766E] rounded-2xl p-5 flex items-start gap-3.5 text-xs leading-relaxed">
          <ShieldAlert className="w-5 h-5 text-[#2DD4BF] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="font-semibold text-[#2DD4BF] mb-1">
              {t.rankholder.disclaimerTitle}
            </p>
            <p className="text-white/90">
              {t.rankholder.disclaimerBody}
            </p>
          </div>
        </section>

        {/* 7-Step Company Preparation Workflow Bar + Steps 1 & 2 Controls */}
        <section className="bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <h2 className="font-display text-2xl font-semibold text-[#0F172A]">
              {t.rankholder.workflowTitle}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-1">
              {t.rankholder.stepLabels.map((stepLabel, idx) => {
                const active = idx + 1 <= currentStepNumber;
                return (
                  <div
                    key={stepLabel}
                    className={`px-2.5 py-2 rounded-lg text-[11px] font-semibold border ${
                      active
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[#F7F9FC]/70 text-[#334155]/75 border-[#CBD5E1]/25'
                    }`}
                  >
                    {stepLabel}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
            {/* Step 1: 5 Companies Selector */}
            <div className="lg:col-span-6 space-y-2">
              <label className="block text-xs font-semibold text-[#0F172A]">
                {t.rankholder.selectCompanyLabel}
              </label>
              <div className="flex flex-wrap gap-2">
                {companies.map((company) => (
                  <button
                    key={company}
                    type="button"
                    onClick={() => setSelectedCompany(company)}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                      selectedCompany === company
                        ? 'bg-[#0F766E] text-white border-[#0F766E]'
                        : 'bg-[#F7F9FC] text-[#0F172A] border-[#CBD5E1]/35 hover:bg-[#E2E8F0]'
                    }`}
                  >
                    {company}
                  </button>
                ))}
              </div>
            </div>

            {/* Step 2: Job Role & Difficulty */}
            <div className="lg:col-span-4">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                {t.rankholder.jobRoleLabel}
              </label>
              <input
                type="text"
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder={t.rankholder.jobRolePh}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm"
              />
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                {t.rankholder.difficultyLabel}
              </label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-sm bg-white"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>
        </section>

        {/* 4 Learning Modules Tabs */}
        <section className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { id: 'aptitude' as ModuleId, icon: ListChecks, copy: t.rankholder.modules[0] },
              { id: 'technical' as ModuleId, icon: Code2, copy: t.rankholder.modules[1] },
              { id: 'interview' as ModuleId, icon: MessageSquare, copy: t.rankholder.modules[2] },
              { id: 'agent' as ModuleId, icon: Bot, copy: t.rankholder.modules[3] },
            ].map((mod) => {
              const Icon = mod.icon;
              const active = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  className={`p-4 rounded-xl border text-left transition-colors ${
                    active
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white text-[#0F172A] border-[#CBD5E1]/30 hover:bg-[#E2E8F0]/40'
                  }`}
                >
                  <Icon
                    className={`w-5 h-5 mb-2 ${active ? 'text-[#2DD4BF]' : 'text-[#0F766E]'}`}
                    aria-hidden="true"
                  />
                  <p className="font-display text-base font-semibold">{mod.copy.title}</p>
                  <p
                    className={`text-[11px] mt-0.5 ${
                      active ? 'text-[#2DD4BF]/85' : 'text-[#334155]/70'
                    }`}
                  >
                    {mod.copy.desc}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Active Module Workspace */}
            <div className="lg:col-span-8 bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 sm:p-8 space-y-6">
              {activeModule === 'aptitude' ? (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                        {t.rankholder.aptitudeTitle} — {selectedCompany}
                      </h3>
                      <p className="text-xs text-[#334155]/75 mt-1">
                        {t.rankholder.aptitudeSub}
                      </p>
                    </div>
                    {quizStarted && !quizSubmitted && (
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B1320] text-[#2DD4BF] font-mono text-xs font-semibold tabular-nums shrink-0">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {Math.floor(secondsLeft / 60)}:
                        {String(secondsLeft % 60).padStart(2, '0')}
                      </div>
                    )}
                  </div>

                  {/* Quiz Configuration */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F7F9FC]/80 border border-[#CBD5E1]/25 rounded-xl p-4">
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">{t.rankholder.topicLabel}</label>
                      <select
                        value={aptitudeTopic}
                        onChange={(e) => setAptitudeTopic(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white"
                      >
                        {APTITUDE_TOPICS.map((topic) => (
                          <option key={topic} value={topic}>
                            {topic}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">{t.rankholder.sourceLabel}</label>
                      <select
                        value={aptitudeSource}
                        onChange={(e) => setAptitudeSource(e.target.value as 'curated' | 'ai')}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white"
                      >
                        <option value="ai">{t.rankholder.sourceAi}</option>
                        <option value="curated">{t.rankholder.sourceCurated}</option>
                      </select>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={aptitudeLoading}
                        onClick={startAptitudeQuiz}
                        className="w-full py-2 px-4 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60"
                      >
                        {aptitudeLoading ? t.rankholder.preparingBtn : t.rankholder.startTestBtn}
                      </button>
                    </div>
                  </div>

                  {aptitudeError && (
                    <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
                      {aptitudeError}
                    </div>
                  )}

                  {quizStarted && quizQuestions.length > 0 && (
                    <div className="space-y-5">
                      {quizSubmitted && (
                        <div className="bg-[#EEF3F8] border border-[#0F766E]/30 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#0F766E]">
                              {t.rankholder.reportLabel}
                            </p>
                            <p className="font-display text-2xl font-semibold text-[#0F172A] mt-0.5">
                              {quizCorrectCount} / {quizQuestions.length} {t.rankholder.correctLabel} (
                              {Math.round((quizCorrectCount / quizQuestions.length) * 100)}%)
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={startAptitudeQuiz}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            {t.rankholder.retryBtn}
                          </button>
                        </div>
                      )}

                      {quizQuestions.map((q, qIdx) => {
                        const selected = quizAnswers[qIdx];
                        return (
                          <div
                            key={qIdx}
                            className="border border-[#CBD5E1]/30 rounded-xl p-5 space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#0F766E]">
                              <span>
                                {t.rankholder.questionWord} {qIdx + 1} · {q.topic}
                              </span>
                              <span className="font-mono">{q.difficulty}</span>
                            </div>
                            <p className="text-sm font-medium text-[#0F172A] leading-relaxed">
                              {q.questionText}
                            </p>
                            <div className="space-y-2">
                              {q.options.map((opt, optIdx) => {
                                const isChosen = selected === optIdx;
                                const isCorrect = q.correctOptionIndex === optIdx;
                                let style = 'border-[#CBD5E1]/35 bg-white hover:bg-[#EEF3F8]/60';
                                if (quizSubmitted) {
                                  if (isCorrect) {
                                    style = 'border-[#0F766E] bg-[#EEF3F8]/75 font-semibold';
                                  } else if (isChosen && !isCorrect) {
                                    style = 'border-red-300 bg-red-50 text-red-900';
                                  }
                                } else if (isChosen) {
                                  style = 'border-[#0F766E] bg-[#EEF3F8]/60 font-semibold';
                                }
                                return (
                                  <button
                                    key={optIdx}
                                    type="button"
                                    disabled={quizSubmitted}
                                    onClick={() =>
                                      setQuizAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                                    }
                                    className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs transition-colors ${style}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>

                            {quizSubmitted && q.explanation && (
                              <div className="bg-[#F7F9FC] border border-[#CBD5E1]/25 rounded-lg p-3 text-xs text-[#334155]/85">
                                <strong className="text-[#0F172A]">{t.rankholder.explanationWord} </strong>
                                {q.explanation}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {!quizSubmitted && (
                        <button
                          type="button"
                          onClick={submitAptitudeQuiz}
                          className="px-6 py-3 rounded-lg bg-[#0F766E] text-white text-sm font-semibold hover:bg-[#115E59]"
                        >
                          {t.rankholder.submitQuizBtn}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Modules B, C, D: Technical, Interview & Practice Coach */
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-display text-2xl font-semibold text-[#0F172A]">
                        {moduleLabelMap[activeModule]} — {selectedCompany} ({jobRole})
                      </h3>
                      <p className="text-xs text-[#334155]/75 mt-1">
                        {t.rankholder.practiceSub}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setVoiceEnabled(!voiceEnabled)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                        voiceEnabled
                          ? 'bg-[#0F766E] text-white border-[#0F766E]'
                          : 'bg-[#F7F9FC] text-[#0F172A] border-[#CBD5E1]/40'
                      }`}
                    >
                      {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                      {voiceEnabled ? t.rankholder.voiceOn : t.rankholder.voiceOff}
                    </button>
                  </div>

                  {/* Sub-track selector */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F7F9FC]/80 border border-[#CBD5E1]/25 rounded-xl p-4">
                    <div className="flex-1 min-w-[200px]">
                      <label className="block text-[11px] font-semibold mb-1">
                        {t.rankholder.focusLabel}
                      </label>
                      <select
                        value={subTrack}
                        onChange={(e) => setSubTrack(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#CBD5E1]/40 text-xs bg-white"
                      >
                        {activeModule === 'technical' ? (
                          <>
                            <option value="Programming Fundamentals & DSA">Programming Fundamentals & DSA</option>
                            <option value="Algorithms & Time Complexity">Algorithms & Time Complexity</option>
                            <option value="Language-Specific Concepts & Debugging">Language-Specific Concepts & Debugging</option>
                            <option value="System Design & Database Modeling">System Design & Database Modeling</option>
                          </>
                        ) : activeModule === 'interview' ? (
                          <>
                            <option value="HR & Behavioral Interview">HR & Behavioral Interview</option>
                            <option value="Technical Interview Simulation">Technical Interview Simulation</option>
                            <option value="Project-Related Questions">Project-Related Questions</option>
                            <option value="Communication & Situational Practice">Communication & Situational Practice</option>
                          </>
                        ) : (
                          <>
                            <option value="Comprehensive Role Coaching">Comprehensive Role Coaching</option>
                            <option value="Problem Solving Walkthrough">Problem Solving Walkthrough</option>
                            <option value="Scenario & Architecture Defense">Scenario & Architecture Defense</option>
                          </>
                        )}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={practiceLoading}
                      onClick={generatePracticeQuestion}
                      className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] inline-flex items-center gap-1.5 self-end disabled:opacity-60"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      {practiceLoading ? t.rankholder.generatingBtn : currentPrompt ? t.rankholder.nextQuestionBtn : t.rankholder.genQuestionBtn}
                    </button>
                  </div>

                  {practiceError && (
                    <div className="bg-red-50 border border-red-200 text-red-900 rounded-lg p-3 text-xs">
                      {practiceError}
                    </div>
                  )}

                  {currentPrompt && (
                    <div className="space-y-4">
                      <div className="bg-[#0B1320] text-white rounded-xl p-5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#2DD4BF]">
                          <span className="uppercase tracking-wider font-semibold">
                            {currentPrompt.roundLabel || moduleLabelMap[activeModule]}
                          </span>
                          {currentPrompt.focusArea && <span>{currentPrompt.focusArea}</span>}
                        </div>
                        <p className="text-sm sm:text-base leading-relaxed font-medium">
                          {currentPrompt.question}
                        </p>
                        {currentPrompt.hint && (
                          <p className="text-xs text-[#2DD4BF]/80 pt-1">
                            {t.rankholder.tipLabel} {currentPrompt.hint}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-[#0F172A]">
                            {t.rankholder.answerLabel}
                          </label>
                          <button
                            type="button"
                            onClick={toggleVoiceInput}
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg border text-xs font-semibold ${
                              listening
                                ? 'bg-red-600 text-white border-red-600'
                                : 'border-[#0F766E]/35 text-[#0F766E]'
                            }`}
                          >
                            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                            {listening ? t.rankholder.stopMicBtn : t.rankholder.dictateBtn}
                          </button>
                        </div>
                        <textarea
                          rows={5}
                          value={userAnswer}
                          onChange={(e) => setUserAnswer(e.target.value)}
                          placeholder={t.rankholder.answerPh}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1]/40 text-sm"
                        />
                        <button
                          type="button"
                          disabled={practiceLoading}
                          onClick={evaluatePracticeAnswer}
                          className="px-5 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-60"
                        >
                          {practiceLoading ? t.rankholder.evaluatingBtn : t.rankholder.evalBtn}
                        </button>
                      </div>
                    </div>
                  )}

                  {evaluation && (
                    <div className="bg-[#F7F9FC] border border-[#CBD5E1]/35 rounded-xl p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#CBD5E1]/25 pb-3">
                        <div>
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                            {t.rankholder.evalHeading}
                          </p>
                          <p className="font-display text-xl font-semibold text-[#0F172A]">
                            {evaluation.verdict}
                          </p>
                        </div>
                        <span className="font-mono text-2xl font-bold text-[#0F766E] tabular-nums">
                          {evaluation.score}/100
                        </span>
                      </div>

                      <p className="text-xs sm:text-sm text-[#334155]/85 leading-relaxed">
                        {evaluation.explanation}
                      </p>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                        {evaluation.corrections && evaluation.corrections.length > 0 && (
                          <div className="bg-white rounded-lg p-3.5 border border-[#CBD5E1]/25 space-y-1.5">
                            <p className="font-semibold text-[#0F172A]">{t.rankholder.correctionsTitle}</p>
                            <ul className="list-disc list-inside space-y-1 text-[#334155]/80">
                              {evaluation.corrections.map((c, i) => (
                                <li key={i}>{c}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {evaluation.improvementSuggestions && evaluation.improvementSuggestions.length > 0 && (
                          <div className="bg-white rounded-lg p-3.5 border border-[#CBD5E1]/25 space-y-1.5">
                            <p className="font-semibold text-[#0F172A]">{t.rankholder.improvementsTitle}</p>
                            <ul className="list-disc list-inside space-y-1 text-[#334155]/80">
                              {evaluation.improvementSuggestions.map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {evaluation.idealKeyPoints && evaluation.idealKeyPoints.length > 0 && (
                        <div className="bg-white rounded-lg p-3.5 border border-[#CBD5E1]/25 text-xs space-y-1">
                          <p className="font-semibold text-[#0F172A]">{t.rankholder.takeawaysTitle}</p>
                          <ul className="list-disc list-inside space-y-1 text-[#334155]/80">
                            {evaluation.idealKeyPoints.map((kp, i) => (
                              <li key={i}>{kp}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Step 7: Practice Progress Tracker */}
            <aside className="lg:col-span-4 bg-white border border-[#CBD5E1]/30 rounded-2xl p-6 space-y-4 h-fit">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-[#0F766E]" aria-hidden="true" />
                  <h3 className="font-display text-xl font-semibold text-[#0F172A]">
                    {t.rankholder.progressTitle}
                  </h3>
                </div>
                {progressLog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setProgressLog([])}
                    className="text-[11px] text-[#334155]/60 hover:underline"
                  >
                    {t.rankholder.clearBtn}
                  </button>
                )}
              </div>

              {progressLog.length === 0 ? (
                <p className="text-xs text-[#334155]/75 leading-relaxed">
                  {t.rankholder.progressEmpty}
                </p>
              ) : (
                <div className="divide-y divide-[#DCE3EE]">
                  {progressLog.map((entry) => (
                    <div key={entry.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F172A] truncate">
                          {entry.company} · {entry.jobRole}
                        </p>
                        <p className="text-[11px] text-[#334155]/65 truncate">
                          {entry.module} · {entry.date}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#0F766E] tabular-nums shrink-0">
                        {entry.score}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        </section>
      </div>
    </div>
  );
};
