import {
  DEFAULT_GLOBAL_MARKETPLACE_IDS,
  GLOBAL_FREELANCE_PLATFORMS,
  type AiAgentSettings,
  type FeaturedProjectsConfig,
  type FounderProfile,
  type FreelanceDistributionConfig,
  type HomepageConfig,
  type SiteConfig,
} from '../types/platform';

export const DEFAULT_HOMEPAGE_CONFIG: HomepageConfig = {
  heroHeadline: 'Your Ideas. Our Bridge. Endless Possibilities.',
  heroSubheading:
    'Connecting people’s ideas with digital solutions — websites, developer portfolios, technical decks, and public project showcases engineered with precision.',
  primaryCtaLabel: 'Start Your Project',
  primaryCtaLink: '/project-requirement',
  secondaryCtaLabel: 'Explore Services',
  secondaryCtaLink: '/services',
  heroImageUrl: '/src/assets/images/hero_bridge_studio_1797313573235.jpg',
  welcomeTitle: 'Web Development & Digital Craft',
  welcomeDescription:
    'Commission clean websites, personal portfolios, presentations, and custom builds.',
  whyTitle: 'Public Project Showcase',
  whyDescription:
    'Explore community project builds, latest programming opportunities, and practical tutorials.',
  sections: [
    { id: 'services', label: 'Featured Services & Free First Order', visible: true, order: 1 },
    { id: 'showcase', label: 'Featured Projects & Showcase', visible: true, order: 2 },
    { id: 'community', label: 'Community Highlights & Recent Posts', visible: true, order: 3 },
    { id: 'why', label: 'Why Choose IDEA BRIDGE & How It Works', visible: true, order: 4 },
    { id: 'developers', label: 'Featured Developers & Founder Profile', visible: true, order: 5 },
    { id: 'announcements', label: 'Latest Programs & Announcements', visible: true, order: 6 },
    { id: 'videos', label: 'Tutorials & Walkthroughs', visible: true, order: 7 },
    { id: 'contact', label: 'Client Enquiry CTA', visible: true, order: 8 },
  ],
};

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  brandName: 'ideabridge-mate',
  tagline: "Connecting people's ideas with digital solutions.",
  domainName: 'ideabridge-mate.vercel.app',
  adminNotificationEmail: 'db7059858@gmail.com',
  officialContactEmail: 'db7059858@gmail.com',
  independentDisclaimer:
    'ideabridge-mate is an independent digital services and developer connection platform. All listed programs, events, and showcases are independently verified before publication.',
  defaultPaidProjectPriceInr: 900,
  milestoneSplitCount: 3,
  thirdPartyDisclosure:
    'Domain registration, hosting subscriptions, and external third-party software licenses are billed directly by their respective providers and disclosed clearly before project kickoff. Zero hidden development charges.',
};

export const DEFAULT_FOUNDER_PUBLIC_PROFILE: FounderProfile = {
  fullName: 'Tharunesh Sakthikumar',
  designation: 'Founder of ideabridge-mate · Web Developer',
  brand: 'ideabridge-mate',
  brandStatement:
    'ideabridge-mate is built around a simple belief: every good idea deserves the opportunity to become something meaningful.',
  bio: 'Founder of ideabridge-mate and full-stack web developer focused on building accessible websites, developer portfolios, and digital tools for students and emerging teams.',
  aboutMe:
    'I founded IDEA BRIDGE to bridge the gap between ambitious ideas and practical web execution. Alongside delivering client websites, personal portfolios, presentation decks, and documentation, I build open learning tools like RATHIMA and RANKHOLDER and curate verified opportunities so creators can launch their first project without financial friction.',
  skills: [
    'React & TypeScript',
    'Node.js & Express',
    'PostgreSQL & REST APIs',
    'Responsive UI & Tailwind CSS',
    'Portfolio & Brand Systems',
    'Technical Documentation & PPT Design',
  ],
  technicalSkills: [
    'React & TypeScript',
    'Node.js & Express',
    'PostgreSQL & REST APIs',
    'Responsive UI & Tailwind CSS',
    'Portfolio & Brand Systems',
    'Technical Documentation & PPT Design',
  ],
  experience: [
    {
      role: 'Founder & Lead Web Developer',
      organization: 'IDEA BRIDGE',
      period: 'Present',
      summary:
        'Architecting the IDEA BRIDGE digital services platform, managing client websites, portfolios, presentations, and building a LinkedIn-verified project showcase and developer community.',
    },
    {
      role: 'Creator & Full-Stack Builder',
      organization: 'RATHIMA & RANKHOLDER Projects',
      period: 'Ongoing',
      summary:
        'Designed and shipped AI automation workflows in RATHIMA and structured aptitude, technical, and interview preparation tracks in RANKHOLDER.',
    },
  ],
  completedProjects: [
    {
      title: 'RATHIMA',
      category: 'AI Automation Platform',
      summary:
        'Voice-enabled AI automation workspace supporting conversational planning, voice-over narration, and modular task execution under IDEA BRIDGE.',
      techStack: 'React, TypeScript, Gemini Workflows, Speech Synthesis',
      demoUrl: 'https://radhima-idea-bridge-argent-inb4.vercel.app/',
      repoUrl: '',
      screenshotUrl: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_7.56.43_PM__4__884dac98.jpeg',
    },
    {
      title: 'RANKHOLDER',
      category: 'Career Preparation Platform',
      summary:
        'Company-specific preparation system covering Quantitative Aptitude, Technical topics, and live Interview simulation with transcript review.',
      techStack: 'React, TypeScript, Assessment Engine, Voice Simulation',
      demoUrl: 'https://placement-qjmu.onrender.com/',
      repoUrl: '',
      screenshotUrl: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_8.08.36_PM__2__0d8143bd.jpeg',
    },
  ],
  achievements: [
    'Founded IDEA BRIDGE with a First Eligible Project FREE (₹0) access policy for new creators',
    'Designed and deployed flagship live platforms RATHIMA and RANKHOLDER',
    'Additional achievements and milestones can be added anytime from the Admin Dashboard',
  ],
  githubProjects: [],
  developmentJourney:
    'Started by building accessible student portals and bespoke web systems, evolving into IDEA BRIDGE—where first-time clients launch their debut digital project free of charge while developers connect through verified project showcases and community collaboration.',
  vision:
    'Make professional digital craftsmanship accessible to every creator and organization through transparent pricing, LinkedIn-verified collaboration, and real project showcases.',
  photoUrl: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_6.49.42_PM_c38f62ac.jpeg',
  showContactPublicly: true,
  publicEmail: 'db7059858@gmail.com',
  publicPhone: '',
  publicLocation: 'Tamil Nadu, India',
  githubUrl: '',
  linkedinUrl: '',
  youtubeUrl: '',
  websiteUrl: '',
};

