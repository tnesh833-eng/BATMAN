import React, { useEffect, useId, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronRight,
  Code2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  FileCode,
  FileText,
  Languages,
  Linkedin,
  ListTodo,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import type { AiAgentSettings, WebService } from '../types/platform';
import { isValidEmail, sanitizeLinkedInProfileUrl } from '../lib/validation';
import { useLinkedInAuth } from '../lib/linkedinAuth';
import { useLanguage } from '../lib/i18n';

interface BridgeMateWidgetProps {
  settings: AiAgentSettings;
  services: WebService[];
  isOpen: boolean;
  mode: 'chat' | 'website';
  onOpenChange: (open: boolean) => void;
  onModeChange: (mode: 'chat' | 'website') => void;
  onNavigate: (path: string) => void;
}

type ActiveEngine = 'chat' | 'voice' | 'tasks' | 'research' | 'papers' | 'order';

interface ChatMessage {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  timestamp: string;
  provider?: string;
}

interface AcademicPaper {
  id: string;
  title: string;
  authors: string[];
  year: string;
  abstract: string;
  journalOrCategory: string;
  doi?: string;
  sourceLink: string;
  pdfUrl?: string;
}

interface TaskItem {
  id: string;
  title: string;
  description: string;
  priority: 'High' | 'Medium' | 'Low';
  category: string;
  status: 'To Do' | 'In Progress' | 'Completed';
  createdAt: string;
}

interface WebsiteIntakeData {
  name: string;
  email: string;
  linkedinProfileUrl: string;
  phone: string;
  educationBackground: string;
  websiteCategory: string;
  projectDescription: string;
  requiredPages: string;
  requiredFeatures: string;
  referenceWebsites: string;
  preferredDeliveryDate: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  0?: { transcript: string };
  length: number;
}

interface SpeechRecognitionResultEvent {
  resultIndex?: number;
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionErrorEvent {
  error?: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionResultEvent) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

const getRecognitionErrorMessage = (code?: string): string => {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone access was blocked. Click the lock/microphone icon in the browser address bar, allow microphone access for this site, then try again.';
    case 'no-speech':
      return '';
    case 'audio-capture':
      return 'No microphone was detected. Please connect a microphone and check your system permissions.';
    case 'network':
      return 'Speech recognition needs an internet connection. Check your connection and try again.';
    case 'language-not-supported':
      return 'The selected language is not supported by speech recognition in this browser. Try switching the language (EN / தமிழ்) or use Chrome/Edge.';
    default:
      return 'Voice recognition is unavailable right now. Please try again, or use the Chat & Code tab to type your question.';
  }
};

const getSpeechRecognitionConstructor = (): (new () => SpeechRecognitionInstance) | null => {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

const INLINE_MARKDOWN_REGEX =
  /(\*\*\*[^*\n]+\*\*\*|\*\*\*[^*\n]+\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

const renderInlineMarkdown = (text: string, keyPrefix: string): React.ReactNode[] => {
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let tokenIndex = 0;
  let match: RegExpExecArray | null;
  INLINE_MARKDOWN_REGEX.lastIndex = 0;

  while ((match = INLINE_MARKDOWN_REGEX.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-i${tokenIndex++}`;

    if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
      nodes.push(
        <strong key={key} className="font-semibold italic text-[#0F172A]">
          {token.slice(3, -3)}
        </strong>,
      );
    } else if (token.startsWith('***') && token.endsWith('**') && token.length > 5) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#0F172A]">
          {token.slice(3, -2)}
        </strong>,
      );
    } else if (
      (token.startsWith('**') && token.endsWith('**') && token.length > 4) ||
      (token.startsWith('__') && token.endsWith('__') && token.length > 4)
    ) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#0F172A]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      nodes.push(
        <code key={key} className="px-1 py-0.5 rounded bg-[#EEF3F8] font-mono text-[0.85em] text-[#0F766E]">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0F766E] underline font-medium break-words"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        nodes.push(token);
      }
    } else if (
      (token.startsWith('*') && token.endsWith('*') && token.length > 2) ||
      (token.startsWith('_') && token.endsWith('_') && token.length > 2)
    ) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else {
      nodes.push(token);
    }
    lastIndex = INLINE_MARKDOWN_REGEX.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
};

const isTableSeparatorLine = (line: string): boolean =>
  /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(line);

const splitTableRow = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());

const renderMarkdownText = (text: string, keyPrefix: string): React.ReactNode => {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockIndex = 0;
  const nextKey = (label: string) => `${keyPrefix}-${label}-${blockIndex++}`;

  const isBlockStart = (line: string, index: number): boolean => {
    if (!line.trim()) return true;
    if (/^\s{0,3}#{1,6}\s+/.test(line)) return true;
    if (/^\s*[-*+]\s+/.test(line)) return true;
    if (/^\s*\d+[.)]\s+/.test(line)) return true;
    if (/^\s*>\s?/.test(line)) return true;
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) return true;
    if (line.includes('|') && index + 1 < lines.length && isTableSeparatorLine(lines[index + 1])) {
      return true;
    }
    return false;
  };

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    // Markdown table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={nextKey('table')} className="overflow-x-auto my-1">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr>
                {headers.map((header, hi) => (
                  <th
                    key={hi}
                    className="border border-[#DCE3EE] bg-[#EEF3F8] px-2 py-1.5 text-left font-semibold text-[#0F172A]"
                  >
                    {renderInlineMarkdown(header, `${keyPrefix}-th-${i}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {headers.map((_, ci) => (
                    <td
                      key={ci}
                      className="border border-[#DCE3EE] px-2 py-1.5 align-top text-[#334155]"
                    >
                      {renderInlineMarkdown(row[ci] || '', `${keyPrefix}-td-${i}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Heading
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      blocks.push(
        <p
          key={nextKey('heading')}
          className={`font-semibold text-[#0F172A] mt-1 ${
            level <= 2 ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
          }`}
        >
          {renderInlineMarkdown(heading[2].trim().replace(/\s+#+\s*$/, ''), `${keyPrefix}-h-${i}`)}
        </p>,
      );
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      blocks.push(<hr key={nextKey('hr')} className="border-[#DCE3EE] my-1.5" />);
      i += 1;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={nextKey('quote')}
          className="border-l-2 border-[#0F766E]/50 pl-2.5 italic text-[#475569]"
        >
          {renderInlineMarkdown(quoteLines.join('\n'), `${keyPrefix}-q-${i}`)}
        </blockquote>,
      );
      continue;
    }

    // Bullet list
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*+]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={nextKey('ul')} className="list-disc pl-5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx} className="text-[#334155]">
              {renderInlineMarkdown(item, `${keyPrefix}-ul-${i}-${idx}`)}
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={nextKey('ol')} className="list-decimal pl-5 space-y-1">
          {items.map((item, idx) => (
            <li key={idx} className="text-[#334155]">
              {renderInlineMarkdown(item, `${keyPrefix}-ol-${i}-${idx}`)}
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph: collect consecutive plain lines
    const paragraphLines: string[] = [];
    while (i < lines.length && !isBlockStart(lines[i], i)) {
      paragraphLines.push(lines[i]);
      i += 1;
    }
    if (paragraphLines.length === 0) {
      // Fallback to guarantee progress for any unhandled line.
      paragraphLines.push(lines[i]);
      i += 1;
    }
    blocks.push(
      <p key={nextKey('p')} className="whitespace-pre-line text-[#334155]">
        {renderInlineMarkdown(paragraphLines.join('\n'), `${keyPrefix}-p-${i}`)}
      </p>,
    );
  }

  return <div className="space-y-2">{blocks}</div>;
};

const toPlainText = (text: string): string =>
  text
    .replace(/```[\s\S]*?```/g, ' [code] ')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\*\*\*([^*\n]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/__([^_\n]+)__/g, '$1')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:;]|$)/g, '$1$2')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:;]|$)/g, '$1$2')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1 ($2)')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const BridgeMateMascotIcon: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden="true">
    <rect x="4" y="8" width="40" height="32" rx="14" fill="#0B1320" stroke="#2DD4BF" strokeWidth="2.5" />
    <path d="M12 31C15.5 23 19.5 19.5 24 19.5C28.5 19.5 32.5 23 36 31" stroke="#2DD4BF" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="17.5" cy="18" r="2.6" fill="#F7F9FC" />
    <circle cx="30.5" cy="18" r="2.6" fill="#F7F9FC" />
    <circle cx="17.5" cy="18" r="1.1" fill="#0F766E" />
    <circle cx="30.5" cy="18" r="1.1" fill="#0F766E" />
    <circle cx="24" cy="6" r="2.8" fill="#2DD4BF" />
    <path d="M24 8.5V10.5" stroke="#2DD4BF" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

const TASK_STORAGE_KEY = 'ideabridge_mate_tasks_v1';

const DEFAULT_BRIDGEMATE_TASKS: TaskItem[] = [
  {
    id: 't-1',
    title: 'Review Project Requirements',
    description: 'Define core deliverables and required pages with stakeholders.',
    priority: 'High',
    category: 'Planning',
    status: 'In Progress',
    createdAt: 'Today',
  },
  {
    id: 't-2',
    title: 'Setup Architecture & Database',
    description: 'Configure schema tables, relations, and server validation.',
    priority: 'High',
    category: 'Database',
    status: 'To Do',
    createdAt: 'Today',
  },
  {
    id: 't-3',
    title: 'Frontend Component Wireframe',
    description: 'Implement responsive layout, color tokens, and navigation.',
    priority: 'Medium',
    category: 'Frontend',
    status: 'To Do',
    createdAt: 'Today',
  },
];

const loadStoredTasks = (): TaskItem[] => {
  try {
    if (typeof window === 'undefined') return DEFAULT_BRIDGEMATE_TASKS;
    const raw = window.localStorage.getItem(TASK_STORAGE_KEY);
    if (!raw) return DEFAULT_BRIDGEMATE_TASKS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed as TaskItem[];
  } catch {
    // ignore storage errors
  }
  return DEFAULT_BRIDGEMATE_TASKS;
};

const escapeIcsText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');

const formatIcsDate = (date: Date): string =>
  `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;

const formatFeedTime = (iso: string | null): string => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const INTAKE_QUESTIONS: Array<{
  key: keyof WebsiteIntakeData;
  prompt: string;
  hint: string;
  type: 'text' | 'email' | 'url' | 'textarea' | 'select' | 'date';
  required?: boolean;
  placeholder?: string;
}> = [
  { key: 'name', prompt: 'First, what is your full name? (Optional)', hint: 'Question 1 of 11 · Full Name (Optional)', type: 'text', placeholder: 'e.g. Ananya Krishnan' },
  { key: 'email', prompt: 'What email address should we use for order updates? (Optional)', hint: 'Question 2 of 11 · Email Address (Optional)', type: 'email', placeholder: 'you@example.com' },
  { key: 'linkedinProfileUrl', prompt: 'Paste your LinkedIn Profile URL (Optional).', hint: 'Question 3 of 11 · LinkedIn Profile URL (Optional)', type: 'url', placeholder: 'https://www.linkedin.com/in/your-username' },
  { key: 'phone', prompt: 'Optional: Would you like to share a phone number?', hint: 'Question 4 of 11 · Phone Number (Optional)', type: 'text', placeholder: 'Optional — leave blank if preferred' },
  { key: 'educationBackground', prompt: 'What is your education or professional background? (Optional)', hint: 'Question 5 of 11 · Background (Optional)', type: 'text', placeholder: 'e.g. B.Tech Student / Independent Founder / Consultant' },
  { key: 'websiteCategory', prompt: 'Which IDEA BRIDGE service do you want to order? (Optional)', hint: 'Question 6 of 11 · Service Category (Optional)', type: 'select' },
  { key: 'projectDescription', prompt: 'Please describe your project idea, goals, and key requirements. (Optional)', hint: 'Question 7 of 11 · Project Description (Optional)', type: 'textarea', placeholder: 'Describe what you want built and who will use it...' },
  { key: 'requiredPages', prompt: 'Which pages or document/slide sections should be included? (Optional)', hint: 'Question 8 of 11 · Required Pages / Sections (Optional)', type: 'text', placeholder: 'e.g. Home, About, Services, Contact (or 10–14 slides)' },
  { key: 'requiredFeatures', prompt: 'What specific features or additions do you need? (Optional)', hint: 'Question 9 of 11 · Additional Requirements & Features (Optional)', type: 'textarea', placeholder: 'e.g. Inquiry form, project gallery, downloadable resume' },
  { key: 'referenceWebsites', prompt: 'Do you have any reference websites or links? (Optional)', hint: 'Question 10 of 11 · Reference Website (Optional)', type: 'text', placeholder: 'Paste a URL or describe a style, or leave blank' },
  { key: 'preferredDeliveryDate', prompt: 'When is your preferred delivery date? (Optional)', hint: 'Question 11 of 11 · Preferred Delivery Date (Optional)', type: 'date' },
];

export const BridgeMateWidget: React.FC<BridgeMateWidgetProps> = ({
  settings,
  services,
  isOpen,
  mode,
  onOpenChange,
  onModeChange,
  onNavigate,
}) => {
  const { user: linkedinUser, connected: linkedinConnected, oauthConfigured, startLinkedInAuth } = useLinkedInAuth();
  const { lang, t } = useLanguage();
  const assistantName = settings.assistantName || 'BridgeMate';

  // Engine tab selection
  const [engine, setEngine] = useState<ActiveEngine>(mode === 'website' ? 'order' : 'chat');
  const [isExpanded, setIsExpanded] = useState(false);
  const [chatLang, setChatLang] = useState<'en' | 'ta'>(lang === 'ta' ? 'ta' : 'en');
  const [voiceSpeak, setVoiceSpeak] = useState(Boolean(settings.voiceEnabledByDefault));
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceInterim, setVoiceInterim] = useState('');
  const voiceActiveRef = useRef(false);
  const voiceSpeakRef = useRef(Boolean(settings.voiceEnabledByDefault));
  const speechTokenRef = useRef(0);
  const startVoiceListeningRef = useRef<() => void>(() => {});
  const sendVoiceMessageRef = useRef<(text: string) => void>(() => {});

  // Chat conversation state
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: settings.welcomeMessage || 'Hi! I am BridgeMate, your Intelligent Project & Research Assistant for ideabridge-mate. How can I help you build, research, or automate your project today?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Research Engine state
  const [researchTopic, setResearchTopic] = useState('');
  const [researchTech, setResearchTech] = useState('');
  const [researchReport, setResearchReport] = useState<string | null>(null);
  const [researchPapers, setResearchPapers] = useState<AcademicPaper[]>([]);
  const [researchBusy, setResearchBusy] = useState(false);
  const [researchError, setResearchError] = useState('');

  // Research Papers state (arXiv API — live daily feed + search)
  const [paperQuery, setPaperQuery] = useState('');
  const [papers, setPapers] = useState<AcademicPaper[]>([]);
  const [papersLoading, setPapersLoading] = useState(false);
  const [papersRefreshing, setPapersRefreshing] = useState(false);
  const [papersError, setPapersError] = useState('');
  const [papersSource, setPapersSource] = useState<'latest' | 'search'>('latest');
  const [papersUpdatedAt, setPapersUpdatedAt] = useState<string | null>(null);
  const papersFetchedRef = useRef(false);

  // Task Automation Engine state (persisted on device)
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadStoredTasks());
  const [taskPrompt, setTaskPrompt] = useState('');
  const [taskGenerating, setTaskGenerating] = useState(false);
  const [taskError, setTaskError] = useState('');
  const [taskCount, setTaskCount] = useState(8);
  const [taskFilter, setTaskFilter] = useState<'all' | 'To Do' | 'In Progress' | 'Completed'>('all');
  const [automationStatus, setAutomationStatus] = useState('');
  const [notifyPermission, setNotifyPermission] = useState<'default' | 'granted' | 'denied' | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return window.Notification.permission;
  });

  // Intake Service order state (Module 4 preservation)
  const defaultService = services[0]?.title || 'Website Development';
  const [stepIdx, setStepIdx] = useState(0);
  const [intake, setIntake] = useState<WebsiteIntakeData>({
    name: '',
    email: '',
    linkedinProfileUrl: '',
    phone: '',
    educationBackground: '',
    websiteCategory: defaultService,
    projectDescription: '',
    requiredPages: '',
    requiredFeatures: '',
    referenceWebsites: '',
    preferredDeliveryDate: '',
  });
  const [intakeError, setIntakeError] = useState('');
  const [editingField, setEditingField] = useState<keyof WebsiteIntakeData | null>(null);
  const [generatedSummary, setGeneratedSummary] = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [quotePreview, setQuotePreview] = useState<{
    orderNumberForCustomer: number;
    isFreeOrder: boolean;
    calculatedPriceInr: number;
    matchedIdentityReason?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState<{
    inquiryCode: string;
    emailDeliveryStatus: string;
    calculatedPriceInr?: number;
    orderNumberForCustomer?: number;
  } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    if (mode === 'website') setEngine('order');
  }, [mode]);

  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.title === intake.websiteCategory)) {
      setIntake((prev) => ({ ...prev, websiteCategory: services[0].title }));
    }
  }, [services, intake.websiteCategory]);

  useEffect(() => {
    if (linkedinConnected && linkedinUser) {
      setIntake((prev) => ({
        ...prev,
        name: prev.name || linkedinUser.fullName || '',
        email: prev.email || linkedinUser.email || '',
        linkedinProfileUrl: prev.linkedinProfileUrl || linkedinUser.linkedinProfileUrl || '',
        phone: prev.phone || linkedinUser.phone || '',
      }));
    }
  }, [linkedinConnected, linkedinUser]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, engine]);

  // Persist tasks on this device so automation survives reloads/offline app use.
  useEffect(() => {
    try {
      window.localStorage.setItem(TASK_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // ignore storage errors
    }
  }, [tasks]);

  // Voice SpeechSynthesis
  const speakText = (text: string, onDone?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onDone?.();
      return;
    }
    if (!voiceSpeakRef.current) {
      onDone?.();
      return;
    }
    try {
      const token = ++speechTokenRef.current;
      window.speechSynthesis.cancel();
      // Clean markdown tags for natural speech
      const cleaned = text
        .replace(/```[\s\S]*?```/g, 'Code block omitted from speech.')
        .replace(/[#*_`>]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
      if (!cleaned) {
        onDone?.();
        return;
      }
      const utter = new SpeechSynthesisUtterance(cleaned.slice(0, 700));
      const targetLang = chatLang === 'ta' ? 'ta-IN' : 'en-US';
      utter.lang = targetLang;
      utter.rate = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
      const fallbackVoice = voices.find((v) =>
        v.lang.toLowerCase().startsWith(chatLang === 'ta' ? 'ta' : 'en'),
      );
      if (exactVoice || fallbackVoice) {
        utter.voice = exactVoice || fallbackVoice || null;
      }
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (speechTokenRef.current !== token) return;
        setIsSpeaking(false);
        onDone?.();
      };
      utter.onstart = () => {
        if (speechTokenRef.current === token) setIsSpeaking(true);
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch {
      setIsSpeaking(false);
      onDone?.();
    }
  };

  const stopSpeaking = () => {
    speechTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  };

  // Voice Input SpeechRecognition (single utterance for the Chat & Code mic button)
  const toggleVoiceInput = (onTranscript: (text: string) => void) => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const Rec = getSpeechRecognitionConstructor();
    if (!Rec) {
      setChatError('Voice input is not supported in this browser. Please type your query or use Google Chrome / Microsoft Edge.');
      return;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stale recognition instance
    }
    setChatError('');
    const rec = new Rec();
    rec.lang = chatLang === 'ta' ? 'ta-IN' : 'en-US';
    rec.continuous = false;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript || '';
      if (transcript) onTranscript(transcript);
    };
    rec.onerror = (e) => {
      setListening(false);
      const msg = getRecognitionErrorMessage(e?.error);
      if (msg) setChatError(msg);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setChatError('Could not start the microphone. Please check microphone permissions and try again.');
    }
  };

  const endVoiceConversation = () => {
    voiceActiveRef.current = false;
    setVoiceActive(false);
    setVoiceInterim('');
    setListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    stopSpeaking();
  };

  const startVoiceListening = () => {
    if (!voiceActiveRef.current) return;
    const Rec = getSpeechRecognitionConstructor();
    if (!Rec) {
      setVoiceError('Voice conversation is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Safari — or type in the Chat & Code tab.');
      voiceActiveRef.current = false;
      setVoiceActive(false);
      return;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore stale recognition instance
    }
    setVoiceError('');
    setVoiceInterim('');
    const rec = new Rec();
    rec.lang = chatLang === 'ta' ? 'ta-IN' : 'en-US';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let finalTranscript = '';
    let handledError = false;
    let sent = false;

    rec.onresult = (e) => {
      let interim = '';
      let finalText = '';
      for (let i = 0; i < e.results.length; i += 1) {
        const result = e.results[i];
        const transcript = result?.[0]?.transcript || '';
        if (result?.isFinal) finalText += `${transcript} `;
        else interim += transcript;
      }
      if (finalText.trim()) finalTranscript = finalText.trim();
      setVoiceInterim(interim.trim());
    };

    rec.onerror = (e) => {
      const code = e?.error || 'unknown';
      if (code === 'aborted') {
        setListening(false);
        return;
      }
      handledError = true;
      setListening(false);
      if (code === 'no-speech') {
        setVoiceInterim('');
        if (voiceActiveRef.current) {
          setTimeout(() => {
            if (voiceActiveRef.current) startVoiceListeningRef.current();
          }, 350);
        }
        return;
      }
      setVoiceError(getRecognitionErrorMessage(code));
      setVoiceInterim('');
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        voiceActiveRef.current = false;
        setVoiceActive(false);
        stopSpeaking();
      } else if (voiceActiveRef.current) {
        // Keep the session alive so the user can retry with the main button.
        setTimeout(() => {
          if (voiceActiveRef.current) startVoiceListeningRef.current();
        }, 800);
      }
    };

    rec.onend = () => {
      setListening(false);
      setVoiceInterim('');
      if (handledError || !voiceActiveRef.current) return;
      const text = finalTranscript.trim();
      if (text && !sent) {
        sent = true;
        sendVoiceMessageRef.current(text);
      } else if (!text && !sent) {
        // Recognition ended without speech; keep the conversation loop alive.
        setTimeout(() => {
          if (voiceActiveRef.current) startVoiceListeningRef.current();
        }, 300);
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      setVoiceError('Could not start the microphone. Please check microphone permissions and try again.');
    }
  };

  const startVoiceConversation = () => {
    setChatError('');
    setVoiceError('');
    setVoiceInterim('');
    if (!getSpeechRecognitionConstructor()) {
      setVoiceError('Voice conversation is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Safari — or type in the Chat & Code tab.');
      return;
    }
    voiceSpeakRef.current = true;
    setVoiceSpeak(true);
    // Unlock speech synthesis on the user gesture (required on iOS Safari).
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.getVoices();
        const unlock = new SpeechSynthesisUtterance(' ');
        unlock.volume = 0;
        window.speechSynthesis.speak(unlock);
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
    voiceActiveRef.current = true;
    setVoiceActive(true);
    startVoiceListeningRef.current();
  };

  const interruptSpeech = () => {
    stopSpeaking();
    if (voiceActiveRef.current) {
      startVoiceListeningRef.current();
    }
  };

  startVoiceListeningRef.current = startVoiceListening;

  useEffect(() => {
    voiceSpeakRef.current = voiceSpeak;
  }, [voiceSpeak]);

  useEffect(() => {
    if (isOpen) return;
    voiceActiveRef.current = false;
    setVoiceActive(false);
    setVoiceInterim('');
    setListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    speechTokenRef.current += 1;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      voiceActiveRef.current = false;
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {
        // ignore
      }
    };
  }, []);

  // Chat message submit
  const sendChatMessage = async (customText?: string, options?: { fromVoice?: boolean }) => {
    const fromVoice = Boolean(options?.fromVoice);
    const textToSend = (customText ?? chatInput).trim();
    if (!textToSend || chatBusy) return;

    setChatError('');
    if (fromVoice) {
      setVoiceError('');
      setVoiceInterim('');
      setListening(false);
    } else {
      setChatInput('');
    }
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setChatBusy(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          language: chatLang,
          mode: 'chat',
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.text })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'BridgeMate AI service unavailable.');

      const replyText = data.reply || 'How can I assist your project further?';
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        provider: data.provider,
      };
      setMessages((prev) => [...prev, assistantMsg]);
      speakText(replyText, () => {
        if (fromVoice && voiceActiveRef.current && voiceSpeakRef.current) {
          startVoiceListeningRef.current();
        }
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to connect to BridgeMate.';
      setChatError(message);
      if (fromVoice) {
        setVoiceError(message);
        voiceActiveRef.current = false;
        setVoiceActive(false);
      }
    } finally {
      setChatBusy(false);
    }
  };

  // ==========================================
  // DEVICE AUTOMATION HELPERS (permission-based PWA actions)
  // ==========================================
  const notifyDevice = (title: string, body: string) => {
    try {
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        new window.Notification(title, { body, icon: '/icons/icon-192.png' });
      }
    } catch {
      // ignore notification failures
    }
  };

  const requestDeviceNotifications = async (): Promise<'default' | 'granted' | 'denied' | 'unsupported'> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifyPermission('unsupported');
      setAutomationStatus('This browser does not support device notifications. Try Chrome, Edge, or install ideabridge-mate as an app.');
      return 'unsupported';
    }
    try {
      const permission = await window.Notification.requestPermission();
      setNotifyPermission(permission);
      if (permission === 'granted') {
        setAutomationStatus('Device notifications enabled. BridgeMate can now alert you about task automation and daily research updates.');
        notifyDevice('BridgeMate notifications enabled', 'You will receive alerts for task updates and daily research papers.');
      } else {
        setAutomationStatus('Notification permission was not granted. You can allow it later from the browser site settings (lock icon in the address bar).');
      }
      return permission;
    } catch {
      setAutomationStatus('Unable to request notification permission right now.');
      return 'denied';
    }
  };

  const exportTasksToCalendar = () => {
    const openTasks = tasks.filter((task) => task.status !== 'Completed');
    if (openTasks.length === 0) {
      setAutomationStatus('No open tasks to export. Add or generate tasks first.');
      return false;
    }
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//ideabridge-mate//BridgeMate Tasks//EN',
      'CALSCALE:GREGORIAN',
    ];
    openTasks.forEach((task, idx) => {
      const day = new Date();
      day.setDate(day.getDate() + idx + 1);
      const nextDay = new Date(day);
      nextDay.setDate(day.getDate() + 1);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${task.id.replace(/[^a-zA-Z0-9-]/g, '')}@ideabridge-mate`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${formatIcsDate(day)}`,
        `DTEND;VALUE=DATE:${formatIcsDate(nextDay)}`,
        `SUMMARY:${escapeIcsText(`[${task.priority}] ${task.title}`)}`,
        `DESCRIPTION:${escapeIcsText(`${task.description} (${task.category} · ${task.status})`)}`,
        'END:VEVENT',
      );
    });
    lines.push('END:VCALENDAR');
    try {
      const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'ideabridge-mate-tasks.ics';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setAutomationStatus(`Exported ${openTasks.length} open task(s) to a calendar file. Open the .ics file to add them to your phone or laptop calendar.`);
      return true;
    } catch {
      setAutomationStatus('Unable to create the calendar file in this browser.');
      return false;
    }
  };

  const shareTasksToDevice = async (): Promise<boolean> => {
    const openTasks = tasks.filter((task) => task.status !== 'Completed');
    const text = [
      'ideabridge-mate — BridgeMate Task Plan',
      ...tasks.map(
        (task) =>
          `- [${task.status === 'Completed' ? 'x' : ' '}] ${task.title} (${task.priority}, ${task.category})${task.description ? ` — ${task.description}` : ''}`,
      ),
      '',
      `${openTasks.length} open task(s) · ${tasks.length - openTasks.length} completed`,
    ].join('\n');
    const nav = navigator as Navigator & {
      share?: (data: { title?: string; text?: string }) => Promise<void>;
    };
    try {
      if (typeof nav.share === 'function') {
        await nav.share({ title: 'ideabridge-mate Tasks', text });
        setAutomationStatus('Task plan shared via your device share sheet.');
        return true;
      }
    } catch {
      // user cancelled or share failed; fall back to clipboard
    }
    try {
      await navigator.clipboard.writeText(text);
      setAutomationStatus('Task plan copied to your clipboard and ready to share or paste anywhere.');
      return true;
    } catch {
      setAutomationStatus('Sharing is not available in this browser.');
      return false;
    }
  };

  // ==========================================
  // RESEARCH REPORT + LIVE PAPERS
  // ==========================================
  const runResearch = async (topic: string, techStack: string, language: 'en' | 'ta' = chatLang): Promise<boolean> => {
    const cleanTopic = topic.trim();
    if (!cleanTopic || researchBusy) return false;
    setResearchBusy(true);
    setResearchError('');
    try {
      const res = await fetch('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idea: cleanTopic,
          techStack: techStack.trim(),
          language,
          deep: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate research report.');
      setResearchReport(data.report || 'No report generated.');
      setResearchPapers(Array.isArray(data.papers) ? data.papers : []);
      return true;
    } catch (err) {
      setResearchError(err instanceof Error ? err.message : 'Unable to analyze research concept.');
      return false;
    } finally {
      setResearchBusy(false);
    }
  };

  const handleGenerateResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runResearch(researchTopic, researchTech);
  };

  const loadLatestPapers = async (force = false, silent = false): Promise<AcademicPaper[]> => {
    if (!silent) setPapersLoading(true);
    setPapersRefreshing(true);
    setPapersError('');
    try {
      const res = await fetch(`/api/ai/papers/latest?refresh=${force ? '1' : '0'}&limit=15`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load latest research papers.');
      const list: AcademicPaper[] = Array.isArray(data.papers) ? data.papers : [];
      setPapers(list);
      setPapersSource('latest');
      setPapersUpdatedAt(typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString());
      if (list.length === 0 && !silent) {
        setPapersError('No papers available right now. Try searching for a specific topic.');
      }
      return list;
    } catch (err) {
      if (!silent) setPapersError(err instanceof Error ? err.message : 'Unable to load latest research papers.');
      return [];
    } finally {
      setPapersLoading(false);
      setPapersRefreshing(false);
    }
  };

  const searchPapers = async (query: string): Promise<AcademicPaper[]> => {
    const q = query.trim();
    if (!q) return [];
    setPapersLoading(true);
    setPapersError('');
    try {
      const res = await fetch(`/api/ai/papers?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to search academic papers.');
      const list: AcademicPaper[] = Array.isArray(data.papers) ? data.papers : [];
      setPapers(list);
      setPapersSource('search');
      if (list.length === 0) {
        setPapersError('No direct academic papers found for this exact term. Try broad keywords like "computer vision", "machine learning", "cloud microservices", or "cryptography".');
      }
      return list;
    } catch (err) {
      setPapersError(err instanceof Error ? err.message : 'Unable to fetch research papers.');
      return [];
    } finally {
      setPapersLoading(false);
    }
  };

  const handleSearchPapers = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!paperQuery.trim() || papersLoading) return;
    await searchPapers(paperQuery);
  };

  // Auto-load real-time latest papers on first open (and auto-refresh daily when opened).
  useEffect(() => {
    if (!isOpen || engine !== 'papers') return;
    if (papersFetchedRef.current && papersSource !== 'latest') return;
    papersFetchedRef.current = true;
    const ageMs = papersUpdatedAt ? Date.now() - new Date(papersUpdatedAt).getTime() : Infinity;
    const shouldForce = !papers.length || !Number.isFinite(ageMs) || ageMs > 12 * 60 * 60 * 1000;
    void loadLatestPapers(shouldForce);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, engine]);

  // Keep the live paper feed fresh while the widget stays open (hourly check; server refreshes daily).
  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => {
      if (engine === 'papers' && papersSource === 'latest') {
        void loadLatestPapers(true, true);
      }
    }, 60 * 60 * 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, engine, papersSource]);

  // ==========================================
  // TASK AUTOMATION
  // ==========================================
  const generateTasksForGoal = async (goal: string, count = taskCount): Promise<TaskItem[]> => {
    const cleanGoal = goal.trim();
    if (!cleanGoal || taskGenerating) return [];
    setTaskGenerating(true);
    setTaskError('');
    try {
      const res = await fetch('/api/ai/tasks/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: cleanGoal, count }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to generate task automation plan.');
      if (Array.isArray(data.tasks)) {
        const newTasks: TaskItem[] = data.tasks.map((t: Record<string, string>, idx: number) => ({
          id: `t-${Date.now()}-${idx}`,
          title: String(t.title || 'Task'),
          description: String(t.description || ''),
          priority: (t.priority === 'High' || t.priority === 'Medium' || t.priority === 'Low' ? t.priority : 'Medium') as 'High' | 'Medium' | 'Low',
          category: String(t.category || 'General'),
          status: 'To Do',
          createdAt: 'Just now',
        }));
        setTasks((prev) => [...newTasks, ...prev]);
        notifyDevice('BridgeMate generated new tasks', `${newTasks.length} task(s) added for: ${cleanGoal}`);
        return newTasks;
      }
      return [];
    } catch (err) {
      setTaskError(err instanceof Error ? err.message : 'Unable to generate tasks right now.');
      return [];
    } finally {
      setTaskGenerating(false);
    }
  };

  const handleGenerateTasks = async () => {
    if (!taskPrompt.trim() || taskGenerating) return;
    const created = await generateTasksForGoal(taskPrompt, taskCount);
    if (created.length > 0) {
      setTaskPrompt('');
      setAutomationStatus(`${created.length} AI task(s) generated and auto-saved on this device.${notifyPermission === 'granted' ? ' Notification sent.' : ''}`);
    }
  };

  const addTaskFromCommand = (rawTitle: string): TaskItem | null => {
    const clean = rawTitle.trim().replace(/^["']|["']$/g, '');
    if (!clean) return null;
    const task: TaskItem = {
      id: `t-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title: clean.length > 90 ? `${clean.slice(0, 87)}...` : clean,
      description: 'Added via voice automation by BridgeMate.',
      priority: /urgent|important|asap|high priority|immediately/i.test(clean) ? 'High' : 'Medium',
      category: /research|paper|study|learn/i.test(clean)
        ? 'Research'
        : /code|frontend|backend|api|bug|fix|deploy|test/i.test(clean)
        ? 'Engineering'
        : 'Automation',
      status: 'To Do',
      createdAt: 'Just now',
    };
    setTasks((prev) => [task, ...prev]);
    notifyDevice('Task added by BridgeMate', task.title);
    return task;
  };

  // ==========================================
  // VOICE-TO-AUTOMATION COMMAND ROUTER
  // ==========================================
  const executeVoiceCommand = async (rawText: string): Promise<boolean> => {
    const text = rawText.trim();
    if (!text) return false;
    const lower = text.toLowerCase();
    const stamp = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const commitUserMessage = () => {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: 'user', text, timestamp: stamp() },
      ]);
    };
    const replyAndContinue = (reply: string) => {
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: reply, timestamp: stamp() },
      ]);
      speakText(reply, () => {
        if (voiceActiveRef.current && voiceSpeakRef.current) startVoiceListeningRef.current();
      });
    };

    // 1) Show / open tasks
    if (
      /^(?:show|open|view|list)\s+(?:my\s+)?(?:tasks?|task list|task automation|to-?do list)\b/i.test(text) ||
      /\bwhat are my (?:open )?tasks\b/i.test(text) ||
      /^(?:my\s+)?tasks?\s*(?:list)?$/i.test(text)
    ) {
      commitUserMessage();
      setEngine('tasks');
      const open = tasks.filter((t) => t.status !== 'Completed');
      const completed = tasks.length - open.length;
      const names = open.slice(0, 3).map((t) => t.title).join(', ');
      replyAndContinue(
        open.length === 0
          ? `You have ${tasks.length} task(s) and all are completed. Open the Task Automation tab to add more.`
          : `You have ${open.length} open task(s) and ${completed} completed. Top tasks: ${names}${open.length > 3 ? ', and more' : ''}.`,
      );
      return true;
    }

    // 2) Add task
    const addMatch =
      text.match(/^(?:add|create|make|new)\s+(?:a\s+)?(?:new\s+)?task(?:\s+(?:to|for|:|-))?\s+(.+)$/i) ||
      text.match(/^task\s+(?:add|create)\s*[:\-]?\s*(.+)$/i) ||
      text.match(/^remember\s+to\s+(.+)$/i) ||
      text.match(/^(?:task|டாஸ்க்)\s*(?:சேர்|add)\s*[:\-]?\s*(.+)$/i);
    if (addMatch) {
      commitUserMessage();
      const task = addTaskFromCommand(addMatch[1]);
      if (task) {
        setEngine('tasks');
        replyAndContinue(`Added task: ${task.title}. It is saved in Task Automation.`);
      } else {
        replyAndContinue('Please tell me the task title after saying add task.');
      }
      return true;
    }

    // 3) Complete task
    const completeMatch =
      text.match(/^(?:complete|finish|mark|done)\s+(?:the\s+)?task\s+(.+?)(?:\s+(?:as\s+)?(?:done|completed))?$/i) ||
      text.match(/^(?:complete|finish|mark)\s+(.+?)\s+(?:as\s+)?(?:done|completed)$/i);
    if (completeMatch) {
      commitUserMessage();
      const query = completeMatch[1].trim().toLowerCase();
      const target = tasks.find(
        (t) => t.status !== 'Completed' && (t.title.toLowerCase().includes(query) || query.includes(t.title.toLowerCase())),
      );
      if (target) {
        setTasks((prev) => prev.map((t) => (t.id === target.id ? { ...t, status: 'Completed' } : t)));
        setEngine('tasks');
        replyAndContinue(`Done. I marked "${target.title}" as completed.`);
      } else {
        replyAndContinue(`I could not find an open task matching "${completeMatch[1].trim()}". Say show tasks to hear your list.`);
      }
      return true;
    }

    // 4) Delete task
    const deleteMatch = text.match(/^(?:delete|remove)\s+(?:the\s+)?task\s+(.+)$/i);
    if (deleteMatch) {
      commitUserMessage();
      const query = deleteMatch[1].trim().toLowerCase();
      const target = tasks.find((t) => t.title.toLowerCase().includes(query) || query.includes(t.title.toLowerCase()));
      if (target) {
        setTasks((prev) => prev.filter((t) => t.id !== target.id));
        setEngine('tasks');
        replyAndContinue(`Deleted task "${target.title}".`);
      } else {
        replyAndContinue(`I could not find a task matching "${deleteMatch[1].trim()}".`);
      }
      return true;
    }

    if (/^(?:clear|remove)\s+(?:all\s+)?completed\s+tasks?$/i.test(text)) {
      commitUserMessage();
      const completedCount = tasks.filter((t) => t.status === 'Completed').length;
      setTasks((prev) => prev.filter((t) => t.status !== 'Completed'));
      replyAndContinue(completedCount > 0 ? `Cleared ${completedCount} completed task(s).` : 'There were no completed tasks to clear.');
      return true;
    }

    if (/^(?:clear|delete|remove)\s+all\s+tasks?$/i.test(text)) {
      commitUserMessage();
      setTasks([]);
      setEngine('tasks');
      replyAndContinue('All tasks have been cleared from your device.');
      return true;
    }

    // 5) Plan / generate tasks
    const planMatch =
      text.match(/^(?:plan|create|generate|break down|make)\s+(?:a\s+)?(?:sprint|plan|task plan|tasks|checklist)\s+(?:for|on|to)?\s*[:\-]?\s*(.+)$/i) ||
      text.match(/^(?:auto[- ]?generate|generate)\s+tasks?\s+(?:for|on)?\s*[:\-]?\s*(.+)$/i) ||
      text.match(/^sprint\s+for\s+(.+)$/i);
    if (planMatch) {
      commitUserMessage();
      const goal = planMatch[1].trim();
      setEngine('tasks');
      setTaskPrompt(goal);
      const created = await generateTasksForGoal(goal, Math.max(taskCount, 8));
      replyAndContinue(
        created.length > 0
          ? `Task plan ready. I added ${created.length} tasks for ${goal} to Task Automation.`
          : 'I could not generate the task plan right now. Please try again.',
      );
      return true;
    }

    // 6) Find academic papers (live arXiv)
    const papersMatch =
      text.match(/^(?:find|search|get|show|fetch)\s+(?:me\s+)?(?:latest\s+|new\s+|recent\s+)?(?:research\s+)?papers?(?:\s+(?:on|about|for))?\s*[:\-]?\s*(.*)$/i) ||
      text.match(/^latest\s+(?:research\s+)?papers?$/i);
    if (papersMatch) {
      commitUserMessage();
      const topic = (papersMatch[1] || '').trim();
      setEngine('papers');
      setPaperQuery(topic);
      if (!topic) {
        const list = await loadLatestPapers(true);
        replyAndContinue(
          list.length > 0
            ? `Loaded ${list.length} latest real-time papers from arXiv. Open Academic Papers to read them.`
            : 'No papers could be loaded right now. Please try again shortly.',
        );
        return true;
      }
      const list = await searchPapers(topic);
      replyAndContinue(
        list.length > 0
          ? `Found ${list.length} verified paper(s) on ${topic}. They are open in the Academic Papers tab.`
          : `I could not find papers on ${topic}. Try a broader topic.`,
      );
      return true;
    }

    // 7) Deep research report
    const researchMatch =
      text.match(/^(?:start\s+)?(?:deep\s+)?research\s+(?:on|about|for)\s+(.+)$/i) ||
      text.match(/^(?:analyze|deep[- ]?research)\s+(?:project\s+)?(?:idea\s+)?(.+)$/i);
    if (researchMatch) {
      commitUserMessage();
      const topic = researchMatch[1].trim();
      setEngine('research');
      setResearchTopic(topic);
      setResearchTech('');
      const ok = await runResearch(topic, '');
      replyAndContinue(
        ok
          ? `Deep research on ${topic} is ready in the Project Research tab with live verified academic papers.`
          : `I could not complete the research report on ${topic} right now. Please try again.`,
      );
      return true;
    }

    // 8) Device automation commands
    if (/^(?:enable|turn on|allow|start)\s+(?:device\s+)?notifications?$/i.test(text)) {
      commitUserMessage();
      const permission = await requestDeviceNotifications();
      replyAndContinue(
        permission === 'granted'
          ? 'Device notifications are now enabled with your permission.'
          : permission === 'unsupported'
          ? 'This browser does not support device notifications.'
          : 'Notification permission was not granted. You can allow it from the browser address bar.',
      );
      return true;
    }

    if (
      /^(?:export|add|sync)\s+(?:my\s+)?tasks?\s+to\s+(?:my\s+)?calendar$/i.test(text) ||
      /^(?:open|show)\s+(?:my\s+)?calendar$/i.test(text)
    ) {
      commitUserMessage();
      const ok = exportTasksToCalendar();
      replyAndContinue(
        ok
          ? 'I exported your open tasks as a calendar file. Open the downloaded dot ics file to add them to your device calendar.'
          : 'There are no open tasks to export to your calendar.',
      );
      return true;
    }

    if (/^share\s+(?:my\s+)?tasks?$/i.test(text)) {
      commitUserMessage();
      await shareTasksToDevice();
      replyAndContinue('I have prepared your task plan to share from this device.');
      return true;
    }

    if (/^(?:open|show|go to)\s+(?:the\s+)?(?:voice|voice ai)(?:\s+tab|\s+mode)?$/i.test(text)) {
      commitUserMessage();
      setEngine('voice');
      replyAndContinue('Voice AI is ready.');
      return true;
    }

    // Not a local automation command — let conversational AI answer.
    if (lower === 'stop' || lower === 'exit voice' || lower === 'end conversation') {
      commitUserMessage();
      endVoiceConversation();
      return true;
    }

    return false;
  };

  sendVoiceMessageRef.current = (text: string) => {
    void (async () => {
      const handled = await executeVoiceCommand(text);
      if (!handled) await sendChatMessage(text, { fromVoice: true });
    })();
  };

  // Helper to render formatted code blocks with copy button
  const renderMessageContent = (text: string, msgId: string) => {
    const parts = text.split(/(```[\s\S]*?```)/g);
    return (
      <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed">
        {parts.map((part, idx) => {
          if (part.startsWith('```') && part.endsWith('```')) {
            const inner = part.slice(3, -3);
            const firstLineBreak = inner.indexOf('\n');
            const langName = firstLineBreak >= 0 ? inner.slice(0, firstLineBreak).trim() || 'code' : 'code';
            const codeBody = firstLineBreak >= 0 ? inner.slice(firstLineBreak + 1) : inner;
            const blockId = `${msgId}-${idx}`;
            const isCopied = copiedCodeId === blockId;

            const isSvg = langName.toLowerCase() === 'svg' || codeBody.trim().startsWith('<svg');

            return (
              <div key={idx} className="rounded-xl overflow-hidden border border-[#1E293B] bg-[#070D18] my-2">
                {isSvg && (
                  <div
                    className="p-5 bg-white flex items-center justify-center overflow-x-auto border-b border-[#1E293B] min-h-[180px]"
                    dangerouslySetInnerHTML={{ __html: codeBody }}
                  />
                )}
                <div className="flex items-center justify-between px-3.5 py-1.5 bg-[#0B1320] border-b border-[#1E293B] text-[11px] font-mono text-[#94A3B8]">
                  <span className="flex items-center gap-1.5 text-[#2DD4BF]">
                    <FileCode className="w-3.5 h-3.5" />
                    {langName} {isSvg ? '(Rendered Visual Image)' : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(codeBody);
                      setCopiedCodeId(blockId);
                      setTimeout(() => setCopiedCodeId(null), 2000);
                    }}
                    className="inline-flex items-center gap-1 text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
                  >
                    {isCopied ? <Check className="w-3.5 h-3.5 text-[#2DD4BF]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{isCopied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
                <pre className="p-3.5 overflow-x-auto text-[12px] font-mono text-[#F1F5F9] leading-normal selection:bg-[#0F766E]">
                  <code>{codeBody}</code>
                </pre>
              </div>
            );
          }

          // Rich Markdown formatting: bold, italics, inline code, lists, tables, headings, links
          return (
            <React.Fragment key={idx}>
              {renderMarkdownText(part, `${msgId}-${idx}`)}
            </React.Fragment>
          );
        })}
      </div>
    );
  };

  if (!settings.enabled && !isOpen) {
    return null;
  }

  const currentQuestion = INTAKE_QUESTIONS[stepIdx];
  const totalQ = INTAKE_QUESTIONS.length;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            aria-label={`${assistantName} Assistant`}
            className={`flex flex-col bg-[#F7F9FC] border border-[#DCE3EE] rounded-2xl shadow-2xl overflow-hidden transition-all duration-300 ${
              isExpanded
                ? 'w-[calc(100vw-2rem)] sm:w-[940px] h-[86vh] max-h-[86vh]'
                : 'w-[calc(100vw-2rem)] sm:w-[490px] h-[640px] max-h-[84vh]'
            }`}
          >
            {/* Header */}
            <div className="bg-[#0B1320] text-white px-4 py-3 flex items-center justify-between gap-3 border-b border-[#1E293B] shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <BridgeMateMascotIcon className="w-8 h-8" />
                  <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#0B1320] ${isSpeaking ? 'bg-[#2DD4BF] animate-ping' : 'bg-[#2DD4BF]'}`} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-semibold text-white truncate">
                      {assistantName}
                    </p>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#121E30] text-[#2DD4BF] border border-[#2DD4BF]/30 font-bold">
                      AI Studio Pro
                    </span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8] truncate">
                    {isSpeaking ? 'Speaking reply...' : listening ? 'Listening to voice...' : 'Your Intelligent Project & Research Assistant'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Language Toggle */}
                <button
                  type="button"
                  onClick={() => setChatLang((l) => (l === 'en' ? 'ta' : 'en'))}
                  title="Switch Language: English / Tamil"
                  className="px-2 py-1 rounded-lg text-xs font-semibold bg-[#121E30] text-[#CBD5E1] hover:text-white border border-[#1E293B] transition-colors cursor-pointer"
                >
                  {chatLang === 'en' ? 'EN' : 'தமிழ்'}
                </button>

                {/* Voice Read Aloud Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) stopSpeaking();
                    setVoiceSpeak((v) => !v);
                  }}
                  title={voiceSpeak ? 'Voice TTS Enabled (Click to Mute)' : 'Enable Voice TTS'}
                  aria-label="Voice TTS Toggle"
                  className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                    voiceSpeak ? 'bg-[#0F766E]/40 text-[#2DD4BF] border-[#2DD4BF]/40' : 'text-[#94A3B8] border-transparent hover:bg-[#1E293B]'
                  }`}
                >
                  {voiceSpeak ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>

                {/* Expand / Minimize Toggle */}
                <button
                  type="button"
                  onClick={() => setIsExpanded((e) => !e)}
                  title={isExpanded ? 'Normal Mode' : 'Expanded Studio View'}
                  aria-label="Expand Widget"
                  className="hidden sm:inline-flex p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
                >
                  {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                </button>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => {
                    stopSpeaking();
                    onOpenChange(false);
                  }}
                  aria-label="Close BridgeMate"
                  className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-[#1E293B] transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modular Navigation Bar */}
            <div className="bg-[#0E1726] border-b border-[#1E293B] px-3 py-1.5 flex items-center gap-1 overflow-x-auto text-xs shrink-0 scrollbar-none">
              {[
                { id: 'chat' as const, label: 'Chat & Code', icon: MessageSquare },
                { id: 'voice' as const, label: 'Voice AI', icon: Mic },
                { id: 'tasks' as const, label: 'Task Automation', icon: ListTodo },
                { id: 'research' as const, label: 'Project Research', icon: Sparkles },
                { id: 'papers' as const, label: 'Academic Papers', icon: BookOpen },
                { id: 'order' as const, label: 'Order ₹0 Service', icon: Bot },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = engine === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setEngine(tab.id);
                      if (tab.id === 'order') onModeChange('website');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0F766E] text-white shadow-xs'
                        : 'text-[#94A3B8] hover:text-white hover:bg-[#1E293B]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Main Interactive Body */}
            <div className="flex-1 overflow-hidden flex flex-col bg-[#F7F9FC]">
              {/* ================= MODE 1: CHAT & CODE ASSISTANT ================= */}
              {engine === 'chat' && (
                <div className="flex-1 flex flex-col h-full overflow-hidden">
                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-2xl px-4 py-3 shadow-xs ${
                            m.role === 'user'
                              ? 'bg-[#0F766E] text-white rounded-br-xs'
                              : 'bg-white border border-[#DCE3EE] text-[#0F172A] rounded-bl-xs'
                          }`}
                        >
                          {renderMessageContent(m.text, m.id)}
                        </div>
                        <span className="text-[10px] text-[#64748B] mt-1 px-1">
                          {m.timestamp} {m.provider ? `· ${m.provider}` : ''}
                        </span>
                      </div>
                    ))}
                    {chatBusy && (
                      <div className="flex items-center gap-2 text-xs text-[#0F766E] bg-white border border-[#DCE3EE] rounded-xl px-3.5 py-2.5 max-w-[220px]">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#0F766E]" />
                        <span>BridgeMate is thinking...</span>
                      </div>
                    )}
                    <div ref={chatEndRef} />
                  </div>

                  {/* Quick Shortcut Chips */}
                  <div className="px-4 py-1.5 flex gap-1.5 overflow-x-auto text-[11px] bg-[#EEF3F8]/60 border-t border-[#DCE3EE] shrink-0">
                    {[
                      'Explain React Server Components',
                      'Generate Tailwind Navigation Bar',
                      'How to structure Student Project Architecture',
                      'Debug JavaScript Promise Error',
                    ].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => sendChatMessage(chip)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] text-[#334155] whitespace-nowrap hover:bg-[#DCE3EE] transition-colors cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>

                  {/* Input bar */}
                  <div className="p-3 bg-white border-t border-[#DCE3EE] shrink-0 space-y-2">
                    {chatError && (
                      <p className="text-xs text-red-600 px-1">{chatError}</p>
                    )}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        sendChatMessage();
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={chatLang === 'ta' ? 'கேள்வி அல்லது குறியீட்டை கேட்கவும்...' : 'Ask technical question, generate code, or debug...'}
                        className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs sm:text-sm bg-[#F7F9FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <button
                        type="button"
                        onClick={() => toggleVoiceInput((text) => setChatInput((prev) => (prev ? `${prev} ${text}` : text)))}
                        className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                          listening ? 'bg-red-500 text-white border-red-500 animate-pulse' : 'bg-[#EEF3F8] text-[#334155] border-[#CBD5E1] hover:bg-[#DCE3EE]'
                        }`}
                        title="Voice Input"
                      >
                        {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                      <button
                        type="submit"
                        disabled={!chatInput.trim() || chatBusy}
                        className="px-4 py-2.5 rounded-xl bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50 transition-colors flex items-center justify-center cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* ================= MODE 2: REAL-TIME VOICE ASSISTANT ================= */}
              {engine === 'voice' && (
                <div className="flex-1 p-4 sm:p-5 flex flex-col overflow-y-auto space-y-4">
                  <div className="flex flex-col items-center text-center space-y-3">
                    <button
                      type="button"
                      onClick={() => (voiceActive ? endVoiceConversation() : startVoiceConversation())}
                      className="relative w-24 h-24 rounded-full bg-[#0B1320] border-4 border-[#2DD4BF]/40 flex items-center justify-center shadow-xl cursor-pointer"
                      title={voiceActive ? 'End voice conversation' : 'Start voice conversation'}
                      aria-label={voiceActive ? 'End voice conversation' : 'Start voice conversation'}
                    >
                      <BridgeMateMascotIcon className="w-12 h-12" />
                      {(listening || isSpeaking || chatBusy) && (
                        <>
                          <span className="absolute inset-0 rounded-full border-2 border-[#2DD4BF] animate-ping" />
                          <span className="absolute -inset-2 rounded-full border border-[#2DD4BF]/40" />
                        </>
                      )}
                    </button>

                    <div className="space-y-1.5 max-w-sm">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                          listening
                            ? 'bg-red-50 text-red-600 border border-red-200'
                            : chatBusy
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : isSpeaking
                            ? 'bg-teal-50 text-[#0F766E] border border-teal-200'
                            : voiceActive
                            ? 'bg-[#EEF3F8] text-[#0F766E] border border-[#0F766E]/20'
                            : 'bg-[#EEF3F8] text-[#475569] border border-[#CBD5E1]/60'
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            listening
                              ? 'bg-red-500 animate-pulse'
                              : isSpeaking || chatBusy
                              ? 'bg-[#0F766E] animate-pulse'
                              : voiceActive
                              ? 'bg-[#0F766E]'
                              : 'bg-[#94A3B8]'
                          }`}
                        />
                        {listening
                          ? 'Listening'
                          : chatBusy
                          ? 'Thinking'
                          : isSpeaking
                          ? 'Speaking'
                          : voiceActive
                          ? 'Conversation Active'
                          : 'Voice Ready'}
                      </span>
                      <h3 className="font-display text-lg font-bold text-[#0F172A]">
                        {listening
                          ? 'Listening to You...'
                          : chatBusy
                          ? 'BridgeMate is Thinking...'
                          : isSpeaking
                          ? 'BridgeMate is Speaking'
                          : voiceActive
                          ? "Speak Naturally — I'm Listening"
                          : 'Voice Interaction Engine'}
                      </h3>
                      <p className="text-xs text-[#475569] leading-relaxed">
                        {listening
                          ? 'Speak naturally in English or Tamil (தமிழ்). Tap End Conversation anytime.'
                          : isSpeaking
                          ? 'Tap Interrupt & Ask to cut in and ask your next question immediately.'
                          : voiceActive
                          ? 'BridgeMate automatically listens, answers by voice, and continues the conversation.'
                          : 'Start a hands-free AI voice conversation in English or Tamil (தமிழ்). BridgeMate will listen, understand, reply aloud, and keep listening.'}
                      </p>
                    </div>

                    {voiceError && (
                      <div className="w-full max-w-md text-left text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                        {voiceError}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      {!voiceActive ? (
                        <button
                          type="button"
                          onClick={startVoiceConversation}
                          className="px-6 py-3.5 rounded-2xl text-sm font-bold flex items-center gap-2 shadow-lg bg-[#0F766E] text-white hover:bg-[#115E59] active:scale-95 transition-transform cursor-pointer"
                        >
                          <Mic className="w-5 h-5" />
                          <span>Start Voice Conversation</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={endVoiceConversation}
                          className="px-5 py-3 rounded-2xl text-sm font-bold flex items-center gap-2 shadow bg-[#0B1320] text-white border border-[#1E293B] hover:bg-[#1E293B] cursor-pointer"
                        >
                          <MicOff className="w-5 h-5" />
                          <span>End Conversation</span>
                        </button>
                      )}

                      {isSpeaking && (
                        <button
                          type="button"
                          onClick={interruptSpeech}
                          className="px-4 py-3 rounded-2xl text-xs font-semibold bg-white text-[#0F172A] border border-[#CBD5E1] hover:bg-[#EEF3F8] cursor-pointer"
                        >
                          Interrupt &amp; Ask
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Live transcript / conversation history */}
                  <div className="w-full max-w-md mx-auto bg-white border border-[#DCE3EE] rounded-xl p-3.5 space-y-2.5 text-left">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#0F172A]">Live Conversation</p>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        {chatLang === 'ta' ? 'தமிழ்' : 'English'}
                      </span>
                    </div>
                    <div className="max-h-44 overflow-y-auto space-y-2 pr-1">
                      {messages.slice(-4).map((m) => (
                        <div
                          key={`voice-msg-${m.id}`}
                          className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                        >
                          <p
                            className={`max-w-[88%] rounded-xl px-3 py-2 text-xs leading-relaxed whitespace-pre-line ${
                              m.role === 'user'
                                ? 'bg-[#0F766E] text-white'
                                : 'bg-[#F1F5F9] text-[#0F172A]'
                            }`}
                          >
                            {(() => {
                              const plain = toPlainText(m.text);
                              return plain.length > 280 ? `${plain.slice(0, 280)}…` : plain;
                            })()}
                          </p>
                        </div>
                      ))}
                      {voiceInterim && (
                        <div className="flex justify-end">
                          <p className="max-w-[88%] rounded-xl px-3 py-2 text-xs bg-[#EEF3F8] text-[#334155] italic">
                            {voiceInterim}…
                          </p>
                        </div>
                      )}
                      {listening && !voiceInterim && (
                        <p className="text-[11px] text-[#64748B]">Listening… start speaking now.</p>
                      )}
                      {chatBusy && (
                        <p className="text-[11px] text-[#0F766E] flex items-center gap-1.5">
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          BridgeMate is preparing your answer…
                        </p>
                      )}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void sendChatMessage(undefined, { fromVoice: voiceActive });
                      }}
                      className="flex items-center gap-1.5 pt-2 border-t border-[#DCE3EE]"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder={
                          chatLang === 'ta'
                            ? 'அல்லது இங்கே தட்டச்சு செய்யவும்...'
                            : 'Or type your question here...'
                        }
                        className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs bg-[#F7F9FC] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <button
                        type="submit"
                        disabled={!chatInput.trim() || chatBusy}
                        className="px-3 py-2 rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50 cursor-pointer"
                        aria-label="Send typed message"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </form>
                  </div>

                  <div className="w-full max-w-md mx-auto text-left bg-white p-3.5 rounded-xl border border-[#DCE3EE] text-[11px] space-y-2">
                    <p className="font-semibold text-[#0F172A]">Voice Capabilities &amp; Voice-to-Automation:</p>
                    <ul className="space-y-1 text-[#475569] list-disc list-inside">
                      <li>Hands-free AI voice conversation loop — listens, replies aloud, then listens again</li>
                      <li>Bilingual speech recognition &amp; natural voice synthesis (English &amp; Tamil)</li>
                      <li>Voice automation commands with your microphone permission — no hidden OS access</li>
                    </ul>
                    <div className="pt-1.5 border-t border-[#EEF3F8]">
                      <p className="font-semibold text-[#0F172A] mb-1">Try saying:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          '"Add task finish landing page"',
                          '"Complete task landing page"',
                          '"Plan sprint for AI attendance app"',
                          '"Deep research on crop disease detection"',
                          '"Find papers on transformers"',
                          '"Enable notifications"',
                          '"Export my tasks to calendar"',
                        ].map((example) => (
                          <span
                            key={example}
                            className="px-2 py-0.5 rounded-md bg-[#EEF3F8] text-[#0F766E] border border-[#DCE3EE] text-[10px] font-medium"
                          >
                            {example}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ================= MODE 3: AI TASK AUTOMATION & SPRINT PLANNER ================= */}
              {engine === 'tasks' && (
                <div className="flex-1 p-4 flex flex-col h-full overflow-y-auto space-y-3">
                  <div className="bg-white border border-[#DCE3EE] rounded-xl p-4 shadow-xs space-y-3 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Wand2 className="w-4 h-4 text-[#0F766E]" />
                        <h3 className="font-display text-sm font-bold text-[#0F172A]">
                          AI Task Automation &amp; Voice Control
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-[#0F766E] font-semibold shrink-0">
                        {tasks.filter((t) => t.status === 'Completed').length}/{tasks.length} Completed
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={taskPrompt}
                        onChange={(e) => setTaskPrompt(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleGenerateTasks();
                          }
                        }}
                        placeholder="Enter project goal (e.g. Build an E-commerce Cart in React)..."
                        className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <select
                        value={taskCount}
                        onChange={(e) => setTaskCount(Number(e.target.value))}
                        aria-label="Number of tasks to generate"
                        title="Number of tasks to generate"
                        className="px-2 py-2 rounded-lg border border-[#CBD5E1] text-xs bg-white text-[#334155]"
                      >
                        <option value={8}>8 tasks</option>
                        <option value={15}>15 tasks</option>
                        <option value={25}>25 tasks</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleGenerateTasks}
                        disabled={!taskPrompt.trim() || taskGenerating}
                        className="px-3.5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{taskGenerating ? 'Generating...' : 'Auto-Generate'}</span>
                      </button>
                    </div>

                    {taskError && (
                      <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-2">
                        {taskError}
                      </p>
                    )}

                    {/* Device / System automation with explicit permissions */}
                    <div className="rounded-xl bg-[#F7F9FC] border border-[#DCE3EE] p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-[#0F172A]">
                          Device Automation (runs with your permission on phone &amp; laptop)
                        </p>
                        <span className="text-[10px] text-[#64748B] font-mono">Auto-saved offline</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEngine('voice')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#0F766E]/30 bg-white text-[11px] font-semibold text-[#0F766E] hover:bg-[#EEF3F8] cursor-pointer"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>Voice Control</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void requestDeviceNotifications()}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            notifyPermission === 'granted'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                              : 'border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#EEF3F8]'
                          }`}
                        >
                          <span>
                            {notifyPermission === 'granted'
                              ? 'Notifications On'
                              : notifyPermission === 'denied'
                              ? 'Notifications Blocked'
                              : notifyPermission === 'unsupported'
                              ? 'Notifications N/A'
                              : 'Enable Notifications'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={exportTasksToCalendar}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#334155] hover:bg-[#EEF3F8] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export to Calendar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void shareTasksToDevice()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-[11px] font-semibold text-[#334155] hover:bg-[#EEF3F8] cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Share Tasks</span>
                        </button>
                      </div>
                      {notifyPermission === 'denied' && (
                        <p className="text-[10px] text-amber-700">
                          Notifications are blocked in browser site settings. Open the lock icon in the address bar and allow notifications, then try again.
                        </p>
                      )}
                      {automationStatus && (
                        <p className="text-[10px] text-[#0F766E] bg-teal-50 border border-teal-200 rounded-lg px-2.5 py-1.5">
                          {automationStatus}
                        </p>
                      )}
                      <p className="text-[10px] text-[#64748B] leading-relaxed">
                        BridgeMate only uses browser-approved permissions (microphone, notifications, calendar file download, share sheet). It never silently controls other apps on your device. Say &ldquo;Add task ...&rdquo;, &ldquo;Complete task ...&rdquo;, or &ldquo;Plan sprint for ...&rdquo; in Voice AI.
                      </p>
                    </div>
                  </div>

                  {/* Task Filter */}
                  <div className="flex items-center justify-between text-xs px-1 shrink-0">
                    <div className="flex gap-1.5 flex-wrap">
                      {(['all', 'To Do', 'In Progress', 'Completed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setTaskFilter(st)}
                          className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
                            taskFilter === st ? 'bg-[#0B1320] text-white' : 'bg-white border border-[#CBD5E1] text-[#334155]'
                          }`}
                        >
                          {st === 'all' ? 'All Tasks' : st}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm('Clear all tasks from the dashboard?')) {
                          setTasks([]);
                          setAutomationStatus('All tasks cleared.');
                        }
                      }}
                      className="text-[#64748B] hover:text-red-600 text-[11px] underline cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>

                  {/* Task List */}
                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                    {tasks.filter((t) => (taskFilter === 'all' ? true : t.status === taskFilter)).length === 0 && (
                      <div className="text-center text-xs text-[#64748B] bg-white border border-dashed border-[#CBD5E1] rounded-xl p-6">
                        No tasks in this view. Generate a plan above or say &ldquo;Add task ...&rdquo; in Voice AI.
                      </div>
                    )}
                    {tasks
                      .filter((t) => (taskFilter === 'all' ? true : t.status === taskFilter))
                      .map((task) => (
                        <div
                          key={task.id}
                          className="bg-white border border-[#DCE3EE] rounded-xl p-3.5 flex items-start justify-between gap-3 shadow-xs hover:border-[#0F766E]/40 transition-colors"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  task.priority === 'High'
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : task.priority === 'Medium'
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-blue-50 text-blue-700 border border-blue-200'
                                }`}
                              >
                                {task.priority}
                              </span>
                              <span className="text-[10px] font-mono text-[#64748B]">{task.category}</span>
                              <span className="text-[10px] text-[#94A3B8]">· {task.createdAt}</span>
                            </div>
                            <h4
                              className={`text-xs sm:text-sm font-semibold ${
                                task.status === 'Completed' ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'
                              }`}
                            >
                              {task.title}
                            </h4>
                            <p className="text-xs text-[#475569]">{task.description}</p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setTasks((prev) =>
                                  prev.map((item) =>
                                    item.id === task.id
                                      ? {
                                          ...item,
                                          status: item.status === 'Completed' ? 'To Do' : 'Completed',
                                        }
                                      : item
                                  )
                                );
                              }}
                              className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                                task.status === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                  : 'bg-[#F7F9FC] text-[#64748B] border-[#CBD5E1] hover:bg-[#EEF3F8]'
                              }`}
                              title="Toggle status"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setTasks((prev) => prev.filter((item) => item.id !== task.id))}
                              className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                              title="Delete task"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* ================= MODE 4: PROJECT RESEARCH ASSISTANT ================= */}
              {engine === 'research' && (
                <div className="flex-1 p-4 flex flex-col h-full overflow-hidden space-y-4">
                  <form onSubmit={handleGenerateResearch} className="bg-white border border-[#DCE3EE] rounded-xl p-4 shadow-xs space-y-3 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold text-[#0F172A] flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-[#0F766E]" />
                        Deep Research &amp; Architecture Report
                      </h3>
                      <span className="text-[10px] font-mono text-[#0F766E] bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                        Live arXiv Papers Included
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        value={researchTopic}
                        onChange={(e) => setResearchTopic(e.target.value)}
                        placeholder="Project Topic (e.g. AI Crop Disease Detector)"
                        className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <input
                        type="text"
                        value={researchTech}
                        onChange={(e) => setResearchTech(e.target.value)}
                        placeholder="Target Stack (e.g. React, Python Flask, PyTorch)"
                        className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs focus:ring-2 focus:ring-[#0F766E]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={researchBusy || !researchTopic.trim()}
                      className="w-full py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-50 transition-colors cursor-pointer flex items-center justify-center gap-2"
                    >
                      {researchBusy ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                      <span>{researchBusy ? 'Deep Research in Progress...' : 'Deep Research & Generate Report'}</span>
                    </button>
                  </form>

                  {researchError && <p className="text-xs text-red-600 px-1">{researchError}</p>}

                  {/* Research Report Display */}
                  <div className="flex-1 overflow-y-auto bg-white border border-[#DCE3EE] rounded-xl p-4 shadow-xs">
                    {researchReport ? (
                      <div className="space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-[#DCE3EE]">
                          <span className="font-mono text-xs font-bold text-[#0F766E]">
                            Deep Research Report
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(researchReport);
                              setAutomationStatus('Research report copied to clipboard.');
                            }}
                            className="inline-flex items-center gap-1 text-xs text-[#0F766E] hover:underline cursor-pointer font-medium"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Report</span>
                          </button>
                        </div>
                        <div className="text-xs sm:text-sm text-[#0F172A] leading-relaxed font-sans">
                          {renderMessageContent(researchReport, 'research-report')}
                        </div>

                        {researchPapers.length > 0 && (
                          <div className="pt-3 border-t border-[#DCE3EE] space-y-2">
                            <p className="text-xs font-bold text-[#0F766E] flex items-center gap-1.5">
                              <BookOpen className="w-3.5 h-3.5" />
                              Live Verified Research Papers (arXiv)
                            </p>
                            {researchPapers.map((p, idx) => (
                              <div key={`research-paper-${p.id}-${idx}`} className="bg-[#F7F9FC] border border-[#DCE3EE] rounded-lg p-2.5 space-y-1">
                                <p className="text-[11px] font-semibold text-[#0F172A] leading-snug">
                                  [{idx + 1}] {p.title}
                                </p>
                                <p className="text-[10px] text-[#64748B]">
                                  {p.authors.slice(0, 3).join(', ')} · {p.journalOrCategory} · {p.year}
                                </p>
                                <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px]">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEngine('chat');
                                      void sendChatMessage(`Please summarize and explain the key findings of this academic paper:\n"${p.title}"\nAbstract: ${p.abstract.slice(0, 400)}`);
                                    }}
                                    className="text-[#0F766E] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Wand2 className="w-3 h-3" />
                                    <span>Summarize with AI</span>
                                  </button>
                                  <a
                                    href={p.sourceLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#64748B] hover:text-[#0F172A] inline-flex items-center gap-1 font-medium"
                                  >
                                    <span>Paper Source</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                  {p.pdfUrl && (
                                    <a
                                      href={p.pdfUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[#0F766E] font-semibold inline-flex items-center gap-1"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>PDF</span>
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2 text-[#64748B]">
                        <BookOpen className="w-8 h-8 text-[#94A3B8]" />
                        <p className="text-xs">
                          Enter your project idea above to get a deep, real-time research report: problem statement, architecture design, development roadmap, learning resources, and live verified papers from arXiv.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ================= MODE 5: REAL-TIME ACADEMIC PAPERS (LIVE DAILY FEED) ================= */}
              {engine === 'papers' && (
                <div className="flex-1 p-4 flex flex-col h-full overflow-hidden space-y-3">
                  <div className="bg-white border border-[#DCE3EE] rounded-xl p-3.5 shadow-xs space-y-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <BookOpen className="w-4 h-4 text-[#0F766E] shrink-0" />
                        <h3 className="font-display text-sm font-bold text-[#0F172A] truncate">
                          Real-Time Academic Papers (arXiv Verified)
                        </h3>
                      </div>
                      <span className="text-[10px] font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-flex items-center gap-1 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Auto-updated Daily
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[10px] text-[#64748B]">
                        {papersSource === 'latest' ? (
                          <>
                            Showing the newest papers across AI, ML, NLP, CV &amp; Software Engineering
                            {papersUpdatedAt ? ` · Last updated ${formatFeedTime(papersUpdatedAt)}` : ''}
                          </>
                        ) : (
                          <>Showing search results for &ldquo;{paperQuery || 'your query'}&rdquo;</>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPaperQuery('');
                            void loadLatestPapers(true);
                          }}
                          disabled={papersRefreshing || papersLoading}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#0F766E]/30 text-[11px] font-semibold text-[#0F766E] hover:bg-[#EEF3F8] disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={`w-3 h-3 ${papersRefreshing ? 'animate-spin' : ''}`} />
                          <span>{papersSource === 'latest' ? 'Refresh Now' : 'Show Latest'}</span>
                        </button>
                      </div>
                    </div>

                    <form onSubmit={handleSearchPapers} className="flex gap-2">
                      <input
                        type="text"
                        value={paperQuery}
                        onChange={(e) => setPaperQuery(e.target.value)}
                        placeholder="Search topics, algorithms, or tech (e.g. Transformer Neural Networks)..."
                        className="flex-1 px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs focus:ring-2 focus:ring-[#0F766E]"
                      />
                      <button
                        type="submit"
                        disabled={papersLoading || !paperQuery.trim()}
                        className="px-4 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>{papersLoading ? 'Searching...' : 'Search'}</span>
                      </button>
                    </form>
                  </div>

                  {papersError && <p className="text-xs text-amber-800 bg-amber-50 p-2.5 rounded-lg border border-amber-200 shrink-0">{papersError}</p>}

                  {/* Papers List */}
                  <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                    {papersLoading && papers.length === 0 ? (
                      <div className="flex flex-col items-center justify-center text-center p-8 space-y-2 text-[#64748B]">
                        <RefreshCw className="w-6 h-6 animate-spin text-[#0F766E]" />
                        <p className="text-xs">Fetching the latest research papers from arXiv in real time...</p>
                      </div>
                    ) : papers.length > 0 ? (
                      papers.map((p) => (
                        <div key={p.id} className="bg-white border border-[#DCE3EE] rounded-xl p-4 shadow-xs space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#EEF3F8] text-[#0F766E] font-bold">
                              {p.journalOrCategory} · {p.year}
                            </span>
                            {p.pdfUrl && (
                              <a
                                href={p.pdfUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] hover:underline"
                              >
                                <Download className="w-3 h-3" />
                                <span>Download PDF</span>
                              </a>
                            )}
                          </div>

                          <h4 className="font-display text-sm font-bold text-[#0F172A] leading-snug">
                            {p.title}
                          </h4>

                          <p className="text-[11px] text-[#475569] font-medium">
                            Authors: {p.authors.slice(0, 4).join(', ')} {p.authors.length > 4 ? `+${p.authors.length - 4} more` : ''}
                          </p>

                          <p className="text-xs text-[#334155] leading-relaxed line-clamp-3">
                            {p.abstract}
                          </p>

                          <div className="pt-2 border-t border-[#EEF3F8] flex items-center justify-between text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                setEngine('chat');
                                void sendChatMessage(`Please summarize and explain the key findings of this academic paper:\n"${p.title}"\nAbstract: ${p.abstract.slice(0, 400)}`);
                              }}
                              className="text-[#0F766E] font-semibold hover:underline inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Wand2 className="w-3.5 h-3.5" />
                              <span>Summarize with AI</span>
                            </button>

                            <a
                              href={p.sourceLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#64748B] hover:text-[#0F172A] inline-flex items-center gap-1 font-medium"
                            >
                              <span>View Paper Source</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>
                      ))
                    ) : (
                      !papersLoading && (
                        <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-2 text-[#64748B]">
                          <BookOpen className="w-8 h-8 text-[#94A3B8]" />
                          <p className="text-xs">
                            No papers to display yet. Refresh the live daily feed, or search for research papers across Artificial Intelligence, Web Systems, Databases, Robotics, and Computer Science.
                          </p>
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* ================= MODE 6: ORDER ₹0 DIGITAL CRAFT SERVICE (PRESERVED) ================= */}
              {engine === 'order' && (
                <div className="flex-1 p-4 flex flex-col h-full overflow-y-auto space-y-4">
                  {stepIdx < totalQ ? (
                    <div className="bg-white border border-[#DCE3EE] rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between border-b border-[#DCE3EE] pb-2 text-xs">
                        <span className="font-mono font-bold text-[#0F766E]">{currentQuestion.hint}</span>
                        <span className="text-[#64748B]">{Math.round(((stepIdx + 1) / totalQ) * 100)}%</span>
                      </div>

                      <h3 className="font-display text-base font-bold text-[#0F172A]">
                        {currentQuestion.prompt}
                      </h3>

                      {currentQuestion.type === 'select' ? (
                        <select
                          value={intake[currentQuestion.key] as string}
                          onChange={(e) => setIntake({ ...intake, [currentQuestion.key]: e.target.value })}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs bg-[#F7F9FC]"
                        >
                          {services.map((s) => (
                            <option key={s.title} value={s.title}>
                              {s.title} (First Order: ₹0 Free)
                            </option>
                          ))}
                        </select>
                      ) : currentQuestion.type === 'textarea' ? (
                        <textarea
                          rows={3}
                          value={intake[currentQuestion.key] as string}
                          onChange={(e) => setIntake({ ...intake, [currentQuestion.key]: e.target.value })}
                          placeholder={currentQuestion.placeholder}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs bg-[#F7F9FC]"
                        />
                      ) : (
                        <input
                          type={currentQuestion.type}
                          value={intake[currentQuestion.key] as string}
                          onChange={(e) => setIntake({ ...intake, [currentQuestion.key]: e.target.value })}
                          placeholder={currentQuestion.placeholder}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs bg-[#F7F9FC]"
                        />
                      )}

                      {intakeError && <p className="text-xs text-red-600">{intakeError}</p>}

                      <div className="flex items-center justify-between pt-2">
                        <button
                          type="button"
                          disabled={stepIdx === 0}
                          onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                          className="px-3 py-2 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] disabled:opacity-40 cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIntakeError('');
                            setStepIdx((i) => i + 1);
                          }}
                          className="px-5 py-2 rounded-lg bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Review & Confirm */
                    <div className="bg-white border border-[#DCE3EE] rounded-xl p-5 shadow-xs space-y-4">
                      <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200 text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        <span><strong>₹0 Free First Order Eligible:</strong> All 11 intake details captured!</span>
                      </div>
                      <div className="space-y-2 text-xs text-[#334155]">
                        <p><strong>Name:</strong> {intake.name}</p>
                        <p><strong>Email:</strong> {intake.email}</p>
                        <p><strong>LinkedIn:</strong> {intake.linkedinProfileUrl}</p>
                        <p><strong>Service:</strong> {intake.websiteCategory}</p>
                        <p><strong>Description:</strong> {intake.projectDescription}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate('/request-project')}
                        className="w-full py-2.5 rounded-xl bg-[#0F766E] text-white text-xs font-semibold hover:bg-[#115E59] cursor-pointer"
                      >
                        Proceed to Final Review & Instant Submission
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Floating Mascot Trigger Button */}
      {!isOpen && (
        <motion.button
          type="button"
          onClick={() => onOpenChange(true)}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          aria-label="Open BridgeMate AI Assistant"
          className="glow-button group flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[#0B1320] text-white border border-[#2DD4BF]/40 shadow-2xl hover:border-[#2DD4BF] transition-all cursor-pointer"
        >
          <div className="relative">
            <BridgeMateMascotIcon className="w-7 h-7" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[#2DD4BF] animate-pulse" />
          </div>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-bold text-white tracking-tight flex items-center gap-1">
              <span>{assistantName}</span>
              <Sparkles className="w-3 h-3 text-[#2DD4BF]" />
            </p>
            <p className="text-[10px] text-[#2DD4BF] font-mono">
              AI Project & Research Guide
            </p>
          </div>
        </motion.button>
      )}
    </div>
  );
};
