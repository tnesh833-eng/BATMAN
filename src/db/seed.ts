import { createPool, db } from './index.ts';
import { aptitudeQuestions, opportunityCategories, services, siteSettings } from './schema.ts';
import { eq, notInArray } from 'drizzle-orm';
import {
  DEFAULT_AI_AGENT_SETTINGS,
  DEFAULT_FEATURED_PROJECTS_CONFIG,
  DEFAULT_FOUNDER_PUBLIC_PROFILE,
  DEFAULT_FREELANCE_DISTRIBUTION_CONFIG,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SITE_CONFIG,
} from '../lib/defaults.ts';

export {
  DEFAULT_AI_AGENT_SETTINGS,
  DEFAULT_FEATURED_PROJECTS_CONFIG,
  DEFAULT_FOUNDER_PUBLIC_PROFILE,
  DEFAULT_FREELANCE_DISTRIBUTION_CONFIG,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SITE_CONFIG,
};

let hasSeededInProcess = false;

async function ensureShowcaseColumnsInPostgres(): Promise<void> {
  if (!process.env['SQL_HOST'] && !process.env['DATABASE_URL']) return;
  try {
    const pool = createPool();
    await pool.query(`
      ALTER TABLE showcase_projects
        ADD COLUMN IF NOT EXISTS freelance_permission_granted BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS freelance_platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS freelance_sync_status TEXT NOT NULL DEFAULT 'Not Requested',
        ADD COLUMN IF NOT EXISTS freelance_sync_details JSONB NOT NULL DEFAULT '[]'::jsonb;
      CREATE TABLE IF NOT EXISTS showcase_payment_passes (
        id SERIAL PRIMARY KEY,
        pass_code TEXT NOT NULL UNIQUE,
        actor_sub TEXT NOT NULL,
        normalized_email TEXT NOT NULL DEFAULT '',
        normalized_phone TEXT NOT NULL DEFAULT '',
        normalized_linkedin_url TEXT NOT NULL DEFAULT '',
        cycle_number INTEGER NOT NULL DEFAULT 1,
        amount_inr INTEGER NOT NULL DEFAULT 10,
        amount_paise INTEGER NOT NULL DEFAULT 1000,
        currency TEXT NOT NULL DEFAULT 'INR',
        credits_granted INTEGER NOT NULL DEFAULT 5,
        razorpay_order_id TEXT NOT NULL UNIQUE,
        razorpay_payment_id TEXT NOT NULL DEFAULT '',
        razorpay_signature TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'Created',
        paid_at TIMESTAMP,
        created_at TIMESTAMP NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      );
    `);
  } catch (err) {
    console.warn('Showcase schema check warning:', err);
  }
}

export const DEFAULT_CATEGORIES = [
  { slug: 'technology-announcements', name: 'Technology Announcements', description: 'Major technology releases, developer SDK updates, and platform launches.', sortOrder: 1 },
  { slug: 'student-opportunities', name: 'Student Opportunities', description: 'Internships, fellowships, campus ambassador programs, and student cohorts.', sortOrder: 2 },
  { slug: 'competitions', name: 'Competitions', description: 'Hackathons, coding challenges, and innovation contests.', sortOrder: 3 },
  { slug: 'events', name: 'Events', description: 'Developer meetups, conferences, demo days, and community summits.', sortOrder: 4 },
  { slug: 'workshops', name: 'Workshops', description: 'Hands-on training bootcamps and live technical workshops.', sortOrder: 5 },
  { slug: 'educational-updates', name: 'Educational Updates', description: 'Scholarships, certifications, and curated academic updates.', sortOrder: 6 },
];

