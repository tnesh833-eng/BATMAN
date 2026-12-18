import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth, type DecodedIdToken } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: typeof profiles.$inferSelect;
}

const DEFAULT_ADMIN_EMAIL = (process.env['ADMIN_EMAIL'] || 'db7059858@gmail.com').toLowerCase();

export async function syncProfileFromToken(decoded: DecodedIdToken) {
  const uid = decoded.uid;
  const email = (decoded.email ?? '').toLowerCase();
  const displayName = decoded.name ?? '';
  const isOwnerEmail = email !== '' && email === DEFAULT_ADMIN_EMAIL;

  const existing = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
  if (existing.length > 0) {
    const current = existing[0];
    if (isOwnerEmail && current.role !== 'admin') {
      const updated = await db
        .update(profiles)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(profiles.uid, uid))
        .returning();
      return updated[0];
    }
    return current;
  }

  // Check if any admin already exists; owner email always receives admin role
  const existingAdmins = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.role, 'admin'))
    .limit(1);

  const assignedRole = isOwnerEmail || existingAdmins.length === 0 ? 'admin' : 'user';

  const inserted = await db
    .insert(profiles)
    .values({
      uid,
      email: decoded.email ?? '',
      fullName: displayName || (assignedRole === 'admin' ? 'Tharunesh Sakthikumar' : 'Member'),
      role: assignedRole,
      designation: assignedRole === 'admin' ? 'Founder & Web Developer' : '',
      isFounder: isOwnerEmail,
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email: decoded.email ?? '',
        updatedAt: new Date(),
      },
    })
    .returning();

  return inserted[0];
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.profile = await syncProfileFromToken(decoded);
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  await requireAuth(req, res, () => {
    if (!req.profile || req.profile.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator access required.' });
      return;
    }
    next();
  });
};
