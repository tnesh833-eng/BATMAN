import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq, ilike, inArray, notInArray, or, sql } from 'drizzle-orm';
import { Type } from '@google/genai';
import { db } from './src/db/index.ts';
import {
  adminNotifications,
  announcements,
  aptitudeQuestions,
  callBookings,
  clientInquiries,
  communityPostComments,
  communityPostLikes,
  communityPosts,
  contactMessages,
  customerOrders,
  linkedinUsers,
  opportunities,
  opportunityCategories,
  paymentMilestones,
  portfolioProjects,
  profiles,
  projectRequirements,
  services,
  showcaseInquiries,
  showcasePaymentPasses,
  showcaseProjects,
  siteSettings,
  videoComments,
  videoLikes,
  videos,
  visitorLogs,
  websiteProjects,
} from './src/db/schema.ts';
import {
  DEFAULT_AI_AGENT_SETTINGS,
  DEFAULT_FEATURED_PROJECTS_CONFIG,
  DEFAULT_FOUNDER_PUBLIC_PROFILE,
  DEFAULT_HOMEPAGE_CONFIG,
  DEFAULT_SITE_CONFIG,
  ensureBaselineSeed,
} from './src/db/seed.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  extractYouTubeId,
  isValidEmail,
  isValidHttpUrl,
  isValidPhone,
  normalizeEmailForDuplicateCheck,
  normalizeLinkedInUrlForDuplicateCheck,
  normalizePhoneForDuplicateCheck,
  sanitizeHttpUrl,
  sanitizeLinkedInProfileUrl,
  sanitizeLocalOrHttpUrl,
  slugify,
} from './src/lib/validation.ts';
import {
  clearLinkedInSession,
  consumeOAuthState,
  createLinkedInSession,
  createOAuthState,
  getAppOrigin,
  getLinkedInUserFromRequest,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
} from './src/lib/oauthHelpers.ts';
import { getGeminiClient } from './src/lib/gemini-server.ts';
import {
  callAiCompletion,
  getLatestAcademicPapers,
  searchAcademicPapers,
  type AcademicPaper,
} from './src/lib/ai-assistant-server.ts';
import {
  FOUNDER_EMAIL,
  hasHttpEmailProvider,
  sendAdminCallBookingEmail,
  sendAdminContactEmail,
  sendAdminInquiryEmail,
  sendAdminRequirementEmail,
  sendAdminShowcaseEmail,
  sendShowcaseProjectInquiryEmail,
} from './src/lib/email-server.ts';
import {
  SPREADSHEET_META,
  formatInquiryForSheet,
  formatRequirementForSheet,
  formatShowcaseForSheet,
  getStoredSheetsConfig,
  provisionAllThreeSpreadsheets,
  syncPendingRecordsToGoogleSheets,
} from './src/lib/sheets-server.ts';
import { generateCsvString, generateXlsxBuffer } from './src/lib/export-server.ts';
import {
  buildMarketplaceListingPayload,
  dispatchFreelanceDistribution,
  getStoredFreelanceConfig,
  normalizeSelectedFreelancePlatforms,
  sanitizeFreelanceConfigForAdmin,
} from './src/lib/freelance-server.ts';
import { DEFAULT_GLOBAL_MARKETPLACE_IDS } from './src/types/platform.ts';
import {
  createRazorpayShowcaseOrder,
  getCustomerShowcaseQuota,
  getRazorpayAdminStatus,
  getShowcaseActorSub,
  signShowcaseActorToken,
  testRazorpayAdminConnection,
  verifyRazorpaySignature,
} from './src/lib/razorpay-showcase.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const uploadsDir = process.env.VERCEL
  ? path.join('/tmp', 'uploads')
  : path.resolve(__dirname, 'uploads');
try {
  fs.mkdirSync(uploadsDir, { recursive: true });
} catch (err) {
  console.error('Failed to create uploads directory:', err);
}

const app = express();
app.set('trust proxy', 1);
app.use(cookieParser());
app.use(express.json({ limit: '6mb' }));

async function dispatchNotificationEmail<T>(promise: Promise<T>, label: string): Promise<T | undefined> {
  const guarded = promise.catch((err) => {
    console.error(`${label}:`, err);
    return undefined;
  });
  if (hasHttpEmailProvider() || process.env['VERCEL']) {
    // HTTP email APIs respond quickly, and Vercel functions need the request kept alive for delivery.
    return await guarded;
  } else {
    // SMTP can be slow/blocked on some hosts (e.g. free Render); don't delay the user response.
    void guarded;
    return undefined;
  }
}

// ==========================================
// FILE UPLOAD STORAGE & SECURITY
// ==========================================
const ALLOWED_IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const ALLOWED_DOC_EXT = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt']);
const ALLOWED_VIDEO_EXT = new Set(['.mp4', '.webm', '.mov']);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `${crypto.randomBytes(16).toString('hex')}${ext}`);
  },
});

const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 60 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const kind = String(req.query.kind ?? 'auto').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    const isImg = ALLOWED_IMAGE_EXT.has(ext) && mime.startsWith('image/');
    const isDoc =
      ALLOWED_DOC_EXT.has(ext) &&
      (mime.startsWith('application/') || mime.startsWith('text/'));
    const isVid = ALLOWED_VIDEO_EXT.has(ext) && mime.startsWith('video/');

    if (kind === 'image' && isImg) return cb(null, true);
    if (kind === 'document' && (isDoc || isImg)) return cb(null, true);
    if (kind === 'video' && isVid) return cb(null, true);
    if (kind === 'auto' && (isImg || isDoc || isVid)) return cb(null, true);

    cb(new Error('Unsupported file format. Upload PNG/JPG/WEBP images, PDF/DOC/PPT documents, or MP4/WEBM/MOV videos.'));
  },
});

