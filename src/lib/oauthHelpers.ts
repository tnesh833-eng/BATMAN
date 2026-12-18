import crypto from 'crypto';
import type { Request, Response } from 'express';
import { eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { linkedinUsers, oauthSessions } from '../db/schema.ts';

const g = globalThis as unknown as {
  __ibOAuthStates?: Map<string, { nonceHash: string; expiresAt: number }>;
  __ibOAuthSessions?: Map<string, { linkedinSub: string; accessToken: string; expiresAt: number }>;
};

const oauthStates = (g.__ibOAuthStates ??= new Map());
const sessionCache = (g.__ibOAuthSessions ??= new Map());

const MAX_STATES = 500;
const STATE_TTL_MS = 10 * 60_000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60_000;

export function getAppOrigin(): string {
  return (process.env['APP_URL'] ?? '').replace(/\/+$/, '');
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  const origin = getAppOrigin();
  return origin ? `${origin}${callbackPath}` : '';
}

export function isAllowedRequestOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const expected = getAppOrigin();
  if (expected && origin === expected) return true;
  const host = req.get('host');
  if (
    host &&
    (origin === `https://${host}` ||
      origin === `http://${host}` ||
      origin === `${req.protocol}://${host}`)
  ) {
    return true;
  }
  return false;
}

export function createOAuthState(res: Response, cookiePath = '/auth/callback'): string {
  const now = Date.now();
  for (const [k, v] of oauthStates) {
    if (v.expiresAt < now) oauthStates.delete(k);
  }
  while (oauthStates.size >= MAX_STATES) {
    const oldest = oauthStates.keys().next().value;
    if (oldest) oauthStates.delete(oldest);
    else break;
  }
  const state = crypto.randomBytes(24).toString('base64url');
  const nonce = crypto.randomBytes(24).toString('base64url');
  const nonceHash = crypto.createHash('sha256').update(nonce).digest('hex');
  oauthStates.set(state, { nonceHash, expiresAt: now + STATE_TTL_MS });

  res.cookie('oauth_state_nonce', nonce, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: cookiePath,
    maxAge: STATE_TTL_MS,
  });
  return state;
}

export function consumeOAuthState(
  req: Request,
  res: Response,
  state: unknown,
  cookiePath = '/auth/callback',
): boolean {
  if (typeof state !== 'string' || !state) return false;
  const entry = oauthStates.get(state);
  oauthStates.delete(state);
  const nonce = typeof req.cookies?.oauth_state_nonce === 'string' ? req.cookies.oauth_state_nonce : '';
  res.clearCookie('oauth_state_nonce', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: cookiePath,
  });
  if (!entry || entry.expiresAt < Date.now() || !nonce) return false;
  const nonceHash = crypto.createHash('sha256').update(nonce).digest('hex');
  const a = Buffer.from(nonceHash, 'utf8');
  const b = Buffer.from(entry.nonceHash, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function createLinkedInSession(
  res: Response,
  linkedinSub: string,
  accessToken: string,
): Promise<string> {
  const sessionId = crypto.randomBytes(32).toString('base64url');
  const expiresAtMs = Date.now() + SESSION_TTL_MS;
  const expiresAt = new Date(expiresAtMs);

  sessionCache.set(sessionId, { linkedinSub, accessToken, expiresAt: expiresAtMs });
  await db.insert(oauthSessions).values({
    sessionId,
    linkedinSub,
    accessToken,
    expiresAt,
  });

  res.cookie('oauth_session', sessionId, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
  return sessionId;
}

export async function getLinkedInUserFromRequest(req: Request) {
  const sessionId = typeof req.cookies?.oauth_session === 'string' ? req.cookies.oauth_session : '';
  if (!sessionId) return null;

  const now = Date.now();
  let linkedinSub = '';
  const cached = sessionCache.get(sessionId);
  if (cached && cached.expiresAt > now) {
    linkedinSub = cached.linkedinSub;
  } else {
    sessionCache.delete(sessionId);
    const rows = await db
      .select()
      .from(oauthSessions)
      .where(eq(oauthSessions.sessionId, sessionId))
      .limit(1);
    if (rows.length > 0 && rows[0].expiresAt.getTime() > now) {
      linkedinSub = rows[0].linkedinSub;
      sessionCache.set(sessionId, {
        linkedinSub: rows[0].linkedinSub,
        accessToken: rows[0].accessToken,
        expiresAt: rows[0].expiresAt.getTime(),
      });
    }
  }

  if (!linkedinSub) return null;

  const users = await db
    .select()
    .from(linkedinUsers)
    .where(eq(linkedinUsers.linkedinSub, linkedinSub))
    .limit(1);
  return users[0] ?? null;
}

export async function clearLinkedInSession(req: Request, res: Response): Promise<void> {
  const sessionId = typeof req.cookies?.oauth_session === 'string' ? req.cookies.oauth_session : '';
  if (sessionId) {
    sessionCache.delete(sessionId);
    await db.delete(oauthSessions).where(eq(oauthSessions.sessionId, sessionId));
  }
  await db.delete(oauthSessions).where(gt(oauthSessions.id, 0)).catch(() => {});
  res.clearCookie('oauth_session', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
  });
}

export function renderOAuthCallbackHtml(
  status: 'ok' | 'error',
  provider: string,
  detail?: string,
): string {
  const originJson = JSON.stringify(getAppOrigin() || '*');
  const payload = JSON.stringify({
    type: 'OAUTH_COMPLETE',
    provider,
    status,
    error: detail ?? null,
  });

  const heading =
    status === 'ok'
      ? 'LinkedIn Account Verified'
      : 'LinkedIn Verification Failed';
  const bodyText =
    status === 'ok'
      ? 'You are signed in with LinkedIn. This window will close automatically.'
      : `Could not complete LinkedIn sign-in: ${String(detail ?? 'unknown error').replace(/[<>&"]/g, '')}`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${heading}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #F7F9FC; color: #0B1320; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
    .card { background: #fff; border: 1px solid rgba(140,155,131,.35); border-radius: 16px; padding: 28px 32px; max-width: 420px; text-align: center; }
    h1 { font-size: 20px; margin: 0 0 10px; }
    p { font-size: 14px; color: #334155; line-height: 1.5; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${heading}</h1>
    <p>${bodyText}</p>
  </div>
  <script>
    (function() {
      var targetOrigin = ${originJson};
      var msg = ${payload};
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(msg, targetOrigin);
        }
      } catch (e) {}
      setTimeout(function() { window.close(); }, 600);
    })();
  </script>
</body>
</html>`;
}