export const DEFAULT_SERVICES = [
  {
    slug: 'project-development',
    title: 'Project Development',
    description: 'End-to-end engineering for academic capstones, software prototypes, automation tools, and full-stack technical builds with documentation.',
    basePriceInr: 1200,
    eligibleForFreeFirst: true,
    deliverables: ['Complete source code & architecture', 'Database & API integration', 'Testing & walkthrough guide', 'Deployment-ready handover'],
    sortOrder: 1,
    isActive: true,
  },
  {
    slug: 'website-development',
    title: 'Website Development',
    description: 'Clean, responsive, multi-page websites tailored for students, educators, startups, and growing organizations.',
    basePriceInr: 900,
    eligibleForFreeFirst: true,
    deliverables: ['Responsive desktop & mobile layout', 'Structured multi-page architecture', 'SEO metadata & sitemap setup', 'Contact & inquiry forms'],
    sortOrder: 2,
    isActive: true,
  },
  {
    slug: 'portfolio-development',
    title: 'Portfolio Development',
    description: 'Editorial personal portfolios for developers, designers, and students to showcase projects, case studies, and LinkedIn work.',
    basePriceInr: 600,
    eligibleForFreeFirst: true,
    deliverables: ['Personal story & project gallery', 'Interactive case study layout', 'Resume & LinkedIn integration', 'Fast static-ready deployment'],
    sortOrder: 3,
    isActive: true,
  },
  {
    slug: 'ppt-presentation-creation',
    title: 'PPT Presentation Creation',
    description: 'Structured 8 to 16 slide presentations with concise headings, crisp bullet points, visual cues, and reference alignment.',
    basePriceInr: 350,
    eligibleForFreeFirst: true,
    deliverables: ['Strictly 8–16 well-paced slides', 'Short clear professional bullet points', 'Relevant diagram & image suggestions', 'Editable outline & presentation export'],
    sortOrder: 4,
    isActive: true,
  },
  {
    slug: 'document-writing-creation',
    title: 'Document Writing & Creation',
    description: 'Polished project reports, technical documentation, SRS briefs, resumes, and structured academic or business documents.',
    basePriceInr: 350,
    eligibleForFreeFirst: true,
    deliverables: ['Clean typography & section hierarchy', 'Executive summary & diagrams', 'Academic or client-ready formatting', 'Revision & handover support'],
    sortOrder: 5,
    isActive: true,
  },
  {
    slug: 'custom-website-development',
    title: 'Custom Website Development / Build My Website',
    description: 'Tailored full-stack web applications and guided Build My Website creation with custom workflows, dashboards, and dedicated launch support.',
    basePriceInr: 1500,
    eligibleForFreeFirst: true,
    deliverables: ['Custom frontend & backend APIs', 'Database & role-based admin panels', 'Guided requirement scoping', '3-milestone plan on repeat builds'],
    sortOrder: 6,
    isActive: true,
  },
];