app.get('/uploads/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || safeName !== req.params.filename) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(uploadsDir, safeName);
  if (!resolved.startsWith(uploadsDir + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.sendFile(resolved);
});

app.post('/api/uploads', (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`upload:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Too many uploads. Please wait a minute.' });
    return;
  }

  uploadMiddleware.single('file')(req, res, (err: unknown) => {
    if (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'File upload rejected.',
      });
      return;
    }
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'No file selected for upload.' });
      return;
    }

    const kind = String(req.query.kind ?? 'auto').toLowerCase();
    const ext = path.extname(file.originalname || '').toLowerCase();

    // Reject .env files and files containing credentials
    if (ext === '.env') {
      fs.unlink(file.path, () => {});
      res.status(400).json({ error: 'Environment file (.env) is not allowed for upload.' });
      return;
    }

    // Check file content for credential patterns
    const fileContent = String(file.buffer ?? '');
    const credentialPatterns = [
      /[Aa][Pp][Ii]?[. ]?[Kk][Ee][Yy].*[:=][^\s]+/g,
      /[Tt][Oo][KK][Ee][Nn].*[:=][^\s]+/g,
      /[Ss][Ee][Cc][Rr][Ee][Tt].*[:=][^\s]+/g,
      /[Dd][Ee][Vv][].*[:=][^\s]+/g,
    ];
    for (const pattern of credentialPatterns) {
      if (pattern.test(fileContent)) {
        fs.unlink(file.path, () => {});
        res.status(400).json({ error: 'File contains sensitive credentials and cannot be uploaded.' });
        return;
      }
    }

    const maxBytes = ALLOWED_VIDEO_EXT.has(ext)
      ? 60 * 1024 * 1024
      : ALLOWED_DOC_EXT.has(ext)
        ? 15 * 1024 * 1024
        : 5 * 1024 * 1024;

    if (file.size > maxBytes || (kind === 'image' && file.size > 5 * 1024 * 1024)) {
      fs.unlink(file.path, () => {});
      res.status(400).json({ error: 'File exceeds allowed size limit.' });
      return;
    }

    res.status(201).json({
      url: `/uploads/${file.filename}`,
      name: file.originalname,
      size: file.size,
      mimeType: file.mimetype,
    });
  });
});

// Simple in-memory sliding-window rate limiter for public write endpoints
const rateLimitMap = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests = 20, windowMs = 60_000): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(key, timestamps);
  return true;
}

function sanitizeImageInput(input: unknown): string {
  const val = String(input ?? '').trim();
  if (!val) return '';
  if (/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(val) && val.length < 1_500_000) {
    return val;
  }
  return sanitizeLocalOrHttpUrl(val);
}

function getSafeFounderPublic(raw: Record<string, unknown>) {
  const showContact = Boolean(raw.showContactPublicly);
  const rawSkills = Array.isArray(raw.skills)
    ? raw.skills
    : Array.isArray(raw.technicalSkills)
      ? raw.technicalSkills
      : [];
  const skills =
    rawSkills.length > 0
      ? rawSkills.map((s) => String(s)).filter(Boolean)
      : DEFAULT_FOUNDER_PUBLIC_PROFILE.skills ?? [];

  const experience =
    Array.isArray(raw.experience) && raw.experience.length > 0
      ? raw.experience.map((item: Record<string, unknown>) => ({
          role: String(item?.role ?? ''),
          organization: String(item?.organization ?? ''),
          period: String(item?.period ?? ''),
          summary: String(item?.summary ?? ''),
        }))
      : DEFAULT_FOUNDER_PUBLIC_PROFILE.experience ?? [];

  const completedProjects =
    Array.isArray(raw.completedProjects) && raw.completedProjects.length > 0
      ? raw.completedProjects.map((item: Record<string, unknown>) => ({
          title: String(item?.title ?? ''),
          category: String(item?.category ?? ''),
          summary: String(item?.summary ?? ''),
          techStack: String(item?.techStack ?? ''),
          demoUrl: sanitizeHttpUrl(String(item?.demoUrl ?? '')),
          repoUrl: sanitizeHttpUrl(String(item?.repoUrl ?? '')),
          screenshotUrl: sanitizeImageInput(item?.screenshotUrl),
        }))
      : DEFAULT_FOUNDER_PUBLIC_PROFILE.completedProjects ?? [];

  const achievements =
    Array.isArray(raw.achievements) && raw.achievements.length > 0
      ? raw.achievements.map((a) => String(a)).filter(Boolean)
      : DEFAULT_FOUNDER_PUBLIC_PROFILE.achievements ?? [];

  const githubProjects = Array.isArray(raw.githubProjects)
    ? raw.githubProjects.map((p: Record<string, unknown>) => ({
        name: String(p?.name ?? ''),
        description: String(p?.description ?? ''),
        repoUrl: sanitizeHttpUrl(String(p?.repoUrl ?? '')),
        demoUrl: sanitizeHttpUrl(String(p?.demoUrl ?? '')),
        techStack: String(p?.techStack ?? ''),
      }))
    : [];

  return {
    fullName: String(raw.fullName ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.fullName),
    designation: String(raw.designation ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.designation),
    brand: String(raw.brand ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.brand),
    brandStatement: String(raw.brandStatement ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.brandStatement),
    bio: String(raw.bio ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.bio),
    aboutMe: String(raw.aboutMe ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.aboutMe ?? ''),
    skills,
    technicalSkills: skills,
    experience,
    completedProjects,
    achievements,
    githubProjects,
    developmentJourney: String(raw.developmentJourney ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.developmentJourney),
    vision: String(raw.vision ?? DEFAULT_FOUNDER_PUBLIC_PROFILE.vision),
    photoUrl: sanitizeImageInput(raw.photoUrl) || DEFAULT_FOUNDER_PUBLIC_PROFILE.photoUrl,
    showContactPublicly: showContact,
    publicEmail: showContact ? String(raw.publicEmail ?? '') : '',
    publicPhone: showContact ? String(raw.publicPhone ?? '') : '',
    publicLocation: showContact ? String(raw.publicLocation ?? '') : '',
    githubUrl: sanitizeHttpUrl(String(raw.githubUrl ?? '')),
    linkedinUrl: sanitizeHttpUrl(String(raw.linkedinUrl ?? '')),
    youtubeUrl: sanitizeHttpUrl(String(raw.youtubeUrl ?? '')),
    websiteUrl: sanitizeHttpUrl(String(raw.websiteUrl ?? '')),
  };
}

async function getSettingsMap() {
  const rows = await db.select().from(siteSettings);
  const map: Record<string, Record<string, unknown>> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  const rawFeatured = (map.featured_projects_config ?? {}) as Partial<typeof DEFAULT_FEATURED_PROJECTS_CONFIG>;
  const featuredProjects = {
    ...DEFAULT_FEATURED_PROJECTS_CONFIG,
    ...rawFeatured,
    rathima: {
      ...DEFAULT_FEATURED_PROJECTS_CONFIG.rathima,
      ...(rawFeatured.rathima ?? {}),
    },
    rankholder: {
      ...DEFAULT_FEATURED_PROJECTS_CONFIG.rankholder,
      ...(rawFeatured.rankholder ?? {}),
    },
    rankholderCompanies:
      Array.isArray(rawFeatured.rankholderCompanies) && rawFeatured.rankholderCompanies.length > 0
        ? rawFeatured.rankholderCompanies
        : DEFAULT_FEATURED_PROJECTS_CONFIG.rankholderCompanies,
    rankholderAiQuestionSettings: {
      ...DEFAULT_FEATURED_PROJECTS_CONFIG.rankholderAiQuestionSettings,
      ...(rawFeatured.rankholderAiQuestionSettings ?? {}),
    },
  };

  const mergedHomepage = { ...DEFAULT_HOMEPAGE_CONFIG, ...(map.homepage ?? {}) };
  if (
    typeof mergedHomepage.heroImageUrl === 'string' &&
    (mergedHomepage.heroImageUrl.includes('hero_idea_bridge_') ||
      mergedHomepage.heroImageUrl.includes('neat-developer-desk') ||
      mergedHomepage.heroImageUrl.includes('hero-developer-coding'))
  ) {
    mergedHomepage.heroImageUrl = DEFAULT_HOMEPAGE_CONFIG.heroImageUrl;
  }

  return {
    homepage: mergedHomepage,
    site: { ...DEFAULT_SITE_CONFIG, ...(map.site ?? {}) },
    founderProfile: getSafeFounderPublic({ ...DEFAULT_FOUNDER_PUBLIC_PROFILE, ...(map.founder_profile ?? {}) }),
    founderRaw: { ...DEFAULT_FOUNDER_PUBLIC_PROFILE, ...(map.founder_profile ?? {}) },
    aiAgentSettings: { ...DEFAULT_AI_AGENT_SETTINGS, ...(map.ai_agent_settings ?? {}) },
    featuredProjects,
  };
}

function getFounderContact(settings: { founderRaw?: { publicEmail?: string; fullName?: string }; site?: { adminNotificationEmail?: string } }) {
  const email =
    String(settings.founderRaw?.publicEmail || '').trim() ||
    (process.env['FOUNDER_EMAIL'] ?? '').trim() ||
    String(settings.site?.adminNotificationEmail || '').trim() ||
    process.env['ADMIN_EMAIL'] ||
    'db7059858@gmail.com';
  const name = String(settings.founderRaw?.fullName || '').trim() || 'Tharunesh Sakthikumar';
  return { email, name };
}

function isNonExpired(expiresAt: string): boolean {
  if (!expiresAt) return true;
  const parsed = Date.parse(expiresAt);
  if (Number.isNaN(parsed)) return true;
  const todayEnd = new Date();
  todayEnd.setHours(0, 0, 0, 0);
  return parsed >= todayEnd.getTime();
}

async function getFirebaseActorFromRequest(
  req: Request,
): Promise<{ isAdmin: boolean; uid: string; email: string }> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { isAdmin: false, uid: '', email: '' };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return { isAdmin: false, uid: '', email: '' };
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').toLowerCase();
    const defaultAdmin = (process.env['ADMIN_EMAIL'] || 'db7059858@gmail.com').toLowerCase();
    let isAdmin = email !== '' && email === defaultAdmin;
    if (!isAdmin) {
      const rows = await db
        .select({ role: profiles.role })
        .from(profiles)
        .where(eq(profiles.uid, decoded.uid))
        .limit(1);
      isAdmin = rows[0]?.role === 'admin';
    }
    return { isAdmin, uid: decoded.uid, email };
  } catch {
    return { isAdmin: false, uid: '', email: '' };
  }
}

async function isFirebaseAdminRequest(req: Request): Promise<boolean> {
  const actor = await getFirebaseActorFromRequest(req);
  return actor.isAdmin;
}

// ==========================================
// ORDER PRICING & ANTI-DUPLICATE ENGINE
// ==========================================
async function evaluateCustomerOrderPricing(params: {
  linkedinSub?: string;
  linkedinProfileUrl?: string;
  email?: string;
  phone?: string;
  serviceCategory?: string;
}) {
  const linkedinSub = String(params.linkedinSub ?? '').trim();
  const normLinkedin = normalizeLinkedInUrlForDuplicateCheck(params.linkedinProfileUrl);
  const normEmail = normalizeEmailForDuplicateCheck(params.email);
  const normPhone = normalizePhoneForDuplicateCheck(params.phone);
  const category = String(params.serviceCategory ?? '').trim();

  const settings = await getSettingsMap();
  const activeSvcs = await db.select().from(services).where(eq(services.isActive, true));
  const matchedService =
    activeSvcs.find((s) => s.title.toLowerCase() === category.toLowerCase()) ||
    activeSvcs.find((s) => s.slug === slugify(category)) ||
    null;

  const basePriceInr =
    matchedService?.basePriceInr ??
    Number(settings.site.defaultPaidProjectPriceInr || 900);
  const serviceEligibleForFree = matchedService ? matchedService.eligibleForFreeFirst : true;

  const matchConditions = [];
  if (linkedinSub) matchConditions.push(eq(customerOrders.linkedinSub, linkedinSub));
  if (normLinkedin) matchConditions.push(eq(customerOrders.normalizedLinkedinUrl, normLinkedin));
  if (normEmail) matchConditions.push(eq(customerOrders.normalizedEmail, normEmail));
  if (normPhone) matchConditions.push(eq(customerOrders.normalizedPhone, normPhone));

  let matchingOrders: Array<typeof customerOrders.$inferSelect> = [];
  if (matchConditions.length > 0) {
    matchingOrders = await db
      .select()
      .from(customerOrders)
      .where(and(or(...matchConditions), sql`${customerOrders.status} <> 'Cancelled'`));
  }

  // Also check historical client_inquiries in case orders predate customer_orders table
  const inquiryConds = [];
  if (linkedinSub) inquiryConds.push(eq(clientInquiries.linkedinSub, linkedinSub));
  if (normEmail) inquiryConds.push(ilike(clientInquiries.email, params.email?.trim() || ''));
  if (normPhone) inquiryConds.push(ilike(clientInquiries.phone, `%${normPhone}`));
  if (normLinkedin) inquiryConds.push(ilike(clientInquiries.linkedinProfileUrl, `%${normLinkedin}%`));

  let matchingInquiriesCount = 0;
  if (inquiryConds.length > 0) {
    const pastInq = await db
      .select({ id: clientInquiries.id, eligibilityStatus: clientInquiries.eligibilityStatus })
      .from(clientInquiries)
      .where(and(or(...inquiryConds), sql`${clientInquiries.eligibilityStatus} <> 'Not Eligible'`));
    matchingInquiriesCount = pastInq.length;
  }

  const priorOrderCount = Math.max(matchingOrders.length, matchingInquiriesCount);
  const orderNumberForCustomer = priorOrderCount + 1;
  const isFreeOrder = priorOrderCount === 0 && serviceEligibleForFree;
  const pricingTier = isFreeOrder ? 'FREE_FIRST_ORDER' : 'PAID_ORDER';
  const calculatedPriceInr = isFreeOrder ? 0 : basePriceInr;

  let matchedIdentityReason = '';
  if (priorOrderCount > 0) {
    if (linkedinSub && matchingOrders.some((o) => o.linkedinSub === linkedinSub)) {
      matchedIdentityReason = 'Verified LinkedIn account already used a prior order.';
    } else if (normLinkedin && matchingOrders.some((o) => o.normalizedLinkedinUrl === normLinkedin)) {
      matchedIdentityReason = 'LinkedIn profile URL matches an existing customer order.';
    } else if (normEmail && matchingOrders.some((o) => o.normalizedEmail === normEmail)) {
      matchedIdentityReason = 'Email address matches an existing customer order.';
    } else if (normPhone && matchingOrders.some((o) => o.normalizedPhone === normPhone)) {
      matchedIdentityReason = 'Phone number matches an existing customer order.';
    } else {
      matchedIdentityReason = 'Previous order record found for this customer profile.';
    }
  }

  return {
    priorOrderCount,
    orderNumberForCustomer,
    isFreeOrder,
    pricingTier,
    calculatedPriceInr,
    basePriceInr,
    serviceEligibleForFree,
    matchedIdentityReason,
  };
}

// ==========================================
// LINKEDIN OAUTH 2.0 ROUTES
// ==========================================
app.get('/api/auth/linkedin/url', (req: Request, res: Response) => {
  const clientId = (process.env['LINKEDIN_CLIENT_ID'] ?? '').trim();
  const clientSecret = (process.env['LINKEDIN_CLIENT_SECRET'] ?? '').trim();
  const redirectUri = getRedirectUri('/auth/callback');

  if (!clientId || !clientSecret || !redirectUri) {
    res.json({
      configured: false,
      redirectUris: {
        dev: 'https://ais-dev-hndlf7owxjtl3u5i7xunvt-731965770015.asia-northeast1.run.app/auth/callback',
        shared: 'https://ais-pre-hndlf7owxjtl3u5i7xunvt-731965770015.asia-northeast1.run.app/auth/callback',
      },
      message: 'LinkedIn OAuth credentials are not configured yet. Set LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in Settings > Secrets.',
    });
    return;
  }

  const state = createOAuthState(res, '/auth/callback');
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
    scope: 'openid profile email',
  });
  res.json({
    configured: true,
    url: `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`,
  });
});

async function handleLinkedInCallback(req: Request, res: Response) {
  const providerError = req.query.error;
  if (providerError) {
    res
      .status(200)
      .type('text/html')
      .send(renderOAuthCallbackHtml('error', 'linkedin', String(req.query.error_description || providerError)));
    return;
  }

  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const state = req.query.state;
  const stateOk = consumeOAuthState(req, res, state, '/auth/callback');

  if (!code || !stateOk) {
    res
      .status(400)
      .type('text/html')
      .send(renderOAuthCallbackHtml('error', 'linkedin', 'Invalid or expired authorization state.'));
    return;
  }

  const clientId = (process.env['LINKEDIN_CLIENT_ID'] ?? '').trim();
  const clientSecret = (process.env['LINKEDIN_CLIENT_SECRET'] ?? '').trim();
  const redirectUri = getRedirectUri('/auth/callback');

  // Guard: if credentials missing, show helpful error instead of generic server error
  if (!clientId || !clientSecret) {
    res
      .status(400)
      .type('text/html')
      .send(renderOAuthCallbackHtml('error', 'linkedin', 'LinkedIn OAuth credentials are not configured. Set LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET in Vercel Environment Variables.'));
    return;
  }

  try {
    const tokenRes = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      // Specific LinkedIn error messages for common issues
      let errorMsg = 'LinkedIn verification failed.';
      if (errText.includes('invalid_grant')) {
        errorMsg = 'The authorization code is invalid or has expired. Please sign in with LinkedIn again.';
      } else if (errText.includes('invalid_client')) {
        errorMsg = 'LinkedIn application configuration is invalid. Contact administrator.';
      } else if (errText.includes('redirect_uri_mismatch')) {
        errorMsg = 'Redirect URI mismatch. The callback URL must match your LinkedIn Developer Portal configuration.';
      }
      console.error('LinkedIn token exchange error:', errText);
      res
        .status(400)
        .type('text/html')
        .send(renderOAuthCallbackHtml('error', 'linkedin', errorMsg));
      return;
    }

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const accessToken = tokenJson.access_token || '';
    if (!accessToken) {
      res
        .status(400)
        .type('text/html')
        .send(renderOAuthCallbackHtml('error', 'linkedin', 'Missing LinkedIn access token.'));
      return;
    }

    const userRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!userRes.ok) {
      const errText = await userRes.text();
      console.error('LinkedIn userinfo error:', errText);
      res
        .status(400)
        .type('text/html')
        .send(renderOAuthCallbackHtml('error', 'linkedin', 'Unable to read LinkedIn profile info.'));
      return;
    }

    const profile = (await userRes.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      given_name?: string;
      family_name?: string;
      picture?: string;
    };

    const linkedinSub = String(profile.sub || '').trim();
    if (!linkedinSub) {
      res
        .status(400)
        .type('text/html')
        .send(renderOAuthCallbackHtml('error', 'linkedin', 'Missing LinkedIn member identifier.'));
      return;
    }

    const email = String(profile.email || '').trim();
    const normEmail = normalizeEmailForDuplicateCheck(email);
    const fullName =
      String(profile.name || '').trim() ||
      [profile.given_name, profile.family_name].filter(Boolean).join(' ').trim() ||
      'LinkedIn Member';
    const avatarUrl = sanitizeHttpUrl(profile.picture || '');

    const adminEmail = (process.env['ADMIN_EMAIL'] || 'db7059858@gmail.com').toLowerCase();
    const role = email.toLowerCase() === adminEmail ? 'admin' : 'member';

    const existing = await db
      .select()
      .from(linkedinUsers)
      .where(eq(linkedinUsers.linkedinSub, linkedinSub))
      .limit(1);

    if (existing.length === 0) {
      await db.insert(linkedinUsers).values({
        linkedinSub,
        email,
        normalizedEmail: normEmail,
        fullName,
        avatarUrl,
        headline: 'IDEA BRIDGE Verified Member',
        isAuthorizedPublisher: true,
        role,
      });
    } else {
      await db
        .update(linkedinUsers)
        .set({
          email: email || existing[0].email,
          normalizedEmail: normEmail || existing[0].normalizedEmail,
          fullName: fullName || existing[0].fullName,
          avatarUrl: avatarUrl || existing[0].avatarUrl,
          role: role === 'admin' ? 'admin' : existing[0].role,
          updatedAt: new Date(),
        })
        .where(eq(linkedinUsers.linkedinSub, linkedinSub));
    }

    await createLinkedInSession(res, linkedinSub, accessToken);
    res.status(200).type('text/html').send(renderOAuthCallbackHtml('ok', 'linkedin'));
  } catch (error) {
    // Safe diagnostic logging — never log auth codes, tokens, cookies, Client Secret, or DB URL
    const safeError = {
      name: error instanceof Error ? error.name : 'Error',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    };
    console.error('LinkedIn OAuth callback failed:', safeError);
    res
      .status(500)
      .type('text/html')
      .send(renderOAuthCallbackHtml('error', 'linkedin', 'Server error during LinkedIn verification.'));
  }
}

app.get(['/auth/callback', '/auth/callback/'], handleLinkedInCallback);

function isLinkedInOAuthConfigured(): boolean {
  return Boolean(
    (process.env['LINKEDIN_CLIENT_ID'] ?? '').trim() &&
      (process.env['LINKEDIN_CLIENT_SECRET'] ?? '').trim(),
  );
}

app.get('/api/auth/linkedin/status', async (req: Request, res: Response) => {
  const oauthConfigured = isLinkedInOAuthConfigured();
  try {
    const user = await getLinkedInUserFromRequest(req);
    if (!user) {
      res.json({ connected: false, oauthConfigured, user: null });
      return;
    }
    res.json({
      connected: true,
      oauthConfigured,
      user: {
        linkedinSub: user.linkedinSub,
        email: user.email,
        fullName: user.fullName,
        headline: user.headline,
        avatarUrl: user.avatarUrl,
        linkedinProfileUrl: user.linkedinProfileUrl,
        phone: user.phone,
        isAuthorizedPublisher: user.isAuthorizedPublisher,
        role: user.role,
      },
    });
  } catch (error) {
    console.error('LinkedIn status check failed:', error);
    res.json({ connected: false, oauthConfigured, user: null });
  }
});

app.put('/api/auth/linkedin/profile', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in with LinkedIn first.' });
    return;
  }

  try {
    const b = req.body ?? {};
    const linkedinProfileUrl = sanitizeLinkedInProfileUrl(b.linkedinProfileUrl);
    if (b.linkedinProfileUrl !== undefined && !linkedinProfileUrl) {
      res.status(400).json({ error: 'Please provide a valid LinkedIn profile URL (https://www.linkedin.com/in/...).' });
      return;
    }
    const phone = b.phone !== undefined ? String(b.phone).trim() : user.phone;
    if (phone && !isValidPhone(phone)) {
      res.status(400).json({ error: 'Please provide a valid optional phone number.' });
      return;
    }

    const updated = await db
      .update(linkedinUsers)
      .set({
        linkedinProfileUrl: linkedinProfileUrl || user.linkedinProfileUrl,
        normalizedLinkedinUrl:
          normalizeLinkedInUrlForDuplicateCheck(linkedinProfileUrl || user.linkedinProfileUrl) ||
          user.normalizedLinkedinUrl,
        headline: b.headline !== undefined ? String(b.headline).trim().slice(0, 120) : user.headline,
        phone: phone.slice(0, 40),
        normalizedPhone: normalizePhoneForDuplicateCheck(phone),
        updatedAt: new Date(),
      })
      .where(eq(linkedinUsers.linkedinSub, user.linkedinSub))
      .returning();

    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Update LinkedIn profile failed:', error);
    res.status(500).json({ error: 'Unable to save LinkedIn profile.' });
  }
});

app.post('/api/auth/linkedin/logout', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  await clearLinkedInSession(req, res);
  res.json({ ok: true });
});

// ==========================================
// PUBLIC API ROUTES
// ==========================================

app.get('/api/health', async (_req: Request, res: Response) => {
  let dbStatus = 'disconnected';
  try {
    await db.select({ count: sql`1` }).from(visitorLogs).limit(1);
    dbStatus = 'connected';
  } catch (err) {
    dbStatus = `error: ${err instanceof Error ? err.message : 'unknown'}`;
  }
  res.json({ status: 'ok', database: dbStatus, timestamp: new Date().toISOString() });
});

app.post('/api/visit', async (req: Request, res: Response) => {
  try {
    const rawPath = typeof req.body?.pagePath === 'string' ? req.body.pagePath.slice(0, 200) : '/';
    await db.insert(visitorLogs).values({ pagePath: rawPath });
    res.json({ ok: true });
  } catch (error) {
    console.error('Visit log error:', error);
    res.json({ ok: false });
  }
});

app.get('/api/bootstrap', async (_req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const settings = await getSettingsMap();

    let categories: any[] = [];
    try {
      categories = await db
        .select()
        .from(opportunityCategories)
        .orderBy(opportunityCategories.sortOrder, opportunityCategories.name);
    } catch (e) {
      console.warn('Bootstrap categories fetch warning:', e);
    }

    let activeServices: any[] = [];
    try {
      activeServices = await db
        .select()
        .from(services)
        .where(eq(services.isActive, true))
        .orderBy(services.sortOrder, services.id);
    } catch (e) {
      console.warn('Bootstrap services fetch warning:', e);
    }

    let publishedOpps: any[] = [];
    try {
      publishedOpps = await db
        .select()
        .from(opportunities)
        .where(eq(opportunities.publicationStatus, 'Published'))
        .orderBy(desc(opportunities.isFeatured), desc(opportunities.updatedAt))
        .limit(24);
    } catch (e) {
      console.warn('Bootstrap opportunities fetch warning:', e);
    }

    let publishedVideos: any[] = [];
    try {
      publishedVideos = await db
        .select()
        .from(videos)
        .where(eq(videos.publicationStatus, 'Published'))
        .orderBy(desc(videos.isFeatured), desc(videos.createdAt))
        .limit(12);
    } catch (e) {
      console.warn('Bootstrap videos fetch warning:', e);
    }

    let activeAnnouncements: any[] = [];
    try {
      const allAnnouncements = await db
        .select()
        .from(announcements)
        .where(eq(announcements.isPublished, true))
        .orderBy(desc(announcements.createdAt))
        .limit(12);
      activeAnnouncements = allAnnouncements.filter((a) => isNonExpired(a.expiresAt)).slice(0, 6);
    } catch (e) {
      console.warn('Bootstrap announcements fetch warning:', e);
    }

    let publishedPortfolio: any[] = [];
    try {
      publishedPortfolio = await db
        .select()
        .from(portfolioProjects)
        .where(eq(portfolioProjects.isPublished, true))
        .orderBy(desc(portfolioProjects.createdAt))
        .limit(12);
    } catch (e) {
      console.warn('Bootstrap portfolio fetch warning:', e);
    }

    res.json({
      categories,
      services: activeServices,
      homepage: settings.homepage,
      site: { ...settings.site, adminNotificationEmail: '' },
      founder: settings.founderProfile,
      aiAgentSettings: settings.aiAgentSettings,
      featuredProjects: settings.featuredProjects,
      opportunities: publishedOpps,
      videos: publishedVideos,
      announcements: activeAnnouncements,
      portfolio: publishedPortfolio,
    });
  } catch (error) {
    console.error('Bootstrap failed completely:', error);
    res.status(500).json({ error: 'Unable to load platform data. Please try again.' });
  }
});

app.get('/api/opportunities', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const featured = req.query.featured === 'true';
    const deadlineFilter = typeof req.query.deadline === 'string' ? req.query.deadline.trim() : '';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));

    const conditions = [eq(opportunities.publicationStatus, 'Published')];

    if (category && category !== 'all') conditions.push(eq(opportunities.categorySlug, category));
    if (status && status !== 'all') conditions.push(eq(opportunities.status, status));
    if (featured) conditions.push(eq(opportunities.isFeatured, true));
    if (search) {
      const pattern = `%${search}%`;
      const searchCond = or(
        ilike(opportunities.title, pattern),
        ilike(opportunities.organizationName, pattern),
        ilike(opportunities.shortDescription, pattern),
        ilike(opportunities.location, pattern),
      );
      if (searchCond) conditions.push(searchCond);
    }

    const allRows = await db
      .select()
      .from(opportunities)
      .where(and(...conditions))
      .orderBy(desc(opportunities.isFeatured), desc(opportunities.updatedAt));

    let filtered = allRows;
    if (deadlineFilter === 'soon') {
      const now = Date.now();
      const twoWeeks = now + 14 * 86_400_000;
      filtered = allRows.filter((item) => {
        if (item.status === 'Closing Soon') return true;
        const t = Date.parse(item.deadline);
        return !Number.isNaN(t) && t >= now && t <= twoWeeks;
      });
    } else if (deadlineFilter === 'open') {
      filtered = allRows.filter((item) => item.status !== 'Closed');
    }

    const total = filtered.length;
    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    res.json({
      items,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (error) {
    console.error('Opportunities query failed:', error);
    res.status(500).json({ error: 'Unable to load opportunities.' });
  }
});

app.get('/api/opportunities/:slug', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const slug = String(req.params.slug || '').trim();
    const rows = await db
      .select()
      .from(opportunities)
      .where(and(eq(opportunities.slug, slug), eq(opportunities.publicationStatus, 'Published')))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'Opportunity not found.' });
      return;
    }

    const opportunity = rows[0];
    const attachedVideos = await db
      .select()
      .from(videos)
      .where(and(eq(videos.opportunityId, opportunity.id), eq(videos.publicationStatus, 'Published')))
      .orderBy(desc(videos.createdAt));

    const related = await db
      .select()
      .from(opportunities)
      .where(
        and(
          eq(opportunities.categorySlug, opportunity.categorySlug),
          eq(opportunities.publicationStatus, 'Published'),
          sql`${opportunities.id} <> ${opportunity.id}`,
        ),
      )
      .orderBy(desc(opportunities.updatedAt))
      .limit(3);

    res.json({ opportunity, videos: attachedVideos, related });
  } catch (error) {
    console.error('Opportunity detail failed:', error);
    res.status(500).json({ error: 'Unable to load opportunity details.' });
  }
});

// ==========================================
// VIDEO TUTORIALS & COMMUNITY VIDEO FEED
// ==========================================
function getGuestActorSub(req: Request): string {
  const raw = `${req.ip || 'guest'}-${req.headers['user-agent'] || 'browser'}`;
  return `guest-${crypto.createHash('sha256').update(raw).digest('hex').slice(0, 16)}`;
}

app.get('/api/videos', async (req: Request, res: Response) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const viewer = await getLinkedInUserFromRequest(req);
    const viewerSub = viewer?.linkedinSub || getGuestActorSub(req);

    const conditions = [eq(videos.publicationStatus, 'Published')];
    if (category && category !== 'all') {
      conditions.push(eq(videos.category, category));
    }
    if (search) {
      const pattern = `%${search}%`;
      const searchCond = or(
        ilike(videos.title, pattern),
        ilike(videos.description, pattern),
        ilike(videos.authorName, pattern),
      );
      if (searchCond) conditions.push(searchCond);
    }

    const rows = await db
      .select({
        id: videos.id,
        slug: videos.slug,
        title: videos.title,
        youtubeUrl: videos.youtubeUrl,
        videoFileUrl: videos.videoFileUrl,
        description: videos.description,
        category: videos.category,
        duration: videos.duration,
        thumbnailUrl: videos.thumbnailUrl,
        opportunityId: videos.opportunityId,
        authorSub: videos.authorSub,
        authorName: videos.authorName,
        authorAvatar: videos.authorAvatar,
        authorLinkedinUrl: videos.authorLinkedinUrl,
        shareCount: videos.shareCount,
        publishedDate: videos.publishedDate,
        publicationStatus: videos.publicationStatus,
        isFeatured: videos.isFeatured,
        createdAt: videos.createdAt,
        opportunityTitle: opportunities.title,
        opportunitySlug: opportunities.slug,
      })
      .from(videos)
      .leftJoin(opportunities, eq(videos.opportunityId, opportunities.id))
      .where(and(...conditions))
      .orderBy(desc(videos.isFeatured), desc(videos.createdAt));

    const videoIds = rows.map((r) => r.id);
    const likes = videoIds.length > 0 ? await db.select().from(videoLikes).where(inArray(videoLikes.videoId, videoIds)) : [];
    const comments =
      videoIds.length > 0
        ? await db
            .select()
            .from(videoComments)
            .where(inArray(videoComments.videoId, videoIds))
            .orderBy(videoComments.createdAt)
        : [];

    const enriched = rows.map((v) => {
      const vLikes = likes.filter((l) => l.videoId === v.id);
      const vComments = comments.filter((c) => c.videoId === v.id);
      return {
        ...v,
        likeCount: vLikes.length,
        likedByMe: vLikes.some((l) => l.userSub === viewerSub),
        comments: vComments,
      };
    });

    res.json({ items: enriched });
  } catch (error) {
    console.error('Videos query failed:', error);
    res.status(500).json({ error: 'Unable to load videos.' });
  }
});

app.post('/api/videos', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  try {
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const description = String(b.description ?? '').trim();
    const category = String(b.category ?? '').trim();
    const youtubeUrl = sanitizeHttpUrl(b.youtubeUrl);
    const videoFileUrl = sanitizeLocalOrHttpUrl(b.videoFileUrl);

    if (!title || !category || !description || (!youtubeUrl && !videoFileUrl)) {
      res.status(400).json({
        error: 'Video title, category, description, and either a video file or YouTube URL are required.',
      });
      return;
    }

    const inserted = await db
      .insert(videos)
      .values({
        slug: `${slugify(title) || 'video'}-${crypto.randomBytes(2).toString('hex')}`,
        title: title.slice(0, 180),
        youtubeUrl,
        videoFileUrl,
        description: description.slice(0, 2000),
        category: category.slice(0, 100),
        duration: String(b.duration ?? '').trim().slice(0, 30),
        thumbnailUrl: sanitizeImageInput(b.thumbnailUrl),
        authorSub: actorSub,
        authorName: user?.fullName || String(b.authorName ?? '').trim() || 'IDEA BRIDGE Member',
        authorAvatar: user?.avatarUrl || '',
        authorLinkedinUrl: user?.linkedinProfileUrl || sanitizeLinkedInProfileUrl(b.authorLinkedinUrl),
        publishedDate: new Date().toISOString().split('T')[0],
        publicationStatus: 'Published',
        isFeatured: false,
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('Publish community video failed:', error);
    res.status(500).json({ error: 'Unable to publish video.' });
  }
});

app.delete('/api/videos/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const isAdmin = await isFirebaseAdminRequest(req);
  const user = await getLinkedInUserFromRequest(req);

  if (!isAdmin && !user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (user && !isAdmin && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  try {
    const existing = await db.select().from(videos).where(eq(videos.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    if (!isAdmin && existing[0].authorSub !== user?.linkedinSub) {
      res.status(403).json({ error: 'You can only delete your own videos.' });
      return;
    }
    await db.delete(videos).where(eq(videos.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete video failed:', error);
    res.status(500).json({ error: 'Unable to delete video.' });
  }
});

app.post('/api/videos/:id/like', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  const videoId = Number(req.params.id);
  try {
    const existing = await db
      .select()
      .from(videoLikes)
      .where(and(eq(videoLikes.videoId, videoId), eq(videoLikes.userSub, actorSub)))
      .limit(1);

    let liked = false;
    if (existing.length > 0) {
      await db.delete(videoLikes).where(eq(videoLikes.id, existing[0].id));
      liked = false;
    } else {
      await db.insert(videoLikes).values({ videoId, userSub: actorSub });
      liked = true;
    }

    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(videoLikes)
      .where(eq(videoLikes.videoId, videoId));

    res.json({ liked, likeCount: total[0]?.count ?? 0 });
  } catch (error) {
    console.error('Video like error:', error);
    res.status(500).json({ error: 'Unable to update video like.' });
  }
});

app.post('/api/videos/:id/comments', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  const videoId = Number(req.params.id);
  const content = (String(req.body?.content ?? '').trim() || 'Shared a comment.').slice(0, 1000);

  try {
    const inserted = await db
      .insert(videoComments)
      .values({
        videoId,
        authorSub: actorSub,
        authorName: user?.fullName || String(req.body?.authorName ?? '').trim() || 'Community Member',
        authorAvatar: user?.avatarUrl || '',
        authorLinkedinUrl: user?.linkedinProfileUrl || sanitizeLinkedInProfileUrl(req.body?.authorLinkedinUrl),
        content,
      })
      .returning();

    res.status(201).json({ comment: inserted[0] });
  } catch (error) {
    console.error('Video comment error:', error);
    res.status(500).json({ error: 'Unable to post comment.' });
  }
});

app.post('/api/videos/:id/share', async (req: Request, res: Response) => {
  const videoId = Number(req.params.id);
  try {
    const updated = await db
      .update(videos)
      .set({ shareCount: sql`${videos.shareCount} + 1` })
      .where(eq(videos.id, videoId))
      .returning({ shareCount: videos.shareCount });
    res.json({ shareCount: updated[0]?.shareCount ?? 1 });
  } catch {
    res.status(500).json({ error: 'Unable to record share.' });
  }
});

// ==========================================
// LATEST PROGRAMS (AUTHORIZED PUBLISHING)
// ==========================================
app.get('/api/announcements', async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(announcements)
      .where(eq(announcements.isPublished, true))
      .orderBy(desc(announcements.createdAt));
    res.json({ items: rows.filter((a) => isNonExpired(a.expiresAt)) });
  } catch (error) {
    console.error('Announcements query failed:', error);
    res.status(500).json({ error: 'Unable to load announcements.' });
  }
});

app.post('/api/announcements', async (req: Request, res: Response) => {
  const isAdmin = await isFirebaseAdminRequest(req);
  const user = await getLinkedInUserFromRequest(req);

  if (!isAdmin && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  try {
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const content = String(b.content ?? '').trim();
    const category = String(b.category ?? '').trim();
    const organizationName = String(b.organizationName ?? '').trim();

    if (!title || !category || !organizationName || !content) {
      res.status(400).json({
        error: 'Announcement title, category, host organization, and summary details are required.',
      });
      return;
    }

    const inserted = await db
      .insert(announcements)
      .values({
        title: title.slice(0, 180),
        organizationName: String(b.organizationName ?? '').trim().slice(0, 160),
        content: content.slice(0, 4000),
        category: category.slice(0, 100),
        eligibility: String(b.eligibility ?? '').trim().slice(0, 500),
        importantDates: String(b.importantDates ?? '').trim().slice(0, 300),
        linkUrl: b.linkUrl ? (String(b.linkUrl).startsWith('/') ? String(b.linkUrl) : sanitizeHttpUrl(b.linkUrl)) : '',
        youtubeUrl: sanitizeHttpUrl(b.youtubeUrl),
        lastVerifiedDate: String(b.lastVerifiedDate ?? new Date().toISOString().split('T')[0]).trim(),
        publishedDate: new Date().toISOString().split('T')[0],
        expiresAt: String(b.expiresAt ?? '').trim(),
        authorSub: user?.linkedinSub ?? (isAdmin ? 'admin' : getGuestActorSub(req)),
        authorName: user?.fullName ?? (isAdmin ? 'IDEA BRIDGE Admin' : 'IDEA BRIDGE Member'),
        authorEmail: user?.email ?? '',
        authorLinkedinUrl: user?.linkedinProfileUrl ?? '',
        isPublished: true,
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('Authorized announcement publish failed:', error);
    res.status(500).json({ error: 'Unable to publish announcement.' });
  }
});

app.delete('/api/announcements/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const isAdmin = await isFirebaseAdminRequest(req);
  const user = await getLinkedInUserFromRequest(req);
  if (!isAdmin && !user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!isAdmin && user && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  try {
    const rows = await db.select().from(announcements).where(eq(announcements.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Announcement not found.' });
      return;
    }
    if (!isAdmin && rows[0].authorSub !== user?.linkedinSub) {
      res.status(403).json({ error: 'You can only remove announcements you published.' });
      return;
    }
    await db.delete(announcements).where(eq(announcements.id, id));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete announcement.' });
  }
});

app.get('/api/portfolio', async (_req: Request, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(portfolioProjects)
      .where(eq(portfolioProjects.isPublished, true))
      .orderBy(desc(portfolioProjects.createdAt));
    res.json({ items: rows });
  } catch (error) {
    console.error('Portfolio query failed:', error);
    res.status(500).json({ error: 'Unable to load portfolio projects.' });
  }
});

// ==========================================
// COMMUNITY SOCIAL FEED ROUTES
// ==========================================
app.get('/api/community/posts', async (req: Request, res: Response) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const viewer = await getLinkedInUserFromRequest(req);
    const viewerSub = viewer?.linkedinSub || getGuestActorSub(req);

    const conditions = [eq(communityPosts.moderationStatus, 'Active')];
    if (category && category !== 'all') {
      conditions.push(eq(communityPosts.category, category));
    }
    if (search) {
      const pattern = `%${search}%`;
      const cond = or(
        ilike(communityPosts.content, pattern),
        ilike(communityPosts.authorName, pattern),
        ilike(communityPosts.category, pattern),
      );
      if (cond) conditions.push(cond);
    }

    const posts = await db
      .select()
      .from(communityPosts)
      .where(and(...conditions))
      .orderBy(desc(communityPosts.createdAt))
      .limit(60);

    const postIds = posts.map((p) => p.id);
    const likes =
      postIds.length > 0
        ? await db.select().from(communityPostLikes).where(inArray(communityPostLikes.postId, postIds))
        : [];
    const comments =
      postIds.length > 0
        ? await db
            .select()
            .from(communityPostComments)
            .where(inArray(communityPostComments.postId, postIds))
            .orderBy(communityPostComments.createdAt)
        : [];

    const items = posts.map((p) => {
      const pLikes = likes.filter((l) => l.postId === p.id);
      const pComments = comments.filter((c) => c.postId === p.id);
      return {
        ...p,
        likeCount: pLikes.length,
        likedByMe: pLikes.some((l) => l.userSub === viewerSub),
        comments: pComments,
      };
    });

    res.json({ items });
  } catch (error) {
    console.error('Community feed load failed:', error);
    res.status(500).json({ error: 'Unable to load community feed.' });
  }
});

app.post('/api/community/posts', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  try {
    const b = req.body ?? {};
    const imageUrl = sanitizeImageInput(b.imageUrl);
    const rawContent = String(b.content ?? '').trim();
    const authorName = user?.fullName || String(b.authorName ?? '').trim();
    if (!authorName) {
      res.status(400).json({ error: 'Please enter your name or sign in with LinkedIn.' });
      return;
    }
    if (!rawContent && !imageUrl) {
      res.status(400).json({ error: 'Please write post content or attach an image.' });
      return;
    }
    const content = (rawContent || 'Shared an image update.').slice(0, 3000);
    const category = String(b.category ?? 'Project Update').trim() || 'Project Update';

    const inserted = await db
      .insert(communityPosts)
      .values({
        authorSub: actorSub,
        authorName: authorName.slice(0, 120),
        authorAvatar: user?.avatarUrl || '',
        authorHeadline: user?.headline || 'IDEA BRIDGE Community Member',
        authorLinkedinUrl: user?.linkedinProfileUrl || sanitizeLinkedInProfileUrl(b.authorLinkedinUrl),
        category: category.slice(0, 60),
        content,
        imageUrl,
        moderationStatus: 'Active',
      })
      .returning();

    res.status(201).json({
      item: {
        ...inserted[0],
        likeCount: 0,
        likedByMe: false,
        comments: [],
      },
    });
  } catch (error) {
    console.error('Create community post failed:', error);
    res.status(500).json({ error: 'Unable to publish post.' });
  }
});

app.put('/api/community/posts/:id', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  const id = Number(req.params.id);
  try {
    const existing = await db.select().from(communityPosts).where(eq(communityPosts.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (existing[0].authorSub !== actorSub) {
      res.status(403).json({ error: 'You can only edit your own posts.' });
      return;
    }

    const b = req.body ?? {};
    const content = String(b.content ?? existing[0].content).trim() || existing[0].content;

    const updated = await db
      .update(communityPosts)
      .set({
        content: content.slice(0, 3000),
        category: b.category ? String(b.category).trim().slice(0, 60) : existing[0].category,
        imageUrl: b.imageUrl !== undefined ? sanitizeImageInput(b.imageUrl) : existing[0].imageUrl,
        updatedAt: new Date(),
      })
      .where(eq(communityPosts.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch (error) {
    console.error('Edit post failed:', error);
    res.status(500).json({ error: 'Unable to update post.' });
  }
});

app.delete('/api/community/posts/:id', async (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const isAdmin = await isFirebaseAdminRequest(req);
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  if (!isAdmin && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  try {
    const existing = await db.select().from(communityPosts).where(eq(communityPosts.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    if (!isAdmin && existing[0].authorSub !== actorSub) {
      res.status(403).json({ error: 'You can only delete your own posts.' });
      return;
    }
    await db.delete(communityPosts).where(eq(communityPosts.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete post failed:', error);
    res.status(500).json({ error: 'Unable to delete post.' });
  }
});

app.post('/api/community/posts/:id/like', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  const postId = Number(req.params.id);
  try {
    const existing = await db
      .select()
      .from(communityPostLikes)
      .where(and(eq(communityPostLikes.postId, postId), eq(communityPostLikes.userSub, actorSub)))
      .limit(1);

    let liked = false;
    if (existing.length > 0) {
      await db.delete(communityPostLikes).where(eq(communityPostLikes.id, existing[0].id));
      liked = false;
    } else {
      await db.insert(communityPostLikes).values({ postId, userSub: actorSub });
      liked = true;
    }

    const total = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(communityPostLikes)
      .where(eq(communityPostLikes.postId, postId));

    res.json({ liked, likeCount: total[0]?.count ?? 0 });
  } catch (error) {
    console.error('Post like failed:', error);
    res.status(500).json({ error: 'Unable to toggle like.' });
  }
});

app.post('/api/community/posts/:id/comments', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  const postId = Number(req.params.id);
  const content = (String(req.body?.content ?? '').trim() || 'Shared a comment.').slice(0, 1000);

  try {
    const inserted = await db
      .insert(communityPostComments)
      .values({
        postId,
        authorSub: actorSub,
        authorName: user?.fullName || String(req.body?.authorName ?? '').trim() || 'Community Member',
        authorAvatar: user?.avatarUrl || '',
        authorLinkedinUrl: user?.linkedinProfileUrl || sanitizeLinkedInProfileUrl(req.body?.authorLinkedinUrl),
        content,
      })
      .returning();

    res.status(201).json({ comment: inserted[0] });
  } catch (error) {
    console.error('Comment post failed:', error);
    res.status(500).json({ error: 'Unable to add comment.' });
  }
});

app.delete('/api/community/comments/:id', async (req: Request, res: Response) => {
  const commentId = Number(req.params.id);
  const isAdmin = await isFirebaseAdminRequest(req);
  const user = await getLinkedInUserFromRequest(req);
  const actorSub = user?.linkedinSub || getGuestActorSub(req);

  if (!isAdmin && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  try {
    const existing = await db
      .select()
      .from(communityPostComments)
      .where(eq(communityPostComments.id, commentId))
      .limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    if (!isAdmin && existing[0].authorSub !== actorSub) {
      res.status(403).json({ error: 'You can only delete your own comments.' });
      return;
    }
    await db.delete(communityPostComments).where(eq(communityPostComments.id, commentId));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete comment.' });
  }
});

app.post('/api/community/posts/:id/share', async (req: Request, res: Response) => {
  const postId = Number(req.params.id);
  try {
    const updated = await db
      .update(communityPosts)
      .set({ shareCount: sql`${communityPosts.shareCount} + 1` })
      .where(eq(communityPosts.id, postId))
      .returning({ shareCount: communityPosts.shareCount });
    res.json({ shareCount: updated[0]?.shareCount ?? 1 });
  } catch {
    res.status(500).json({ error: 'Unable to record share.' });
  }
});

// ==========================================
// PROJECT SHOWCASE (PUBLIC)
// ==========================================
function canActorManageShowcaseProject(params: {
  isAdmin: boolean;
  actorSub: string;
  viewerEmail?: string;
  viewerLinkedinUrl?: string;
  firebaseEmail?: string;
  firebaseUid?: string;
  row: { authorSub: string; contactEmail: string; linkedinUrl: string };
}): boolean {
  if (params.isAdmin) return true;
  const sub = String(params.row.authorSub || '').trim();
  if (sub && sub !== 'guest-builder' && sub === params.actorSub) return true;
  if (params.firebaseUid && sub === `firebase:${params.firebaseUid}`) return true;
  const rowEmail = normalizeEmailForDuplicateCheck(params.row.contactEmail);
  const viewerEmail = normalizeEmailForDuplicateCheck(params.viewerEmail);
  if (viewerEmail && viewerEmail !== 'guest@ideabridge.local' && rowEmail === viewerEmail) {
    return true;
  }
  const fbEmail = normalizeEmailForDuplicateCheck(params.firebaseEmail);
  if (fbEmail && fbEmail !== 'guest@ideabridge.local' && rowEmail === fbEmail) {
    return true;
  }
  const viewerLinkedin = normalizeLinkedInUrlForDuplicateCheck(params.viewerLinkedinUrl);
  if (
    viewerLinkedin &&
    normalizeLinkedInUrlForDuplicateCheck(params.row.linkedinUrl) === viewerLinkedin
  ) {
    return true;
  }
  return false;
}

app.get('/api/showcase', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const fbActor = await getFirebaseActorFromRequest(req);
    const viewer = await getLinkedInUserFromRequest(req);
    const actorSub = getShowcaseActorSub(req, res, viewer?.linkedinSub);
    const actorToken = signShowcaseActorToken(actorSub);

    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const conditions = [
      eq(showcaseProjects.visibility, 'Public'),
      inArray(showcaseProjects.moderationStatus, ['Approved', 'Published']),
    ];
    if (category && category !== 'all') {
      conditions.push(eq(showcaseProjects.category, category));
    }
    if (search) {
      const pattern = `%${search}%`;
      const cond = or(
        ilike(showcaseProjects.title, pattern),
        ilike(showcaseProjects.summary, pattern),
        ilike(showcaseProjects.technologiesUsed, pattern),
        ilike(showcaseProjects.institutionName, pattern),
        ilike(showcaseProjects.displayName, pattern),
      );
      if (cond) conditions.push(cond);
    }

    const rows = await db
      .select()
      .from(showcaseProjects)
      .where(and(...conditions))
      .orderBy(desc(showcaseProjects.createdAt));

    // Never expose creator contactNumber publicly; hide contactEmail unless opted in and not anonymous.
    const safeItems = rows.map((r) => ({
      id: r.id,
      submissionCode: r.submissionCode || `SHW-${r.id}`,
      slug: r.slug,
      title: r.title,
      category: r.category,
      technologiesUsed: r.technologiesUsed,
      displayName: r.isAnonymous ? 'Anonymous Builder' : r.displayName,
      isAnonymous: r.isAnonymous,
      institutionName: r.institutionName,
      collegeName: r.collegeName || '',
      contactEmail: !r.isAnonymous && r.showContactEmailPublicly ? r.contactEmail : '',
      showContactEmailPublicly: r.showContactEmailPublicly,
      linkedinUrl: r.isAnonymous ? '' : r.linkedinUrl,
      githubUrl: r.githubUrl,
      demoUrl: r.demoUrl,
      summary: r.summary,
      documentation: r.documentation,
      documentationFiles: Array.isArray(r.documentationFiles) ? r.documentationFiles : [],
      screenshots: Array.isArray(r.screenshots) ? r.screenshots : [],
      moderationStatus: r.moderationStatus,
      visibility: r.visibility || 'Public',
      authorSub: r.authorSub,
      authorUid: r.authorUid,
      profileSlug: r.profileSlug || slugify(r.displayName || 'creator'),
      freelancePermissionGranted: Boolean(r.freelancePermissionGranted),
      freelancePlatforms: r.freelancePermissionGranted && Array.isArray(r.freelancePlatforms) ? r.freelancePlatforms : [],
      freelanceSyncStatus: r.freelancePermissionGranted ? r.freelanceSyncStatus : 'Not Requested',
      freelanceSyncDetails: r.freelancePermissionGranted && Array.isArray(r.freelanceSyncDetails) ? r.freelanceSyncDetails : [],
      canDelete: canActorManageShowcaseProject({
        isAdmin: fbActor.isAdmin,
        actorSub,
        viewerEmail: viewer?.email,
        viewerLinkedinUrl: viewer?.linkedinProfileUrl,
        firebaseEmail: fbActor.email,
        firebaseUid: fbActor.uid,
        row: r,
      }),
      createdAt: r.createdAt,
    }));

    res.json({ items: safeItems, ...(actorToken ? { actorToken } : {}) });
  } catch (error) {
    console.error('Showcase fetch failed:', error);
    res.status(500).json({ error: 'Unable to load project showcase.' });
  }
});

app.get('/api/showcase/mine', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const fbActor = await getFirebaseActorFromRequest(req);
    const viewer = await getLinkedInUserFromRequest(req);
    const actorSub = getShowcaseActorSub(req, res, viewer?.linkedinSub);
    const actorToken = signShowcaseActorToken(actorSub);

    const allRows = await db
      .select()
      .from(showcaseProjects)
      .orderBy(desc(showcaseProjects.createdAt));

    const myRows = allRows.filter((r) =>
      canActorManageShowcaseProject({
        isAdmin: fbActor.isAdmin,
        actorSub,
        viewerEmail: viewer?.email,
        viewerLinkedinUrl: viewer?.linkedinProfileUrl,
        firebaseEmail: fbActor.email,
        firebaseUid: fbActor.uid,
        row: r,
      }),
    );

    const items = myRows.map((r) => ({
      id: r.id,
      submissionCode: r.submissionCode || `SHW-${r.id}`,
      slug: r.slug,
      title: r.title,
      category: r.category,
      technologiesUsed: r.technologiesUsed,
      displayName: r.displayName,
      isAnonymous: r.isAnonymous,
      institutionName: r.institutionName,
      collegeName: r.collegeName || '',
      contactEmail: r.contactEmail,
      contactNumber: r.contactNumber || '',
      showContactEmailPublicly: r.showContactEmailPublicly,
      linkedinUrl: r.linkedinUrl,
      githubUrl: r.githubUrl,
      demoUrl: r.demoUrl,
      summary: r.summary,
      documentation: r.documentation,
      documentationFiles: Array.isArray(r.documentationFiles) ? r.documentationFiles : [],
      screenshots: Array.isArray(r.screenshots) ? r.screenshots : [],
      moderationStatus: r.moderationStatus,
      visibility: r.visibility || 'Public',
      authorSub: r.authorSub,
      authorUid: r.authorUid,
      profileSlug: r.profileSlug || slugify(r.displayName || 'creator'),
      freelancePermissionGranted: Boolean(r.freelancePermissionGranted),
      freelancePlatforms: r.freelancePermissionGranted && Array.isArray(r.freelancePlatforms) ? r.freelancePlatforms : [],
      freelanceSyncStatus: r.freelancePermissionGranted ? r.freelanceSyncStatus : 'Not Requested',
      freelanceSyncDetails: r.freelancePermissionGranted && Array.isArray(r.freelanceSyncDetails) ? r.freelanceSyncDetails : [],
      canDelete: true,
      createdAt: r.createdAt,
    }));

    res.json({ items, ...(actorToken ? { actorToken } : {}) });
  } catch (error) {
    console.error('Fetch my showcase projects failed:', error);
    res.status(500).json({ error: 'Unable to load your personal showcase projects.' });
  }
});

app.get('/api/profiles/:identifier', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const identifier = String(req.params.identifier || '').trim().toLowerCase();
    if (!identifier) {
      res.status(400).json({ error: 'Invalid profile identifier.' });
      return;
    }

    const allProfiles = await db.select().from(profiles);
    const matchedProfile = allProfiles.find(
      (p) =>
        slugify(p.fullName) === identifier ||
        p.email.toLowerCase() === identifier ||
        p.uid.toLowerCase() === identifier,
    ) || {
      uid: identifier,
      email: `${identifier}@ideabridge.local`,
      fullName: identifier.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      role: 'user',
      designation: 'IDEA BRIDGE Creator',
      bio: 'Published developer & creator on IDEA BRIDGE.',
      avatarUrl: '',
      socialLinks: {},
      publicEmail: '',
      publicPhone: '',
      publicLocation: '',
      showContactPublicly: true,
      createdAt: new Date(),
    };

    const allProjects = await db
      .select()
      .from(showcaseProjects)
      .where(
        and(
          eq(showcaseProjects.visibility, 'Public'),
          inArray(showcaseProjects.moderationStatus, ['Approved', 'Published']),
        ),
      )
      .orderBy(desc(showcaseProjects.createdAt));

    const userProjects = allProjects.filter(
      (p) =>
        p.authorUid === matchedProfile.uid ||
        slugify(p.displayName) === identifier ||
        (p.profileSlug && p.profileSlug === identifier) ||
        p.contactEmail.toLowerCase() === matchedProfile.email.toLowerCase(),
    );

    const allPosts = await db
      .select()
      .from(communityPosts)
      .where(eq(communityPosts.moderationStatus, 'Active'))
      .orderBy(desc(communityPosts.createdAt));

    const userPosts = allPosts.filter(
      (post) =>
        slugify(post.authorName) === identifier ||
        post.authorSub === matchedProfile.uid,
    );

    const profilePayload = {
      uid: matchedProfile.uid,
      profileSlug: slugify(matchedProfile.fullName || identifier),
      fullName: matchedProfile.fullName,
      email: matchedProfile.showContactPublicly ? matchedProfile.email : '',
      role: matchedProfile.role,
      designation: matchedProfile.designation || 'Developer & Creator',
      bio: matchedProfile.bio || 'Passionate builder creating innovative digital solutions.',
      avatarUrl: matchedProfile.avatarUrl || '',
      socialLinks: matchedProfile.socialLinks || {},
      publicEmail: matchedProfile.publicEmail || (matchedProfile.showContactPublicly ? matchedProfile.email : ''),
      publicPhone: matchedProfile.publicPhone || '',
      publicLocation: matchedProfile.publicLocation || 'India',
      showContactPublicly: matchedProfile.showContactPublicly,
      projects: userProjects.map((r) => ({
        id: r.id,
        submissionCode: r.submissionCode || `SHW-${r.id}`,
        slug: r.slug,
        title: r.title,
        category: r.category,
        technologiesUsed: r.technologiesUsed,
        displayName: r.displayName,
        isAnonymous: r.isAnonymous,
        institutionName: r.institutionName,
        collegeName: r.collegeName || '',
        contactEmail: r.showContactEmailPublicly ? r.contactEmail : '',
        showContactEmailPublicly: r.showContactEmailPublicly,
        linkedinUrl: r.linkedinUrl,
        githubUrl: r.githubUrl,
        demoUrl: r.demoUrl,
        summary: r.summary,
        documentation: r.documentation,
        screenshots: Array.isArray(r.screenshots) ? r.screenshots : [],
        moderationStatus: r.moderationStatus,
        createdAt: r.createdAt,
      })),
      posts: userPosts,
    };

    res.json({ profile: profilePayload });
  } catch (error) {
    console.error('Fetch public profile failed:', error);
    res.status(500).json({ error: 'Unable to load public user profile.' });
  }
});

// Public permitted JSON feed for Zapier/Make/n8n/external freelance aggregators (strictly excludes projects without creator permission)
app.get('/api/showcase/freelance-feed', async (_req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const rows = await db
      .select()
      .from(showcaseProjects)
      .where(
        and(
          eq(showcaseProjects.freelancePermissionGranted, true),
          inArray(showcaseProjects.moderationStatus, ['Approved', 'Published']),
        ),
      )
      .orderBy(desc(showcaseProjects.createdAt))
      .limit(50);

    const origin = getAppOrigin();
    const items = rows.map((row) => buildMarketplaceListingPayload(row, origin));
    res.json({
      count: items.length,
      generatedAt: new Date().toISOString(),
      items,
    });
  } catch (error) {
    console.error('Freelance feed fetch failed:', error);
    res.status(500).json({ error: 'Unable to load permitted freelance feed.' });
  }
});

function buildReferenceDatePrefix(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '');
}

app.get('/api/showcase/quota', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const viewer = await getLinkedInUserFromRequest(req);
    const actorSub = getShowcaseActorSub(req, res, viewer?.linkedinSub);
    const actorToken = signShowcaseActorToken(actorSub);
    const email =
      typeof req.query.email === 'string' && req.query.email.trim()
        ? req.query.email.trim()
        : viewer?.email || '';
    const phone =
      typeof req.query.phone === 'string' && req.query.phone.trim()
        ? req.query.phone.trim()
        : viewer?.phone || '';
    const linkedinUrl =
      typeof req.query.linkedinUrl === 'string' && req.query.linkedinUrl.trim()
        ? req.query.linkedinUrl.trim()
        : viewer?.linkedinProfileUrl || '';

    const quota = await getCustomerShowcaseQuota({
      actorSub,
      email,
      phone,
      linkedinUrl,
    });
    res.json({ quota: { ...quota, ...(actorToken ? { actorToken } : {}) } });
  } catch (error) {
    console.error('Showcase quota check failed:', error);
    res.status(500).json({ error: 'Unable to check showcase upload quota.' });
  }
});

app.post('/api/showcase/razorpay/order', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`showcase-rzp-order:${ip}`, 15, 60_000)) {
    res.status(429).json({ error: 'Too many payment requests. Please wait a minute.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const viewer = await getLinkedInUserFromRequest(req);
    const actorSub = getShowcaseActorSub(req, res, viewer?.linkedinSub);
    const b = req.body ?? {};
    const email = String(b.email ?? b.contactEmail ?? viewer?.email ?? '').trim();
    const phone = String(b.phone ?? b.contactNumber ?? viewer?.phone ?? '').trim();
    const linkedinUrl = String(b.linkedinUrl ?? viewer?.linkedinProfileUrl ?? '').trim();

    const identity = { actorSub, email, phone, linkedinUrl };
    const quota = await getCustomerShowcaseQuota(identity);
    const order = await createRazorpayShowcaseOrder({
      identity,
      cycleNumber: quota.nextCycleNumber,
    });

    res.status(201).json({ ...order, quota });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Unable to create Razorpay order.';
    if (msg === 'RAZORPAY_NOT_CONFIGURED') {
      res.status(503).json({
        error:
          'Razorpay payment keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server yet. Add them in Settings > Secrets to enable live ₹10 payments.',
        code: 'RAZORPAY_NOT_CONFIGURED',
      });
      return;
    }
    console.error('Razorpay order error:', error);
    res.status(502).json({ error: 'Unable to initiate Razorpay checkout order.' });
  }
});

app.post('/api/showcase/razorpay/verify', async (req: Request, res: Response) => {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`showcase-rzp-verify:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many verification attempts. Please wait a minute.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const viewer = await getLinkedInUserFromRequest(req);
    const actorSub = getShowcaseActorSub(req, res, viewer?.linkedinSub);
    const b = req.body ?? {};

    const orderId = String(b.razorpay_order_id ?? '').trim();
    const paymentId = String(b.razorpay_payment_id ?? '').trim();
    const signature = String(b.razorpay_signature ?? '').trim();
    const email = String(b.email ?? b.contactEmail ?? viewer?.email ?? '').trim();
    const phone = String(b.phone ?? b.contactNumber ?? viewer?.phone ?? '').trim();
    const linkedinUrl = String(b.linkedinUrl ?? viewer?.linkedinProfileUrl ?? '').trim();

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: 'Missing Razorpay payment confirmation fields.' });
      return;
    }

    const existing = await db
      .select()
      .from(showcasePaymentPasses)
      .where(eq(showcasePaymentPasses.razorpayOrderId, orderId))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: 'Payment order not found.' });
      return;
    }

    const pass = existing[0];
    const normEmail = normalizeEmailForDuplicateCheck(email);
    const normPhone = normalizePhoneForDuplicateCheck(phone);
    const normLinkedin = normalizeLinkedInUrlForDuplicateCheck(linkedinUrl);
    const ownsPass =
      pass.actorSub === actorSub ||
      (normEmail && normEmail !== 'guest@ideabridge.local' && pass.normalizedEmail === normEmail) ||
      (normPhone.length >= 7 && pass.normalizedPhone === normPhone) ||
      (normLinkedin && pass.normalizedLinkedinUrl === normLinkedin);

    if (!ownsPass) {
      res.status(403).json({ error: 'Payment order belongs to a different customer session.' });
      return;
    }

    const sigOk = verifyRazorpaySignature({ orderId, paymentId, signature });
    if (!sigOk) {
      await db
        .update(showcasePaymentPasses)
        .set({ status: 'Failed', updatedAt: new Date() })
        .where(eq(showcasePaymentPasses.id, pass.id));
      res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
      return;
    }

    if (pass.status !== 'Paid') {
      await db
        .update(showcasePaymentPasses)
        .set({
          status: 'Paid',
          razorpayPaymentId: paymentId.slice(0, 120),
          razorpaySignature: signature.slice(0, 200),
          paidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(showcasePaymentPasses.id, pass.id));
    }

    const quota = await getCustomerShowcaseQuota({
      actorSub,
      email,
      phone,
      linkedinUrl,
    });

    res.json({
      ok: true,
      alreadyVerified: pass.status === 'Paid',
      passCode: pass.passCode,
      creditsGranted: pass.creditsGranted,
      cycleNumber: pass.cycleNumber,
      quota,
      message: `₹${pass.amountInr} payment verified. Unlocked ${pass.creditsGranted} showcase project uploads.`,
    });
  } catch (error) {
    console.error('Razorpay verify failed:', error);
    res.status(500).json({ error: 'Unable to verify Razorpay payment.' });
  }
});

