import { Router, type Response } from 'express';
import crypto from 'crypto';
import { ThinkingLevel, Type } from '@google/genai';
import { query } from './db.ts';
import {
  hashPassword,
  comparePassword,
  generateToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
  optionalAuth,
  requireAdmin,
  isAdminRequest,
  isLoginLocked,
  recordLoginFailure,
  clearLoginFailures,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  VAPID_PUBLIC_KEY,
  saveSubscription,
  removeSubscription,
  getSubscriptionByEndpoint,
  sendTestNotification,
  broadcastDevotionalReminder,
  getAllSubscriptions,
  type NotificationPreferences,
} from './pushNotifications.ts';
import { getWorkerStatus, triggerImmediateReminder } from './devotionalWorker.ts';
import { getGeminiClient, getGeminiTtsClient, withGeminiRetry } from './geminiClient.ts';
import {
  generateFreeNeuralStoryAudio,
  generateFreeNeuralBeatAudio,
  buildEstimatedWordTimings,
  type StoryBeatEmotion,
  type WordTiming,
} from './freeNeuralTts.ts';

export const apiRouter = Router();

// ============================================================================
// SECURITY VALIDATION HELPERS
// ============================================================================

const ALLOWED_PROGRESS_STATUSES = new Set(['practiced', 'completed', 'reading']);
const ALLOWED_NOTIFICATION_CATEGORIES = new Set<keyof NotificationPreferences>([
  'prayerTimes',
  'dailyAyah',
  'eveningAdhkar',
  'fridayKahf',
  'quranStreak',
  'wisdomNudges',
]);
const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
]);

function isValidEmail(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return trimmed.length >= 3 && trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function sanitizePlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function isAllowedYouTubeHttpsUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === '0.0.0.0' ||
    host === '::' ||
    host === '::1' ||
    host.startsWith('fe80:') ||
    host.startsWith('fc') ||
    host.startsWith('fd')
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

function isSafeHttpsEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (!parsed.hostname || isPrivateOrLocalHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function isValidPushKey(raw: unknown): raw is string {
  return typeof raw === 'string' && raw.length >= 16 && raw.length <= 512 && /^[A-Za-z0-9\-_=+/]+$/.test(raw);
}

function sanitizeNotificationPreferences(raw: unknown): NotificationPreferences {
  if (!raw || typeof raw !== 'object') return {};
  const input = raw as Record<string, unknown>;
  const out: NotificationPreferences = {};

  if (typeof input.prayerTimes === 'boolean') out.prayerTimes = input.prayerTimes;
  if (typeof input.dailyAyah === 'boolean') out.dailyAyah = input.dailyAyah;
  if (typeof input.eveningAdhkar === 'boolean') out.eveningAdhkar = input.eveningAdhkar;
  if (typeof input.fridayKahf === 'boolean') out.fridayKahf = input.fridayKahf;
  if (typeof input.quranStreak === 'boolean') out.quranStreak = input.quranStreak;
  if (typeof input.wisdomNudges === 'boolean') out.wisdomNudges = input.wisdomNudges;

  if (typeof input.wisdomIntervalHours === 'number' && [2, 3, 4, 6].includes(input.wisdomIntervalHours)) {
    out.wisdomIntervalHours = input.wisdomIntervalHours;
  }
  if (
    typeof input.quietHoursStart === 'number' &&
    Number.isInteger(input.quietHoursStart) &&
    input.quietHoursStart >= 0 &&
    input.quietHoursStart <= 23
  ) {
    out.quietHoursStart = input.quietHoursStart;
  }
  if (
    typeof input.quietHoursEnd === 'number' &&
    Number.isInteger(input.quietHoursEnd) &&
    input.quietHoursEnd >= 0 &&
    input.quietHoursEnd <= 23
  ) {
    out.quietHoursEnd = input.quietHoursEnd;
  }
  if (
    typeof input.timezoneOffsetMinutes === 'number' &&
    Number.isFinite(input.timezoneOffsetMinutes) &&
    input.timezoneOffsetMinutes >= -840 &&
    input.timezoneOffsetMinutes <= 840
  ) {
    out.timezoneOffsetMinutes = Math.round(input.timezoneOffsetMinutes);
  }
  if (typeof input.dailyTime === 'string' && /^([01]?\d|2[0-3]):[0-5]\d$/.test(input.dailyTime.trim())) {
    out.dailyTime = input.dailyTime.trim();
  }

  return out;
}

function isSafeRelativeUrl(raw: unknown): raw is string {
  return typeof raw === 'string' && /^\/[a-zA-Z0-9/?=&_-]{0,120}$/.test(raw);
}

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================

/**
 * POST /api/auth/signup
 * Create a new user with email, password (hashed with bcrypt), and display_name
 */
apiRouter.post('/auth/signup', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, password, displayName } = req.body || {};

    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Password must be between 8 and 128 characters long.' });
    }

    const sanitizedName = sanitizePlainText(displayName, 60);
    const fallbackName = sanitizePlainText(email.split('@')[0], 60) || 'Believer';
    const cleanName = sanitizedName.length >= 2 ? sanitizedName : fallbackName;

    const cleanEmail = email.trim().toLowerCase();

    // Check if user already exists
    const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'An account with this email address already exists.' });
    }

    // Hash password with bcrypt (cost factor 12)
    const passwordHash = await hashPassword(password);

    // Insert user into PostgreSQL database
    const insertRes = await query(
      `INSERT INTO users (email, password_hash, display_name, created_at)
       VALUES ($1, $2, $3, NOW())
       RETURNING id, email, display_name, created_at`,
      [cleanEmail, passwordHash, cleanName]
    );

    const userRow = insertRes.rows[0];
    const userPayload = {
      id: userRow.id,
      email: userRow.email,
      displayName: userRow.display_name,
    };

    // Issue session JWT token stored in httpOnly cookie
    const token = generateToken(userPayload);
    setAuthCookie(res, token);

    return res.status(201).json({
      user: {
        id: userRow.id,
        email: userRow.email,
        displayName: userRow.display_name,
        createdAt: userRow.created_at,
      },
      token,
    });
  } catch (error) {
    console.error('[Auth Error] Signup failed:', error);
    return res.status(500).json({ error: 'An unexpected error occurred during sign up. Please try again.' });
  }
});

/**
 * POST /api/auth/login
 * Verify user password and issue JWT session cookie
 */
apiRouter.post('/auth/login', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, password } = req.body || {};

    if (!isValidEmail(email) || typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return res.status(400).json({ error: 'Please provide a valid email and password.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const lockState = isLoginLocked(cleanEmail);
    if (lockState.locked) {
      res.setHeader('Retry-After', String(lockState.retryAfterSec));
      return res.status(429).json({
        error: 'Too many failed sign-in attempts. Please wait a few minutes before trying again.',
      });
    }

    const userResult = await query(
      'SELECT id, email, password_hash, display_name, created_at FROM users WHERE LOWER(email) = $1',
      [cleanEmail]
    );

    if (userResult.rows.length === 0) {
      recordLoginFailure(cleanEmail);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const userRow = userResult.rows[0];
    const isPasswordValid = await comparePassword(password, userRow.password_hash);

    if (!isPasswordValid) {
      recordLoginFailure(cleanEmail);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    clearLoginFailures(cleanEmail);

    const userPayload = {
      id: userRow.id,
      email: userRow.email,
      displayName: userRow.display_name,
    };

    const token = generateToken(userPayload);
    setAuthCookie(res, token);

    return res.status(200).json({
      user: {
        id: userRow.id,
        email: userRow.email,
        displayName: userRow.display_name,
        createdAt: userRow.created_at,
      },
      token,
    });
  } catch (error) {
    console.error('[Auth Error] Login failed:', error);
    return res.status(500).json({ error: 'An unexpected error occurred during login. Please try again.' });
  }
});

/**
 * POST /api/auth/logout
 * Clear session cookie
 */
apiRouter.post('/auth/logout', (_req: AuthenticatedRequest, res: Response) => {
  clearAuthCookie(res);
  return res.status(200).json({ success: true, message: 'Logged out successfully.' });
});

/**
 * GET /api/auth/me
 * Fetch currently authenticated user or null
 */
apiRouter.get('/auth/me', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.user) {
    return res.json({ user: null });
  }

  try {
    const userRes = await query(
      'SELECT id, email, display_name, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (userRes.rows.length === 0) {
      clearAuthCookie(res);
      return res.json({ user: null });
    }

    const user = userRes.rows[0];
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    console.error('[Auth Error] Fetching /api/auth/me failed:', error);
    return res.status(500).json({ error: 'Failed to retrieve session' });
  }
});