export async function ensureBaselineSeed(): Promise<void> {
  if (hasSeededInProcess) return;
  try {
    await ensureShowcaseColumnsInPostgres();

    for (const cat of DEFAULT_CATEGORIES) {
      await db
        .insert(opportunityCategories)
        .values(cat)
        .onConflictDoNothing({ target: opportunityCategories.slug });
    }

    // Keep the 6 specified IDEA BRIDGE Service Categories active
    const keptSlugs = DEFAULT_SERVICES.map((s) => s.slug);
    await db
      .update(services)
      .set({ isActive: false, updatedAt: new Date() })
      .where(notInArray(services.slug, keptSlugs));

    for (const svc of DEFAULT_SERVICES) {
      await db
        .insert(services)
        .values(svc)
        .onConflictDoUpdate({
          target: services.slug,
          set: {
            title: svc.title,
            description: svc.description,
            deliverables: svc.deliverables,
            eligibleForFreeFirst: svc.eligibleForFreeFirst,
            sortOrder: svc.sortOrder,
            isActive: true,
          },
        });
    }

    const defaults: Array<{ key: string; value: Record<string, unknown> }> = [
      { key: 'homepage', value: DEFAULT_HOMEPAGE_CONFIG as unknown as Record<string, unknown> },
      { key: 'site', value: DEFAULT_SITE_CONFIG as unknown as Record<string, unknown> },
      { key: 'founder_profile', value: DEFAULT_FOUNDER_PUBLIC_PROFILE as unknown as Record<string, unknown> },
      { key: 'ai_agent_settings', value: DEFAULT_AI_AGENT_SETTINGS as unknown as Record<string, unknown> },
      { key: 'featured_projects_config', value: DEFAULT_FEATURED_PROJECTS_CONFIG as unknown as Record<string, unknown> },
      { key: 'freelance_config', value: DEFAULT_FREELANCE_DISTRIBUTION_CONFIG as unknown as Record<string, unknown> },
    ];

    for (const item of defaults) {
      const existing = await db
        .select({ id: siteSettings.id, value: siteSettings.value })
        .from(siteSettings)
        .where(eq(siteSettings.key, item.key))
        .limit(1);

      if (existing.length === 0) {
        await db.insert(siteSettings).values({
          key: item.key,
          value: item.value,
        });
      } else if (
        item.key === 'homepage' &&
        (existing[0].value?.primaryCtaLink === '/career-launchpad' ||
          existing[0].value?.primaryCtaLink === '/opportunities' ||
          existing[0].value?.heroHeadline === 'Websites, Portfolios & Digital Craft Built for Real Ideas.' ||
          !Array.isArray(existing[0].value?.sections) ||
          (existing[0].value.sections as Array<{ id?: string }>).some(
            (s) => s.id === 'career-launchpad' || s.id === 'opportunities',
          ) ||
          !(existing[0].value.sections as Array<{ id?: string }>).some((s) => s.id === 'free-offer'))
      ) {
        await db
          .update(siteSettings)
          .set({
            value: DEFAULT_HOMEPAGE_CONFIG as unknown as Record<string, unknown>,
            updatedAt: new Date(),
          })
          .where(eq(siteSettings.key, 'homepage'));
      } else if (item.key === 'site') {
        const val = existing[0].value || {};
        const legacyEmail = ['tnesh833', 'gmail.com'].join('@');
        const currentBrand = String(val.brandName || '').trim();
        const needsBrandRename =
          !currentBrand ||
          currentBrand === 'IDEA BRIDGE' ||
          currentBrand === 'IdeaBridge' ||
          currentBrand === 'ideabridge1' ||
          currentBrand === 'brigemate';
        const currentDomain = String(val.domainName || '').trim();
        const needsDomainRename =
          !currentDomain ||
          currentDomain === 'ideabridge.platform' ||
          currentDomain === 'ideabridge1.vercel.app' ||
          currentDomain === 'brigemate.vercel.app';
        if (
          val.adminNotificationEmail === legacyEmail ||
          val.officialContactEmail === legacyEmail ||
          needsBrandRename ||
          needsDomainRename
        ) {
          await db
            .update(siteSettings)
            .set({
              value: {
                ...val,
                ...(needsBrandRename ? { brandName: DEFAULT_SITE_CONFIG.brandName } : {}),
                ...(needsDomainRename ? { domainName: DEFAULT_SITE_CONFIG.domainName } : {}),
                adminNotificationEmail:
                  val.adminNotificationEmail === legacyEmail
                    ? 'db7059858@gmail.com'
                    : val.adminNotificationEmail,
                officialContactEmail:
                  val.officialContactEmail === legacyEmail
                    ? 'db7059858@gmail.com'
                    : val.officialContactEmail,
              },
              updatedAt: new Date(),
            })
            .where(eq(siteSettings.key, 'site'));
        }
      } else if (item.key === 'founder_profile') {
        const val = existing[0].value || {};
        const legacyEmail = ['tnesh833', 'gmail.com'].join('@');
        const needsPhoto =
          val.photoUrl === '/src/assets/images/about_founder_studio_1797251770916.jpg';
        const needsEmail = val.publicEmail === legacyEmail;
        if (needsPhoto || needsEmail) {
          await db
            .update(siteSettings)
            .set({
              value: {
                ...val,
                photoUrl: needsPhoto ? DEFAULT_FOUNDER_PUBLIC_PROFILE.photoUrl : val.photoUrl,
                publicEmail: needsEmail ? 'db7059858@gmail.com' : val.publicEmail,
              },
              updatedAt: new Date(),
            })
            .where(eq(siteSettings.key, 'founder_profile'));
        }
      }
    }

    const existingAptitude = await db.select({ id: aptitudeQuestions.id }).from(aptitudeQuestions).limit(1);
    if (existingAptitude.length === 0) {
      await db.insert(aptitudeQuestions).values([
        {
          companyName: 'General',
          topic: 'Quantitative Aptitude',
          difficulty: 'Medium',
          questionText:
            'A software build team completes 40% of a sprint in 4 days with 6 engineers working at equal pace. At the same rate per engineer, how many total days will 4 engineers take to complete the entire sprint from start to finish?',
          options: ['12 days', '15 days', '16 days', '18 days'],
          correctOptionIndex: 1,
          explanation:
            '6 engineers do 40% (0.4) in 4 days -> 24 engineer-days for 40%, so full sprint = 24 / 0.4 = 60 engineer-days. With 4 engineers: 60 / 4 = 15 days.',
          isActive: true,
        },
        {
          companyName: 'General',
          topic: 'Logical Reasoning',
          difficulty: 'Medium',
          questionText:
            'In a server cluster, Service A depends on Service B, and Service C starts only after Service A passes health checks. If Service B fails to boot, which statement must be true?',
          options: [
            'Service C runs normally in isolation',
            'Service A starts but Service C stalls',
            'Neither Service A nor Service C reaches healthy completion',
            'Service B restarts automatically from Service C',
          ],
          correctOptionIndex: 2,
          explanation:
            'Because A depends on B and C requires A to pass health checks, a failure in B prevents A from completing, which prevents C from starting.',
          isActive: true,
        },
      ]);
    }

    hasSeededInProcess = true;
  } catch (error) {
    console.error('Baseline seed failed:', error);
  }
}