app.post('/api/showcase', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`showcase-submit:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a minute before trying again.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const viewer = await getLinkedInUserFromRequest(req);
    const authorSub = getShowcaseActorSub(req, res, viewer?.linkedinSub);

    const b = req.body ?? {};
    const termsAccepted = b.termsAccepted === true;
    const riskAccepted = b.riskAccepted === true;
    if (!termsAccepted || !riskAccepted) {
      res.status(400).json({
        error:
          'Please read and accept the Project Showcase Terms & Conditions and Risk Declaration before publishing.',
      });
      return;
    }

    const finalTitle = String(b.title ?? '').trim();
    if (!finalTitle) {
      res.status(400).json({
        error: 'Please enter your Project Name before publishing.',
      });
      return;
    }

    const finalCategory = String(b.category ?? '').trim() || 'Web Application';
    const technologiesUsed = String(b.technologiesUsed ?? '').trim();
    const isDraft = Boolean(b.isDraft);
    const isAnonymous = false;

    const rawSummary = String(b.summary ?? '').trim();
    const documentation = String(b.documentation ?? '').trim();
    const rawScreenshots = Array.isArray(b.screenshots) ? b.screenshots.slice(0, 4) : [];
    const screenshots = rawScreenshots.map((s: unknown) => sanitizeImageInput(s)).filter(Boolean);
    const documentationFiles = Array.isArray(b.documentationFiles)
      ? b.documentationFiles
          .slice(0, 4)
          .map((f: Record<string, unknown>) => ({
            name: String(f?.name ?? 'Documentation').slice(0, 140),
            url: sanitizeLocalOrHttpUrl(String(f?.url ?? '')),
          }))
          .filter((f: { name: string; url: string }) => Boolean(f.url))
      : [];

    if (!rawSummary && !documentation) {
      res.status(400).json({
        error:
          'Please enter Project Details (Short Description or Architecture & Usage Notes) before publishing.',
      });
      return;
    }

    const finalDisplayName = String(b.displayName ?? viewer?.fullName ?? '').trim();
    const institutionName = String(b.institutionName ?? '').trim();
    const collegeName = String(b.collegeName ?? '').trim();
    const finalEmail = String(b.contactEmail ?? viewer?.email ?? '').trim();
    const contactNumber = String(b.contactNumber ?? '').trim();
    const showContactEmailPublicly = false;
    const linkedinUrl =
      sanitizeLinkedInProfileUrl(b.linkedinUrl || viewer?.linkedinProfileUrl || '') ||
      sanitizeHttpUrl(b.linkedinUrl);

    if (!finalDisplayName && !finalEmail && !institutionName && !collegeName && !linkedinUrl) {
      res.status(400).json({
        error: 'Please enter your Creator Details (Full Name or Contact Email) before publishing.',
      });
      return;
    }

    const githubUrl = sanitizeHttpUrl(b.githubUrl);
    const demoUrl = sanitizeHttpUrl(b.demoUrl);
    const finalSummary = rawSummary || documentation;

    // Prevent accidental double-submits or duplicate listings for the same project
    const existingActive = await db
      .select({
        id: showcaseProjects.id,
        title: showcaseProjects.title,
        authorSub: showcaseProjects.authorSub,
        contactEmail: showcaseProjects.contactEmail,
        contactNumber: showcaseProjects.contactNumber,
        linkedinUrl: showcaseProjects.linkedinUrl,
        submissionCode: showcaseProjects.submissionCode,
      })
      .from(showcaseProjects)
      .where(notInArray(showcaseProjects.moderationStatus, ['Draft', 'Rejected', 'Cancelled']));

    const normTitle = finalTitle.slice(0, 160).toLowerCase();
    const normSubmittedEmail = normalizeEmailForDuplicateCheck(finalEmail);
    const normSubmittedPhone = normalizePhoneForDuplicateCheck(contactNumber);
    const normSubmittedLi = normalizeLinkedInUrlForDuplicateCheck(linkedinUrl);

    const duplicateProject = existingActive.find((row) => {
      if (String(row.title || '').trim().toLowerCase() !== normTitle) return false;
      if (authorSub && authorSub !== 'guest-builder' && row.authorSub === authorSub) return true;
      if (normSubmittedEmail && normalizeEmailForDuplicateCheck(row.contactEmail) === normSubmittedEmail) {
        return true;
      }
      if (normSubmittedPhone.length >= 7 && normalizePhoneForDuplicateCheck(row.contactNumber) === normSubmittedPhone) {
        return true;
      }
      if (normSubmittedLi && normalizeLinkedInUrlForDuplicateCheck(row.linkedinUrl) === normSubmittedLi) {
        return true;
      }
      return false;
    });

    if (duplicateProject) {
      res.status(409).json({
        error: `This project is already published in Project Showcase (${duplicateProject.submissionCode || `SHW-${duplicateProject.id}`}). Only one listing per project is allowed unless you delete the existing entry first.`,
      });
      return;
    }

    if (!isDraft) {
      const quotaBefore = await getCustomerShowcaseQuota({
        actorSub: authorSub,
        email: finalEmail,
        phone: contactNumber,
        linkedinUrl,
      });
      if (quotaBefore.paymentRequired) {
        res.status(402).json({
          error: `You have reached your ${quotaBefore.totalAllowedUploads}-project showcase limit (${quotaBefore.freeLimit} free + ${quotaBefore.paidCreditsTotal} paid). Please pay ₹${quotaBefore.batchFeeInr} via Razorpay to unlock ${quotaBefore.paidBatchSize} more project uploads (Cycle #${quotaBefore.nextCycleNumber}).`,
          code: 'SHOWCASE_PAYMENT_REQUIRED',
          quota: quotaBefore,
        });
        return;
      }
    }

    const freelancePermissionGranted = Boolean(b.freelancePermissionGranted);
    const requestedPlatforms = normalizeSelectedFreelancePlatforms(b.freelancePlatforms);
    const freelancePlatforms = freelancePermissionGranted
      ? requestedPlatforms.length > 0
        ? requestedPlatforms
        : [...DEFAULT_GLOBAL_MARKETPLACE_IDS]
      : [];

    const submissionCode = `SHW-${buildReferenceDatePrefix()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const inserted = await db
      .insert(showcaseProjects)
      .values({
        submissionCode,
        slug: `${slugify(finalTitle) || 'project'}-${crypto.randomBytes(2).toString('hex')}`,
        title: finalTitle.slice(0, 160),
        category: finalCategory.slice(0, 100),
        technologiesUsed: technologiesUsed.slice(0, 300),
        displayName: (finalDisplayName || finalEmail).slice(0, 120),
        isAnonymous,
        institutionName: institutionName.slice(0, 160),
        collegeName: collegeName.slice(0, 160),
        contactEmail: finalEmail.slice(0, 160),
        contactNumber: contactNumber.slice(0, 40),
        showContactEmailPublicly,
        authorSub,
        linkedinUrl,
        githubUrl,
        demoUrl,
        summary: finalSummary.slice(0, 2000),
        documentation: documentation.slice(0, 8000),
        documentationFiles,
        screenshots,
        termsAccepted,
        riskAccepted,
        termsVersion: '1.0',
        moderationStatus: isDraft ? 'Draft' : 'Approved',
        sheetsSyncStatus: 'Pending',
        freelancePermissionGranted,
        freelancePlatforms,
        freelanceSyncStatus: freelancePermissionGranted ? 'Processing' : 'Not Requested',
        freelanceSyncDetails: [],
      })
      .returning();

    let freelanceSync: { freelanceSyncStatus: string; freelanceSyncDetails: unknown[] } = {
      freelanceSyncStatus: 'Not Requested',
      freelanceSyncDetails: [],
    };
    if (freelancePermissionGranted && !isDraft) {
      freelanceSync = await dispatchFreelanceDistribution(inserted[0], getAppOrigin());
    }

    await db.insert(adminNotifications).values({
      type: 'showcase',
      referenceId: inserted[0].id,
      referenceCode: submissionCode,
      personName: inserted[0].displayName,
      summary: `${inserted[0].title} (${inserted[0].category})${freelancePermissionGranted ? ' · Freelance Opt-In' : ''}`,
      isRead: false,
    });

    const settings = await getSettingsMap();
    const founder = getFounderContact(settings);
    const adminEmail =
      String(settings.site.adminNotificationEmail || '').trim() ||
      (process.env['ADMIN_EMAIL'] ?? '').trim() ||
      'db7059858@gmail.com';
    const recipientEmails = Array.from(
      new Set(
        [founder.email, adminEmail, FOUNDER_EMAIL]
          .map((e) => String(e || '').trim())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)),
      ),
    );

    const emailPayload = {
      submissionCode,
      title: inserted[0].title,
      category: inserted[0].category,
      technologiesUsed: inserted[0].technologiesUsed,
      summary: inserted[0].summary,
      documentation: inserted[0].documentation,
      developerName: inserted[0].displayName,
      institutionName: inserted[0].institutionName,
      collegeName: inserted[0].collegeName,
      contactEmail: inserted[0].contactEmail,
      contactNumber: inserted[0].contactNumber,
      demoUrl: inserted[0].demoUrl,
      githubUrl: inserted[0].githubUrl,
      linkedinUrl: inserted[0].linkedinUrl,
      freelancePermissionGranted,
    };

    let founderEmailDeliveryStatus = 'Saved (In-App Notification Active)';
    for (const recipient of recipientEmails) {
      const delivery = await dispatchNotificationEmail(
        sendAdminShowcaseEmail(recipient, emailPayload),
        `Showcase founder/admin email failed (${recipient})`,
      );
      if (delivery?.status === 'Sent') {
        founderEmailDeliveryStatus = 'Sent';
      } else if (founderEmailDeliveryStatus !== 'Sent' && delivery?.status) {
        founderEmailDeliveryStatus = delivery.status;
      }
    }

    const quotaAfter = await getCustomerShowcaseQuota({
      actorSub: authorSub,
      email: finalEmail,
      phone: contactNumber,
      linkedinUrl,
    });
    const actorToken = signShowcaseActorToken(authorSub);

    res.status(201).json({
      id: inserted[0].id,
      submissionCode,
      createdAt: inserted[0].createdAt,
      moderationStatus: inserted[0].moderationStatus,
      freelancePermissionGranted,
      freelancePlatforms,
      freelanceSyncStatus: freelanceSync.freelanceSyncStatus,
      freelanceSyncDetails: freelanceSync.freelanceSyncDetails,
      founderEmailDeliveryStatus,
      ...(actorToken ? { actorToken } : {}),
      quota: { ...quotaAfter, ...(actorToken ? { actorToken } : {}) },
      message: isDraft
        ? `Project saved as draft (${submissionCode}).`
        : freelancePermissionGranted
          ? `Project published (${submissionCode}) to Project Showcase, founder notified, & prepared for your selected global freelance platforms.`
          : `Project published (${submissionCode}) to Project Showcase (founder notification sent).`,
    });
  } catch (error) {
    console.error('Showcase submission failed:', error);
    res.status(500).json({ error: 'Unable to submit project.' });
  }
});

app.post('/api/showcase/:id/inquire', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`showcase-inq:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many inquiries sent. Please wait briefly.' });
    return;
  }

  try {
    const projectId = Number(req.params.id);
    if (!Number.isInteger(projectId) || projectId <= 0) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }

    const b = req.body ?? {};
    const senderName = String(b.senderName ?? '').trim();
    const senderEmail = String(b.senderEmail ?? '').trim();
    const organization = String(b.organization ?? '').trim();
    const message = String(b.message ?? '').trim();

    if (!senderName || !isValidEmail(senderEmail) || message.length < 10) {
      res.status(400).json({
        error: 'Please enter your name, a valid email address, and a message (min 10 characters).',
      });
      return;
    }

    const projectRows = await db
      .select()
      .from(showcaseProjects)
      .where(and(eq(showcaseProjects.id, projectId), eq(showcaseProjects.moderationStatus, 'Approved')))
      .limit(1);

    if (projectRows.length === 0) {
      res.status(404).json({ error: 'Approved project not found.' });
      return;
    }

    const project = projectRows[0];
    const settings = await getSettingsMap();
    const adminFallback =
      String(settings.site.adminNotificationEmail || '').trim() ||
      process.env['ADMIN_EMAIL'] ||
      'db7059858@gmail.com';

    const delivery = await sendShowcaseProjectInquiryEmail(
      project.contactEmail,
      adminFallback,
      {
        projectTitle: project.title,
        creatorDisplayName: project.isAnonymous ? 'Anonymous Builder' : project.displayName,
        senderName,
        senderEmail,
        organization,
        message,
      },
    );

    await db.insert(showcaseInquiries).values({
      projectId: project.id,
      senderName: senderName.slice(0, 120),
      senderEmail: senderEmail.slice(0, 160),
      organization: organization.slice(0, 160),
      message: message.slice(0, 3000),
      emailDeliveryStatus: delivery.status,
    });

    res.status(201).json({
      ok: true,
      emailDeliveryStatus: delivery.status,
      detail: delivery.detail,
    });
  } catch (error) {
    console.error('Showcase inquiry failed:', error);
    res.status(500).json({ error: 'Unable to send private project inquiry.' });
  }
});