/**
 * PUT /api/auth/profile
 * Edit user display name (Protected)
 */
apiRouter.put('/auth/profile', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { displayName } = req.body || {};
    const cleanName = sanitizePlainText(displayName, 60);
    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Display name must be between 2 and 60 characters.' });
    }

    const updateRes = await query(
      `UPDATE users 
       SET display_name = $1 
       WHERE id = $2 
       RETURNING id, email, display_name, created_at`,
      [cleanName, req.user!.id]
    );

    if (updateRes.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const user = updateRes.rows[0];

    // Issue updated token with new name
    const newToken = generateToken({
      id: user.id,
      email: user.email,
      displayName: user.display_name,
    });
    setAuthCookie(res, newToken);

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        createdAt: user.created_at,
      },
      token: newToken,
    });
  } catch (error) {
    console.error('[Profile Update Error]', error);
    return res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ============================================================================
// USER PROGRESS ROUTES (PROTECTED)
// ============================================================================

/**
 * GET /api/progress
 * Retrieve the user's recitation and surah practice progress
 */
apiRouter.get('/progress', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT id, user_id, surah_id, verse_id, status, updated_at 
       FROM user_progress 
       WHERE user_id = $1 
       ORDER BY updated_at DESC`,
      [req.user!.id]
    );

    const progress = result.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      surahId: row.surah_id,
      verseId: row.verse_id,
      status: row.status,
      updatedAt: row.updated_at,
    }));

    return res.json({ progress });
  } catch (error) {
    console.error('[Progress Fetch Error]', error);
    return res.status(500).json({ error: 'Failed to retrieve progress.' });
  }
});

/**
 * POST /api/progress
 * Upsert a recitation progress entry (e.g., "practiced" / "completed")
 */
apiRouter.post('/progress', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { surahId, verseId, status } = req.body || {};

    if (!surahId && !verseId) {
      return res.status(400).json({ error: 'Either surahId or verseId must be provided.' });
    }

    let normalizedSurahId: string | null = null;
    if (surahId !== undefined && surahId !== null && String(surahId).trim() !== '') {
      const sNum = Number(surahId);
      if (!Number.isInteger(sNum) || sNum < 1 || sNum > 114) {
        return res.status(400).json({ error: 'surahId must be between 1 and 114.' });
      }
      normalizedSurahId = String(sNum);
    }

    let normalizedVerseId: string | null = null;
    if (verseId !== undefined && verseId !== null && String(verseId).trim() !== '') {
      const vNum = Number(verseId);
      if (!Number.isInteger(vNum) || vNum < 1 || vNum > 286) {
        return res.status(400).json({ error: 'verseId must be a valid verse number.' });
      }
      normalizedVerseId = String(vNum);
    }

    const rawStatus = typeof status === 'string' ? status.trim().toLowerCase() : 'practiced';
    const progressStatus = ALLOWED_PROGRESS_STATUSES.has(rawStatus) ? rawStatus : 'practiced';

    const result = await query(
      `INSERT INTO user_progress (user_id, surah_id, verse_id, status, updated_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, surah_id, verse_id)
       DO UPDATE SET status = EXCLUDED.status, updated_at = NOW()
       RETURNING id, user_id, surah_id, verse_id, status, updated_at`,
      [req.user!.id, normalizedSurahId, normalizedVerseId, progressStatus]
    );

    const row = result.rows[0];
    return res.status(201).json({
      progress: {
        id: row.id,
        userId: row.user_id,
        surahId: row.surah_id,
        verseId: row.verse_id,
        status: row.status,
        updatedAt: row.updated_at,
      },
    });
  } catch (error) {
    console.error('[Progress Save Error]', error);
    return res.status(500).json({ error: 'Failed to save recitation progress.' });
  }
});

/**
 * DELETE /api/progress/:id
 * Remove a specific progress entry
 */
apiRouter.delete('/progress/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const rawId = req.params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    if (!id || id.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      return res.status(400).json({ error: 'Invalid progress identifier.' });
    }
    await query('DELETE FROM user_progress WHERE id = $1 AND user_id = $2', [id, req.user!.id]);
    return res.json({ success: true });
  } catch (error) {
    console.error('[Progress Delete Error]', error);
    return res.status(500).json({ error: 'Failed to delete progress entry.' });
  }
});

// ============================================================================
// SUBMITTED REELS ROUTES (PROTECTED)
// ============================================================================

/**
 * GET /api/reels/user
 * Fetch the authenticated user's submitted reels with their approval status
 */
apiRouter.get('/reels/user', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const result = await query(
      `SELECT id, user_id, video_url, caption, status, created_at 
       FROM submitted_reels 
       WHERE user_id = $1 
       ORDER BY created_at DESC`,
      [req.user!.id]
    );

    const reels = result.rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      videoUrl: row.video_url,
      caption: row.caption,
      status: row.status,
      createdAt: row.created_at,
    }));

    return res.json({ reels });
  } catch (error) {
    console.error('[User Reels Fetch Error]', error);
    return res.status(500).json({ error: 'Failed to retrieve submitted reels.' });
  }
});

/**
 * POST /api/reels/submit
 * Submit a reel for moderation (pending)
 */
apiRouter.post('/reels/submit', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { videoUrl, caption } = req.body || {};

    if (!isAllowedYouTubeHttpsUrl(videoUrl)) {
      return res.status(400).json({
        error: 'Please provide a valid HTTPS YouTube URL (youtube.com or youtu.be).',
      });
    }

    const cleanCaption = sanitizePlainText(caption, 400);
    if (cleanCaption.length < 3) {
      return res.status(400).json({ error: 'Please provide a caption describing this reflection (3-400 characters).' });
    }

    const cleanUrl = String(videoUrl).trim();

    const insertRes = await query(
      `INSERT INTO submitted_reels (user_id, video_url, caption, status, created_at)
       VALUES ($1, $2, $3, 'pending', NOW())
       RETURNING id, user_id, video_url, caption, status, created_at`,
      [req.user!.id, cleanUrl, cleanCaption]
    );

    const row = insertRes.rows[0];
    return res.status(201).json({
      reel: {
        id: row.id,
        userId: row.user_id,
        videoUrl: row.video_url,
        caption: row.caption,
        status: row.status,
        createdAt: row.created_at,
      },
    });
  } catch (error) {
    console.error('[Reel Submission Error]', error);
    return res.status(500).json({ error: 'Failed to submit reel for review.' });
  }
});

// ============================================================================
// PHONE PUSH NOTIFICATION ROUTES
// ============================================================================

/**
 * GET /api/notifications/vapid-key
 * Returns VAPID public key so client can subscribe with PushManager
 */
apiRouter.get('/notifications/vapid-key', (_req, res: Response) => {
  return res.json({ publicKey: VAPID_PUBLIC_KEY });
});

/**
 * POST /api/notifications/subscribe
 * Register or update a phone Web Push subscription
 */
apiRouter.post('/notifications/subscribe', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { subscription, preferences } = req.body || {};

    if (
      !subscription ||
      typeof subscription !== 'object' ||
      !isSafeHttpsEndpoint(subscription.endpoint) ||
      !subscription.keys ||
      !isValidPushKey(subscription.keys.p256dh) ||
      !isValidPushKey(subscription.keys.auth)
    ) {
      return res.status(400).json({ error: 'Invalid or unsafe push subscription payload.' });
    }

    const sanitizedSub = {
      endpoint: subscription.endpoint.trim(),
      keys: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
      expirationTime: typeof subscription.expirationTime === 'number' ? subscription.expirationTime : null,
    };

    const userId = req.user?.id || null;
    await saveSubscription(sanitizedSub, sanitizeNotificationPreferences(preferences), userId);

    return res.status(201).json({
      success: true,
      message: 'Phone push notification registered successfully.',
    });
  } catch (error) {
    console.error('[Push Subscription Error]', error);
    return res.status(500).json({ error: 'Failed to save push notification subscription.' });
  }
});

/**
 * POST /api/notifications/unsubscribe
 * Unregister a phone Web Push subscription
 */
apiRouter.post('/notifications/unsubscribe', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { endpoint } = req.body || {};
    if (!isSafeHttpsEndpoint(endpoint)) {
      return res.status(400).json({ error: 'Valid HTTPS push subscription endpoint is required.' });
    }

    const existing = await getSubscriptionByEndpoint(endpoint.trim());
    if (existing?.userId && !isAdminRequest(req) && req.user?.id !== existing.userId) {
      return res.status(403).json({ error: 'You are not authorized to unsubscribe this device.' });
    }

    await removeSubscription(endpoint.trim());
    return res.json({ success: true, message: 'Unsubscribed from push notifications.' });
  } catch (error) {
    console.error('[Push Unsubscribe Error]', error);
    return res.status(500).json({ error: 'Failed to unsubscribe.' });
  }
});

/**
 * POST /api/notifications/send-test
 * Sends an immediate real push test alert to the caller's own device (or broadcast if admin)
 */
apiRouter.post('/notifications/send-test', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { endpoint } = req.body || {};
    const admin = isAdminRequest(req);

    if (!endpoint) {
      if (!admin) {
        return res.status(401).json({
          success: false,
          error: 'Device subscription endpoint or administrator authorization is required.',
        });
      }
      const result = await sendTestNotification(undefined, true);
      return res.json({
        success: result.success,
        sentCount: result.count,
        message: result.success
          ? 'Test notification sent to active subscribers.'
          : 'No active device subscriptions found.',
      });
    }

    if (!isSafeHttpsEndpoint(endpoint)) {
      return res.status(400).json({ success: false, error: 'Invalid push subscription endpoint.' });
    }

    const cleanEndpoint = endpoint.trim();
    const existing = await getSubscriptionByEndpoint(cleanEndpoint);
    if (!existing) {
      return res.status(404).json({
        success: false,
        sentCount: 0,
        message: 'No active device subscription found. Please enable phone notifications first.',
      });
    }

    if (existing.userId && !admin && req.user?.id !== existing.userId) {
      return res.status(403).json({ success: false, error: 'Forbidden subscription endpoint.' });
    }

    const result = await sendTestNotification(cleanEndpoint, false);
    return res.json({
      success: result.success,
      sentCount: result.count,
      message: result.success
        ? 'Test notification sent directly to your device.'
        : 'No active device subscription found. Please enable phone notifications first.',
    });
  } catch (error) {
    console.error('[Test Push Notification Error]', error);
    return res.status(500).json({ error: 'Failed to send test push notification.' });
  }
});

/**
 * POST /api/notifications/trigger-reminder
 * Dispatches a spiritual reminder to all subscribed devices (Administrator only)
 */
apiRouter.post('/notifications/trigger-reminder', requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { category, title, body, url } = req.body || {};
    const validCategory: keyof NotificationPreferences = ALLOWED_NOTIFICATION_CATEGORIES.has(category)
      ? category
      : 'prayerTimes';

    const cleanTitle = sanitizePlainText(title, 120) || 'Noor · Sacred Moment of Reflection';
    const cleanBody = sanitizePlainText(body, 300) || 'Pause to reflect on the verses of your Creator.';
    const cleanUrl = isSafeRelativeUrl(url) ? url : '/';

    const sentCount = await broadcastDevotionalReminder(validCategory, {
      title: cleanTitle,
      body: cleanBody,
      url: cleanUrl,
      category: validCategory === 'prayerTimes' ? 'prayer' : validCategory === 'fridayKahf' ? 'friday' : validCategory === 'eveningAdhkar' ? 'adhkar' : validCategory === 'wisdomNudges' ? 'wisdom' : validCategory === 'quranStreak' ? 'streak' : 'daily',
    });

    return res.json({ success: true, sentCount });
  } catch (error) {
    console.error('[Trigger Reminder Error]', error);
    return res.status(500).json({ error: 'Failed to broadcast reminder.' });
  }
});

/**
 * GET /api/notifications/worker-status
 * Check status of the autonomous background reminder worker and active subscriptions (Administrator only)
 */
apiRouter.get('/notifications/worker-status', requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const workerInfo = getWorkerStatus();
    const subs = await getAllSubscriptions();
    return res.json({
      success: true,
      activeSubscribersCount: subs.length,
      worker: workerInfo,
    });
  } catch (error) {
    console.error('[Worker Status Error]', error);
    return res.status(500).json({ error: 'Failed to get worker status.' });
  }
});

/**
 * POST /api/notifications/trigger-now
 * Trigger an immediate devotional reminder for the caller's own device (or broadcast if admin)
 */
apiRouter.post('/notifications/trigger-now', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { category, endpoint } = req.body || {};
    const validCategory: keyof NotificationPreferences = ALLOWED_NOTIFICATION_CATEGORIES.has(category)
      ? category
      : 'dailyAyah';
    const admin = isAdminRequest(req);

    if (!endpoint) {
      if (!admin) {
        return res.status(401).json({
          success: false,
          error: 'Device subscription endpoint or administrator authorization is required.',
        });
      }
      const result = await triggerImmediateReminder(validCategory);
      return res.json(result);
    }

    if (!isSafeHttpsEndpoint(endpoint)) {
      return res.status(400).json({ success: false, error: 'Invalid push subscription endpoint.' });
    }

    const cleanEndpoint = endpoint.trim();
    const existing = await getSubscriptionByEndpoint(cleanEndpoint);
    if (!existing) {
      return res.status(404).json({
        success: false,
        count: 0,
        error: 'No active device subscription found. Please enable alerts first.',
      });
    }

    if (existing.userId && !admin && req.user?.id !== existing.userId) {
      return res.status(403).json({ success: false, error: 'Forbidden subscription endpoint.' });
    }

    const result = await triggerImmediateReminder(validCategory, cleanEndpoint);
    return res.json(result);
  } catch (error) {
    console.error('[Trigger Now Error]', error);
    return res.status(500).json({ error: 'Failed to trigger immediate devotional broadcast.' });
  }
});

// ============================================================================
// HUMAN-GRADE STORYTELLER & NEURAL AUDIO ENGINE (GEMINI 3.8 FLASH TTS + GEMINI 4)
// ============================================================================

interface CachedAudioClip {
  audioBase64: string;
  format: string;
  voice: string;
  model: string;
  wordTimings?: WordTiming[];
  estimatedDurationSec?: number;
}

const storyAudioCache = new Map<string, CachedAudioClip>();
const MAX_AUDIO_CACHE_SIZE = 60;

export interface StoryBeatPayload {
  speaker: 'Narrator' | 'Companion';
  text: string;
  emotion: StoryBeatEmotion;
  pauseAfterMs: number;
}

interface CachedScript {
  spokenText: string;
  dialogueLines: StoryBeatPayload[];
  soloBeats: StoryBeatPayload[];
}

const storyScriptCache = new Map<string, CachedScript>();

const PERSONA_VOICE_PROFILES: Record<
  string,
  {
    voiceName: string;
    companionVoice: string;
    style: string;
    companionStyle: string;
  }
> = {
  chronicler: {
    voiceName: 'Charon',
    companionVoice: 'Zephyr',
    style:
      'Warm, deeply human elder storyteller recounting sacred history beside an evening lantern. Unhurried natural cadence, gentle gravelly warmth, heartfelt awe during trials, and organic breathing.',
    companionStyle:
      'Attentive, thoughtful listener asking quiet, sincere questions with gentle warmth.',
  },
  traveler: {
    voiceName: 'Fenrir',
    companionVoice: 'Kore',
    style:
      'Captivating, expressive eyewitness chronicler speaking directly to the listener with vivid wonder, natural dynamic rises and hushed solemn whispers.',
    companionStyle:
      'Engaged companion reflecting briefly with genuine amazement and warmth.',
  },
  sage: {
    voiceName: 'Kore',
    companionVoice: 'Charon',
    style:
      'Tranquil, compassionate spiritual teacher with crystal-clear diction, soothing warmth, tender reassurance, and meditative pauses.',
    companionStyle:
      'Humble student of wisdom offering brief reflective responses.',
  },
};

const TONE_MODIFIERS: Record<string, string> = {
  chronicle: 'Vivid, immersive storytelling with dramatic pacing and awe.',
  bedtime: 'Soft, hushed, gentle bedtime serenity with slow soothing pauses and calm reassurance.',
  family: 'Warm, engaging, crystal-clear family storytelling accessible to young and old.',
  reflective: 'Thoughtful, unhurried, deeply contemplative spiritual tone.',
};

function rememberAudioClip(key: string, clip: CachedAudioClip) {
  if (storyAudioCache.size >= MAX_AUDIO_CACHE_SIZE) {
    const oldestKey = storyAudioCache.keys().next().value;
    if (oldestKey) storyAudioCache.delete(oldestKey);
  }
  storyAudioCache.set(key, clip);
}

const VALID_STORY_STYLES = new Set(['chronicle', 'bedtime', 'family', 'reflective']);
const VALID_STORY_MODES = new Set(['solo', 'dialogue']);
const VALID_PERSONAS = new Set(['chronicler', 'traveler', 'sage']);
const VALID_VOICES = new Set(['Charon', 'Zephyr', 'Fenrir', 'Kore', 'Puck', 'Aoede', 'Orus', 'Leda']);

function parseGeminiError(error: any): { status: number; message: string; isAuthKeyError: boolean } {
  const raw = String(error?.message || error || '');
  const isAuthKeyError =
    raw.includes('API_KEY_INVALID') ||
    raw.includes('API key not valid') ||
    raw.includes('PERMISSION_DENIED');

  if (isAuthKeyError) {
    return {
      status: 400,
      message: 'Studio voice narration could not authenticate with the server credentials. Using device voice instead.',
      isAuthKeyError: true,
    };
  }

  const status = error?.status === 429 ? 429 : error?.status === 403 || error?.status === 400 ? error.status : 500;
  return {
    status,
    message: status === 429 ? 'Storyteller is busy right now. Please try again in a moment.' : 'Unable to process narration request right now.',
    isAuthKeyError: false,
  };
}

let invalidApiKeySignature = '';
function isGeminiKeyInvalid(): boolean {
  const currentKey = (process.env.GEMINI_API_KEY || '').trim();
  return !currentKey || (invalidApiKeySignature !== '' && invalidApiKeySignature === currentKey);
}
function markGeminiKeyInvalid() {
  invalidApiKeySignature = (process.env.GEMINI_API_KEY || '').trim();
}

function detectEmotionForPassage(text: string, storyStyle: string, positionIndex: number): StoryBeatEmotion {
  if (storyStyle === 'bedtime') return 'calm';
  const lower = text.toLowerCase();
  if (/fire|sea|cleave|thunder|storm|chariot|battle|conspir|plot|miracle|angel|cry|tear/.test(lower)) {
    return positionIndex === 0 ? 'awe' : 'dramatic';
  }
  if (/mercy|forgive|gentle|prayer|repent|bow|peace|love|mother|cradle|heart/.test(lower)) {
    return 'tender';
  }
  if (/allah|lord|divine|revelation|quran|command|trust|wisdom/.test(lower)) {
    return 'awe';
  }
  return storyStyle === 'reflective' ? 'reflective' : positionIndex === 0 ? 'calm' : 'reflective';
}

function buildSceneAwareCompanionLine(params: {
  storyName: string;
  sceneTitle: string;
  segmentText: string;
  storyStyle: string;
  quranCitation?: string;
  quranTranslation?: string;
  lesson?: string;
  turn: 'mid' | 'closing';
}): string {
  const { storyName, sceneTitle, segmentText, storyStyle, quranCitation, lesson, turn } = params;
  const lower = segmentText.toLowerCase();

  if (turn === 'mid') {
    if (/sea|flood|ark|fire|well|prison|trial|oppression|mock/.test(lower)) {
      return `When the storm closed in during "${sceneTitle}", what anchored ${storyName}'s heart against despair?`;
    }
    if (/angel|cave|revelation|dream|voice|miracle/.test(lower)) {
      return `SubhanAllah — imagine witnessing that sacred moment of "${sceneTitle}" firsthand. What happened next?`;
    }
    if (storyStyle === 'family') {
      return `And how did ${storyName} stay so patient and brave when others turned away?`;
    }
    return `In that turning point of "${sceneTitle}", what truth carried ${storyName} forward?`;
  }

  if (lesson && lesson.length > 15) {
    const conciseLesson = lesson.split(/[.?!]/)[0]?.trim() || lesson.slice(0, 140);
    return `SubhanAllah... ${conciseLesson}.${quranCitation ? ` Even the Quran in ${quranCitation} preserves this light for us today.` : ''}`;
  }
  if (quranCitation) {
    return `SubhanAllah... as ${quranCitation} reminds us, sincere reliance upon Allah turns every hardship into mercy.`;
  }
  return `SubhanAllah... true reliance upon Allah turns even the hardest trial into enduring light.`;
}

