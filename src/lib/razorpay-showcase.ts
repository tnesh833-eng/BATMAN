import crypto from 'crypto';
import type { Request, Response } from 'express';
import { desc, eq, notInArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { showcasePaymentPasses, showcaseProjects } from '../db/schema.ts';
import {
  normalizeEmailForDuplicateCheck,
  normalizeLinkedInUrlForDuplicateCheck,
  normalizePhoneForDuplicateCheck,
} from './validation.ts';
import type { ShowcaseQuotaSummary } from '../types/platform.ts';

export const SHOWCASE_FREE_LIMIT = 10;
export const SHOWCASE_PAID_BATCH_SIZE = 5;
export const SHOWCASE_BATCH_FEE_INR = 10;
export const SHOWCASE_BATCH_FEE_PAISE = SHOWCASE_BATCH_FEE_INR * 100;

const COOKIE_NAME = 'ib_showcase_actor';
const g = globalThis as unknown as { __ibShowcaseCookieSecret?: string };

function getCookieSecret(): string {
  const fromEnv = (process.env['SHOWCASE_COOKIE_SECRET'] || process.env['SESSION_SECRET'] || '').trim();
  if (fromEnv) return fromEnv;
  if (!g.__ibShowcaseCookieSecret) {
    const seedMaterial = [
      'ideabridge-showcase-actor-v1',
      process.env['DATABASE_URL'] || '',
      process.env['SQL_HOST'] || '',
      process.env['SQL_DB_NAME'] || '',
      process.env['SQL_PASSWORD'] || '',
      process.env['APP_URL'] || '',
    ]
      .filter(Boolean)
      .join('|');
    g.__ibShowcaseCookieSecret = crypto.createHash('sha256').update(seedMaterial).digest('hex');
  }
  return g.__ibShowcaseCookieSecret;
}

function signActorId(actorId: string): string {
  const sig = crypto
    .createHmac('sha256', getCookieSecret())
    .update(actorId)
    .digest('base64url');
  return `${actorId}.${sig}`;
}

export function signShowcaseActorToken(actorId: string): string {
  if (!/^sc-[a-f0-9]{24}$/.test(actorId)) return '';
  return signActorId(actorId);
}

function verifySignedActorId(rawCookie: unknown): string {
  if (typeof rawCookie !== 'string' || !rawCookie.includes('.')) return '';
  const dotIdx = rawCookie.lastIndexOf('.');
  const actorId = rawCookie.slice(0, dotIdx);
  const sig = rawCookie.slice(dotIdx + 1);
  if (!actorId || !sig || !/^sc-[a-f0-9]{24}$/.test(actorId)) return '';
  const expected = crypto
    .createHmac('sha256', getCookieSecret())
    .update(actorId)
    .digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return '';
  return actorId;
}

export function getShowcaseActorSub(
  req: Request,
  res?: Response,
  linkedinSub?: string,
): string {
  if (linkedinSub && linkedinSub.trim()) {
    return linkedinSub.trim();
  }
  const fromCookie = verifySignedActorId(req.cookies?.[COOKIE_NAME]);
  if (fromCookie) return fromCookie;

  const fromHeader = verifySignedActorId(req.get('x-showcase-actor'));
  if (fromHeader) {
    if (res) {
      const isHttps =
        req.secure ||
        req.get('x-forwarded-proto') === 'https' ||
        req.hostname !== 'localhost';
      res.cookie(COOKIE_NAME, signActorId(fromHeader), {
        httpOnly: true,
        secure: isHttps,
        sameSite: isHttps ? 'none' : 'lax',
        path: '/',
        maxAge: 365 * 24 * 60 * 60_000,
      });
    }
    return fromHeader;
  }

  if (res) {
    const newId = `sc-${crypto.randomBytes(12).toString('hex')}`;
    const isHttps =
      req.secure ||
      req.get('x-forwarded-proto') === 'https' ||
      req.hostname !== 'localhost';
    res.cookie(COOKIE_NAME, signActorId(newId), {
      httpOnly: true,
      secure: isHttps,
      sameSite: isHttps ? 'none' : 'lax',
      path: '/',
      maxAge: 365 * 24 * 60 * 60_000,
    });
    return newId;
  }

  const fallbackRaw = `${req.ip || 'guest'}-${req.headers['user-agent'] || 'browser'}`;
  return `guest-${crypto.createHash('sha256').update(fallbackRaw).digest('hex').slice(0, 16)}`;
}

export function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = (process.env['RAZORPAY_KEY_ID'] ?? '').trim();
  const keySecret = (process.env['RAZORPAY_KEY_SECRET'] ?? '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export function isRazorpayConfigured(): boolean {
  return Boolean(getRazorpayCredentials());
}

export interface RazorpayAdminStatus {
  configured: boolean;
  keyIdConfigured: boolean;
  keySecretConfigured: boolean;
  mode: 'Live' | 'Test' | 'Custom' | 'Not Configured';
  maskedKeyId: string;
  freeLimit: number;
  paidBatchSize: number;
  batchFeeInr: number;
}

export function getRazorpayAdminStatus(): RazorpayAdminStatus {
  const keyId = (process.env['RAZORPAY_KEY_ID'] ?? '').trim();
  const keySecret = (process.env['RAZORPAY_KEY_SECRET'] ?? '').trim();
  const keyIdConfigured = Boolean(keyId);
  const keySecretConfigured = Boolean(keySecret);
  const configured = keyIdConfigured && keySecretConfigured;

  let mode: RazorpayAdminStatus['mode'] = 'Not Configured';
  if (keyIdConfigured) {
    if (keyId.startsWith('rzp_live_')) mode = 'Live';
    else if (keyId.startsWith('rzp_test_')) mode = 'Test';
    else mode = 'Custom';
  }

  const maskedKeyId = !keyIdConfigured
    ? ''
    : keyId.length > 12
      ? `${keyId.slice(0, 9)}••••${keyId.slice(-4)}`
      : `${keyId.slice(0, 4)}••••`;

  return {
    configured,
    keyIdConfigured,
    keySecretConfigured,
    mode,
    maskedKeyId,
    freeLimit: SHOWCASE_FREE_LIMIT,
    paidBatchSize: SHOWCASE_PAID_BATCH_SIZE,
    batchFeeInr: SHOWCASE_BATCH_FEE_INR,
  };
}

export async function testRazorpayAdminConnection(): Promise<{
  ok: boolean;
  message: string;
  status: RazorpayAdminStatus;
}> {
  const status = getRazorpayAdminStatus();
  const creds = getRazorpayCredentials();
  if (!creds) {
    return {
      ok: false,
      status,
      message:
        'Razorpay keys are not attached on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets when ready.',
    };
  }

  try {
    const authToken = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
    const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      method: 'GET',
      headers: { Authorization: `Basic ${authToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      return {
        ok: true,
        status,
        message: `Connected to Razorpay (${status.mode} Mode). Showcase ₹${SHOWCASE_BATCH_FEE_INR} loop payments are active.`,
      };
    }
    return {
      ok: false,
      status,
      message: `Razorpay rejected the attached credentials (HTTP ${res.status}). Check RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings > Secrets.`,
    };
  } catch {
    return {
      ok: false,
      status,
      message: 'Unable to reach Razorpay API from server right now.',
    };
  }
}

export interface ShowcaseIdentityInput {
  actorSub: string;
  email?: string;
  phone?: string;
  linkedinUrl?: string;
}

function normalizeRealEmail(email?: string): string {
  const norm = normalizeEmailForDuplicateCheck(email);
  if (!norm || norm === 'guest@ideabridge.local') return '';
  return norm;
}

function normalizeRealPhone(phone?: string): string {
  const norm = normalizePhoneForDuplicateCheck(phone);
  return norm.length >= 7 ? norm : '';
}

function normalizeRealLinkedIn(url?: string): string {
  return normalizeLinkedInUrlForDuplicateCheck(url);
}

export async function getCustomerShowcaseQuota(
  identity: ShowcaseIdentityInput,
): Promise<ShowcaseQuotaSummary> {
  const actorSub = String(identity.actorSub || '').trim();
  const normEmail = normalizeRealEmail(identity.email);
  const normPhone = normalizeRealPhone(identity.phone);
  const normLinkedin = normalizeRealLinkedIn(identity.linkedinUrl);

  const activeProjects = await db
    .select({
      id: showcaseProjects.id,
      authorSub: showcaseProjects.authorSub,
      contactEmail: showcaseProjects.contactEmail,
      contactNumber: showcaseProjects.contactNumber,
      linkedinUrl: showcaseProjects.linkedinUrl,
      moderationStatus: showcaseProjects.moderationStatus,
    })
    .from(showcaseProjects)
    .where(notInArray(showcaseProjects.moderationStatus, ['Draft', 'Rejected', 'Cancelled']));

  const uploadedCount = activeProjects.filter((p) => {
    if (actorSub && actorSub !== 'guest-builder' && p.authorSub === actorSub) return true;
    if (normEmail && normalizeRealEmail(p.contactEmail) === normEmail) return true;
    if (normPhone && normalizeRealPhone(p.contactNumber) === normPhone) return true;
    if (normLinkedin && normalizeRealLinkedIn(p.linkedinUrl) === normLinkedin) return true;
    return false;
  }).length;

  const paidRows = await db
    .select()
    .from(showcasePaymentPasses)
    .where(eq(showcasePaymentPasses.status, 'Paid'))
    .orderBy(desc(showcasePaymentPasses.paidAt), desc(showcasePaymentPasses.id));

  const matchingPasses = paidRows.filter((pass) => {
    if (actorSub && actorSub !== 'guest-builder' && pass.actorSub === actorSub) return true;
    if (normEmail && pass.normalizedEmail && pass.normalizedEmail === normEmail) return true;
    if (normPhone && pass.normalizedPhone && pass.normalizedPhone === normPhone) return true;
    if (normLinkedin && pass.normalizedLinkedinUrl && pass.normalizedLinkedinUrl === normLinkedin) {
      return true;
    }
    return false;
  });

  const paidCreditsTotal = matchingPasses.reduce(
    (sum, p) => sum + Math.max(0, Number(p.creditsGranted || SHOWCASE_PAID_BATCH_SIZE)),
    0,
  );
  const paidCyclesCount = matchingPasses.length;
  const totalAllowedUploads = SHOWCASE_FREE_LIMIT + paidCreditsTotal;
  const remainingUploads = Math.max(0, totalAllowedUploads - uploadedCount);
  const paymentRequired = uploadedCount >= totalAllowedUploads;

  return {
    freeLimit: SHOWCASE_FREE_LIMIT,
    paidBatchSize: SHOWCASE_PAID_BATCH_SIZE,
    batchFeeInr: SHOWCASE_BATCH_FEE_INR,
    uploadedCount,
    paidCreditsTotal,
    paidCyclesCount,
    totalAllowedUploads,
    remainingUploads,
    nextUploadNumber: uploadedCount + 1,
    nextCycleNumber: paidCyclesCount + 1,
    paymentRequired,
    razorpayConfigured: isRazorpayConfigured(),
    recentPasses: matchingPasses.slice(0, 5).map((p) => ({
      passCode: p.passCode,
      cycleNumber: p.cycleNumber,
      amountInr: p.amountInr,
      creditsGranted: p.creditsGranted,
      razorpayPaymentId: p.razorpayPaymentId,
      paidAt: p.paidAt ? new Date(p.paidAt).toISOString() : null,
    })),
  };
}

export async function createRazorpayShowcaseOrder(params: {
  identity: ShowcaseIdentityInput;
  cycleNumber: number;
}): Promise<{
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  passCode: string;
  cycleNumber: number;
  creditsGranted: number;
}> {
  const creds = getRazorpayCredentials();
  if (!creds) {
    throw new Error('RAZORPAY_NOT_CONFIGURED');
  }

  const passCode = `SHWP-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto
    .randomBytes(3)
    .toString('hex')
    .toUpperCase()}`;

  const authToken = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
  const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: SHOWCASE_BATCH_FEE_PAISE,
      currency: 'INR',
      receipt: passCode,
      notes: {
        purpose: 'showcase_loop_batch',
        actorSub: params.identity.actorSub,
        cycleNumber: String(params.cycleNumber),
        creditsGranted: String(SHOWCASE_PAID_BATCH_SIZE),
      },
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!rzpRes.ok) {
    const errBody = await rzpRes.text().catch(() => '');
    console.error('Razorpay order creation error:', rzpRes.status, errBody);
    throw new Error(`RAZORPAY_API_ERROR:${rzpRes.status}`);
  }

  const orderJson = (await rzpRes.json()) as {
    id: string;
    amount: number;
    currency: string;
  };

  await db.insert(showcasePaymentPasses).values({
    passCode,
    actorSub: params.identity.actorSub,
    normalizedEmail: normalizeRealEmail(params.identity.email),
    normalizedPhone: normalizeRealPhone(params.identity.phone),
    normalizedLinkedinUrl: normalizeRealLinkedIn(params.identity.linkedinUrl),
    cycleNumber: params.cycleNumber,
    amountInr: SHOWCASE_BATCH_FEE_INR,
    amountPaise: SHOWCASE_BATCH_FEE_PAISE,
    currency: orderJson.currency || 'INR',
    creditsGranted: SHOWCASE_PAID_BATCH_SIZE,
    razorpayOrderId: orderJson.id,
    status: 'Created',
  });

  return {
    orderId: orderJson.id,
    amount: orderJson.amount || SHOWCASE_BATCH_FEE_PAISE,
    currency: orderJson.currency || 'INR',
    keyId: creds.keyId,
    passCode,
    cycleNumber: params.cycleNumber,
    creditsGranted: SHOWCASE_PAID_BATCH_SIZE,
  };
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const creds = getRazorpayCredentials();
  if (!creds) return false;
  const { orderId, paymentId, signature } = params;
  if (!orderId || !paymentId || !signature) return false;

  const expected = crypto
    .createHmac('sha256', creds.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