export const DEFAULT_AI_AGENT_SETTINGS: AiAgentSettings = {
  assistantName: 'BridgeMate',
  welcomeMessage:
    'Hi! I am BridgeMate, your IDEA BRIDGE intake assistant. Ask me about our Website, Portfolio, PPT (8–16 slides), and Document services, or start your project request step by step.',
  guidanceTone: 'Warm, concise, beginner-friendly, and structured.',
  voiceEnabledByDefault: false,
  enabled: true,
  customInstructions:
    'Ask one clear question at a time during project requirement collection. Remind customers that their first eligible order is FREE (₹0) and second+ orders follow transparent paid pricing, and LinkedIn verification is required for all project requests.',
};

export const DEFAULT_FEATURED_PROJECTS_CONFIG: FeaturedProjectsConfig = {
  rathima: {
    id: 'rathima',
    name: 'RATHIMA',
    category: 'AI Automation',
    shortDescription:
      'RATHIMA is an AI automation-focused project associated with IDEA BRIDGE supporting AI voice interaction, voice-over generation, modular automation workflows, and task management.',
    fullDescription:
      'RATHIMA is an AI automation-focused assistant and workflow workspace created under IDEA BRIDGE. It combines conversational AI, voice interaction, voice-over script narration, voice-triggered task actions, and modular planning boards to help builders turn concepts into structured execution.',
    logoUrl: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_7.56.43_PM__4__884dac98.jpeg',
    screenshots: [
      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_7.56.43_PM__4__884dac98.jpeg',
      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_7.56.43_PM__3__474024ee.jpeg',
      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_7.56.43_PM__5__5e416296.jpeg',
    ],
    technologyOverview: 'React, TypeScript, Gemini AI Workflows, Browser Speech & Voice-Over Synthesis, Modular Task Engine',
    demoUrl: 'https://radhima-idea-bridge-argent-inb4.vercel.app/',
    websiteUrl: 'https://radhima-idea-bridge-argent-inb4.vercel.app/',
  },
  rathimaWorkflowInstructions:
    'Act as RATHIMA, an AI automation and voice-enabled execution assistant. Turn user requests into clear automation workflows, concise voice-over scripts, or actionable tasks.',
  rankholder: {
    id: 'rankholder',
    name: 'RANKHOLDER',
    category: 'Career Preparation & AI Learning Platform',
    shortDescription:
      'An independent company-specific career preparation platform featuring structured Aptitude, Technical, and Interview rounds alongside an AI Preparation Agent.',
    fullDescription:
      'RANKHOLDER helps candidates prepare systematically for company-specific hiring workflows across Aptitude, Technical fundamentals, and HR/Interview rounds. Users choose a target company and job role, practice original AI-generated or admin-curated exercises with optional voice interaction, review detailed answer explanations, and track session progress.',
    logoUrl: '/assets/aistudio/WhatsApp_Image_2026-12-14_at_8.08.36_PM__2__0d8143bd.jpeg',
    screenshots: [
      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_8.08.36_PM__2__0d8143bd.jpeg',
      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_8.08.36_PM__1__0b63cd5b.jpeg',
      '/assets/aistudio/WhatsApp_Image_2026-12-14_at_8.08.36_PM_65dff80e.jpeg',
    ],
    technologyOverview: 'React, TypeScript, Gemini AI Assessment Engine, Voice Simulation & Live Transcript, Timed Aptitude Scoring',
    demoUrl: 'https://placement-qjmu.onrender.com/',
    websiteUrl: 'https://placement-qjmu.onrender.com/',
  },
  rankholderCompanies: ['Google', 'Microsoft', 'Zoho', 'Tata', 'Infosys'],
  rankholderAiQuestionSettings: {
    defaultQuestionCount: 5,
    enableVoiceInteraction: true,
    customInstructions:
      'Generate original practice questions inspired by publicly known job-role expectations and general engineering/aptitude topics. Never claim questions are leaked or confidential company interview questions.',
  },
};

export const DEFAULT_FREELANCE_DISTRIBUTION_CONFIG: FreelanceDistributionConfig = {
  autoDispatchEnabled: true,
  globalWebhookUrl: '',
  freelancerOAuthToken: '',
  defaultPlatforms: [...DEFAULT_GLOBAL_MARKETPLACE_IDS],
  platforms: Object.fromEntries(
    GLOBAL_FREELANCE_PLATFORMS.map((p) => [
      p.id,
      {
        enabled: true,
        webhookUrl: '',
      },
    ]),
  ),
};