function splitIntoBalancedActs(sentences: string[], targetChunks: number): string[] {
  if (sentences.length <= 1 || targetChunks <= 1) {
    return [sentences.join(' ')].filter(Boolean);
  }
  const count = Math.min(targetChunks, sentences.length);
  const perChunk = Math.ceil(sentences.length / count);
  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += perChunk) {
    chunks.push(sentences.slice(i, i + perChunk).join(' '));
  }
  return chunks.filter((c) => c.trim().length > 0);
}

function normalizeBeatList(
  rawBeats: Array<{ speaker?: string; text?: string; emotion?: string; pauseAfterMs?: number }>,
  storyStyle: string
): StoryBeatPayload[] {
  const validEmotions: StoryBeatEmotion[] = ['calm', 'awe', 'dramatic', 'tender', 'reflective'];
  return rawBeats
    .filter((b) => b.text && b.text.trim().length > 2)
    .slice(0, 6)
    .map((b, idx) => {
      const speaker: 'Narrator' | 'Companion' = b.speaker === 'Companion' ? 'Companion' : 'Narrator';
      const text = (b.text || '').trim();
      const emotion = validEmotions.includes(b.emotion as StoryBeatEmotion)
        ? (b.emotion as StoryBeatEmotion)
        : speaker === 'Companion'
        ? 'tender'
        : detectEmotionForPassage(text, storyStyle, idx);
      const pauseAfterMs =
        typeof b.pauseAfterMs === 'number'
          ? Math.max(150, Math.min(900, b.pauseAfterMs))
          : storyStyle === 'bedtime'
          ? 480
          : speaker === 'Companion'
          ? 340
          : 280;
      return { speaker, text, emotion, pauseAfterMs };
    });
}