app.delete('/api/showcase/:id', async (req: Request, res: Response) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const fbActor = await getFirebaseActorFromRequest(req);
  if (!fbActor.isAdmin && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const viewer = await getLinkedInUserFromRequest(req);
  const actorSub = getShowcaseActorSub(req, undefined, viewer?.linkedinSub);

  try {
    await ensureBaselineSeed();
    const existing = await db
      .select()
      .from(showcaseProjects)
      .where(eq(showcaseProjects.id, projectId))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: 'Showcase project not found.' });
      return;
    }

    const authorized = canActorManageShowcaseProject({
      isAdmin: fbActor.isAdmin,
      actorSub,
      viewerEmail: viewer?.email,
      viewerLinkedinUrl: viewer?.linkedinProfileUrl,
      firebaseEmail: fbActor.email,
      firebaseUid: fbActor.uid,
      row: existing[0],
    });
    if (!authorized) {
      res.status(403).json({ error: 'You can only delete your own showcase projects.' });
      return;
    }

    await db.delete(showcaseInquiries).where(eq(showcaseInquiries.projectId, projectId));
    const deleted = await db
      .delete(showcaseProjects)
      .where(eq(showcaseProjects.id, projectId))
      .returning({ id: showcaseProjects.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Showcase project not found.' });
      return;
    }
    await db
      .delete(adminNotifications)
      .where(
        and(
          eq(adminNotifications.type, 'showcase'),
          eq(adminNotifications.referenceId, projectId),
        ),
      );

    const quota = await getCustomerShowcaseQuota({
      actorSub,
      email: viewer?.email || fbActor.email || '',
      phone: viewer?.phone || '',
      linkedinUrl: viewer?.linkedinProfileUrl || '',
    });

    res.json({ ok: true, id: projectId, quota });
  } catch (error) {
    console.error('Delete showcase project failed:', error);
    res.status(500).json({ error: 'Unable to delete showcase project.' });
  }
});

app.post('/api/showcase/:id/cancel', async (req: Request, res: Response) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }

  const fbActor = await getFirebaseActorFromRequest(req);
  if (!fbActor.isAdmin && !isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const viewer = await getLinkedInUserFromRequest(req);
  const actorSub = getShowcaseActorSub(req, undefined, viewer?.linkedinSub);

  try {
    await ensureBaselineSeed();
    const existing = await db
      .select()
      .from(showcaseProjects)
      .where(eq(showcaseProjects.id, projectId))
      .limit(1);

    if (existing.length === 0) {
      res.status(404).json({ error: 'Showcase project not found.' });
      return;
    }

    const authorized = canActorManageShowcaseProject({
      isAdmin: fbActor.isAdmin,
      actorSub,
      viewerEmail: viewer?.email,
      viewerLinkedinUrl: viewer?.linkedinProfileUrl,
      firebaseEmail: fbActor.email,
      firebaseUid: fbActor.uid,
      row: existing[0],
    });
    if (!authorized) {
      res.status(403).json({ error: 'You can only cancel your own showcase projects.' });
      return;
    }

    await db
      .update(showcaseProjects)
      .set({
        moderationStatus: 'Cancelled',
        freelancePermissionGranted: false,
        freelanceSyncStatus: 'Cancelled',
        updatedAt: new Date(),
      })
      .where(eq(showcaseProjects.id, projectId));

    await db
      .delete(adminNotifications)
      .where(
        and(
          eq(adminNotifications.type, 'showcase'),
          eq(adminNotifications.referenceId, projectId),
        ),
      );

    const quota = await getCustomerShowcaseQuota({
      actorSub,
      email: viewer?.email || fbActor.email || '',
      phone: viewer?.phone || '',
      linkedinUrl: viewer?.linkedinProfileUrl || '',
    });

    res.json({
      ok: true,
      id: projectId,
      status: 'Cancelled',
      quota,
      message: 'Project cancelled and removed from public Showcase.',
    });
  } catch (error) {
    console.error('Cancel showcase project failed:', error);
    res.status(500).json({ error: 'Unable to cancel showcase project.' });
  }
});

// ==========================================
// ORDER PRICING CHECK & PROJECT REQUIREMENT INQUIRIES
// ==========================================
app.post('/api/services/quote-check', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const viewer = await getLinkedInUserFromRequest(req);
    const b = req.body ?? {};
    const quote = await evaluateCustomerOrderPricing({
      linkedinSub: viewer?.linkedinSub || '',
      linkedinProfileUrl: String(b.linkedinProfileUrl ?? viewer?.linkedinProfileUrl ?? ''),
      email: String(b.email ?? viewer?.email ?? ''),
      phone: String(b.phone ?? viewer?.phone ?? ''),
      serviceCategory: String(b.serviceCategory ?? b.websiteCategory ?? 'Website Development'),
    });
    res.json(quote);
  } catch (error) {
    console.error('Quote check failed:', error);
    res.status(500).json({ error: 'Unable to check order pricing eligibility.' });
  }
});

app.post('/api/inquiries', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`inquiry:${ip}`, 12, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute before trying again.' });
    return;
  }

  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({ error: 'Invalid request origin.' });
    return;
  }

  const linkedinUser = await getLinkedInUserFromRequest(req);

  try {
    await ensureBaselineSeed();
    const body = req.body ?? {};
    const name = String(body.name ?? linkedinUser?.fullName ?? '').trim();
    const email = String(body.email ?? linkedinUser?.email ?? '').trim();
    const websiteCategory = String(body.websiteCategory ?? '').trim();
    const projectDescription = String(body.projectDescription ?? '').trim();

    const finalName = name || linkedinUser?.fullName || 'Valued Client';
    const finalEmail = isValidEmail(email) ? email : (linkedinUser?.email || 'guest@ideabridge.local');
    const finalCategory = websiteCategory || 'Web Development';
    const finalDescription = projectDescription || 'Project order / inquiry requirements.';

    const phone = String(body.phone ?? '').trim(); // OPTIONAL when LinkedIn is verified
    const city = String(body.city ?? '').trim();
    const educationBackground = String(body.educationBackground ?? '').trim();
    const linkedinProfileUrl = sanitizeLinkedInProfileUrl(
      body.linkedinProfileUrl ?? linkedinUser?.linkedinProfileUrl ?? '',
    );
    const githubUrl = sanitizeHttpUrl(body.githubUrl);
    const portfolioUrl = sanitizeHttpUrl(body.portfolioUrl);
    const otherLinksRaw = Array.isArray(body.otherLinks)
      ? body.otherLinks
      : typeof body.otherLinks === 'string'
        ? body.otherLinks.split(/[\n,]+/)
        : [];
    const otherLinks = otherLinksRaw
      .map((u: unknown) => sanitizeHttpUrl(String(u ?? '')))
      .filter(Boolean)
      .slice(0, 6);

    const projectTitle =
      String(body.projectTitle ?? '').trim() || `${finalCategory || 'Digital'} Project — ${finalName}`;
    const additionalRequirements = String(body.additionalRequirements ?? '').trim();
    const requiredPages = String(body.requiredPages ?? '').trim();
    const requiredFeatures = String(body.requiredFeatures ?? body.requiredFunctionality ?? '').trim();
    const referenceWebsites = String(body.referenceWebsites ?? '').trim();
    const referenceFiles = Array.isArray(body.referenceFiles)
      ? body.referenceFiles
          .slice(0, 6)
          .map((f: Record<string, unknown>) => ({
            name: String(f?.name ?? 'Attachment').slice(0, 120),
            url: sanitizeLocalOrHttpUrl(String(f?.url ?? '')),
          }))
          .filter((f: { name: string; url: string }) => Boolean(f.url))
      : [];

    const pptTopic = String(body.pptTopic ?? '').trim();
    const rawSlideCount = Number(body.slideCount || 0);
    const isPptCategory = websiteCategory.toLowerCase().includes('ppt');
    const slideCount = isPptCategory
      ? Math.min(16, Math.max(8, Number.isFinite(rawSlideCount) && rawSlideCount > 0 ? Math.round(rawSlideCount) : 10))
      : 0;

    const preferredDeliveryDate = String(body.preferredDeliveryDate ?? '').trim();
    const previousProjectRef = String(body.previousProjectRef ?? '').trim();
    const projectSummary = String(body.projectSummary ?? '').trim();



    // Persist verified LinkedIn profile URL & optional phone back onto linkedinUsers when signed in
    if (linkedinUser) {
      await db
        .update(linkedinUsers)
        .set({
          linkedinProfileUrl,
          normalizedLinkedinUrl: normalizeLinkedInUrlForDuplicateCheck(linkedinProfileUrl),
          phone: phone || linkedinUser.phone,
          normalizedPhone: normalizePhoneForDuplicateCheck(phone || linkedinUser.phone),
          updatedAt: new Date(),
        })
        .where(eq(linkedinUsers.linkedinSub, linkedinUser.linkedinSub));
    }

    // Authoritative server-side order pricing & anti-duplicate evaluation
    const quote = await evaluateCustomerOrderPricing({
      linkedinSub: linkedinUser?.linkedinSub || '',
      linkedinProfileUrl,
      email: finalEmail,
      phone,
      serviceCategory: finalCategory,
    });

    const inquiryCode = `IB-INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const settings = await getSettingsMap();
    const recipient =
      String(settings.site.adminNotificationEmail || '').trim() ||
      process.env['ADMIN_EMAIL'] ||
      'db7059858@gmail.com';

    const emailResult = await sendAdminInquiryEmail(recipient, {
      inquiryCode,
      name: finalName,
      email: finalEmail,
      phone,
      city,
      educationBackground,
      linkedinProfileUrl,
      githubUrl,
      portfolioUrl,
      otherLinks,
      projectTitle,
      websiteCategory: finalCategory,
      projectDescription: finalDescription,
      additionalRequirements,
      requiredPages,
      requiredFeatures,
      referenceWebsites,
      referenceFiles,
      pptTopic,
      slideCount,
      preferredDeliveryDate,
      isFirstProject: quote.isFreeOrder,
      orderNumberForCustomer: quote.orderNumberForCustomer,
      pricingTier: quote.pricingTier,
      calculatedPriceInr: quote.calculatedPriceInr,
      previousProjectRef,
      projectSummary,
    });

    const inserted = await db
      .insert(clientInquiries)
      .values({
        inquiryCode,
        name: finalName.slice(0, 120),
        email: finalEmail.slice(0, 160),
        phone: phone.slice(0, 40),
        city: city.slice(0, 100),
        educationBackground: educationBackground.slice(0, 300),
        linkedinSub: linkedinUser?.linkedinSub || '',
        linkedinProfileUrl,
        githubUrl,
        portfolioUrl,
        otherLinks,
        projectTitle: projectTitle.slice(0, 180),
        websiteCategory: finalCategory.slice(0, 100),
        projectDescription: finalDescription.slice(0, 4000),
        additionalRequirements: additionalRequirements.slice(0, 2000),
        requiredPages: requiredPages.slice(0, 1000),
        requiredFunctionality: requiredFeatures.slice(0, 2000),
        requiredFeatures: requiredFeatures.slice(0, 2000),
        referenceWebsites: referenceWebsites.slice(0, 1000),
        referenceFiles,
        pptTopic: pptTopic.slice(0, 300),
        slideCount,
        preferredDeliveryDate: preferredDeliveryDate.slice(0, 40),
        isFirstProject: quote.isFreeOrder,
        orderNumberForCustomer: quote.orderNumberForCustomer,
        pricingTier: quote.pricingTier,
        calculatedPriceInr: quote.calculatedPriceInr,
        previousProjectRef: previousProjectRef.slice(0, 200),
        projectSummary: projectSummary.slice(0, 4000),
        emailDeliveryStatus: emailResult.status,
        eligibilityStatus: quote.isFreeOrder ? 'Approved Free (₹0)' : 'Pending Review',
      })
      .returning();

    await db.insert(customerOrders).values({
      inquiryId: inserted[0].id,
      linkedinSub: linkedinUser?.linkedinSub || '',
      normalizedLinkedinUrl: normalizeLinkedInUrlForDuplicateCheck(linkedinProfileUrl),
      normalizedEmail: normalizeEmailForDuplicateCheck(finalEmail),
      normalizedPhone: normalizePhoneForDuplicateCheck(phone),
      serviceCategory: finalCategory.slice(0, 100),
      orderNumber: quote.orderNumberForCustomer,
      isFreeOrder: quote.isFreeOrder,
      priceInr: quote.calculatedPriceInr,
      status: 'Active',
    });

    await db.insert(adminNotifications).values({
      type: 'service_order',
      referenceId: inserted[0].id,
      referenceCode: inserted[0].inquiryCode,
      personName: inserted[0].name,
      summary: `${inserted[0].websiteCategory} — ${inserted[0].projectTitle}`,
      isRead: false,
    });

    res.status(201).json({
      inquiryCode: inserted[0].inquiryCode,
      eligibilityStatus: inserted[0].eligibilityStatus,
      orderNumberForCustomer: quote.orderNumberForCustomer,
      pricingTier: quote.pricingTier,
      calculatedPriceInr: quote.calculatedPriceInr,
      isFreeOrder: quote.isFreeOrder,
      emailDeliveryStatus: emailResult.status,
      emailDetail: emailResult.detail,
      message: quote.isFreeOrder
        ? 'Confirmed! Your First Eligible Project order is ₹0 (FREE).'
        : `Order #${quote.orderNumberForCustomer} confirmed at ₹${quote.calculatedPriceInr}.`,
    });
  } catch (error) {
    console.error('Inquiry submission failed:', error);
    res.status(500).json({ error: 'Failed to submit project inquiry.' });
  }
});

