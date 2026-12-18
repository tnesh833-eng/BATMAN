import crypto from 'crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

export interface DecodedIdToken {
  uid: string;
  sub: string;
  email?: string;
  name?: string;
  picture?: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  auth_time?: number;
  [key: string]: unknown;
}

const projectId = firebaseConfig.projectId;
const CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;
let certFetch: Promise<Record<string, string>> | null = null;

async function getGoogleCerts(): Promise<Record<string, string>> {
  if (certCache && certCache.expiresAt > Date.now()) {
    return certCache.certs;
  }
  if (certFetch) return certFetch;
  certFetch = (async () => {
    try {
      const res = await fetch(CERT_URL);
      if (!res.ok) throw new Error(`Failed to fetch Google certs: ${res.status}`);
      const certs = (await res.json()) as Record<string, string>;
      const cacheControl = res.headers.get('cache-control') || '';
      const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
      const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
      certCache = { certs, expiresAt: Date.now() + maxAge * 1000 };
      return certs;
    } finally {
      certFetch = null;
    }
  })();
  return certFetch;
}

function decodeJwtPart(part: string): Record<string, unknown> {
  const json = Buffer.from(part, 'base64url').toString('utf8');
  return JSON.parse(json) as Record<string, unknown>;
}

async function verifyIdToken(token: string): Promise<DecodedIdToken> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid ID token');
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = decodeJwtPart(headerPart);
  const payload = decodeJwtPart(payloadPart);

  if (header['alg'] !== 'RS256') throw new Error('Unsupported token algorithm');
  const kid = header['kid'];
  if (typeof kid !== 'string' || !kid) throw new Error('Missing token key id');

  const now = Math.floor(Date.now() / 1000);
  const exp = Number(payload['exp']);
  const iat = Number(payload['iat']);
  const aud = payload['aud'];
  const iss = payload['iss'];
  const sub = payload['sub'];

  if (!Number.isFinite(exp) || exp <= now) throw new Error('Token expired');
  if (!Number.isFinite(iat) || iat > now + 60) throw new Error('Token issued in the future');
  if (aud !== projectId) throw new Error('Token audience mismatch');
  if (iss !== `https://securetoken.google.com/${projectId}`) throw new Error('Token issuer mismatch');
  if (typeof sub !== 'string' || !sub || sub.length > 128) throw new Error('Invalid token subject');

  const certs = await getGoogleCerts();
  const cert = certs[kid];
  if (!cert) throw new Error('Unknown token signing key');

  const signingInput = `${headerPart}.${payloadPart}`;
  const signature = Buffer.from(signaturePart, 'base64url');
  const valid = crypto.verify('RSA-SHA256', Buffer.from(signingInput), cert, signature);
  if (!valid) throw new Error('Invalid token signature');

  return {
    ...payload,
    uid: sub,
    sub,
    aud: String(aud),
    iss: String(iss),
    iat,
    exp,
  } as DecodedIdToken;
}

export const adminAuth = { verifyIdToken };