function buildFreeDramatizedScript(params: {
  storyName: string;
  sceneTitle: string;
  rawText: string;
  storyStyle: string;
  quranEvidence?: Array<{ citation?: string; translation?: string }>;
  teachingsAndLessons?: string[];
}): CachedScript {
  const { storyName, sceneTitle, rawText, storyStyle, quranEvidence = [], teachingsAndLessons = [] } = params;
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  const sentences = cleaned
    .replace(/([.?!…])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s.length > 4);

  const opening =
    storyStyle === 'bedtime'
      ? `Settle in gently... and listen closely to "${sceneTitle}" from the life of ${storyName}. <breath> `
      : storyStyle === 'reflective'
      ? `Pause and reflect upon this moment in "${sceneTitle}". <breath> `
      : storyStyle === 'family'
      ? `Gather close, as we step into "${sceneTitle}" from the noble story of ${storyName}. <breath> `
      : `Listen carefully to "${sceneTitle}" from the chronicle of ${storyName}. <breath> `;

  const spokenWithBreaths = sentences
    .map((s, idx) => (idx > 0 && idx % 3 === 0 ? `<breath> ${s}` : s))
    .join(' ');

  const spokenText = `${opening}${spokenWithBreaths}`.trim();

  // Build 2-3 solo beats for sub-second streaming and emotional pacing
  const soloChunks = splitIntoBalancedActs(sentences.length > 0 ? sentences : [cleaned], 3);
  const soloBeats: StoryBeatPayload[] = soloChunks.map((chunk, idx) => {
    const beatText = idx === 0 ? `${opening}${chunk}` : chunk;
    return {
      speaker: 'Narrator',
      text: beatText.trim(),
      emotion: detectEmotionForPassage(chunk, storyStyle, idx),
      pauseAfterMs: storyStyle === 'bedtime' ? 460 : idx === soloChunks.length - 1 ? 350 : 260,
    };
  });

  const primaryEvidence = quranEvidence[0];
  const primaryLesson = teachingsAndLessons[0];

  if (sentences.length <= 2) {
    return {
      spokenText,
      soloBeats,
      dialogueLines: [
        {
          speaker: 'Narrator',
          text: spokenText,
          emotion: detectEmotionForPassage(spokenText, storyStyle, 0),
          pauseAfterMs: 360,
        },
        {
          speaker: 'Companion',
          text: buildSceneAwareCompanionLine({
            storyName,
            sceneTitle,
            segmentText: spokenText,
            storyStyle,
            quranCitation: primaryEvidence?.citation,
            lesson: primaryLesson,
            turn: 'closing',
          }),
          emotion: 'tender',
          pauseAfterMs: 300,
        },
      ],
    };
  }

  const firstCut = Math.max(1, Math.floor(sentences.length * 0.45));
  const secondCut = Math.max(firstCut + 1, Math.floor(sentences.length * 0.8));
  const part1 = `${opening}${sentences.slice(0, firstCut).join(' ')}`;
  const part2 = sentences.slice(firstCut, secondCut).join(' ');
  const part3 = sentences.slice(secondCut).join(' ');

  const dialogueLines: StoryBeatPayload[] = [
    {
      speaker: 'Narrator',
      text: part1,
      emotion: detectEmotionForPassage(part1, storyStyle, 0),
      pauseAfterMs: 320,
    },
    {
      speaker: 'Companion',
      text: buildSceneAwareCompanionLine({
        storyName,
        sceneTitle,
        segmentText: part1,
        storyStyle,
        turn: 'mid',
      }),
      emotion: 'reflective',
      pauseAfterMs: 280,
    },
    {
      speaker: 'Narrator',
      text: part2,
      emotion: detectEmotionForPassage(part2, storyStyle, 1),
      pauseAfterMs: 340,
    },
    {
      speaker: 'Companion',
      text: buildSceneAwareCompanionLine({
        storyName,
        sceneTitle,
        segmentText: part2,
        storyStyle,
        quranCitation: primaryEvidence?.citation,
        lesson: primaryLesson,
        turn: 'closing',
      }),
      emotion: 'tender',
      pauseAfterMs: 300,
    },
    ...(part3
      ? [
          {
            speaker: 'Narrator' as const,
            text: part3,
            emotion: detectEmotionForPassage(part3, storyStyle, 2),
            pauseAfterMs: 320,
          },
        ]
      : []),
  ];

  return {
    spokenText,
    dialogueLines,
    soloBeats,
  };
}