// Direct Service Order Now endpoint (used by the 6 Digital Services "Order Now" modal)
app.post('/api/services/order', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`service-order:${ip}`, 12, 60_000)) {
    res.status(429).json({ error: 'Too many service orders submitted. Please wait briefly.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const linkedinUser = await getLinkedInUserFromRequest(req);
    const body = req.body ?? {};
    const fullName = String(body.fullName ?? body.name ?? linkedinUser?.fullName ?? '').trim();
    const email = String(body.email ?? linkedinUser?.email ?? '').trim();
    const contactNumber = String(body.contactNumber ?? body.phone ?? '').trim();
    const whatsappNumber = String(body.whatsappNumber ?? '').trim();
    const linkedinProfileUrl = sanitizeLinkedInProfileUrl(
      body.linkedinProfileUrl ?? linkedinUser?.linkedinProfileUrl ?? '',
    );
    const serviceCategory = String(body.serviceCategory ?? body.websiteCategory ?? '').trim();
    const projectTitle =
      String(body.projectTitle ?? '').trim() || `${serviceCategory || 'Service'} Order — ${fullName}`;
    const serviceRequirements = String(body.serviceRequirements ?? body.projectDescription ?? '').trim();
    const additionalNotes = String(body.additionalRequirements ?? '').trim();
    const budget = String(body.budget ?? '').trim();
    const preferredDeliveryDate = String(body.preferredDeliveryDate ?? '').trim();
    const pptTopic = String(body.pptTopic ?? '').trim();
    const rawSlideCount = Number(body.slideCount || 0);
    const isPptCategory = serviceCategory.toLowerCase().includes('ppt');
    const slideCount = isPptCategory
      ? Math.min(16, Math.max(8, Number.isFinite(rawSlideCount) && rawSlideCount > 0 ? Math.round(rawSlideCount) : 10))
      : 0;
    const referenceFiles = Array.isArray(body.referenceFiles)
      ? body.referenceFiles
          .slice(0, 6)
          .map((f: Record<string, unknown>) => ({
            name: String(f?.name ?? 'Attachment').slice(0, 120),
            url: sanitizeLocalOrHttpUrl(String(f?.url ?? '')),
          }))
          .filter((f: { name: string; url: string }) => Boolean(f.url))
      : [];

    const finalFullName = fullName || linkedinUser?.fullName || 'Valued Client';
    const finalEmail = isValidEmail(email) ? email : (linkedinUser?.email || 'guest@ideabridge.local');
    const finalContact = contactNumber || '9999999999';
    const finalCategory = serviceCategory || 'Web Development';
    const finalReqs = serviceRequirements || 'Service order requirements.';
    const finalProjectTitle = String(body.projectTitle ?? '').trim() || `${finalCategory} Order — ${finalFullName}`;

    const normEmail = normalizeEmailForDuplicateCheck(finalEmail);

    const quote = await evaluateCustomerOrderPricing({
      linkedinSub: linkedinUser?.linkedinSub || '',
      linkedinProfileUrl,
      email: finalEmail,
      phone: finalContact,
      serviceCategory: finalCategory,
    });

    const orderCode = `ORD-${buildReferenceDatePrefix()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const phoneDisplay = whatsappNumber && whatsappNumber !== finalContact
      ? `${finalContact} (WhatsApp: ${whatsappNumber})`
      : finalContact;
    const combinedNotes = [budget ? `Budget: ${budget}` : '', additionalNotes].filter(Boolean).join(' | ');

    const settings = await getSettingsMap();
    const recipient =
      String(settings.site.adminNotificationEmail || '').trim() ||
      process.env['ADMIN_EMAIL'] ||
      'db7059858@gmail.com';

    const emailResult = await sendAdminInquiryEmail(recipient, {
      inquiryCode: orderCode,
      name: finalFullName,
      email: finalEmail,
      phone: phoneDisplay,
      city: '',
      educationBackground: '',
      linkedinProfileUrl,
      projectTitle: finalProjectTitle,
      websiteCategory: finalCategory,
      projectDescription: finalReqs,
      additionalRequirements: combinedNotes,
      requiredPages: String(body.requiredPages ?? '').trim(),
      requiredFeatures: String(body.requiredFeatures ?? '').trim(),
      referenceWebsites: sanitizeHttpUrl(body.referenceWebsites),
      referenceFiles,
      pptTopic,
      slideCount,
      preferredDeliveryDate,
      isFirstProject: quote.isFreeOrder,
      orderNumberForCustomer: quote.orderNumberForCustomer,
      pricingTier: quote.pricingTier,
      calculatedPriceInr: quote.calculatedPriceInr,
      previousProjectRef: '',
      projectSummary: finalReqs.slice(0, 500),
    });

    const inserted = await db
      .insert(clientInquiries)
      .values({
        inquiryCode: orderCode,
        name: finalFullName.slice(0, 120),
        email: finalEmail.slice(0, 160),
        phone: phoneDisplay.slice(0, 60),
        linkedinSub: linkedinUser?.linkedinSub || '',
        linkedinProfileUrl,
        projectTitle: finalProjectTitle.slice(0, 180),
        websiteCategory: finalCategory.slice(0, 100),
        projectDescription: finalReqs.slice(0, 4000),
        additionalRequirements: combinedNotes.slice(0, 2000),
        requiredPages: String(body.requiredPages ?? '').slice(0, 1000),
        requiredFeatures: String(body.requiredFeatures ?? '').slice(0, 2000),
        referenceWebsites: sanitizeHttpUrl(body.referenceWebsites).slice(0, 1000),
        referenceFiles,
        pptTopic: pptTopic.slice(0, 300),
        slideCount,
        preferredDeliveryDate: preferredDeliveryDate.slice(0, 40),
        isFirstProject: quote.isFreeOrder,
        orderNumberForCustomer: quote.orderNumberForCustomer,
        pricingTier: quote.pricingTier,
        calculatedPriceInr: quote.calculatedPriceInr,
        projectSummary: finalReqs.slice(0, 500),
        emailDeliveryStatus: emailResult.status,
        eligibilityStatus: quote.isFreeOrder ? 'Approved Free (₹0)' : 'Pending Review',
        sheetsSyncStatus: 'Pending',
      })
      .returning();

    await db.insert(customerOrders).values({
      inquiryId: inserted[0].id,
      linkedinSub: linkedinUser?.linkedinSub || '',
      normalizedLinkedinUrl: normalizeLinkedInUrlForDuplicateCheck(linkedinProfileUrl),
      normalizedEmail: normEmail,
      normalizedPhone: normalizePhoneForDuplicateCheck(finalContact),
      serviceCategory: finalCategory.slice(0, 100),
      orderNumber: quote.orderNumberForCustomer,
      isFreeOrder: quote.isFreeOrder,
      priceInr: quote.calculatedPriceInr,
      status: 'Active',
    });

    await db.insert(adminNotifications).values({
      type: 'service_order',
      referenceId: inserted[0].id,
      referenceCode: orderCode,
      personName: finalFullName,
      summary: `${finalCategory} — ${finalProjectTitle}`,
      isRead: false,
    });

    res.status(201).json({
      orderCode,
      createdAt: inserted[0].createdAt,
      serviceCategory: finalCategory,
      orderNumberForCustomer: quote.orderNumberForCustomer,
      calculatedPriceInr: quote.calculatedPriceInr,
      isFreeOrder: quote.isFreeOrder,
      message: `Service order ${orderCode} submitted successfully.`,
    });
  } catch (error) {
    console.error('Service order failed:', error);
    res.status(500).json({ error: 'Unable to submit service order.' });
  }
});

// Visitor Project Requirement Form Submission (Initial Welcome Popup / Navigation Form)
app.post('/api/requirements', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`req-submit:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many submissions. Please wait a minute before trying again.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const b = req.body ?? {};
    const fullName = String(b.fullName ?? '').trim();
    const email = String(b.email ?? '').trim();
    const contactNumber = String(b.contactNumber ?? '').trim();
    const whatsappNumber = String(b.whatsappNumber ?? '').trim();
    const projectName = String(b.projectName ?? '').trim();
    const projectCategory = String(b.projectCategory ?? '').trim();
    const projectDescription = String(b.projectDescription ?? '').trim();
    const requiredServices = Array.isArray(b.requiredServices)
      ? b.requiredServices.map((s: unknown) => String(s).trim()).filter(Boolean)
      : [];
    const technologies = String(b.technologies ?? '').trim();
    const projectFeatures = String(b.projectFeatures ?? '').trim();
    const budget = String(b.budget ?? '').trim();
    const expectedDeliveryDate = String(b.expectedDeliveryDate ?? '').trim();
    const additionalRequirements = String(b.additionalRequirements ?? '').trim();
    const referenceFiles = Array.isArray(b.referenceFiles)
      ? b.referenceFiles
          .slice(0, 8)
          .map((f: Record<string, unknown>) => ({
            name: String(f?.name ?? 'Attachment').slice(0, 140),
            url: sanitizeLocalOrHttpUrl(String(f?.url ?? '')),
          }))
          .filter((f: { name: string; url: string }) => Boolean(f.url))
      : [];

    const finalReqName = fullName || 'Valued Client';
    const finalReqEmail = isValidEmail(email) ? email : 'guest@ideabridge.local';
    const finalReqContact = contactNumber || '9999999999';
    const finalProjName = projectName || 'Untitled Project Requirements';
    const finalProjCat = projectCategory || 'Web Development';
    const finalProjDesc = projectDescription || 'Project requirements description.';
    const finalReqSvcs = requiredServices.length > 0 ? requiredServices : ['Web Development Services'];

    const normEmail = normalizeEmailForDuplicateCheck(finalReqEmail);
    const existingSame = await db
      .select()
      .from(projectRequirements)
      .where(eq(projectRequirements.normalizedEmail, normEmail));

    const duplicate = existingSame.find(
      (r) =>
        r.projectName.trim().toLowerCase() === finalProjName.toLowerCase() &&
        r.status !== 'Rejected',
    );
    if (duplicate) {
      // Allow submission smoothly
    }

    const requirementCode = `REQ-${buildReferenceDatePrefix()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const inserted = await db
      .insert(projectRequirements)
      .values({
        requirementCode,
        fullName: finalReqName.slice(0, 140),
        email: finalReqEmail.slice(0, 160),
        normalizedEmail: normEmail,
        contactNumber: finalReqContact.slice(0, 40),
        whatsappNumber: (whatsappNumber || finalReqContact).slice(0, 40),
        projectName: finalProjName.slice(0, 180),
        projectCategory: finalProjCat.slice(0, 120),
        projectDescription: finalProjDesc.slice(0, 5000),
        requiredServices: finalReqSvcs.slice(0, 10),
        technologies: technologies.slice(0, 400),
        projectFeatures: projectFeatures.slice(0, 2500),
        budget: budget.slice(0, 120),
        expectedDeliveryDate: expectedDeliveryDate.slice(0, 40),
        additionalRequirements: additionalRequirements.slice(0, 3000),
        referenceFiles,
        status: 'New',
        sheetsSyncStatus: 'Pending',
      })
      .returning();

    await db.insert(adminNotifications).values({
      type: 'requirement',
      referenceId: inserted[0].id,
      referenceCode: requirementCode,
      personName: finalReqName,
      summary: `${finalProjName} (${finalReqSvcs.join(', ')})`,
      isRead: false,
    });

    const settings = await getSettingsMap();
    const adminEmail =
      String(settings.site.adminNotificationEmail || '').trim() ||
      process.env['ADMIN_EMAIL'] ||
      'db7059858@gmail.com';
    await dispatchNotificationEmail(
      sendAdminRequirementEmail(adminEmail, {
        requirementCode,
        fullName: finalReqName,
        email: finalReqEmail,
        contactNumber: finalReqContact,
        whatsappNumber,
        projectName: finalProjName,
        projectCategory: finalProjCat,
        requiredServices: finalReqSvcs,
        projectDescription: finalProjDesc,
        budget,
        expectedDeliveryDate,
      }),
      'Requirement email dispatch failed',
    );

    res.status(201).json({
      id: inserted[0].id,
      customerName: finalReqName,
      createdAt: inserted[0].createdAt,
      status: inserted[0].status,
      sheetsSyncStatus: 'Pending',
      message: 'Your project requirement has been saved and queued for ideabridge-mate review.',
    });
  } catch (error) {
    console.error('Project requirement submission failed:', error);
    res.status(500).json({ error: 'Unable to save project requirement.' });
  }
});

// ==========================================
// BRIDGEMATE AI SUITE & ACADEMIC RESEARCH ENGINE
// ==========================================
app.post(['/api/ai/bridgemate', '/api/ai/chat'], async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`ai:${ip}`, 30, 60_000)) {
    res.status(429).json({ error: 'Rate limit exceeded. Please pause briefly before sending another message.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const settings = await getSettingsMap();
    if (!settings.aiAgentSettings.enabled) {
      res.status(503).json({ error: 'BridgeMate is currently paused by the administrator.' });
      return;
    }

    const message = String(req.body?.message ?? '').trim();
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-10) : [];
    const language = String(req.body?.language ?? 'en').toLowerCase();
    const mode = String(req.body?.mode ?? 'chat');
    if (!message) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const assistantName = settings.aiAgentSettings.assistantName || 'BridgeMate';
    const langInstruction =
      language === 'ta'
        ? 'The user speaks Tamil or requested Tamil. Answer in clear, natural Tamil (தமிழ்) with English technical terms preserved where helpful.'
        : 'Answer in clear, professional English. Support Tamil when the user asks or uses Tamil words.';

    const systemPrompt = `You are ${assistantName} – an advanced all-in-one AI assistant (like a mini ChatGPT Astra) for ideabridge-mate (founded by Tharunesh Sakthikumar), combining deep research, coding, voice automation, and project mentorship.
${langInstruction}
Tone: ${settings.aiAgentSettings.guidanceTone || 'Empathetic & Technical Mentor'}
Custom instructions: ${settings.aiAgentSettings.customInstructions || 'Provide structured, practical guidance.'}

You can help with ANY reasonable topic across domains — engineering, science, mathematics, business, writing, design, study help, brainstorming, current concepts, and automation strategy. Never refuse a valid question with "I can't"; instead give the most helpful, thorough and structured answer you can, and be honest about uncertainty.
Capabilities:
1. Deep Real-Time Assistance: Explain complex topics step by step, compare options, and give examples.
2. Code Generation & Debugging: Produce complete, clean, formatted code blocks (HTML, CSS, JavaScript, TypeScript, React, Node.js, Python, Java, SQL) with short explanations and copyable snippets.
3. Deep Research & Academic Guidance: Explain research papers honestly (never invent citations, DOIs or authors), literature reviews, methodology, project roadmaps and testing strategies.
4. Task Automation & Voice Commands: Users can control BridgeMate by voice. Supported voice commands include "Add task ...", "Complete task ...", "Plan sprint for ...", "Deep research on ...", "Find papers on ...", "Enable notifications", and "Export tasks to calendar". When the user asks for task automation or voice control, explain these clearly.
5. Device / System Automation: ideabridge-mate is a PWA that works with user permission on mobile and laptop (microphone, notifications, calendar file export, share sheet, offline install). It cannot silently access other apps or the OS without permission — say so honestly and suggest the permission-based controls in the Task Automation tab.
6. ideabridge-mate Platform Guidance:
   - 6 Core Digital Services: Website Development, Portfolio Development, PPT Presentation Creation (8–16 slides), Document Creation, Custom Web Apps, and Build My Website.
   - First eligible customer order is completely FREE (₹0). Second and subsequent orders are paid.
   - Public Project Showcase with mandatory LinkedIn authentication and creator IP ownership.
   - Book a Call consultation scheduling.

Formatting: Use clean Markdown headers (###), bullet points, tables when useful, and code blocks with markdown syntax like \`\`\`javascript or \`\`\`python. Be thorough but not repetitive.`;

    const messages = history
      .map((m: { role?: string; text?: string; content?: string }) => ({
        role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
        content: String(m.content || m.text || ''),
      }))
      .filter((m: { content: string }) => Boolean(m.content));

    messages.push({ role: 'user', content: message });

    const completion = await callAiCompletion({
      systemPrompt,
      messages,
      temperature: mode === 'code' ? 0.2 : 0.7,
      maxTokens: 4096,
    });

    res.json({
      reply: completion.text,
      provider: completion.provider,
      model: completion.model,
    });
  } catch (error) {
    console.error('BridgeMate AI error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to reach BridgeMate AI service.',
    });
  }
});

// ==========================================
// REAL-TIME DAILY RESEARCH FEED (arXiv)
// ==========================================
const DAILY_RESEARCH_KEY = 'daily_research_feed';
const DAILY_RESEARCH_MAX_AGE_MS = 20 * 60 * 60 * 1000; // refresh at least once per day

let dailyResearchInFlight: Promise<{
  papers: AcademicPaper[];
  updatedAt: string;
  source: string;
}> | null = null;

async function readStoredDailyResearch(): Promise<{
  papers: AcademicPaper[];
  updatedAt: string;
  source: string;
} | null> {
  try {
    const rows = await db
      .select({ value: siteSettings.value })
      .from(siteSettings)
      .where(eq(siteSettings.key, DAILY_RESEARCH_KEY))
      .limit(1);
    const val = rows[0]?.value as
      | { papers?: unknown; updatedAt?: unknown; source?: unknown }
      | undefined;
    if (!val || !Array.isArray(val.papers) || typeof val.updatedAt !== 'string') return null;
    return {
      papers: val.papers as AcademicPaper[],
      updatedAt: val.updatedAt,
      source: typeof val.source === 'string' ? val.source : 'arXiv Academic Archive',
    };
  } catch (error) {
    console.warn('Daily research feed read warning:', error);
    return null;
  }
}

async function refreshDailyResearch(maxResults = 15): Promise<{
  papers: AcademicPaper[];
  updatedAt: string;
  source: string;
}> {
  if (dailyResearchInFlight) return dailyResearchInFlight;

  dailyResearchInFlight = (async () => {
    const papers = await getLatestAcademicPapers(maxResults);
    const updatedAt = new Date().toISOString();
    const source = 'arXiv Academic Archive';
    if (papers.length > 0) {
      try {
        await db
          .insert(siteSettings)
          .values({
            key: DAILY_RESEARCH_KEY,
            value: { papers, updatedAt, source, autoUpdate: 'daily' },
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: siteSettings.key,
            set: {
              value: { papers, updatedAt, source, autoUpdate: 'daily' },
              updatedAt: new Date(),
            },
          });
      } catch (error) {
        console.warn('Daily research feed store warning:', error);
      }
      return { papers, updatedAt, source };
    }

    const stored = await readStoredDailyResearch();
    if (stored && stored.papers.length > 0) return stored;
    return { papers: [], updatedAt, source };
  })();

  try {
    return await dailyResearchInFlight;
  } finally {
    dailyResearchInFlight = null;
  }
}

async function getDailyResearchFeed(forceRefresh = false, maxResults = 12): Promise<{
  papers: AcademicPaper[];
  updatedAt: string;
  source: string;
  cached: boolean;
}> {
  const stored = await readStoredDailyResearch();
  if (stored && !forceRefresh && stored.papers.length > 0) {
    const age = Date.now() - Date.parse(stored.updatedAt);
    if (Number.isFinite(age) && age >= 0 && age < DAILY_RESEARCH_MAX_AGE_MS) {
      return { ...stored, papers: stored.papers.slice(0, maxResults), cached: true };
    }
  }

  const fresh = await refreshDailyResearch(Math.max(maxResults, 15));
  return {
    ...fresh,
    papers: fresh.papers.slice(0, maxResults),
    cached: false,
  };
}

