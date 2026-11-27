import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { canRolePerformAction, type SchoolAction } from '../shared/schoolRules.ts';
import { ALL_USER_ROLES, type SessionUser, type UserRole } from '../shared/types.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SECRET;
}

export function hashPasscode(passcode: string): { hash: string; salt: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { hash, salt };
}

export function verifyPasscode(passcode: string, expectedHash: string, salt: string): boolean {
  if (!passcode || !expectedHash || !salt) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const target = Buffer.from(expectedHash, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

// Single-use expiring password reset tokens (Section 2.2)
const resetTokens = new Map<string, { email: string; expiresAt: number }>();

export function issuePasswordResetToken(email: string): string {
  const token = crypto.randomBytes(20).toString('hex');
  resetTokens.set(token, {
    email: email.toLowerCase(),
    expiresAt: Date.now() + 15 * 60_000,
  });
  return token;
}

export function consumePasswordResetToken(token: string): string | null {
  const entry = resetTokens.get(token);
  if (!entry) return null;
  resetTokens.delete(token); // Single-use strictly enforced
  if (Date.now() > entry.expiresAt) return null;
  return entry.email;
}

export function signSessionToken(user: SessionUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      user,
      exp: Date.now() + 12 * 3600_000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { user: SessionUser; exp: number };
    if (!parsed?.user || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed.user;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  sessionUser?: SessionUser;
}

export function requireSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in with your Garden Link email and password.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const user = verifySessionToken(token);
  if (!user) {
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  req.sessionUser = user;
  next();
}

export function requirePermission(action: SchoolAction) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const user = req.sessionUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!canRolePerformAction(user.role, action)) {
      res.status(403).json({
        error: `Access denied: role "${user.role}" cannot perform "${action}".`,
      });
      return;
    }
    next();
  };
}

export function isValidRole(role: string): role is UserRole {
  return ALL_USER_ROLES.includes(role as UserRole);
}