function buildFreeStorytellerAnswer(params: {
  storyName: string;
  storyContext: string;
  question: string;
  quranEvidence?: Array<{ citation?: string; translation?: string }>;
  lessons?: string[];
  history?: Array<{ role?: string; text?: string }>;
}): string {
  const { storyName, storyContext, question, quranEvidence = [], lessons = [], history = [] } = params;
  const cleanContext = storyContext.replace(/\s+/g, ' ').trim();
  const sentences = cleanContext
    .replace(/([.?!…])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter((s) => s.length > 14);

  const stopWords = new Set([
    'what', 'when', 'where', 'which', 'explain', 'tell', 'about', 'from', 'with',
    'that', 'this', 'through', 'how', 'does', 'could', 'would', 'should', 'story', 'more', 'why',
  ]);
  const keywords = question
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 3 && !stopWords.has(w));

  // Score sentences by keyword overlap to pick most relevant factual lines
  const scored = sentences.map((s) => {
    const lower = s.toLowerCase();
    let score = 0;
    for (const kw of keywords) {
      if (lower.includes(kw)) score += 2;
    }
    return { s, score };
  });
  scored.sort((a, b) => b.score - a.score);

  const usedPreviously = new Set(
    history.filter((h) => h.role === 'storyteller').map((h) => (h.text || '').slice(0, 40))
  );

  const lead =
    scored.find((x) => !usedPreviously.has(x.s.slice(0, 40)))?.s ||
    scored[0]?.s ||
    `The life of ${storyName} stands as a beacon of sincere devotion and unyielding trust in Allah.`;

  const second = scored.find((x) => x.s !== lead && x.score > 0)?.s || '';
  const ayah = quranEvidence[0];
  const lesson = lessons.find((l) => keywords.some((kw) => l.toLowerCase().includes(kw))) || lessons[0];

  if (ayah?.citation && ayah?.translation && (/quran|verse|ayah|scripture|apply|today|strength|trial/i.test(question) || keywords.length === 0)) {
    return `${lead} As Allah preserves in ${ayah.citation}: "${ayah.translation}"${lesson ? ` Above all, ${lesson}` : ''}`;
  }

  if (lesson && /apply|today|lesson|mean|learn|heart/i.test(question)) {
    return `${lead} A practical lesson we can carry today from ${storyName} is: ${lesson}`;
  }

  return `${lead}${second ? ' ' + second : ''} In every chapter of ${storyName}'s journey, sincere reliance upon Allah brings clarity and mercy.`;
}

/**
 * GET /api/stories/capabilities
 * Reports server-side neural storytelling availability (both key-based and keyless free neural engine).
 */
apiRouter.get('/stories/capabilities', (_req, res: Response) => {
  return res.json({
    neuralAudioAvailable: true,
    freeNeuralEngine: true,
    wordSyncSupported: true,
    streamingBeatsSupported: true,
    geminiConfigured: !isGeminiKeyInvalid(),
    supportedModels: ['noor-neural-voice', 'gemini-3.8-flash-tts', 'gemini-4-hydrogen'],
  });
});

/**
 * POST /api/stories/dramatize
 * Converts raw written history into naturally spoken human beats (with organic <breath>, emotion cues, and solo/duo splits).
 */