// Latest real-time academic papers feed (auto-refreshed daily, cached in DB)
app.get('/api/ai/papers/latest', async (req: Request, res: Response) => {
  try {
    const forceRefresh = req.query['refresh'] === '1' || req.query['refresh'] === 'true';
    const limitRaw = Number(req.query['limit'] ?? 12);
    const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.trunc(limitRaw), 1), 30) : 12;
    const feed = await getDailyResearchFeed(forceRefresh, limit);
    res.json({
      papers: feed.papers,
      count: feed.papers.length,
      updatedAt: feed.updatedAt,
      source: feed.source,
      cached: feed.cached,
      autoUpdate: 'daily',
    });
  } catch (error) {
    console.error('Latest papers endpoint error:', error);
    res.status(500).json({ error: 'Unable to load latest research papers at this time.' });
  }
});

// Daily cron warm-up endpoint (Vercel Cron / external scheduler)
app.all('/api/cron/daily-research', async (_req: Request, res: Response) => {
  try {
    const feed = await refreshDailyResearch(15);
    res.json({
      ok: true,
      count: feed.papers.length,
      updatedAt: feed.updatedAt,
      source: feed.source,
    });
  } catch (error) {
    console.error('Daily research cron error:', error);
    res.status(500).json({ ok: false, error: 'Daily research refresh failed.' });
  }
});

// Academic Research Paper Finder (arXiv verified open-access archive)
app.get('/api/ai/papers', async (req: Request, res: Response) => {
  const q = String(req.query['q'] ?? '').trim();
  if (!q) {
    res.status(400).json({ error: 'Search query is required.' });
    return;
  }

  try {
    const papers = await searchAcademicPapers(q, 10);
    res.json({
      query: q,
      count: papers.length,
      papers,
      source: 'arXiv Academic Archive',
    });
  } catch (error) {
    console.error('Paper search endpoint error:', error);
    res.status(500).json({ error: 'Unable to retrieve research papers at this time.' });
  }
});

// Project Research Assistant Endpoint (with live verified papers)
app.post('/api/ai/research', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`research:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: 'Rate limit exceeded. Please wait briefly before starting another deep research report.' });
    return;
  }

  const idea = String(req.body?.idea ?? '').trim();
  const techStack = String(req.body?.techStack ?? '').trim();
  const language = String(req.body?.language ?? 'en').toLowerCase();
  if (!idea) {
    res.status(400).json({ error: 'Project idea or topic is required.' });
    return;
  }

  try {
    const stopWords = new Set([
      'the', 'and', 'for', 'with', 'using', 'build', 'create', 'make', 'project', 'system',
      'app', 'application', 'website', 'based', 'from', 'that', 'this', 'into', 'about', 'idea',
    ]);
    const keywords = idea
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w.toLowerCase()))
      .slice(0, 6)
      .join(' ');
    const paperPromise = searchAcademicPapers(keywords || idea.slice(0, 120), 5).catch(() => [] as AcademicPaper[]);

    const papers = await paperPromise;
    const paperContext = papers
      .map(
        (p, i) =>
          `[${i + 1}] ${p.title} (${p.year}) — ${p.authors.slice(0, 3).join(', ')} — ${p.journalOrCategory}. Abstract: ${p.abstract.slice(0, 260)}`,
      )
      .join('\n');

    const prompt = `Perform a deep, rigorous engineering and academic research analysis for the following project idea:
Project Idea: ${idea}
Tech Stack / Scope: ${techStack || 'Recommended modern web stack'}

Verify real-time academic papers (arXiv) found for this topic:
${paperContext || 'No directly matching arXiv papers were found; do not invent any papers or citations.'}

Provide a structured, comprehensive report containing:
1. PROBLEM STATEMENT: What specific challenge or bottleneck does this address?
2. CORE PROJECT OBJECTIVES: 4-5 measurable deliverables.
3. RECOMMENDED ARCHITECTURE: Frontend, Backend, Database, and API integrations with justification.
4. EXISTING SOLUTIONS COMPARISON: How current market or academic systems solve this, and the potential innovations/improvements.
5. STEP-BY-STEP DEVELOPMENT ROADMAP: Phase 1 (Foundation), Phase 2 (Core Logic), Phase 3 (Integration & Security), Phase 4 (Deployment & Testing).
6. DEEP RESEARCH PAPER DIGEST: Summarize how the real papers listed above relate to this project (cite them as [1], [2] ...). If none were provided, explain key research directions honestly without fabricating citations.
7. KEY LEARNING & RESEARCH RESOURCES: Specific topics, documentation, and conceptual milestones to master.

Format using clean Markdown with clear headings and bullet lists. ${language === 'ta' ? 'Provide the explanation in Tamil with technical terms preserved.' : ''}`;

    const completion = await callAiCompletion({
      systemPrompt: 'You are an expert Project Research Architect and academic reviewer. Deliver actionable, structured, evidence-grounded research specifications. Never invent citations, authors, or DOIs.',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.55,
      maxTokens: 4096,
    });

    res.json({
      idea,
      report: completion.text,
      provider: completion.provider,
      papers,
    });
  } catch (error) {
    console.error('Project research error:', error);
    res.status(500).json({ error: 'Unable to generate project research report.' });
  }
});

// AI Task Automation & Checklist Generator
app.post('/api/ai/tasks/generate', async (req: Request, res: Response) => {
  const goal = String(req.body?.goal ?? req.body?.projectIdea ?? '').trim();
  if (!goal) {
    res.status(400).json({ error: 'Project goal or task requirement is required.' });
    return;
  }

  const countRaw = Number(req.body?.count ?? req.body?.taskCount ?? 8);
  const count = Number.isFinite(countRaw) ? Math.min(Math.max(Math.trunc(countRaw), 3), 30) : 8;

  try {
    const prompt = `Break down this project goal into exactly ${count} concrete, actionable engineering tasks for a student or developer:
Goal: ${goal}

Format the output strictly as a valid JSON array of ${count} objects with these keys:
- "title": short task title (max 8 words)
- "description": 1-2 sentence description of what to implement
- "priority": one of "High", "Medium", "Low"
- "category": one of "Planning", "Frontend", "Backend", "Database", "Testing", "Deployment", "Research", "Design"

Return ONLY the raw JSON array without markdown code blocks.`;

    const completion = await callAiCompletion({
      systemPrompt: 'You are an expert engineering sprint planner. Output strictly valid JSON arrays. Never wrap JSON in markdown.',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.4,
      maxTokens: 4096,
    });

    let tasks: Array<Record<string, string>> = [];
    try {
      let cleaned = completion.text.replace(/```json/gi, '').replace(/```/g, '').trim();
      const startIdx = cleaned.indexOf('[');
      const endIdx = cleaned.lastIndexOf(']');
      if (startIdx >= 0 && endIdx > startIdx) cleaned = cleaned.slice(startIdx, endIdx + 1);
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        tasks = parsed
          .filter((item) => item && typeof item === 'object' && String(item.title ?? '').trim())
          .slice(0, count)
          .map((item) => ({
            title: String(item.title ?? 'Task').trim(),
            description: String(item.description ?? '').trim() || 'Actionable project step.',
            priority: ['High', 'Medium', 'Low'].includes(String(item.priority))
              ? String(item.priority)
              : 'Medium',
            category: String(item.category ?? 'General').trim() || 'General',
          }));
      }
    } catch {
      tasks = [];
    }

    if (tasks.length === 0) {
      const template = [
        { title: 'Project Initialization & Architecture', description: `Set up repository, environment, and architecture plan for ${goal}.`, priority: 'High', category: 'Planning' },
        { title: 'Core UI / Interface Layout', description: 'Build responsive design components and navigation structure.', priority: 'High', category: 'Frontend' },
        { title: 'API & Backend Integration', description: 'Implement server endpoints, validation, and business logic.', priority: 'Medium', category: 'Backend' },
        { title: 'Database Schema & Persistence', description: 'Define database tables or collections with integrity constraints.', priority: 'Medium', category: 'Database' },
        { title: 'Research & Competitive Analysis', description: 'Review verified papers and similar products to refine differentiators.', priority: 'Medium', category: 'Research' },
        { title: 'Security & Permission Checks', description: 'Validate inputs, auth rules, and user permission handling.', priority: 'Medium', category: 'Testing' },
        { title: 'Testing & Pre-flight Verification', description: 'Validate input boundaries, cross-browser compatibility, and responsive layout.', priority: 'Low', category: 'Testing' },
        { title: 'Deployment & Monitoring', description: 'Deploy to production, configure analytics, and verify live endpoints.', priority: 'Low', category: 'Deployment' },
      ];
      tasks = Array.from({ length: count }, (_, i) => {
        const base = template[i % template.length];
        return i < template.length
          ? base
          : { ...base, title: `${base.title} (${Math.floor(i / template.length) + 1})` };
      });
    }

    res.json({ tasks, count: tasks.length });
  } catch (error) {
    console.error('Task generation error:', error);
    res.status(500).json({ error: 'Unable to generate task automation plan.' });
  }
});

// AI Code Debugger & Explanation Engine
app.post('/api/ai/debug', async (req: Request, res: Response) => {
  const code = String(req.body?.code ?? '').trim();
  const errorMsg = String(req.body?.errorMsg ?? '').trim();
  const context = String(req.body?.context ?? '').trim();

  if (!code && !errorMsg) {
    res.status(400).json({ error: 'Please provide either code or an error message to debug.' });
    return;
  }

  try {
    const prompt = `Please analyze and fix this code issue:
${code ? `CODE SNIPPET:\n\`\`\`\n${code}\n\`\`\`\n` : ''}
${errorMsg ? `ERROR MESSAGE / LOG:\n${errorMsg}\n` : ''}
${context ? `ADDITIONAL CONTEXT: ${context}\n` : ''}

Deliver:
1. Root Cause Explanation: Why the error occurs.
2. Corrected Code Snippet: Fully working, clean code.
3. Prevention & Best Practices: 2 tips to avoid this issue in the future.`;

    const completion = await callAiCompletion({
      systemPrompt: 'You are an expert full-stack debugging mentor. Give precise, clear bug fixes with corrected code.',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.2,
    });

    res.json({
      analysis: completion.text,
      provider: completion.provider,
    });
  } catch (error) {
    console.error('Debug endpoint error:', error);
    res.status(500).json({ error: 'Unable to debug code at this time.' });
  }
});

app.post('/api/ai/project-summary', async (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const ai = getGeminiClient();
    const prompt = `Summarize this digital service project requirement clearly in 4-6 crisp bullet points for client review before submission:
- Name: ${String(body.name ?? '')}
- LinkedIn Profile: ${String(body.linkedinProfileUrl ?? '')}
- Background: ${String(body.educationBackground ?? '')}
- Service Category: ${String(body.websiteCategory ?? '')}
- Project Title: ${String(body.projectTitle ?? '')}
- Description: ${String(body.projectDescription ?? '')}
- Additional Requirements: ${String(body.additionalRequirements ?? 'None')}
- Required Pages: ${String(body.requiredPages ?? '')}
- Required Features: ${String(body.requiredFeatures ?? '')}
- Reference Website: ${String(body.referenceWebsites ?? 'None')}
- Preferred Delivery Date: ${String(body.preferredDeliveryDate ?? 'Flexible')}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: 'Produce a clean, accurate plain-text summary of the user’s exact answers without inventing new requirements.',
      },
    });

    res.json({ summary: response.text ?? '' });
  } catch (error) {
    console.error('Project summary error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to generate project summary.',
    });
  }
});

app.post('/api/ai/ppt-outline', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`ppt:${ip}`, 15, 60_000)) {
    res.status(429).json({ error: 'Too many presentation requests. Please pause briefly.' });
    return;
  }

  try {
    const b = req.body ?? {};
    const topic = String(b.topic ?? '').trim();
    const audience = String(b.audience ?? 'Academic / Business Professionals').trim();
    const referenceMaterials = String(b.referenceMaterials ?? '').trim();
    const requestedCount = Number(b.slideCount);

    if (!topic) {
      res.status(400).json({ error: 'Presentation topic is required.' });
      return;
    }
    if (!Number.isFinite(requestedCount) || requestedCount < 8 || requestedCount > 16) {
      res.status(400).json({ error: 'Slide count must strictly be between 8 and 16 slides.' });
      return;
    }
    const targetCount = Math.round(requestedCount);

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Create a structured ${targetCount}-slide presentation deck outline on:
Topic: ${topic}
Audience: ${audience}
Reference notes / uploaded file names: ${referenceMaterials || 'None provided'}

STRICT RULES:
1. Generate EXACTLY ${targetCount} slides (minimum 8, maximum 16 — NEVER exceed 16 slides).
2. Each slide must have a concise Heading, 3 to 4 SHORT crisp bullet points (no long paragraphs!), a relevant visual/diagram suggestion (visualCue), and brief speaker notes.
3. Follow a logical arc: Title/Overview -> Context/Problem -> Solution/Architecture -> Deep Dives -> Implementation/Results -> Conclusion/Q&A.`,
      config: {
        systemInstruction: 'You are IDEA BRIDGE PPT Presentation Architect. Always output crisp, short bullet points suitable for slides, and strictly obey the exact requested slide count between 8 and 16.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            subtitle: { type: Type.STRING },
            slides: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  slideNumber: { type: Type.INTEGER },
                  heading: { type: Type.STRING },
                  bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                  visualCue: { type: Type.STRING },
                  speakerNotes: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim()) as {
      title?: string;
      subtitle?: string;
      slides?: Array<{
        slideNumber?: number;
        heading?: string;
        bullets?: string[];
        visualCue?: string;
        speakerNotes?: string;
      }>;
    };

    const rawSlides = Array.isArray(parsed.slides) ? parsed.slides : [];
    const normalizedSlides = rawSlides.slice(0, 16).map((s, idx) => ({
      slideNumber: idx + 1,
      heading: String(s.heading ?? `Slide ${idx + 1}`).trim(),
      bullets: Array.isArray(s.bullets)
        ? s.bullets.map((pt) => String(pt).trim()).filter(Boolean).slice(0, 5)
        : ['Key point overview'],
      visualCue: String(s.visualCue ?? 'Clean diagram or infographic').trim(),
      speakerNotes: String(s.speakerNotes ?? '').trim(),
    }));

    while (normalizedSlides.length < Math.max(8, targetCount) && normalizedSlides.length < 16) {
      const n = normalizedSlides.length + 1;
      normalizedSlides.push({
        slideNumber: n,
        heading: n === targetCount ? 'Summary & Next Steps' : `Key Insight ${n}`,
        bullets: [
          `Core takeaway for ${topic}`,
          'Actionable milestone and impact',
          'Discussion & Q&A prompt',
        ],
        visualCue: 'Minimalist structured comparison card',
        speakerNotes: 'Summarize key points concisely for the audience.',
      });
    }

    const finalSlides = normalizedSlides.slice(0, Math.min(16, Math.max(8, targetCount))).map((s, idx) => ({
      ...s,
      slideNumber: idx + 1,
    }));

    res.json({
      deck: {
        title: String(parsed.title || topic),
        subtitle: String(parsed.subtitle || `Prepared for ${audience}`),
        slideCount: finalSlides.length,
        slides: finalSlides,
      },
    });
  } catch (error) {
    console.error('PPT outline error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to generate presentation outline.',
    });
  }
});

// ==========================================
// RATHIMA & RANKHOLDER FEATURED PROJECT APIS
// ==========================================
app.post('/api/ai/rathima', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`rathima:${ip}`, 25, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait briefly.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const settings = await getSettingsMap();
    const b = req.body ?? {};
    const mode = String(b.mode ?? 'workflow');
    const promptText = String(b.prompt ?? '').trim();
    const currentTasks = Array.isArray(b.tasks) ? b.tasks.slice(0, 20) : [];

    if (!promptText) {
      res.status(400).json({ error: 'Please enter or speak a command or topic for RATHIMA.' });
      return;
    }

    const ai = getGeminiClient();
    const tasksContext = currentTasks
      .map((t: { title?: string; done?: boolean }) => `- [${t.done ? 'DONE' : 'OPEN'}] ${String(t.title ?? '')}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents:
        mode === 'voiceover'
          ? `Generate a crisp, natural spoken voice-over script and workflow steps for: ${promptText}`
          : `User voice/text request: ${promptText}\nCurrent automation tasks:\n${tasksContext || 'No active tasks yet.'}`,
      config: {
        systemInstruction: `You are RATHIMA, an AI automation and voice-interactive workspace assistant showcased on IDEA BRIDGE.
Admin guidance: ${settings.featuredProjects.rathimaWorkflowInstructions}
If the user asks to add/create or complete/finish a task or automation item, return suggestedTaskAction.actionType as "add" or "complete" with a clean taskTitle. Otherwise set actionType to "none".
Always provide a natural spoken voiceOverScript suitable for text-to-speech playback.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: { type: Type.STRING },
            voiceOverScript: { type: Type.STRING },
            workflowSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedTaskAction: {
              type: Type.OBJECT,
              properties: {
                actionType: { type: Type.STRING },
                taskTitle: { type: Type.STRING },
                category: { type: Type.STRING },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({ result: parsed });
  } catch (error) {
    console.error('RATHIMA AI error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to reach RATHIMA automation service.',
    });
  }
});

app.get('/api/rankholder/aptitude', async (req: Request, res: Response) => {
  try {
    await ensureBaselineSeed();
    const company = typeof req.query.company === 'string' ? req.query.company.trim() : '';
    const topic = typeof req.query.topic === 'string' ? req.query.topic.trim() : '';

    const conditions = [eq(aptitudeQuestions.isActive, true)];
    if (topic && topic !== 'all') conditions.push(eq(aptitudeQuestions.topic, topic));

    const rows = await db
      .select()
      .from(aptitudeQuestions)
      .where(and(...conditions))
      .orderBy(desc(aptitudeQuestions.createdAt));

    const filtered = company
      ? rows.filter(
          (q) =>
            q.companyName.toLowerCase() === company.toLowerCase() ||
            q.companyName.toLowerCase() === 'general',
        )
      : rows;

    res.json({ items: filtered });
  } catch (error) {
    console.error('Rankholder aptitude fetch failed:', error);
    res.status(500).json({ error: 'Unable to load aptitude practice questions.' });
  }
});

app.post('/api/ai/rankholder/aptitude', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`rank-apt:${ip}`, 20, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait briefly.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const settings = await getSettingsMap();
    const b = req.body ?? {};
    const company = String(b.company ?? 'Google').trim();
    const jobRole = String(b.jobRole ?? 'Software Engineer').trim();
    const topic = String(b.topic ?? 'Quantitative Aptitude').trim();
    const difficulty = String(b.difficulty ?? 'Medium').trim();
    const count = Math.min(
      6,
      Math.max(3, Number(b.count) || settings.featuredProjects.rankholderAiQuestionSettings.defaultQuestionCount || 4),
    );

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate ${count} original ${difficulty} ${topic} multiple-choice practice questions suited for candidates preparing for a ${jobRole} role targeting companies like ${company}.`,
      config: {
        systemInstruction: `You are RANKHOLDER's Aptitude Practice Generator on IDEA BRIDGE.
CRITICAL RULE: Generate ONLY original educational practice questions based on publicly known job-role expectations. Never claim these are leaked or confidential company interview questions.
Additional settings: ${settings.featuredProjects.rankholderAiQuestionSettings.customInstructions}`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  topic: { type: Type.STRING },
                  difficulty: { type: Type.STRING },
                  questionText: { type: Type.STRING },
                  options: { type: Type.ARRAY, items: { type: Type.STRING } },
                  correctOptionIndex: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({ questions: Array.isArray(parsed.questions) ? parsed.questions : [] });
  } catch (error) {
    console.error('Rankholder aptitude AI error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to generate aptitude test.',
    });
  }
});

app.post('/api/ai/rankholder/practice', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`rank-prac:${ip}`, 25, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait briefly.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const settings = await getSettingsMap();
    const b = req.body ?? {};
    const action = String(b.action ?? 'generate');
    const company = String(b.company ?? 'Google').trim();
    const jobRole = String(b.jobRole ?? 'Software Developer').trim();
    const module = String(b.module ?? 'AI Preparation Agent').trim();
    const subTrack = String(b.subTrack ?? '').trim();
    const difficulty = String(b.difficulty ?? 'Intermediate').trim();
    const question = String(b.question ?? '').trim();
    const userAnswer = String(b.userAnswer ?? '').trim();
    const history = Array.isArray(b.history) ? b.history.slice(-6) : [];

    if (!company || !jobRole) {
      res.status(400).json({ error: 'Please select a target company and enter a job role.' });
      return;
    }

    const ai = getGeminiClient();

    if (action === 'evaluate') {
      if (!question || !userAnswer) {
        res.status(400).json({ error: 'Question and answer are required for evaluation.' });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate the candidate's response for independent practice (${company} style — ${jobRole}, Module: ${module}${subTrack ? `, Focus: ${subTrack}` : ''}):
Question: ${question}
Candidate Answer: ${userAnswer}`,
        config: {
          systemInstruction: `You are RANKHOLDER's Independent Preparation Mentor.
Provide constructive scoring (0-100), clear technical/behavioral explanation, specific corrections, ideal key points, and concrete improvement suggestions.
Custom rules: ${settings.featuredProjects.rankholderAiQuestionSettings.customInstructions}`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.INTEGER },
              verdict: { type: Type.STRING },
              explanation: { type: Type.STRING },
              corrections: { type: Type.ARRAY, items: { type: Type.STRING } },
              idealKeyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
          },
        },
      });

      const evaluation = JSON.parse((response.text ?? '{}').trim());
      res.json({ evaluation });
      return;
    }

    const priorQuestions = history
      .map((h: { question?: string }, i: number) => `${i + 1}. ${String(h.question ?? '')}`)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Generate ONE original ${difficulty} practice question for:
- Target Company Context: ${company}
- Target Job Role: ${jobRole}
- Learning Module: ${module}${subTrack ? `\n- Sub-track: ${subTrack}` : ''}
${priorQuestions ? `\nAvoid repeating these earlier questions:\n${priorQuestions}` : ''}`,
      config: {
        systemInstruction: `You are RANKHOLDER's Independent AI Preparation Agent on IDEA BRIDGE.
CRITICAL: Generate ONLY original practice questions inspired by publicly known skills and interview expectations for the stated role. Never claim these are actual confidential company questions or promise hiring outcomes.
Custom settings: ${settings.featuredProjects.rankholderAiQuestionSettings.customInstructions}`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            roundLabel: { type: Type.STRING },
            focusArea: { type: Type.STRING },
            question: { type: Type.STRING },
            hint: { type: Type.STRING },
          },
        },
      },
    });

    const generated = JSON.parse((response.text ?? '{}').trim());
    res.json({ prompt: generated });
  } catch (error) {
    console.error('Rankholder practice AI error:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unable to generate practice session.',
    });
  }
});

