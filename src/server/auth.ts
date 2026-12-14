import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

// Use configured secret from server env or an unpredictable per-boot cryptographically random key.
const JWT_SECRET = (process.env.JWT_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_MAX_AGE_DAYS = 7;
const JWT_ISSUER = 'noor-sanctuary';
const JWT_AUDIENCE = 'noor-web';
const BCRYPT_ROUNDS = 12;
const MAX_PASSWORD_LENGTH = 128;

// In-memory brute-force lockout per normalized email address
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const failedLoginMap = new Map<string, { count: number; lockedUntil: number; firstAttemptAt: number }>();

export interface AuthUserPayload {
  id: string;
  email: string;
  displayName: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload;
}

export function isLoginLocked(email: string): { locked: boolean; retryAfterSec: number } {
  const key = email.trim().toLowerCase();
  const entry = failedLoginMap.get(key);
  if (!entry) return { locked: false, retryAfterSec: 0 };

  const now = Date.now();
  if (entry.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (now - entry.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    failedLoginMap.delete(key);
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordLoginFailure(email: string): void {
  const key = email.trim().toLowerCase();
  const now = Date.now();
  const existing = failedLoginMap.get(key);

  if (!existing || now - existing.firstAttemptAt > LOCKOUT_WINDOW_MS) {
    failedLoginMap.set(key, { count: 1, lockedUntil: 0, firstAttemptAt: now });
  } else {
    const nextCount = existing.count + 1;
    failedLoginMap.set(key, {
      count: nextCount,
      lockedUntil: nextCount >= MAX_FAILED_LOGINS ? now + LOCKOUT_WINDOW_MS : 0,
      firstAttemptAt: existing.firstAttemptAt,
    });
  }

  if (failedLoginMap.size > 5000) {
    const oldest = failedLoginMap.keys().next().value;
    if (oldest) failedLoginMap.delete(oldest);
  }
}

export function clearLoginFailures(email: string): void {
  failedLoginMap.delete(email.trim().toLowerCase());
}

export async function hashPassword(password: string): Promise<string> {
  if (!password || password.length > MAX_PASSWORD_LENGTH) {
    throw new Error('Password length exceeds allowed security bounds.');
  }
  const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
  return bcrypt.hash(password, salt);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  if (!password || password.length > MAX_PASSWORD_LENGTH || !hash) {
    return false;
  }
  return bcrypt.compare(password, hash);
}

export function generateToken(user: AuthUserPayload): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
    },
    JWT_SECRET,
    {
      expiresIn: `${TOKEN_MAX_AGE_DAYS}d`,
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithm: 'HS256',
    }
  );
}

export function verifyToken(token: string): AuthUserPayload | null {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      algorithms: ['HS256'],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as AuthUserPayload;
    if (!decoded || typeof decoded.id !== 'string' || typeof decoded.email !== 'string') {
      return null;
    }
    return {
      id: decoded.id,
      email: decoded.email,
      displayName: String(decoded.displayName || ''),
    };
  } catch {
    return null;
  }
}

export function setAuthCookie(res: Response, token: string) {
  res.cookie('noor_token', token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: TOKEN_MAX_AGE_DAYS * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response) {
  res.clearCookie('noor_token', {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

export function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.substring(7).trim();
    if (bearer && bearer.length <= 2048) {
      return bearer;
    }
  }

  if (req.cookies && typeof req.cookies.noor_token === 'string' && req.cookies.noor_token.length <= 2048) {
    return req.cookies.noor_token;
  }

  return null;
}

/**
 * Optional Auth: populates req.user if valid token exists, does not block
 */
export function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token) {
    const payload = verifyToken(token);
    if (payload) {
      req.user = payload;
    }
  }
  next();
}

/**
 * Required Auth: ensures valid user session, returns 401 if missing/invalid
 */
export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({
      error: 'Authentication required. Please sign in to continue.',
      code: 'AUTH_REQUIRED',
    });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({
      error: 'Invalid or expired session. Please sign in again.',
      code: 'INVALID_TOKEN',
    });
  }

  req.user = payload;
  next();
}

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies operator/admin authorization using either server ADMIN_SECRET header
 * or a signed-in user matching configured ADMIN_EMAIL.
 */
export function isAdminRequest(req: AuthenticatedRequest): boolean {
  const adminSecret = (process.env.ADMIN_SECRET || '').trim();
  const headerSecret = typeof req.headers['x-admin-secret'] === 'string' ? req.headers['x-admin-secret'].trim() : '';
  if (adminSecret && headerSecret && timingSafeEquals(headerSecret, adminSecret)) {
    return true;
  }

  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (adminEmail && req.user?.email && req.user.email.trim().toLowerCase() === adminEmail) {
    return true;
  }

  return false;
}

export function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (token && !req.user) {
    const payload = verifyToken(token);
    if (payload) req.user = payload;
  }

  if (!isAdminRequest(req)) {
    return res.status(403).json({
      error: 'Administrator authorization required.',
      code: 'FORBIDDEN',
    });
  }
  next();
}