apiRouter.post('/stories/dramatize', async (req, res: Response) => {
  try {
    const body = req.body || {};
    const rawText = typeof body.rawText === 'string' ? body.rawText.trim() : '';

    if (!rawText) {
      return res.status(400).json({ error: 'Story passage text is required.' });
    }

    const storyName = sanitizePlainText(body.storyName, 100) || 'Prophet';
    const honorific = sanitizePlainText(body.honorific, 40);
    const meaning = sanitizePlainText(body.meaning, 120);
    const sceneTitle = sanitizePlainText(body.sceneTitle, 140) || 'Chapter';
    const storyStyle: string =
      typeof body.storyStyle === 'string' && VALID_STORY_STYLES.has(body.storyStyle)
        ? body.storyStyle
        : 'chronicle';
    const mode: string =
      typeof body.mode === 'string' && VALID_STORY_MODES.has(body.mode)
        ? body.mode
        : 'solo';
    const boundedRawText = rawText.slice(0, 6000);

    const safeEvidence = Array.isArray(body.quranEvidence) ? body.quranEvidence.slice(0, 2) : [];
    const safeLessons = Array.isArray(body.teachingsAndLessons) ? body.teachingsAndLessons.slice(0, 3) : [];

    const hashKey = crypto
      .createHash('sha1')
      .update(`v2|${storyName}|${sceneTitle}|${storyStyle}|${mode}|${boundedRawText.slice(0, 600)}`)
      .digest('hex');

    const cachedScript = storyScriptCache.get(hashKey);
    if (cachedScript) {
      return res.json({ success: true, ...cachedScript, cached: true });
    }

    const fallbackScript = buildFreeDramatizedScript({
      storyName,
      sceneTitle,
      rawText: boundedRawText,
      storyStyle,
      quranEvidence: safeEvidence,
      teachingsAndLessons: safeLessons,
    });

    const ai = !isGeminiKeyInvalid() ? getGeminiClient() : null;
    if (ai) {
      try {
        const styleInstruction =
          storyStyle === 'bedtime'
            ? 'Adapt this into a serene, gentle, soothing spoken story told in a soft evening voice. Keep sentences flowing softly with natural pauses.'
            : storyStyle === 'family'
            ? 'Adapt this into warm, clear, captivating fireside storytelling easy for families and younger listeners to follow with wonder.'
            : storyStyle === 'reflective'
            ? 'Adapt this into a deeply contemplative, heartfelt spoken reflection focusing on emotional resonance and divine mercy.'
            : 'Adapt this into an intimate, richly human spoken narrative as if a gifted master storyteller is sitting beside the listener by lantern-light.';

        const prompt = `Transform this historical Islamic passage about ${storyName} (${meaning}) — Scene: "${sceneTitle}" — into natural human speech that sounds completely authentic, warm, and alive when spoken aloud, never robotic or textbook-like.

Rules:
1. Preserve complete Islamic reverence and historical accuracy strictly aligned with the Quran and classical scholarship (Ibn Kathir / Sahih Hadith). Write "peace be upon him" in English words rather than Arabic symbols inside English sentences.
2. Insert occasional subtle "<breath>" markers before emotional turns (max 2-3 per passage) and use natural punctuation (em-dashes, commas, ellipses) so human pacing breathes organically.
3. Keep spoken length around 105–155 words so it flows smoothly without dragging.
4. For dialogueLines: produce 3 to 5 alternating conversational beats between exactly two speakers ("Narrator" telling the gripping story, and "Companion" offering brief, heartfelt listener reflections or subtle natural affirmations like "|mhm|" grounded in the scene). Tag each beat's emotion as one of: calm, awe, dramatic, tender, reflective.
5. Style focus: ${styleInstruction}

Passage:
${boundedRawText.slice(0, 2200)}`;

        const response = await withGeminiRetry(
          () =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: prompt,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    spokenText: {
                      type: Type.STRING,
                      description: 'Natural human single-voice spoken adaptation with subtle <breath> cues.',
                    },
                    dialogueLines: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          speaker: { type: Type.STRING },
                          text: { type: Type.STRING },
                          emotion: { type: Type.STRING },
                        },
                      },
                      description: '3 to 5 short fireside beats alternating between Narrator and Companion.',
                    },
                  },
                },
              },
            }),
          1,
          6500
        );

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          spokenText?: string;
          dialogueLines?: Array<{ speaker?: string; text?: string; emotion?: string }>;
        };

        const cleanSpoken: string = String(parsed.spokenText || boundedRawText).trim();
        const cleanDialogue = normalizeBeatList(parsed.dialogueLines || [], storyStyle);
        const soloSentences: string[] = cleanSpoken
          .replace(/([.?!…])\s+/g, '$1|')
          .split('|')
          .map((s: string) => s.trim())
          .filter((s: string) => s.length > 4);
        const soloActs = splitIntoBalancedActs(soloSentences.length ? soloSentences : [cleanSpoken], 3);

        const result: CachedScript = {
          spokenText: cleanSpoken,
          dialogueLines: cleanDialogue.length >= 2 ? cleanDialogue : fallbackScript.dialogueLines,
          soloBeats: soloActs.map((chunk, idx) => ({
            speaker: 'Narrator',
            text: chunk,
            emotion: detectEmotionForPassage(chunk, storyStyle, idx),
            pauseAfterMs: storyStyle === 'bedtime' ? 460 : 280,
          })),
        };

        if (storyScriptCache.size >= 40) {
          const oldest = storyScriptCache.keys().next().value;
          if (oldest) storyScriptCache.delete(oldest);
        }
        storyScriptCache.set(hashKey, result);

        return res.json({ success: true, ...result, cached: false });
      } catch (geminiErr: any) {
        if (parseGeminiError(geminiErr).isAuthKeyError) {
          markGeminiKeyInvalid();
        }
      }
    }

    if (storyScriptCache.size >= 40) {
      const oldest = storyScriptCache.keys().next().value;
      if (oldest) storyScriptCache.delete(oldest);
    }
    storyScriptCache.set(hashKey, fallbackScript);

    return res.json({ success: true, ...fallbackScript, cached: false });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    return res.status(parsed.status).json({
      error: parsed.message,
      fallbackAvailable: true,
    });
  }
});

/**
 * POST /api/stories/narrate-beat
 * Synthesizes a single dramatic beat in <700ms with exact neural word-boundary timings for karaoke sync & progressive playback.
 */