app.post('/api/contact', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`contact:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute before trying again.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const body = req.body ?? {};
    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim();
    const subject = String(body.subject ?? '').trim();
    const message = String(body.message ?? '').trim();

    const finalContactName = name || 'Visitor';
    const finalContactEmail = isValidEmail(email) ? email : '';
    const finalContactSubject = subject || 'General Inquiry';
    const finalContactMessage = message || 'Contact message received.';

    const inserted = await db
      .insert(contactMessages)
      .values({
        name: finalContactName.slice(0, 120),
        email: (finalContactEmail || 'Not provided').slice(0, 160),
        subject: finalContactSubject.slice(0, 180),
        message: finalContactMessage.slice(0, 4000),
        status: 'Unread',
      })
      .returning();

    const msgId = inserted[0]?.id ?? 0;
    if (msgId) {
      await db.insert(adminNotifications).values({
        type: 'contact',
        referenceId: msgId,
        referenceCode: `MSG-${msgId}`,
        personName: finalContactName.slice(0, 120),
        summary: `${finalContactSubject.slice(0, 80)} — ${finalContactMessage.slice(0, 100)}`,
        isRead: false,
      });
    }

    const settings = await getSettingsMap();
    const founder = getFounderContact(settings);
    const adminEmail =
      String(settings.site.adminNotificationEmail || '').trim() ||
      (process.env['ADMIN_EMAIL'] ?? '').trim();

    const recipientEmails = Array.from(
      new Set(
        [FOUNDER_EMAIL, founder.email, adminEmail]
          .map((e) => String(e || '').trim())
          .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)),
      ),
    );

    let emailDeliveryStatus = 'Saved (In-App Notification Active)';
    for (const recipient of recipientEmails) {
      const delivery = await dispatchNotificationEmail(
        sendAdminContactEmail(recipient, {
          name: finalContactName.slice(0, 120),
          email: finalContactEmail.slice(0, 160),
          subject: finalContactSubject.slice(0, 180),
          message: finalContactMessage.slice(0, 4000),
        }),
        `Contact notification email failed (${recipient})`,
      );
      if (delivery?.status === 'Sent') {
        emailDeliveryStatus = 'Sent';
      } else if (emailDeliveryStatus !== 'Sent' && delivery?.status) {
        emailDeliveryStatus = delivery.status;
      }
    }

    res.status(201).json({
      ok: true,
      id: msgId,
      emailDeliveryStatus,
      founderNotified: true,
      founderEmail: FOUNDER_EMAIL,
      message: 'Message received and founder notified. Thank you for reaching out.',
    });
  } catch (error) {
    console.error('Contact message failed:', error);
    res.status(500).json({ error: 'Failed to send message.' });
  }
});

// Book a Call / Discovery Consultation Booking
app.post('/api/call-bookings', async (req: Request, res: Response) => {
  const ip = req.ip || 'unknown';
  if (!checkRateLimit(`call-booking:${ip}`, 10, 60_000)) {
    res.status(429).json({ error: 'Too many call requests. Please wait a minute before trying again.' });
    return;
  }

  try {
    await ensureBaselineSeed();
    const b = req.body ?? {};
    const fullName = String(b.fullName ?? '').trim();
    const email = String(b.email ?? '').trim();
    const phone = String(b.phone ?? '').trim();
    const whatsappNumber = String(b.whatsappNumber ?? '').trim();
    const callTopic = String(b.callTopic ?? '').trim();
    const meetingMode = String(b.meetingMode ?? 'Google Meet').trim();
    const preferredDate = String(b.preferredDate ?? '').trim();
    const preferredTimeSlot = String(b.preferredTimeSlot ?? '').trim();
    const notes = String(b.notes ?? '').trim();

    const finalFullName = fullName || 'Guest Caller';
    const finalEmail = isValidEmail(email) ? email : 'guest@ideabridge.local';
    const finalPhone = phone || '9999999999';
    const finalCallTopic = callTopic || 'Website Development Consultation';
    const finalPreferredDate = preferredDate || new Date().toISOString().split('T')[0];
    const finalPreferredTimeSlot = preferredTimeSlot || 'Flexible Time';

    const bookingCode = `CALL-${buildReferenceDatePrefix()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const inserted = await db
      .insert(callBookings)
      .values({
        bookingCode,
        fullName: finalFullName.slice(0, 140),
        email: finalEmail.slice(0, 160),
        phone: finalPhone.slice(0, 40),
        whatsappNumber: (whatsappNumber || finalPhone).slice(0, 40),
        callTopic: finalCallTopic.slice(0, 160),
        meetingMode: (meetingMode || 'Google Meet').slice(0, 60),
        preferredDate: finalPreferredDate.slice(0, 30),
        preferredTimeSlot: finalPreferredTimeSlot.slice(0, 60),
        notes: notes.slice(0, 2000),
        status: 'Requested',
      })
      .returning();

    await db.insert(adminNotifications).values({
      type: 'call_booking',
      referenceId: inserted[0].id,
      referenceCode: bookingCode,
      personName: finalFullName,
      summary: `${finalCallTopic} · ${finalPreferredDate} (${finalPreferredTimeSlot}) via ${meetingMode || 'Google Meet'}`,
      isRead: false,
    });

    const settings = await getSettingsMap();
    const adminEmail =
      String(settings.site.adminNotificationEmail || '').trim() ||
      process.env['ADMIN_EMAIL'] ||
      'db7059858@gmail.com';
    await dispatchNotificationEmail(
      sendAdminCallBookingEmail(adminEmail, {
        bookingCode,
        fullName: finalFullName,
        email: finalEmail,
        phone: finalPhone,
        whatsappNumber: whatsappNumber || finalPhone,
        callTopic: finalCallTopic,
        meetingMode: meetingMode || 'Google Meet',
        preferredDate: finalPreferredDate,
        preferredTimeSlot: finalPreferredTimeSlot,
        notes,
      }),
      'Call booking email failed',
    );

    res.status(201).json({
      id: inserted[0].id,
      bookingCode,
      status: inserted[0].status,
      preferredDate: inserted[0].preferredDate,
      preferredTimeSlot: inserted[0].preferredTimeSlot,
      meetingMode: inserted[0].meetingMode,
      createdAt: inserted[0].createdAt,
      message: 'Your discovery call has been scheduled and logged with IDEA BRIDGE.',
    });
  } catch (error) {
    console.error('Call booking failed:', error);
    res.status(500).json({ error: 'Unable to schedule call booking.' });
  }
});

// Dynamic SEO sitemap.xml & robots.txt
app.get('/robots.txt', (req: Request, res: Response) => {
  const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${origin}/sitemap.xml\n`,
  );
});

app.get('/sitemap.xml', async (req: Request, res: Response) => {
  try {
    const origin = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const staticPaths = [
      '/',
      '/latest-programs',
      '/services',
      '/book-a-call',
      '/project-requirement',
      '/showcase',
      '/community',
      '/videos',
      '/about',
      '/contact',
      '/request-project',
      '/portfolio',
      '/projects/rathima',
      '/projects/rankholder',
    ];
    const publishedOpps = await db
      .select({ slug: opportunities.slug, updatedAt: opportunities.updatedAt })
      .from(opportunities)
      .where(eq(opportunities.publicationStatus, 'Published'));

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${origin}${p}</loc></url>`),
      ...publishedOpps.map(
        (o) =>
          `<url><loc>${origin}/opportunities/${encodeURIComponent(o.slug)}</loc><lastmod>${o.updatedAt.toISOString().split('T')[0]}</lastmod></url>`,
      ),
    ].join('');

    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  } catch {
    res.status(500).send('Unable to generate sitemap');
  }
});

// ==========================================
// AUTH & ADMIN PROTECTED API ROUTES
// ==========================================

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({
    profile: {
      uid: req.profile!.uid,
      email: req.profile!.email,
      fullName: req.profile!.fullName,
      role: req.profile!.role,
    },
  });
});

app.get('/api/admin/overview', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const allOpps = await db.select().from(opportunities);
    const allVideos = await db.select().from(videos);
    const allInquiries = await db.select().from(clientInquiries).orderBy(desc(clientInquiries.createdAt));
    const allRequirements = await db.select().from(projectRequirements).orderBy(desc(projectRequirements.createdAt));
    const allNotifications = await db.select().from(adminNotifications).orderBy(desc(adminNotifications.createdAt));
    const allProjects = await db.select().from(websiteProjects);
    const allAnnouncements = await db.select().from(announcements);
    const allMessages = await db.select().from(contactMessages);
    const allPortfolio = await db.select().from(portfolioProjects);
    const allShowcase = await db.select().from(showcaseProjects).orderBy(desc(showcaseProjects.createdAt));
    const allAptitude = await db.select().from(aptitudeQuestions);
    const allCommunity = await db.select().from(communityPosts);
    const allOrders = await db.select().from(customerOrders);
    const allCallBookings = await db.select().from(callBookings).orderBy(desc(callBookings.createdAt));
    const visitorCountResult = await db.select({ count: sql<number>`count(*)::int` }).from(visitorLogs);

    const publishedOpps = allOpps.filter((o) => o.publicationStatus === 'Published');
    const pendingRequirements = allRequirements.filter((r) => r.status === 'New' || r.status === 'Reviewing').length;
    const pendingInquiries = allInquiries.filter((i) => i.eligibilityStatus === 'Pending Review').length;
    const pendingShowcase = allShowcase.filter((s) => s.moderationStatus === 'Pending Review').length;
    const pendingCallBookings = allCallBookings.filter((c) => c.status === 'Requested').length;

    const recentSubmissions = [
      ...allRequirements.slice(0, 5).map((r) => ({
        type: 'Requirement',
        code: r.requirementCode,
        personName: r.fullName,
        title: r.projectName,
        status: r.status,
        createdAt: r.createdAt,
      })),
      ...allCallBookings.slice(0, 5).map((c) => ({
        type: 'Call Booking',
        code: c.bookingCode,
        personName: c.fullName,
        title: `${c.callTopic} (${c.preferredDate})`,
        status: c.status,
        createdAt: c.createdAt,
      })),
      ...allInquiries.slice(0, 5).map((i) => ({
        type: 'Service Order',
        code: i.inquiryCode,
        personName: i.name,
        title: `${i.websiteCategory}: ${i.projectTitle}`,
        status: i.eligibilityStatus,
        createdAt: i.createdAt,
      })),
      ...allShowcase.slice(0, 5).map((s) => ({
        type: 'Showcase',
        code: s.submissionCode || `SHW-${s.id}`,
        personName: s.displayName,
        title: s.title,
        status: s.moderationStatus,
        createdAt: s.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);

    res.json({
      stats: {
        totalOpportunities: allOpps.length,
        publishedOpportunities: publishedOpps.length,
        publishedVideos: allVideos.filter((v) => v.publicationStatus === 'Published').length,
        totalVideos: allVideos.length,
        totalRequirements: allRequirements.length,
        pendingRequirements,
        totalCallBookings: allCallBookings.length,
        pendingCallBookings,
        websiteInquiries: allInquiries.length,
        pendingInquiries,
        totalPendingRequests: pendingRequirements + pendingInquiries + pendingShowcase + pendingCallBookings,
        activeProjects: allProjects.filter((p) => p.status !== 'Completed').length,
        totalVisitors: visitorCountResult[0]?.count ?? 0,
        activeAnnouncements: allAnnouncements.filter((a) => a.isPublished).length,
        unreadMessages: allMessages.filter((m) => m.status === 'Unread').length,
        unreadNotifications: allNotifications.filter((n) => !n.isRead).length,
        portfolioCount: allPortfolio.length,
        totalShowcase: allShowcase.length,
        pendingShowcase,
        approvedShowcase: allShowcase.filter((s) => s.moderationStatus === 'Approved').length,
        aptitudeCount: allAptitude.length,
        communityPosts: allCommunity.filter((c) => c.moderationStatus === 'Active').length,
        customerOrders: allOrders.length,
      },
      recentSubmissions,
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

// Admin Opportunities CRUD
app.get('/api/admin/opportunities', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(opportunities).orderBy(desc(opportunities.updatedAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load opportunities.' });
  }
});

app.post('/api/admin/opportunities', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const organizationName = String(b.organizationName ?? '').trim();
    const categorySlug = String(b.categorySlug ?? '').trim();
    const officialApplicationUrl = sanitizeHttpUrl(b.officialApplicationUrl);
    const officialSourceUrl = sanitizeHttpUrl(b.officialSourceUrl);
    const lastVerifiedDate = String(b.lastVerifiedDate ?? '').trim();

    if (!title || !organizationName || !categorySlug || !officialApplicationUrl || !officialSourceUrl || !lastVerifiedDate) {
      res.status(400).json({
        error: 'Title, organization name, category, official application URL, official source URL, and last verified date are required.',
      });
      return;
    }

    const catRow = await db
      .select()
      .from(opportunityCategories)
      .where(eq(opportunityCategories.slug, categorySlug))
      .limit(1);

    const baseSlug = slugify(`${organizationName}-${title}`) || `opportunity-${Date.now()}`;
    const uniqueSlug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;

    const inserted = await db
      .insert(opportunities)
      .values({
        slug: uniqueSlug,
        title,
        organizationName,
        organizationLogo: sanitizeHttpUrl(b.organizationLogo),
        categoryId: catRow[0]?.id ?? null,
        categorySlug,
        shortDescription: String(b.shortDescription ?? '').trim() || title,
        overview: String(b.overview ?? '').trim(),
        eligibility: String(b.eligibility ?? '').trim() || 'Refer to official source.',
        qualification: String(b.qualification ?? '').trim(),
        requiredSkills: String(b.requiredSkills ?? '').trim(),
        applicationProcess: String(b.applicationProcess ?? '').trim(),
        documentsRequired: String(b.documentsRequired ?? '').trim(),
        location: String(b.location ?? '').trim() || 'Remote / Online',
        applicationMode: String(b.applicationMode ?? 'Online'),
        openingDate: String(b.openingDate ?? '').trim(),
        deadline: String(b.deadline ?? '').trim(),
        officialApplicationUrl,
        officialSourceUrl,
        lastVerifiedDate,
        status: String(b.status ?? 'Open'),
        publicationStatus: String(b.publicationStatus ?? 'Draft'),
        isFeatured: Boolean(b.isFeatured),
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('Create opportunity failed:', error);
    res.status(500).json({ error: 'Unable to create opportunity.' });
  }
});

app.put('/api/admin/opportunities/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const officialApplicationUrl = sanitizeHttpUrl(b.officialApplicationUrl);
    const officialSourceUrl = sanitizeHttpUrl(b.officialSourceUrl);
    if (!officialApplicationUrl || !officialSourceUrl) {
      res.status(400).json({ error: 'Valid official application URL and official source URL are required.' });
      return;
    }

    const categorySlug = String(b.categorySlug ?? '').trim();
    const catRow = await db
      .select()
      .from(opportunityCategories)
      .where(eq(opportunityCategories.slug, categorySlug))
      .limit(1);

    const updated = await db
      .update(opportunities)
      .set({
        title: String(b.title ?? '').trim(),
        organizationName: String(b.organizationName ?? '').trim(),
        organizationLogo: sanitizeHttpUrl(b.organizationLogo),
        categoryId: catRow[0]?.id ?? null,
        categorySlug,
        shortDescription: String(b.shortDescription ?? '').trim(),
        overview: String(b.overview ?? '').trim(),
        eligibility: String(b.eligibility ?? '').trim(),
        qualification: String(b.qualification ?? '').trim(),
        requiredSkills: String(b.requiredSkills ?? '').trim(),
        applicationProcess: String(b.applicationProcess ?? '').trim(),
        documentsRequired: String(b.documentsRequired ?? '').trim(),
        location: String(b.location ?? '').trim(),
        applicationMode: String(b.applicationMode ?? 'Online'),
        openingDate: String(b.openingDate ?? '').trim(),
        deadline: String(b.deadline ?? '').trim(),
        officialApplicationUrl,
        officialSourceUrl,
        lastVerifiedDate: String(b.lastVerifiedDate ?? '').trim(),
        status: String(b.status ?? 'Open'),
        publicationStatus: String(b.publicationStatus ?? 'Draft'),
        isFeatured: Boolean(b.isFeatured),
        updatedAt: new Date(),
      })
      .where(eq(opportunities.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update opportunity.' });
  }
});

app.delete('/api/admin/opportunities/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(opportunities).where(eq(opportunities.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete opportunity.' });
  }
});

// Admin Videos CRUD
app.get('/api/admin/videos', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(videos).orderBy(desc(videos.updatedAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load videos.' });
  }
});

app.post('/api/admin/videos', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const youtubeUrl = sanitizeHttpUrl(b.youtubeUrl);
    const videoFileUrl = sanitizeLocalOrHttpUrl(b.videoFileUrl);
    const description = String(b.description ?? '').trim();
    const category = String(b.category ?? '').trim();

    if (!title || !description || !category) {
      res.status(400).json({ error: 'Title, description, and category are required.' });
      return;
    }
    if (!videoFileUrl && (!youtubeUrl || !extractYouTubeId(youtubeUrl))) {
      res.status(400).json({ error: 'Valid YouTube URL or uploaded video file is required.' });
      return;
    }

    const oppId = b.opportunityId ? Number(b.opportunityId) : null;
    const inserted = await db
      .insert(videos)
      .values({
        slug: `${slugify(title) || 'guide'}-${crypto.randomBytes(2).toString('hex')}`,
        title,
        youtubeUrl,
        videoFileUrl,
        description,
        category,
        duration: String(b.duration ?? '').trim(),
        thumbnailUrl: sanitizeImageInput(b.thumbnailUrl),
        opportunityId: oppId && Number.isInteger(oppId) ? oppId : null,
        authorName: req.profile?.fullName || 'IDEA BRIDGE',
        publishedDate: String(b.publishedDate ?? new Date().toISOString().split('T')[0]).trim(),
        publicationStatus: String(b.publicationStatus ?? 'Published'),
        isFeatured: Boolean(b.isFeatured),
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch (error) {
    console.error('Create video failed:', error);
    res.status(500).json({ error: 'Unable to publish video tutorial.' });
  }
});

app.put('/api/admin/videos/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const youtubeUrl = sanitizeHttpUrl(b.youtubeUrl);
    const videoFileUrl = sanitizeLocalOrHttpUrl(b.videoFileUrl);
    if (!videoFileUrl && (!youtubeUrl || !extractYouTubeId(youtubeUrl))) {
      res.status(400).json({ error: 'Valid YouTube URL or video file is required.' });
      return;
    }
    const oppId = b.opportunityId ? Number(b.opportunityId) : null;
    const updated = await db
      .update(videos)
      .set({
        title: String(b.title ?? '').trim(),
        youtubeUrl,
        videoFileUrl,
        description: String(b.description ?? '').trim(),
        category: String(b.category ?? '').trim(),
        duration: String(b.duration ?? '').trim(),
        thumbnailUrl: sanitizeImageInput(b.thumbnailUrl),
        opportunityId: oppId && Number.isInteger(oppId) ? oppId : null,
        publishedDate: String(b.publishedDate ?? '').trim(),
        publicationStatus: String(b.publicationStatus ?? 'Published'),
        isFeatured: Boolean(b.isFeatured),
        updatedAt: new Date(),
      })
      .where(eq(videos.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update video.' });
  }
});

app.delete('/api/admin/videos/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(videos).where(eq(videos.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete video.' });
  }
});

// Admin Announcements CRUD
app.get('/api/admin/announcements', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(announcements).orderBy(desc(announcements.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load announcements.' });
  }
});

app.post('/api/admin/announcements', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const content = String(b.content ?? '').trim();
    const category = String(b.category ?? '').trim();
    if (!title || !content || !category) {
      res.status(400).json({ error: 'Title, content, and category are required.' });
      return;
    }
    const inserted = await db
      .insert(announcements)
      .values({
        title,
        organizationName: String(b.organizationName ?? '').trim(),
        content,
        category,
        eligibility: String(b.eligibility ?? '').trim(),
        importantDates: String(b.importantDates ?? '').trim(),
        linkUrl: b.linkUrl ? (String(b.linkUrl).startsWith('/') ? String(b.linkUrl) : sanitizeHttpUrl(b.linkUrl)) : '',
        youtubeUrl: sanitizeHttpUrl(b.youtubeUrl),
        lastVerifiedDate: String(b.lastVerifiedDate ?? new Date().toISOString().split('T')[0]).trim(),
        publishedDate: String(b.publishedDate ?? new Date().toISOString().split('T')[0]).trim(),
        expiresAt: String(b.expiresAt ?? '').trim(),
        authorName: req.profile?.fullName || 'IDEA BRIDGE Admin',
        isPublished: b.isPublished !== false,
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Unable to create program announcement.' });
  }
});

app.put('/api/admin/announcements/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const updated = await db
      .update(announcements)
      .set({
        title: String(b.title ?? '').trim(),
        organizationName: String(b.organizationName ?? '').trim(),
        content: String(b.content ?? '').trim(),
        category: String(b.category ?? '').trim(),
        eligibility: String(b.eligibility ?? '').trim(),
        importantDates: String(b.importantDates ?? '').trim(),
        linkUrl: b.linkUrl ? (String(b.linkUrl).startsWith('/') ? String(b.linkUrl) : sanitizeHttpUrl(b.linkUrl)) : '',
        youtubeUrl: sanitizeHttpUrl(b.youtubeUrl),
        lastVerifiedDate: String(b.lastVerifiedDate ?? '').trim(),
        publishedDate: String(b.publishedDate ?? '').trim(),
        expiresAt: String(b.expiresAt ?? '').trim(),
        isPublished: Boolean(b.isPublished),
        updatedAt: new Date(),
      })
      .where(eq(announcements.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update program announcement.' });
  }
});

app.delete('/api/admin/announcements/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(announcements).where(eq(announcements.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete announcement.' });
  }
});

// Admin Inquiries, Customer Orders & Website Projects
app.get('/api/admin/inquiries', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(clientInquiries).orderBy(desc(clientInquiries.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load inquiries.' });
  }
});

app.get('/api/admin/orders', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(customerOrders).orderBy(desc(customerOrders.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load customer orders.' });
  }
});