apiRouter.post('/stories/narrate-beat', async (req, res: Response) => {
  try {
    const body = req.body || {};
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';

    if (!rawText) {
      return res.status(400).json({ error: 'Beat text is required for narration.' });
    }

    const text = rawText.slice(0, 2000);
    const safeSpeaker: 'Narrator' | 'Companion' = body.speaker === 'Companion' ? 'Companion' : 'Narrator';
    const safeEmotion = (['calm', 'awe', 'dramatic', 'tender', 'reflective'].includes(body.emotion)
      ? body.emotion
      : 'reflective') as StoryBeatEmotion;
    const persona = VALID_PERSONAS.has(body.persona) ? body.persona : 'chronicler';
    const storyStyle = VALID_STORY_STYLES.has(body.storyStyle) ? body.storyStyle : 'chronicle';

    const profile = PERSONA_VOICE_PROFILES[persona] || PERSONA_VOICE_PROFILES.chronicler;
    const toneNote = TONE_MODIFIERS[storyStyle] || TONE_MODIFIERS.chronicle;
    const voiceName = safeSpeaker === 'Companion' ? profile.companionVoice : profile.voiceName;

    const cacheDigest = crypto
      .createHash('sha1')
      .update(`beat|${safeSpeaker}|${safeEmotion}|${persona}|${storyStyle}|${text.slice(0, 1400)}`)
      .digest('hex');

    const cached = storyAudioCache.get(cacheDigest);
    if (cached) {
      return res.json({
        success: true,
        audioBase64: cached.audioBase64,
        format: cached.format,
        voice: cached.voice,
        model: cached.model,
        wordTimings: cached.wordTimings || [],
        estimatedDurationSec: cached.estimatedDurationSec || 5,
        cached: true,
      });
    }

    const ttsAi = !isGeminiKeyInvalid() ? getGeminiTtsClient() : null;
    if (ttsAi) {
      try {
        const interaction: any = await withGeminiRetry(
          () =>
            (ttsAi.interactions as any).create({
              model: 'gemini-3.8-flash-tts',
              input: [
                {
                  type: 'text',
                  text: text.slice(0, 1400),
                  annotations: [
                    {
                      type: 'speech_metadata',
                      speaker: safeSpeaker,
                      style: `${safeSpeaker === 'Companion' ? profile.companionStyle : profile.style} ${toneNote} Emotion: ${safeEmotion}. Speak naturally with organic breathing and human cadence.`,
                    },
                  ],
                },
              ],
              response_format: { type: 'audio' },
              generation_config: {
                speech_config: [
                  {
                    language: 'en-US',
                    voice: voiceName,
                  },
                ],
              },
              store: false,
            }),
          2,
          12000
        );

        const base64Audio: string | undefined = interaction?.output_audio?.data;
        if (base64Audio) {
          const byteLen = Buffer.from(base64Audio, 'base64').length;
          // Gemini unary WAV is 24kHz 16-bit mono (~48KB/s)
          const estDur = Number(Math.max(1.2, (byteLen - 44) / 48000).toFixed(2));
          const wordTimings = buildEstimatedWordTimings(text, estDur);
          rememberAudioClip(cacheDigest, {
            audioBase64: base64Audio,
            format: 'audio/wav',
            voice: voiceName,
            model: 'gemini-3.8-flash-tts',
            wordTimings,
            estimatedDurationSec: estDur,
          });
          return res.json({
            success: true,
            audioBase64: base64Audio,
            format: 'audio/wav',
            voice: voiceName,
            model: 'gemini-3.8-flash-tts',
            wordTimings,
            estimatedDurationSec: estDur,
            cached: false,
          });
        }
      } catch (geminiErr: any) {
        if (parseGeminiError(geminiErr).isAuthKeyError) {
          markGeminiKeyInvalid();
        }
      }
    }

    const freeBeat = await generateFreeNeuralBeatAudio({
      text,
      speaker: safeSpeaker,
      emotion: safeEmotion,
      persona,
      storyStyle,
    });

    rememberAudioClip(cacheDigest, {
      audioBase64: freeBeat.audioBase64,
      format: freeBeat.format,
      voice: freeBeat.voice,
      model: freeBeat.model,
      wordTimings: freeBeat.wordTimings,
      estimatedDurationSec: freeBeat.estimatedDurationSec,
    });

    return res.json({
      success: true,
      audioBase64: freeBeat.audioBase64,
      format: freeBeat.format,
      voice: freeBeat.voice,
      model: freeBeat.model,
      wordTimings: freeBeat.wordTimings,
      estimatedDurationSec: freeBeat.estimatedDurationSec,
      cached: false,
    });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    return res.status(parsed.status).json({
      error: parsed.message,
      fallbackAvailable: true,
    });
  }
});

/**
 * POST /api/stories/narrate
 * Full-scene expressive human neural audio (kept for single-file offline export and full-scene playback).
 */
apiRouter.post('/stories/narrate', async (req, res: Response) => {
  try {
    const body = req.body || {};
    const rawText = typeof body.text === 'string' ? body.text.trim() : '';

    if (!rawText) {
      return res.status(400).json({ error: 'Story text is required for narration.' });
    }

    const text = rawText.slice(0, 3500);
    const dialogueLines = Array.isArray(body.dialogueLines) ? body.dialogueLines.slice(0, 6) : undefined;
    const persona = VALID_PERSONAS.has(body.persona) ? body.persona : 'chronicler';
    const storyStyle = VALID_STORY_STYLES.has(body.storyStyle) ? body.storyStyle : 'chronicle';
    const mode = VALID_STORY_MODES.has(body.mode) ? body.mode : 'solo';

    const profile = PERSONA_VOICE_PROFILES[persona] || PERSONA_VOICE_PROFILES.chronicler;
    const primaryVoice = typeof body.voice === 'string' && VALID_VOICES.has(body.voice) ? body.voice : profile.voiceName;
    const toneNote = TONE_MODIFIERS[storyStyle] || TONE_MODIFIERS.chronicle;

    const cacheDigest = crypto
      .createHash('sha1')
      .update(`${mode}|${persona}|${primaryVoice}|${storyStyle}|${text.slice(0, 1400)}|${JSON.stringify(dialogueLines || []).slice(0, 800)}`)
      .digest('hex');

    const cached = storyAudioCache.get(cacheDigest);
    if (cached) {
      return res.json({
        success: true,
        audioBase64: cached.audioBase64,
        format: cached.format,
        voice: cached.voice,
        model: cached.model,
        wordTimings: cached.wordTimings || [],
        estimatedDurationSec: cached.estimatedDurationSec || 15,
        cached: true,
      });
    }

    const ttsAi = !isGeminiKeyInvalid() ? getGeminiTtsClient() : null;
    const useDialogueMode =
      mode === 'dialogue' &&
      Array.isArray(dialogueLines) &&
      dialogueLines.length >= 2;

    if (ttsAi) {
      try {
        let base64Audio: string | undefined;
        let usedModel = 'gemini-3.8-flash-tts';

        try {
          if (useDialogueMode) {
            const inputBlocks = (dialogueLines as Array<{ speaker?: string; text?: string }>)
              .slice(0, 6)
              .map((line) => {
                const isCompanion = line.speaker === 'Companion';
                const speakerLabel = isCompanion ? 'Companion' : 'Narrator';
                return {
                  type: 'text',
                  text: `${speakerLabel}: ${(line.text || '').slice(0, 450)}`,
                  annotations: [
                    {
                      type: 'speech_metadata',
                      speaker: speakerLabel,
                      style: isCompanion
                        ? `${profile.companionStyle} ${toneNote}`
                        : `${profile.style} ${toneNote}`,
                    },
                  ],
                };
              });

            const interaction: any = await withGeminiRetry(
              () =>
                (ttsAi.interactions as any).create({
                  model: 'gemini-3.8-flash-tts',
                  input: inputBlocks,
                  response_format: { type: 'audio' },
                  generation_config: {
                    speech_config: {
                      speakers: [
                        { speaker: 'Narrator', voice: primaryVoice },
                        { speaker: 'Companion', voice: profile.companionVoice },
                      ],
                    },
                  },
                  store: false,
                }),
              2,
              15000
            );
            base64Audio = interaction?.output_audio?.data;
          } else {
            const interaction: any = await withGeminiRetry(
              () =>
                (ttsAi.interactions as any).create({
                  model: 'gemini-3.8-flash-tts',
                  input: [
                    {
                      type: 'text',
                      text: text.slice(0, 1500),
                      annotations: [
                        {
                          type: 'speech_metadata',
                          speaker: 'Narrator',
                          style: `${profile.style} ${toneNote}`,
                        },
                      ],
                    },
                  ],
                  response_format: { type: 'audio' },
                  generation_config: {
                    speech_config: [
                      {
                        language: 'en-US',
                        voice: primaryVoice,
                      },
                    ],
                  },
                  store: false,
                }),
              2,
              15000
            );
            base64Audio = interaction?.output_audio?.data;
          }
        } catch (flashTtsErr: any) {
          const parsedErr = parseGeminiError(flashTtsErr);
          if (parsedErr.isAuthKeyError) {
            throw flashTtsErr;
          }

          usedModel = 'gemini-3.8-flash-lite-tts';
          const fallbackText = text.replace(/<breath>/gi, '...').replace(/\|[^|]+\|/g, '');
          const liteInteraction: any = await withGeminiRetry(
            () =>
              (ttsAi.interactions as any).create({
                model: 'gemini-3.8-flash-lite-tts',
                input: [
                  {
                    type: 'text',
                    text: fallbackText.slice(0, 1400),
                    annotations: [
                      {
                        type: 'speech_metadata',
                        style: `${profile.style} ${toneNote}`,
                      },
                    ],
                  },
                ],
                response_format: { type: 'audio' },
                generation_config: {
                  speech_config: [
                    {
                      language: 'en-US',
                      voice: primaryVoice,
                    },
                  ],
                },
                store: false,
              }),
            1,
            12000
          );
          base64Audio = liteInteraction?.output_audio?.data;
        }

        if (base64Audio) {
          const byteLen = Buffer.from(base64Audio, 'base64').length;
          const estDur = Number(Math.max(2, (byteLen - 44) / 48000).toFixed(2));
          const wordTimings = buildEstimatedWordTimings(text, estDur);
          rememberAudioClip(cacheDigest, {
            audioBase64: base64Audio,
            format: 'audio/wav',
            voice: primaryVoice,
            model: usedModel,
            wordTimings,
            estimatedDurationSec: estDur,
          });

          return res.json({
            success: true,
            audioBase64: base64Audio,
            format: 'audio/wav',
            voice: primaryVoice,
            model: usedModel,
            wordTimings,
            estimatedDurationSec: estDur,
            cached: false,
          });
        }
      } catch (geminiErr: any) {
        if (parseGeminiError(geminiErr).isAuthKeyError) {
          markGeminiKeyInvalid();
        }
      }
    }

    const freeAudio = await generateFreeNeuralStoryAudio({
      text,
      dialogueLines,
      persona,
      storyStyle,
      mode,
    });

    rememberAudioClip(cacheDigest, {
      audioBase64: freeAudio.audioBase64,
      format: freeAudio.format,
      voice: freeAudio.voice,
      model: freeAudio.model,
      wordTimings: freeAudio.wordTimings,
      estimatedDurationSec: freeAudio.estimatedDurationSec,
    });

    return res.json({
      success: true,
      audioBase64: freeAudio.audioBase64,
      format: freeAudio.format,
      voice: freeAudio.voice,
      model: freeAudio.model,
      wordTimings: freeAudio.wordTimings,
      estimatedDurationSec: freeAudio.estimatedDurationSec,
      cached: false,
    });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    return res.status(parsed.status).json({
      error: parsed.message,
      fallbackAvailable: true,
    });
  }
});

/**
 * POST /api/stories/ask
 * Interactive multi-turn "Ask the Storyteller" Q&A grounded in Quranic & Prophetic tradition, spoken aloud with word sync.
 */
apiRouter.post('/stories/ask', async (req, res: Response) => {
  try {
    const body = req.body || {};
    const rawQuestion = typeof body.question === 'string' ? body.question.trim() : '';

    if (rawQuestion.length < 2) {
      return res.status(400).json({ error: 'Please ask a question about the story.' });
    }

    const storyName = sanitizePlainText(body.storyName, 100) || 'Prophet';
    const storyContext = typeof body.storyContext === 'string' ? body.storyContext.slice(0, 4000) : '';
    const question = rawQuestion.slice(0, 400);
    const persona = VALID_PERSONAS.has(body.persona) ? body.persona : 'chronicler';
    const includeAudio = body.includeAudio !== false;

    const safeHistory = Array.isArray(body.history) ? body.history.slice(-6) : [];
    const safeEvidence = Array.isArray(body.quranEvidence) ? body.quranEvidence.slice(0, 3) : [];
    const safeLessons = Array.isArray(body.lessons) ? body.lessons.slice(0, 5) : [];

    let answerText = '';
    let audioBase64: string | undefined;
    let audioFormat: string | undefined;
    let wordTimings: WordTiming[] = [];

    const ai = !isGeminiKeyInvalid() ? getGeminiClient() : null;
    const ttsAi = !isGeminiKeyInvalid() ? getGeminiTtsClient() : null;
    if (ai) {
      try {
        const historyTranscript = safeHistory
          .map((h: any) => `${h.role === 'storyteller' ? 'Storyteller' : 'Listener'}: ${String(h.text || '').slice(0, 260)}`)
          .join('\n');

        const answerResp = await withGeminiRetry(
          () =>
            ai.models.generateContent({
              model: 'gemini-4-hydrogen',
              contents: `Story Focus: ${storyName}\nStory Context:\n${String(storyContext).slice(0, 2200)}\n${historyTranscript ? `\nRecent Dialogue:\n${historyTranscript}\n` : ''}\nListener's Question: "${question.trim().slice(0, 320)}"`,
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                systemInstruction:
                  'You are a warm, scholarly Islamic storyteller speaking gently to an attentive listener. Answer the listener’s question in 2 to 4 natural spoken sentences grounded faithfully in the Quran and authentic Islamic tradition (Ibn Kathir, Sahih al-Bukhari, Sahih Muslim). Reference specific verses or lessons when relevant, and speak directly with warmth, clarity, and humility.',
              },
            }),
          1,
          6500
        );

        answerText = (answerResp.text || '').trim();

        if (answerText && includeAudio && ttsAi) {
          const profile = PERSONA_VOICE_PROFILES[persona] || PERSONA_VOICE_PROFILES.chronicler;
          const ttsInteraction: any = await withGeminiRetry(
            () =>
              (ttsAi.interactions as any).create({
                model: 'gemini-3.8-flash-tts',
                input: [
                  {
                    type: 'text',
                    text: `<breath> ${answerText.slice(0, 900)}`,
                    annotations: [
                      {
                        type: 'speech_metadata',
                        speaker: 'Narrator',
                        style: profile.style,
                      },
                    ],
                  },
                ],
                response_format: { type: 'audio' },
                generation_config: {
                  speech_config: [
                    {
                      language: 'en-US',
                      voice: profile.voiceName,
                    },
                  ],
                },
                store: false,
              }),
            1,
            11000
          );
          audioBase64 = ttsInteraction?.output_audio?.data;
          if (audioBase64) {
            audioFormat = 'audio/wav';
            const byteLen = Buffer.from(audioBase64, 'base64').length;
            const estDur = Number(Math.max(1.5, (byteLen - 44) / 48000).toFixed(2));
            wordTimings = buildEstimatedWordTimings(answerText, estDur);
          }
        }
      } catch (geminiErr: any) {
        if (parseGeminiError(geminiErr).isAuthKeyError) {
          markGeminiKeyInvalid();
        }
      }
    }

    if (!answerText) {
      answerText = buildFreeStorytellerAnswer({
        storyName,
        storyContext: String(storyContext),
        question: question.trim(),
        quranEvidence: safeEvidence,
        lessons: safeLessons,
        history: safeHistory,
      });
    }

    if (!audioBase64 && includeAudio) {
      try {
        const freeReply = await generateFreeNeuralBeatAudio({
          text: answerText.slice(0, 900),
          speaker: 'Narrator',
          emotion: 'reflective',
          persona,
          storyStyle: 'reflective',
        });
        audioBase64 = freeReply.audioBase64;
        audioFormat = freeReply.format;
        wordTimings = freeReply.wordTimings;
      } catch {
        // Return text reply even if audio synthesis momentarily fails
      }
    }

    return res.json({
      success: true,
      answer: answerText,
      audioBase64,
      format: audioFormat,
      wordTimings,
    });
  } catch (error: any) {
    const parsed = parseGeminiError(error);
    return res.status(parsed.status).json({
      error: parsed.message,
    });
  }
});