app.put('/api/admin/inquiries/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const eligibilityStatus = String(b.eligibilityStatus ?? 'Pending Review');
    const adminNotes = String(b.adminNotes ?? '');
    const createProject = Boolean(b.createProject);
    const customPriceInr = Math.max(0, Number(b.totalPriceInr) || 0);

    const updated = await db
      .update(clientInquiries)
      .set({
        eligibilityStatus,
        adminNotes,
        updatedAt: new Date(),
      })
      .where(eq(clientInquiries.id, id))
      .returning();

    if (updated.length === 0) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }

    const inq = updated[0];
    let createdProject = null;

    if (createProject) {
      const existingProj = await db
        .select()
        .from(websiteProjects)
        .where(eq(websiteProjects.inquiryId, inq.id))
        .limit(1);

      if (existingProj.length === 0) {
        const isFree = eligibilityStatus === 'Approved Free (₹0)';
        const totalInr = isFree ? 0 : customPriceInr > 0 ? customPriceInr : inq.calculatedPriceInr || 900;
        const projCode = `IB-PRJ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

        const insertedProj = await db
          .insert(websiteProjects)
          .values({
            inquiryId: inq.id,
            projectCode: projCode,
            clientName: inq.name,
            clientEmail: inq.email,
            title: inq.projectTitle,
            category: inq.websiteCategory,
            isFreeFirstProject: isFree,
            totalPriceInr: totalInr,
            thirdPartyCostsNote: String(b.thirdPartyCostsNote ?? 'Domain, hosting, and external APIs billed directly at actuals.'),
            status: 'Discovery',
            targetDeliveryDate: inq.preferredDeliveryDate,
          })
          .returning();

        createdProject = insertedProj[0];

        if (!isFree && totalInr > 0) {
          const base = Math.floor(totalInr / 3);
          const rem = totalInr - base * 3;
          const milestoneTitles = [
            'Milestone 1: Architecture & Design System',
            'Milestone 2: Core Build & Integration',
            'Milestone 3: QA, Launch & Handover',
          ];
          for (let i = 0; i < 3; i++) {
            await db.insert(paymentMilestones).values({
              projectId: createdProject.id,
              milestoneNumber: i + 1,
              title: milestoneTitles[i],
              amountInr: i === 2 ? base + rem : base,
              status: 'Pending',
            });
          }
        }
      }
    }

    res.json({ item: inq, project: createdProject });
  } catch (error) {
    console.error('Update inquiry failed:', error);
    res.status(500).json({ error: 'Unable to update inquiry.' });
  }
});

app.get('/api/admin/projects', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const projs = await db.select().from(websiteProjects).orderBy(desc(websiteProjects.updatedAt));
    const milestones = await db.select().from(paymentMilestones).orderBy(paymentMilestones.milestoneNumber);
    const joined = projs.map((p) => ({
      ...p,
      milestones: milestones.filter((m) => m.projectId === p.id),
    }));
    res.json({ items: joined });
  } catch {
    res.status(500).json({ error: 'Unable to load website projects.' });
  }
});

app.put('/api/admin/projects/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const totalPriceInr = Math.max(0, Number(b.totalPriceInr) || 0);
    const isFree = Boolean(b.isFreeFirstProject);

    const updated = await db
      .update(websiteProjects)
      .set({
        status: String(b.status ?? 'Discovery'),
        isFreeFirstProject: isFree,
        totalPriceInr: isFree ? 0 : totalPriceInr,
        thirdPartyCostsNote: String(b.thirdPartyCostsNote ?? ''),
        targetDeliveryDate: String(b.targetDeliveryDate ?? ''),
        updatedAt: new Date(),
      })
      .where(eq(websiteProjects.id, id))
      .returning();

    if (b.recalculateMilestones && !isFree && totalPriceInr > 0) {
      await db.delete(paymentMilestones).where(eq(paymentMilestones.projectId, id));
      const base = Math.floor(totalPriceInr / 3);
      const rem = totalPriceInr - base * 3;
      const titles = [
        'Milestone 1: Architecture & Design System',
        'Milestone 2: Core Build & Integration',
        'Milestone 3: QA, Launch & Handover',
      ];
      for (let i = 0; i < 3; i++) {
        await db.insert(paymentMilestones).values({
          projectId: id,
          milestoneNumber: i + 1,
          title: titles[i],
          amountInr: i === 2 ? base + rem : base,
          status: 'Pending',
        });
      }
    }

    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update project.' });
  }
});

app.put('/api/admin/milestones/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? 'Pending');
    const updated = await db
      .update(paymentMilestones)
      .set({
        status,
        paidAt: status === 'Paid' ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(paymentMilestones.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update milestone.' });
  }
});

// Admin Services CRUD
app.get('/api/admin/services', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(services).orderBy(services.sortOrder, services.id);
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load services.' });
  }
});

app.put('/api/admin/services/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const updated = await db
      .update(services)
      .set({
        title: String(b.title ?? '').trim(),
        description: String(b.description ?? '').trim(),
        basePriceInr: Math.max(0, Number(b.basePriceInr) || 0),
        eligibleForFreeFirst: Boolean(b.eligibleForFreeFirst),
        isActive: Boolean(b.isActive),
        updatedAt: new Date(),
      })
      .where(eq(services.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update service.' });
  }
});

// Admin Portfolio CRUD
app.get('/api/admin/portfolio', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(portfolioProjects).orderBy(desc(portfolioProjects.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load portfolio projects.' });
  }
});

app.post('/api/admin/portfolio', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const b = req.body ?? {};
    const title = String(b.title ?? '').trim();
    const category = String(b.category ?? '').trim();
    const summary = String(b.summary ?? '').trim();
    if (!title || !category || !summary) {
      res.status(400).json({ error: 'Title, category, and summary are required.' });
      return;
    }
    const inserted = await db
      .insert(portfolioProjects)
      .values({
        slug: `${slugify(title)}-${crypto.randomBytes(2).toString('hex')}`,
        title,
        category,
        clientName: String(b.clientName ?? '').trim(),
        summary,
        liveUrl: sanitizeHttpUrl(b.liveUrl),
        demoUrl: sanitizeHttpUrl(b.demoUrl),
        imageUrl: sanitizeImageInput(b.imageUrl),
        techStack: String(b.techStack ?? '').trim(),
        deliveryYear: String(b.deliveryYear ?? '').trim(),
        isPublished: b.isPublished !== false,
      })
      .returning();
    res.status(201).json({ item: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Unable to add portfolio project.' });
  }
});

app.put('/api/admin/portfolio/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const updated = await db
      .update(portfolioProjects)
      .set({
        title: String(b.title ?? '').trim(),
        category: String(b.category ?? '').trim(),
        clientName: String(b.clientName ?? '').trim(),
        summary: String(b.summary ?? '').trim(),
        liveUrl: sanitizeHttpUrl(b.liveUrl),
        demoUrl: sanitizeHttpUrl(b.demoUrl),
        imageUrl: sanitizeImageInput(b.imageUrl),
        techStack: String(b.techStack ?? '').trim(),
        deliveryYear: String(b.deliveryYear ?? '').trim(),
        isPublished: Boolean(b.isPublished),
        updatedAt: new Date(),
      })
      .where(eq(portfolioProjects.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update portfolio project.' });
  }
});

app.delete('/api/admin/portfolio/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: 'Invalid portfolio project ID.' });
    return;
  }
  try {
    const deleted = await db
      .delete(portfolioProjects)
      .where(eq(portfolioProjects.id, projectId))
      .returning({ id: portfolioProjects.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Portfolio project not found.' });
      return;
    }
    res.json({ ok: true, id: projectId });
  } catch (error) {
    console.error('Admin delete portfolio failed:', error);
    res.status(500).json({ error: 'Unable to delete portfolio project.' });
  }
});

// Admin Messages
app.get('/api/admin/messages', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load contact messages.' });
  }
});

app.put('/api/admin/messages/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const updated = await db
      .update(contactMessages)
      .set({ status: String(req.body?.status ?? 'Replied') })
      .where(eq(contactMessages.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update message status.' });
  }
});

// Admin Community Posts Moderation
app.get('/api/admin/community', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(communityPosts).orderBy(desc(communityPosts.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load community posts.' });
  }
});

app.delete('/api/admin/community/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(communityPosts).where(eq(communityPosts.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete community post.' });
  }
});

// Admin Project Showcase & Inquiries Moderation
app.get('/api/admin/showcase', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const rows = await db.select().from(showcaseProjects).orderBy(desc(showcaseProjects.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load showcase submissions.' });
  }
});

app.put('/api/admin/showcase/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const patch: Record<string, unknown> = {
      moderationStatus: String(b.moderationStatus ?? 'Approved'),
      adminNotes: String(b.adminNotes ?? ''),
      updatedAt: new Date(),
    };
    if (b.title !== undefined) patch.title = String(b.title).trim().slice(0, 160);
    if (b.category !== undefined) patch.category = String(b.category).trim().slice(0, 100);
    if (b.technologiesUsed !== undefined) patch.technologiesUsed = String(b.technologiesUsed).trim().slice(0, 300);
    if (b.summary !== undefined) patch.summary = String(b.summary).trim().slice(0, 2000);
    if (b.documentation !== undefined) patch.documentation = String(b.documentation).trim().slice(0, 8000);
    if (b.institutionName !== undefined) patch.institutionName = String(b.institutionName).trim().slice(0, 160);
    if (b.collegeName !== undefined) patch.collegeName = String(b.collegeName).trim().slice(0, 160);
    if (b.githubUrl !== undefined) patch.githubUrl = sanitizeHttpUrl(b.githubUrl);
    if (b.demoUrl !== undefined) patch.demoUrl = sanitizeHttpUrl(b.demoUrl);
    if (b.linkedinUrl !== undefined) {
      patch.linkedinUrl = sanitizeLinkedInProfileUrl(b.linkedinUrl) || sanitizeHttpUrl(b.linkedinUrl);
    }

    const updated = await db
      .update(showcaseProjects)
      .set(patch)
      .where(eq(showcaseProjects.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update showcase submission.' });
  }
});

app.post('/api/admin/showcase/:id/freelance-sync', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid showcase project ID.' });
      return;
    }
    const rows = await db.select().from(showcaseProjects).where(eq(showcaseProjects.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Showcase project not found.' });
      return;
    }
    const project = rows[0];
    if (!project.freelancePermissionGranted) {
      res.status(403).json({
        error: 'Permission denied: Customer/student did not grant optional permission for external freelance distribution.',
      });
      return;
    }
    const result = await dispatchFreelanceDistribution(project, getAppOrigin());
    res.json({ ok: true, ...result });
  } catch (error) {
    console.error('Admin freelance sync failed:', error);
    res.status(500).json({ error: 'Unable to dispatch project to freelance connectors.' });
  }
});

app.get('/api/admin/freelance-config', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const config = await getStoredFreelanceConfig();
    res.json({ config });
  } catch {
    res.status(500).json({ error: 'Unable to load freelance distribution settings.' });
  }
});

app.get('/api/admin/showcase-payments', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const rows = await db
      .select()
      .from(showcasePaymentPasses)
      .orderBy(desc(showcasePaymentPasses.createdAt));
    const paidRows = rows.filter((r) => r.status === 'Paid');
    const totalRevenueInr = paidRows.reduce((sum, r) => sum + Number(r.amountInr || 0), 0);
    const totalCreditsGranted = paidRows.reduce((sum, r) => sum + Number(r.creditsGranted || 0), 0);
    res.json({
      items: rows,
      razorpayStatus: getRazorpayAdminStatus(),
      summary: {
        totalPasses: rows.length,
        paidPassesCount: paidRows.length,
        totalRevenueInr,
        totalCreditsGranted,
      },
    });
  } catch (error) {
    console.error('Admin showcase payments fetch failed:', error);
    res.status(500).json({ error: 'Unable to load showcase Razorpay payment passes.' });
  }
});

app.get('/api/admin/razorpay/status', requireAdmin, async (_req: AuthRequest, res: Response) => {
  res.json({ status: getRazorpayAdminStatus() });
});

app.post('/api/admin/razorpay/test', requireAdmin, async (_req: AuthRequest, res: Response) => {
  const result = await testRazorpayAdminConnection();
  res.status(result.ok ? 200 : 503).json(result);
});

app.put('/api/admin/freelance-config', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const clean = sanitizeFreelanceConfigForAdmin(
      req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {},
    );
    const value = clean as unknown as Record<string, unknown>;
    await db
      .insert(siteSettings)
      .values({ key: 'freelance_config', value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value, updatedAt: new Date() },
      });
    res.json({ ok: true, config: clean });
  } catch (error) {
    console.error('Save freelance config failed:', error);
    res.status(500).json({ error: 'Unable to save freelance distribution settings.' });
  }
});

app.delete('/api/admin/showcase/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  const projectId = Number(req.params.id);
  if (!Number.isInteger(projectId) || projectId <= 0) {
    res.status(400).json({ error: 'Invalid project ID.' });
    return;
  }
  try {
    await db.delete(showcaseInquiries).where(eq(showcaseInquiries.projectId, projectId));
    const deleted = await db
      .delete(showcaseProjects)
      .where(eq(showcaseProjects.id, projectId))
      .returning({ id: showcaseProjects.id });
    if (deleted.length === 0) {
      res.status(404).json({ error: 'Showcase project not found.' });
      return;
    }
    await db
      .delete(adminNotifications)
      .where(
        and(
          eq(adminNotifications.type, 'showcase'),
          eq(adminNotifications.referenceId, projectId),
        ),
      );
    res.json({ ok: true, id: projectId });
  } catch (error) {
    console.error('Admin delete showcase project failed:', error);
    res.status(500).json({ error: 'Unable to delete showcase project.' });
  }
});

// Admin Project Requirements CRUD
app.get('/api/admin/requirements', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(projectRequirements)
      .orderBy(desc(projectRequirements.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load project requirements.' });
  }
});

app.put('/api/admin/requirements/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const updated = await db
      .update(projectRequirements)
      .set({
        status: String(b.status ?? 'New'),
        adminNotes: String(b.adminNotes ?? ''),
        updatedAt: new Date(),
      })
      .where(eq(projectRequirements.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update requirement status.' });
  }
});

app.delete('/api/admin/requirements/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(projectRequirements).where(eq(projectRequirements.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete requirement.' });
  }
});

// Admin Call Bookings CRUD
app.get('/api/admin/call-bookings', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(callBookings)
      .orderBy(desc(callBookings.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load call bookings.' });
  }
});

app.put('/api/admin/call-bookings/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const updated = await db
      .update(callBookings)
      .set({
        status: String(b.status ?? 'Requested'),
        adminNotes: String(b.adminNotes ?? ''),
        updatedAt: new Date(),
      })
      .where(eq(callBookings.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update call booking status.' });
  }
});

app.delete('/api/admin/call-bookings/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(callBookings).where(eq(callBookings.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete call booking.' });
  }
});

// Admin Notifications
app.get('/api/admin/notifications', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(adminNotifications)
      .orderBy(desc(adminNotifications.createdAt))
      .limit(50);
    res.json({
      items: rows,
      unreadCount: rows.filter((n) => !n.isRead).length,
    });
  } catch {
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

app.put('/api/admin/notifications/:id/read', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const updated = await db
      .update(adminNotifications)
      .set({ isRead: true })
      .where(eq(adminNotifications.id, id))
      .returning();
    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to mark notification as read.' });
  }
});

app.post('/api/admin/notifications/read-all', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await db
      .update(adminNotifications)
      .set({ isRead: true })
      .where(eq(adminNotifications.isRead, false));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to mark notifications read.' });
  }
});

// Google Sheets Status, Provisioning & Auto/Manual Sync (Admin)
app.get('/api/admin/sheets/status', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const config = await getStoredSheetsConfig();
    const [pendingOrders, pendingShowcase, pendingRequirements, totalOrders, totalShowcase, totalRequirements] =
      await Promise.all([
        db.select().from(clientInquiries).where(eq(clientInquiries.sheetsSyncStatus, 'Pending')),
        db.select().from(showcaseProjects).where(eq(showcaseProjects.sheetsSyncStatus, 'Pending')),
        db.select().from(projectRequirements).where(eq(projectRequirements.sheetsSyncStatus, 'Pending')),
        db.select().from(clientInquiries),
        db.select().from(showcaseProjects),
        db.select().from(projectRequirements),
      ]);

    res.json({
      config,
      counts: {
        orders: { total: totalOrders.length, pending: pendingOrders.length },
        showcase: { total: totalShowcase.length, pending: pendingShowcase.length },
        requirements: { total: totalRequirements.length, pending: pendingRequirements.length },
      },
    });
  } catch {
    res.status(500).json({ error: 'Unable to fetch Google Sheets sync status.' });
  }
});

app.post('/api/admin/sheets/setup', requireAdmin, async (req: AuthRequest, res: Response) => {
  const googleToken = String(req.headers['x-google-access-token'] ?? '').trim();
  if (!googleToken) {
    res.status(401).json({
      error: 'Google Sheets permission is required. Click "Connect Google Sheets" first.',
    });
    return;
  }
  try {
    const forceRecreate = Boolean(req.body?.forceRecreate);
    const config = await provisionAllThreeSpreadsheets(googleToken, forceRecreate);
    res.json({ ok: true, config });
  } catch (err) {
    console.error('Google Sheets setup error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to create Google Spreadsheets.',
    });
  }
});

app.post('/api/admin/sheets/sync', requireAdmin, async (req: AuthRequest, res: Response) => {
  const googleToken = String(req.headers['x-google-access-token'] ?? '').trim();
  if (!googleToken) {
    res.status(401).json({
      error: 'Google Sheets permission is required. Click "Connect Google Sheets" first.',
    });
    return;
  }
  try {
    const origin = getAppOrigin();
    const result = await syncPendingRecordsToGoogleSheets(googleToken, origin);
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error('Google Sheets sync error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to sync pending rows to Google Sheets.',
    });
  }
});

// Admin Excel (.xlsx) & CSV Export Routes
app.get('/api/admin/export/:dataset', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const dataset = String(req.params.dataset || '').toLowerCase();
    const format = String(req.query.format || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const origin = getAppOrigin();

    if (dataset !== 'orders' && dataset !== 'showcase' && dataset !== 'requirements') {
      res.status(400).json({ error: 'Invalid export dataset. Use orders, showcase, or requirements.' });
      return;
    }

    const meta = SPREADSHEET_META[dataset];
    let rows: string[][] = [];

    if (dataset === 'orders') {
      let items = await db.select().from(clientInquiries).orderBy(desc(clientInquiries.createdAt));
      if (category && category !== 'all') {
        items = items.filter((i) => i.websiteCategory.toLowerCase() === category);
      }
      if (search) {
        items = items.filter((i) =>
          `${i.inquiryCode} ${i.name} ${i.email} ${i.projectTitle} ${i.websiteCategory}`
            .toLowerCase()
            .includes(search),
        );
      }
      rows = items.map((i) => formatInquiryForSheet(i, origin));
    } else if (dataset === 'showcase') {
      let items = await db.select().from(showcaseProjects).orderBy(desc(showcaseProjects.createdAt));
      if (category && category !== 'all') {
        items = items.filter((s) => s.category.toLowerCase() === category);
      }
      if (search) {
        items = items.filter((s) =>
          `${s.submissionCode} ${s.title} ${s.displayName} ${s.technologiesUsed} ${s.institutionName} ${s.collegeName}`
            .toLowerCase()
            .includes(search),
        );
      }
      rows = items.map((s) => formatShowcaseForSheet(s, origin));
    } else {
      let items = await db.select().from(projectRequirements).orderBy(desc(projectRequirements.createdAt));
      if (category && category !== 'all') {
        items = items.filter((r) => r.status.toLowerCase() === category);
      }
      if (search) {
        items = items.filter((r) =>
          `${r.requirementCode} ${r.fullName} ${r.email} ${r.projectName} ${r.projectCategory}`
            .toLowerCase()
            .includes(search),
        );
      }
      rows = items.map((r) => formatRequirementForSheet(r, origin));
    }

    const filenameBase = `idea-bridge-${dataset}-${buildReferenceDatePrefix()}`;
    if (format === 'csv') {
      const csv = generateCsvString(meta.headers, rows);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.csv"`);
      res.send(csv);
      return;
    }

    const buffer = await generateXlsxBuffer(meta.title, meta.headers, rows);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.xlsx"`);
    res.send(buffer);
  } catch (err) {
    console.error('Export failed:', err);
    res.status(500).json({ error: 'Unable to generate export file.' });
  }
});

app.get('/api/admin/showcase-inquiries', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select({
        id: showcaseInquiries.id,
        projectId: showcaseInquiries.projectId,
        projectTitle: showcaseProjects.title,
        senderName: showcaseInquiries.senderName,
        senderEmail: showcaseInquiries.senderEmail,
        organization: showcaseInquiries.organization,
        message: showcaseInquiries.message,
        emailDeliveryStatus: showcaseInquiries.emailDeliveryStatus,
        createdAt: showcaseInquiries.createdAt,
      })
      .from(showcaseInquiries)
      .leftJoin(showcaseProjects, eq(showcaseInquiries.projectId, showcaseProjects.id))
      .orderBy(desc(showcaseInquiries.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load project connect inquiries.' });
  }
});

// Admin Aptitude Question CRUD
app.get('/api/admin/aptitude', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await db.select().from(aptitudeQuestions).orderBy(desc(aptitudeQuestions.createdAt));
    res.json({ items: rows });
  } catch {
    res.status(500).json({ error: 'Unable to load aptitude questions.' });
  }
});

app.post('/api/admin/aptitude', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const b = req.body ?? {};
    const questionText = String(b.questionText ?? '').trim();
    const options = Array.isArray(b.options) ? b.options.map((o: unknown) => String(o).trim()).filter(Boolean) : [];
    const correctOptionIndex = Math.max(0, Math.min(3, Number(b.correctOptionIndex) || 0));

    if (!questionText || options.length < 2) {
      res.status(400).json({ error: 'Question text and at least 2 answer options are required.' });
      return;
    }

    const inserted = await db
      .insert(aptitudeQuestions)
      .values({
        companyName: String(b.companyName ?? 'General').trim() || 'General',
        topic: String(b.topic ?? 'Quantitative Aptitude').trim(),
        difficulty: String(b.difficulty ?? 'Medium').trim(),
        questionText,
        options,
        correctOptionIndex,
        explanation: String(b.explanation ?? '').trim(),
        isActive: b.isActive !== false,
      })
      .returning();

    res.status(201).json({ item: inserted[0] });
  } catch {
    res.status(500).json({ error: 'Unable to add aptitude question.' });
  }
});

app.put('/api/admin/aptitude/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const b = req.body ?? {};
    const options = Array.isArray(b.options) ? b.options.map((o: unknown) => String(o).trim()).filter(Boolean) : [];
    const updated = await db
      .update(aptitudeQuestions)
      .set({
        companyName: String(b.companyName ?? 'General').trim(),
        topic: String(b.topic ?? 'Quantitative Aptitude').trim(),
        difficulty: String(b.difficulty ?? 'Medium').trim(),
        questionText: String(b.questionText ?? '').trim(),
        options,
        correctOptionIndex: Math.max(0, Math.min(3, Number(b.correctOptionIndex) || 0)),
        explanation: String(b.explanation ?? '').trim(),
        isActive: Boolean(b.isActive),
        updatedAt: new Date(),
      })
      .where(eq(aptitudeQuestions.id, id))
      .returning();

    res.json({ item: updated[0] });
  } catch {
    res.status(500).json({ error: 'Unable to update aptitude question.' });
  }
});

app.delete('/api/admin/aptitude/:id', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    await db.delete(aptitudeQuestions).where(eq(aptitudeQuestions.id, Number(req.params.id)));
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Unable to delete aptitude question.' });
  }
});

// Admin Settings
app.get('/api/admin/settings', requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    await ensureBaselineSeed();
    const settings = await getSettingsMap();
    res.json({
      homepage: settings.homepage,
      site: settings.site,
      founder_profile: settings.founderRaw,
      ai_agent_settings: settings.aiAgentSettings,
      featured_projects_config: settings.featuredProjects,
    });
  } catch {
    res.status(500).json({ error: 'Unable to load settings.' });
  }
});

app.put('/api/admin/settings/:key', requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const key = String(req.params.key);
    const allowedKeys = [
      'homepage',
      'site',
      'founder_profile',
      'ai_agent_settings',
      'featured_projects_config',
    ];
    if (!allowedKeys.includes(key)) {
      res.status(400).json({ error: 'Invalid settings key.' });
      return;
    }
    const value = req.body && typeof req.body === 'object' ? req.body : {};

    await db
      .insert(siteSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value, updatedAt: new Date() },
      });

    res.json({ ok: true, key, value });
  } catch (error) {
    console.error('Update settings failed:', error);
    res.status(500).json({ error: 'Unable to save settings.' });
  }
});

// Global error fallback
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled express error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

// ==========================================
// VITE / STATIC SPA SERVING
// ==========================================
function resolveDistDir(): string | null {
  const candidates = [
    path.resolve(__dirname, 'dist'),
    path.resolve(process.cwd(), 'dist'),
    path.resolve(__dirname, '..', 'dist'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'index.html'))) return candidate;
  }
  return null;
}

function mountSpaStatic() {
  const distPath = resolveDistDir();
  if (!distPath) {
    console.error(
      `SPA build output (dist/index.html) not found. Checked: ${path.resolve(__dirname, 'dist')}, ${path.resolve(process.cwd(), 'dist')}`,
    );
    app.use((req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
      res.status(500).type('text/plain').send('Frontend build output is missing on the server.');
    });
    return;
  }
  app.use(express.static(distPath));
  app.use((req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/auth/')
    ) {
      return next();
    }
    res.sendFile(path.join(distPath, 'index.html'));
  });
  // Unknown API/upload/auth routes return JSON 404 instead of the SPA shell
  app.use((req, res) => {
    res.status(404).json({ error: `Not found: ${req.method} ${req.path}` });
  });
}

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads') || req.path.startsWith('/auth/callback')) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        next(e);
      }
    });
  } else {
    mountSpaStatic();
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`IDEA BRIDGE server running on http://0.0.0.0:${port}`);
  });
}

if (process.env.VERCEL) {
  mountSpaStatic();
} else {
  startServer().catch((err) => {
    console.error('Fatal server startup error:', err);
    process.exit(1);
  });
}

export default app;
export { isValidHttpUrl };
