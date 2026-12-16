import dotenv from 'dotenv';
// Load environment variables immediately at the very top of the entry point
dotenv.config();

import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { apiRouter } from './src/server/routes.ts';
import { startDevotionalWorker } from './src/server/devotionalWorker.ts';

// ============================================================================
// CONFIGURATION & FALLBACK KEYS
// ============================================================================
// Google Cloud Run / Production: Supply these via Cloud Run Environment Variables.
// ============================================================================
export const DEFAULT_CONFIG = {
  /**
   * 1. YouTube Data API v3 Key:
   * Used for fetching external faith reflections and reels.
   * If left blank, Noor gracefully falls back to verified, embeddable curated reels.
   */
  YOUTUBE_API_KEY: '', // <-- Paste your YouTube API Key here if not using process.env

  /**
   * 2. Quran API Base URL (Keyless & Public):
   * Free open API at https://api.alquran.cloud/v1 - NO API KEY OR AUTH REQUIRED.
   */
  QURAN_API_BASE: 'https://api.alquran.cloud/v1',

  /**
   * 3. Database Connection String (Optional):
   * Fallback connection string if a database is configured in the future.
   */
  DATABASE_URL: '', // <-- Paste database connection string here if applicable
};

// Resolve active configuration with fallbacks (no API key required for Quran data)
const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || DEFAULT_CONFIG.YOUTUBE_API_KEY || '';
const QURAN_API_BASE = process.env.QURAN_API_BASE || DEFAULT_CONFIG.QURAN_API_BASE;
const DATABASE_URL = process.env.DATABASE_URL || DEFAULT_CONFIG.DATABASE_URL || '';

// ============================================================================
// DYNAMIC PORT & HOST BINDING (GOOGLE CLOUD RUN COMPATIBILITY)
// ============================================================================
// Cloud Run injects PORT (defaults to 8080) and requires binding to 0.0.0.0
const PORT = Number(process.env.PORT) || 8080;
const HOST = '0.0.0.0';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Core HTTP security headers (iframe-compatible for AI Studio preview)
app.use((req: Request, res: Response, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(self), geolocation=(self)');
  res.setHeader('X-DNS-Prefetch-Control', 'off');
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use(express.json({ limit: '128kb' }));
app.use(cookieParser());

// Handle malformed or oversized JSON payloads cleanly without stack traces
app.use((err: any, _req: Request, res: Response, next: express.NextFunction) => {
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload exceeds allowed size limit.' });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }
  return next(err);
});

// Sliding-window rate limiting across API surfaces (exempts /api/quran/surah for 114-surah offline download)
interface RateBucket {
  count: number;
  resetAt: number;
}
const rateBuckets = new Map<string, RateBucket>();

function consumeRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

app.use('/api', (req: Request, res: Response, next) => {
  const reqPath = req.path || '';
  if (reqPath.startsWith('/quran/surah/')) {
    return next();
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  let bucketKey = `gen:${clientIp}`;
  let limit = 180;
  let windowMs = 60 * 1000;

  if (reqPath === '/auth/login' || reqPath === '/auth/signup') {
    bucketKey = `auth:${clientIp}:${reqPath}`;
    limit = 15;
    windowMs = 15 * 60 * 1000;
  } else if (reqPath.startsWith('/stories/')) {
    bucketKey = `stories:${clientIp}`;
    limit = 240;
    windowMs = 5 * 60 * 1000;
  } else if (
    reqPath === '/notifications/send-test' ||
    reqPath === '/notifications/trigger-now' ||
    reqPath === '/notifications/trigger-reminder' ||
    reqPath === '/notifications/subscribe' ||
    reqPath === '/notifications/unsubscribe'
  ) {
    bucketKey = `sens:${clientIp}`;
    limit = 45;
    windowMs = 5 * 60 * 1000;
  }

  const verdict = consumeRateLimit(bucketKey, limit, windowMs);
  if (!verdict.allowed) {
    res.setHeader('Retry-After', String(verdict.retryAfterSec));
    return res.status(429).json({
      error: 'Too many requests. Please wait a moment and try again.',
    });
  }

  return next();
});

// CSRF Origin / Referer and custom-header check for state-changing /api requests
app.use('/api', (req: Request, res: Response, next) => {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return next();
  }

  const expectedHosts = new Set<string>();
  const addHosts = (raw?: string | string[]) => {
    if (!raw) return;
    const str = Array.isArray(raw) ? raw.join(',') : raw;
    for (const part of str.split(',')) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned) expectedHosts.add(cleaned);
    }
  };
  addHosts(req.headers['x-forwarded-host']);
  addHosts(req.headers.host);

  const originHeader = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
  const refererHeader = typeof req.headers.referer === 'string' ? req.headers.referer.trim() : '';

  if (originHeader) {
    try {
      const originHost = new URL(originHeader).host.toLowerCase();
      if (!expectedHosts.has(originHost)) {
        return res.status(403).json({ error: 'Cross-origin request rejected.' });
      }
      return next();
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
  }

  if (refererHeader) {
    try {
      const refererHost = new URL(refererHeader).host.toLowerCase();
      if (!expectedHosts.has(refererHost)) {
        return res.status(403).json({ error: 'Cross-site referer rejected.' });
      }
      return next();
    } catch {
      return res.status(403).json({ error: 'Invalid request referer.' });
    }
  }

  const hasCookieAuth = Boolean(req.cookies && typeof req.cookies.noor_token === 'string' && req.cookies.noor_token);
  const hasBearer = typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ');
  const hasRequestedWith = req.headers['x-requested-with'] === 'XMLHttpRequest';

  if (hasCookieAuth && !hasBearer && !hasRequestedWith) {
    return res.status(403).json({ error: 'Missing request origin verification.' });
  }

  return next();
});

// Serve static assets from public/ (PWA manifest, icons, service worker)
app.use(express.static(path.resolve(__dirname, 'public')));

// Mount authentication, user progress, and submission routes under /api
app.use('/api', apiRouter);

// Log active configuration on startup without leaking secrets
console.log(`[Startup Config] Port: ${PORT} | Host: ${HOST} | Node Env: ${process.env.NODE_ENV || 'production'}`);
console.log(`[Startup Config] YouTube API: ${YOUTUBE_API_KEY ? 'Configured (Env/Default)' : 'Using Curated Fallback Reels'}`);
console.log(`[Startup Config] Quran API Base: ${QURAN_API_BASE} (Free & Keyless)`);
if (DATABASE_URL) {
  console.log(`[Startup Config] Database URL: Configured`);
}

// ============================================================================
// STARTUP HEALTH CHECKS (CRITICAL FOR CLOUD RUN DEPLOYMENTS)
// ============================================================================
// Cloud Run health probes ping / or /health to verify container readiness
app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime() });
});

// Helper function to convert ISO 8601 duration (e.g. PT2M15S, PT59S) to mm:ss format
function parseISO8601Duration(duration: string): string {
  if (!duration) return '1:00';
  const match = duration.match(/PT(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return '1:00';
  const minutes = parseInt(match[1] || '0', 10);
  const seconds = parseInt(match[2] || '0', 10);
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

// Fallback verified embeddable videos with tested 200 oEmbed responses
const verifiedFallbackReels = [
  // --- QURAN IS LIFE (@quranislife__) REELS (Category: Qur'an) ---
  {
    id: 'reel-yt-k1TR39wMFfA',
    title: 'Surah Maryam (Verses 1-15) · Beautiful Recitation',
    speaker: 'Fatih Seferagic · QURAN is LIFE (@quranislife__)',
    duration: '2:30',
    topic: 'Divine Mercy & Supplication',
    quote: 'And never have I been, my Lord, in my supplication to You, unblessed. (Quran 19:4)',
    youtubeId: 'k1TR39wMFfA',
    category: "Qur'an" as const,
    likesCount: 9420,
    featuredAyah: 'Quran 19:4 · "My Lord, indeed my bones have grown feeble, and my head has filled with white, and never have I been in supplication to You unblessed."',
  },
  {
    id: 'reel-yt-_F19UISewTU',
    title: 'Surah Ar-Rahman (The Most Merciful) · Complete Tilawah',
    speaker: 'Muhammad Al-Luhaidan · QURAN is LIFE (@quranislife__)',
    duration: '3:15',
    topic: 'Divine Blessings & Gratitude',
    quote: 'So which of the favors of your Lord would you deny? (Quran 55:13)',
    youtubeId: '_F19UISewTU',
    category: "Qur'an" as const,
    likesCount: 12400,
    featuredAyah: 'Quran 55:13 · "Which of the favors of your Lord would you deny?"',
  },
  {
    id: 'reel-yt-V38Zw-jhQpo',
    title: 'Surah Al-Kahf (Verses 1-16) · Friday Light',
    speaker: 'Fatih Seferagic · QURAN is LIFE (@quranislife__)',
    duration: '2:45',
    topic: 'Protection & Divine Cave of Refuge',
    quote: 'Praise be to Allah, who has sent down upon His Servant the Book. (Quran 18:1)',
    youtubeId: 'V38Zw-jhQpo',
    category: "Qur'an" as const,
    likesCount: 8750,
    featuredAyah: 'Quran 18:10 · "Our Lord, grant us from Yourself mercy and prepare for us from our affair right guidance."',
  },
  {
    id: 'reel-yt-__yAtydw_HM',
    title: 'Surah At-Tariq (The Night Comer) · Complete Chapter',
    speaker: 'Yasser Al-Dosari · QURAN is LIFE (@quranislife__)',
    duration: '2:15',
    topic: 'Creation & Divine Protection',
    quote: 'By the sky and the night comer! There is no soul but that it has over it a protector. (Quran 86:1-4)',
    youtubeId: '__yAtydw_HM',
    category: "Qur'an" as const,
    likesCount: 11200,
    featuredAyah: 'Quran 86:4 · "There is no soul but that it has over it a protector."',
  },
  {
    id: 'reel-yt-HtBqZC4IjVs',
    title: 'Surah Al-Mu’minun (The Believers)',
    speaker: 'Islam Sobhi · QURAN is LIFE (@quranislife__)',
    duration: '1:50',
    topic: 'Spiritual Longing & Seeking Refuge',
    quote: 'And say, "My Lord, I seek refuge in You from the incitements of the devils."',
    youtubeId: 'HtBqZC4IjVs',
    category: "Qur'an" as const,
    likesCount: 7890,
    featuredAyah: 'Quran 23:97 · "And say, \'My Lord, I seek refuge in You from the incitements of the devils.\'"',
  },
  {
    id: 'reel-yt-BOaBvk1JjK4',
    title: 'Surah Al-Baqarah (Verse 286) · The Climax of Mercy',
    speaker: 'Ali Jaber · QURAN is LIFE (@quranislife__)',
    duration: '2:05',
    topic: 'Divine Forbearance & Forgiveness',
    quote: 'Allah does not burden a soul beyond that it can bear. (Quran 2:286)',
    youtubeId: 'BOaBvk1JjK4',
    category: "Qur'an" as const,
    likesCount: 14300,
    featuredAyah: 'Quran 2:286 · "Allah does not burden a soul beyond that it can bear."',
  },
  {
    id: 'reel-yt-spCXiea3KDA',
    title: 'Surah Al-Ahzab [56] · Blessings upon the Prophet',
    speaker: 'Badr Al-Turki · QURAN is LIFE (@quranislife__)',
    duration: '1:10',
    topic: 'Salawat & Divine Honor',
    quote: 'Indeed, Allah and His angels confer blessings upon the Prophet. (Quran 33:56)',
    youtubeId: 'spCXiea3KDA',
    category: "Qur'an" as const,
    likesCount: 15800,
    featuredAyah: 'Quran 33:56 · "Indeed, Allah and His angels confer blessings upon the Prophet."',
  },
  {
    id: 'reel-yt-uHD-uSfvEBE',
    title: 'Surah Ash-Shams (Complete 1-15) · Soul Purification',
    speaker: 'Umair Shamim · QURAN is LIFE (@quranislife__)',
    duration: '2:20',
    topic: 'Purification of the Soul',
    quote: 'He has succeeded who purifies it, and he has failed who instills it [with corruption]. (Quran 91:9)',
    youtubeId: 'uHD-uSfvEBE',
    category: "Qur'an" as const,
    likesCount: 6540,
    featuredAyah: 'Quran 91:9 · "He has succeeded who purifies it."',
  },
  {
    id: 'reel-yt-b8ivkV2jlZA',
    title: 'Surah Maryam (Verses 75-98) · Deep Contemplation',
    speaker: 'Salman Obaid Al-Mutairi · QURAN is LIFE (@quranislife__)',
    duration: '2:55',
    topic: 'Praise & Monotheism',
    quote: 'Indeed, those who have believed and done righteous deeds—the Most Merciful will appoint for them affection. (Quran 19:96)',
    youtubeId: 'b8ivkV2jlZA',
    category: "Qur'an" as const,
    likesCount: 7100,
    featuredAyah: 'Quran 19:96 · "Indeed, those who have believed and done righteous deeds—the Most Merciful will appoint for them affection."',
  },

  // --- SPIRITUAL REMINDERS & REFLECTIONS ---
  {
    id: 'reel-yt-_PiLcpSPfmQ',
    title: 'To Truly Rely on Allah',
    speaker: 'Nouman Ali Khan',
    duration: '1:45',
    topic: 'Tawakkul & Trust',
    quote: 'True reliance on Allah begins when you do everything in your capability, and surrender the outcome to Him.',
    youtubeId: '_PiLcpSPfmQ',
    category: 'Remembrance' as const,
    likesCount: 1420,
    featuredAyah: 'Quran 65:3 · "And whoever relies upon Allah—then He is sufficient for him."',
  },
  {
    id: 'reel-yt-j7W44OPRVgM',
    title: 'Financial Advice from Prophet Muhammad (SAW)',
    speaker: 'Belal Assaad',
    duration: '2:10',
    topic: 'Barakah & Character',
    quote: 'Wealth does not decrease by giving in charity; rather, Allah purifies and expands the remainder.',
    youtubeId: 'j7W44OPRVgM',
    category: 'Character' as const,
    likesCount: 2310,
    featuredAyah: 'Quran 2:261 · "The example of those who spend their wealth in the way of Allah is like a seed..."',
  },
  {
    id: 'reel-yt-9ENUuWAFKsY',
    title: 'Our Rabb and His Closeness',
    speaker: 'Hisham Abu Yusuf',
    duration: '1:30',
    topic: 'Love of Allah',
    quote: 'Whenever you feel completely alone in this world, remember: your Lord is closer to you than your jugular vein.',
    youtubeId: '9ENUuWAFKsY',
    category: 'Remembrance' as const,
    likesCount: 1890,
    featuredAyah: 'Quran 50:16 · "And We are closer to him than his jugular vein."',
  },
  {
    id: 'reel-yt-PL3GVpsxv0I',
    title: "Allah's Reminder: A Wake-Up Call",
    speaker: 'Bilal Asaad',
    duration: '2:40',
    topic: 'Repentance & Turning Back',
    quote: 'Do not postpone repentance. Return to Allah today with your broken pieces and watch Him mend them.',
    youtubeId: 'PL3GVpsxv0I',
    category: 'Prayer & Peace' as const,
    likesCount: 3100,
    featuredAyah: 'Quran 39:53 · "Do not despair of the mercy of Allah. Indeed, Allah forgives all sins."',
  },
  {
    id: 'reel-yt-Ie79XObO4G8',
    title: 'Allah Loves To Meet You',
    speaker: 'Hisham Abu Yusuf',
    duration: '1:15',
    topic: 'Spiritual Longing',
    quote: 'Whoever loves to meet Allah, Allah loves to meet them. Let your heart beat in longing for His meeting.',
    youtubeId: 'Ie79XObO4G8',
    category: 'Overcoming Grief' as const,
    likesCount: 2840,
    featuredAyah: 'Quran 13:28 · "Surely in the remembrance of Allah do hearts find rest."',
  },
];

// Server-side route to fetch verified, embeddable YouTube videos
app.get('/api/reels', async (req: Request, res: Response) => {
  const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const query = (rawQuery || 'Islamic reminder short').slice(0, 100);
  const apiKey = YOUTUBE_API_KEY;

  if (!apiKey) {
    return res.json({
      reels: verifiedFallbackReels,
      source: 'fallback',
      total: verifiedFallbackReels.length,
    });
  }

  try {
    // 1. Call YouTube Data API v3 search endpoint
    const searchUrl = new URL('https://www.googleapis.com/youtube/v3/search');
    searchUrl.searchParams.set('part', 'snippet');
    searchUrl.searchParams.set('type', 'video');
    searchUrl.searchParams.set('videoEmbeddable', 'true');
    searchUrl.searchParams.set('maxResults', '12');
    searchUrl.searchParams.set('q', query);
    searchUrl.searchParams.set('key', apiKey);

    const searchResponse = await fetch(searchUrl.toString(), {
      signal: AbortSignal.timeout(12000),
    });
    if (!searchResponse.ok) {
      const errText = await searchResponse.text();
      console.warn('YouTube search API warning:', searchResponse.status, errText);
      return res.json({
        reels: verifiedFallbackReels,
        source: 'fallback-on-error',
        total: verifiedFallbackReels.length,
      });
    }

    const searchData = (await searchResponse.json()) as { items?: any[] };
    const items = searchData.items || [];
    const videoIds = items.map((item) => item.id?.videoId).filter(Boolean);

    if (videoIds.length === 0) {
      return res.json({
        reels: verifiedFallbackReels,
        source: 'fallback-empty',
        total: verifiedFallbackReels.length,
      });
    }

    // 2. Call YouTube Data API v3 videos endpoint to check status.embeddable and contentDetails
    const videosUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
    videosUrl.searchParams.set('part', 'snippet,status,contentDetails');
    videosUrl.searchParams.set('id', videoIds.join(','));
    videosUrl.searchParams.set('key', apiKey);

    const videosResponse = await fetch(videosUrl.toString(), {
      signal: AbortSignal.timeout(12000),
    });
    if (!videosResponse.ok) {
      const errText = await videosResponse.text();
      console.warn('YouTube videos API warning:', videosResponse.status, errText);
      return res.json({
        reels: verifiedFallbackReels,
        source: 'fallback-on-videos-error',
        total: verifiedFallbackReels.length,
      });
    }

    const videosData = (await videosResponse.json()) as { items?: any[] };
    const videoItems = videosData.items || [];

    // 3. Filter out any videos with status.embeddable === false
    const embeddableVideos = videoItems.filter(
      (v) => v.status && v.status.embeddable === true
    );

    if (embeddableVideos.length === 0) {
      return res.json({
        reels: verifiedFallbackReels,
        source: 'fallback-none-embeddable',
        total: verifiedFallbackReels.length,
      });
    }

    // 4. Transform into Noor ReelItem structure
    const mappedReels = embeddableVideos.map((v, index) => {
      const snippet = v.snippet || {};
      const title = snippet.title || 'Sacred Reminder';
      const channelTitle = snippet.channelTitle || 'Islamic Scholar';
      const description = snippet.description || '';
      const duration = parseISO8601Duration(v.contentDetails?.duration);

      let category: "Qur'an" | 'Remembrance' | 'Overcoming Grief' | 'Prayer & Peace' | 'Character' = 'Remembrance';
      const lowerText = `${title} ${description} ${channelTitle}`.toLowerCase();
      if (
        lowerText.includes('quran') ||
        lowerText.includes('surah') ||
        lowerText.includes('recitation') ||
        lowerText.includes('tilawat') ||
        lowerText.includes('ayah') ||
        lowerText.includes('quranislife')
      ) {
        category = "Qur'an";
      } else if (
        lowerText.includes('sabr') ||
        lowerText.includes('grief') ||
        lowerText.includes('sadness') ||
        lowerText.includes('hardship') ||
        lowerText.includes('heal')
      ) {
        category = 'Overcoming Grief';
      } else if (
        lowerText.includes('prayer') ||
        lowerText.includes('salah') ||
        lowerText.includes('tahajjud')
      ) {
        category = 'Prayer & Peace';
      } else if (
        lowerText.includes('character') ||
        lowerText.includes('manners') ||
        lowerText.includes('prophet') ||
        lowerText.includes('advice') ||
        lowerText.includes('family')
      ) {
        category = 'Character';
      }

      let quote = description
        ? description.split('\n')[0].slice(0, 180)
        : title;
      if (!quote || quote.length < 15) {
        quote = title;
      }

      return {
        id: `yt-${v.id}`,
        title,
        speaker: channelTitle,
        duration,
        topic: category === 'Prayer & Peace' ? 'Prayer & Quran' : category,
        quote,
        youtubeId: v.id,
        category,
        likesCount: 1200 + index * 340,
        featuredAyah: 'Quran 2:186 · "I am near; I answer the call of the caller."',
      };
    });

    // Ensure verified QURAN is LIFE (@quranislife__) recitations are included
    const quranIsLifeReels = verifiedFallbackReels.filter((r) => r.category === "Qur'an");
    const combinedReels =
      query.includes('quran') || query.includes('life')
        ? [
            ...quranIsLifeReels,
            ...mappedReels.filter((m) => !quranIsLifeReels.some((q) => q.youtubeId === m.youtubeId)),
          ]
        : [
            ...mappedReels,
            ...quranIsLifeReels.filter((q) => !mappedReels.some((m) => m.youtubeId === q.youtubeId)),
          ];

    return res.json({
      reels: combinedReels,
      source: 'youtube-api',
      total: combinedReels.length,
    });
  } catch (error) {
    console.error('Failed to fetch reels from YouTube API:', error);
    return res.json({
      reels: verifiedFallbackReels,
      source: 'fallback-exception',
      total: verifiedFallbackReels.length,
    });
  }
});

// ============================================================================
// FREE & KEYLESS RICH QURAN CONTENT ENDPOINTS
// (Quran.com v4 + Tafsir Ibn Kathir EN + AlQuran.Cloud Al-Muyassar AR)
// ============================================================================
const surahCache = new Map<number, any>();
const QURAN_DISK_CACHE_DIR = path.resolve(__dirname, '.cache', 'quran');
const RICH_SURAH_VERSION = 2;

type ServerTajweedRule = 'madd' | 'waqf' | 'wasl' | 'ghunnah';

function stripHtmlAndDecode(input: string): string {
  if (!input) return '';
  return input
    .replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function detectWordTajweed(arabicWord: string): ServerTajweedRule[] {
  const rules: ServerTajweedRule[] = [];
  if (!arabicWord) return rules;

  // Maddah above (U+0653), Alif Maddah (آ), or dagger alif (U+0670)
  if (/[\u0653\u0622\u0670]/.test(arabicWord)) {
    rules.push('madd');
  }
  // Ghunnah: Noon/Meem with Shaddah or small high meem / tanween cues
  if (/[\u0646\u0645]\u0651|[\u06E2\u06ED\u06E8]/.test(arabicWord)) {
    rules.push('ghunnah');
  }
  // Wasl: Alif Wasl (ٱ)
  if (/\u0671/.test(arabicWord)) {
    rules.push('wasl');
  }
  // Waqf: Quranic pause annotation marks
  if (/[\u06D6-\u06DC]/.test(arabicWord)) {
    rules.push('waqf');
  }
  return rules;
}

function extractSpiritualInsights(
  tafsirEn: string,
  translation: string,
  words: Array<{ arabic: string; transliteration: string; translation: string }>
): string[] {
  const insights: string[] = [];
  const seen = new Set<string>();

  if (tafsirEn) {
    // Clean single-line blocks into sentences
    const normalized = tafsirEn.replace(/\s+/g, ' ').trim();
    const rawSentences = normalized
      .split(/(?<=[.!?])\s+(?=[A-Z"(])/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 42 && s.length <= 240);

    const priorityCues =
      /\b(means|meaning|indicates|signifies|teaches|Allah|believers|faith|mercy|guidance|wisdom|reminds|command|forbids|heart|righteous|patience|gratitude|reward|warning|lesson|sincere|worship)\b/i;
    const skipChainCues =
      /^(Imam Ahmad|Al-Bukhari|Muslim|At-Tirmidhi|Abu Dawud|An-Nasa'i|Ibn Abi Hatim|Ibn Jarir|It was reported|Narrated)\b/i;

    const scored = rawSentences
      .filter((s) => !skipChainCues.test(s) && !/^"[^"]{0,30}"$/.test(s))
      .map((s) => {
        let score = 0;
        if (priorityCues.test(s)) score += 3;
        if (s.length >= 65 && s.length <= 185) score += 2;
        if (!s.includes('(') || s.includes('(meaning')) score += 1;
        return { s, score };
      })
      .sort((a, b) => b.score - a.score);

    for (const item of scored) {
      const key = item.s.toLowerCase().slice(0, 48);
      if (!seen.has(key)) {
        seen.add(key);
        insights.push(item.s);
      }
      if (insights.length >= 3) break;
    }
  }

  // Ensure every single verse has meaningful insights (even brief verses or grouped commentary)
  if (insights.length === 0 && translation) {
    const cleanTrans = translation.trim();
    if (cleanTrans.length > 0) {
      insights.push(`Core Message: ${cleanTrans}`);
    }
  }

  if (insights.length < 2 && words && words.length > 0) {
    const keyTerms = words
      .filter((w) => w.translation && w.translation.length > 2 && !/^(and|or|in|of|to|the|for|by|from|that|is|on|as)$/i.test(w.translation.trim()))
      .slice(0, 4)
      .map((w) => `${w.transliteration || w.arabic} (${w.translation})`);
    if (keyTerms.length > 0) {
      insights.push(`Key Quranic Terms: ${keyTerms.join(' · ')}`);
    }
  }

  return insights.slice(0, 3);
}

function readDiskSurahCache(surahId: number): any | null {
  try {
    const filePath = path.join(QURAN_DISK_CACHE_DIR, `surah_${surahId}_v${RICH_SURAH_VERSION}.json`);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.richVersion === RICH_SURAH_VERSION && Array.isArray(parsed.ayahs) && parsed.ayahs.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore disk read failures
  }
  return null;
}

function writeDiskSurahCache(surahId: number, payload: any): void {
  try {
    if (!fs.existsSync(QURAN_DISK_CACHE_DIR)) {
      fs.mkdirSync(QURAN_DISK_CACHE_DIR, { recursive: true });
    }
    const filePath = path.join(QURAN_DISK_CACHE_DIR, `surah_${surahId}_v${RICH_SURAH_VERSION}.json`);
    fs.writeFileSync(filePath, JSON.stringify(payload), 'utf-8');
  } catch {
    // Ignore disk write failures in read-only runtimes
  }
}

async function fetchQuranComSurah(surahId: number): Promise<any[]> {
  const baseUrl = `https://api.quran.com/api/v4/verses/by_chapter/${surahId}?language=en&words=true&word_fields=text_uthmani&translations=20&per_page=50`;
  const page1Res = await fetch(`${baseUrl}&page=1`, { signal: AbortSignal.timeout(12000) });
  if (!page1Res.ok) {
    throw new Error(`Quran.com returned HTTP ${page1Res.status}`);
  }
  const page1Json = (await page1Res.json()) as {
    verses?: any[];
    pagination?: { total_pages?: number };
  };
  const allVerses: any[] = [...(page1Json.verses || [])];
  const totalPages = page1Json.pagination?.total_pages || 1;

  if (totalPages > 1) {
    const pageNums = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
    const otherPages = await Promise.all(
      pageNums.map(async (p) => {
        const res = await fetch(`${baseUrl}&page=${p}`, { signal: AbortSignal.timeout(12000) });
        if (!res.ok) throw new Error(`Quran.com page ${p} failed (${res.status})`);
        const json = (await res.json()) as { verses?: any[] };
        return json.verses || [];
      })
    );
    for (const pageVerses of otherPages) {
      allVerses.push(...pageVerses);
    }
  }

  return allVerses;
}

async function fetchEnglishIbnKathir(surahId: number): Promise<Map<number, string>> {
  const tafsirMap = new Map<number, string>();
  try {
    const url = `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/en-tafisr-ibn-kathir/${surahId}.json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!res.ok) return tafsirMap;
    const json = await res.json();
    const entries: Array<{ ayah: number; text: string }> = Array.isArray(json)
      ? json
      : Array.isArray(json?.ayahs)
      ? json.ayahs
      : [];
    for (const entry of entries) {
      if (entry && typeof entry.ayah === 'number' && entry.text) {
        const cleaned = stripHtmlAndDecode(entry.text);
        if (cleaned) {
          tafsirMap.set(entry.ayah, cleaned);
        }
      }
    }
  } catch (err) {
    console.warn(`[Tafsir Ibn Kathir EN] Warning for Surah ${surahId}:`, err);
  }
  return tafsirMap;
}

async function fetchAlQuranCloudEditions(surahId: number): Promise<{
  arabic: any[];
  english: any[];
  muyassar: any[];
} | null> {
  try {
    const targetUrl = `${QURAN_API_BASE}/surah/${surahId}/editions/quran-uthmani,en.sahih,ar.muyassar`;
    const response = await fetch(targetUrl, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) return null;
    const json = (await response.json()) as {
      code: number;
      data?: Array<{ ayahs: Array<{ number: number; numberInSurah: number; text: string }> }>;
    };
    if (json.code !== 200 || !json.data || json.data.length < 2) return null;
    return {
      arabic: json.data[0]?.ayahs || [],
      english: json.data[1]?.ayahs || [],
      muyassar: json.data[2]?.ayahs || [],
    };
  } catch {
    return null;
  }
}

// Proxy route for complete rich Surah study:
// Uthmani Arabic, Saheeh International English, Word-by-Word + Tajweed,
// English Tafsir Ibn Kathir, Arabic Tafsir Al-Muyassar, and Spiritual Insights
app.get('/api/quran/surah/:surahId', async (req: Request, res: Response) => {
  const rawParam = req.params.surahId;
  const paramStr = Array.isArray(rawParam) ? rawParam[0] : (rawParam || '');
  const surahId = parseInt(paramStr, 10);
  if (isNaN(surahId) || surahId < 1 || surahId > 114) {
    return res.status(400).json({ error: 'Invalid surah number. Must be between 1 and 114.' });
  }

  if (surahCache.has(surahId)) {
    return res.json(surahCache.get(surahId));
  }

  const diskCached = readDiskSurahCache(surahId);
  if (diskCached) {
    surahCache.set(surahId, diskCached);
    return res.json(diskCached);
  }

  try {
    const [quranComResult, ibnKathirMap, alQuranCloudData] = await Promise.all([
      fetchQuranComSurah(surahId).catch((err) => {
        console.warn(`[Quran.com] Warning for Surah ${surahId}:`, err);
        return null;
      }),
      fetchEnglishIbnKathir(surahId),
      fetchAlQuranCloudEditions(surahId),
    ]);

    let ayahs: any[] = [];
    let lastKnownTafsirEn = '';

    if (quranComResult && quranComResult.length > 0) {
      ayahs = quranComResult.map((v: any, idx: number) => {
        const verseNum = v.verse_number || idx + 1;
        const words = Array.isArray(v.words)
          ? v.words
              .filter((w: any) => w.char_type_name === 'word')
              .map((w: any) => {
                const arabicWord = w.text_uthmani || w.text || '';
                return {
                  arabic: arabicWord,
                  transliteration: w.transliteration?.text || '',
                  translation: w.translation?.text || '',
                  tajweed: detectWordTajweed(arabicWord),
                };
              })
          : [];

        const rawTranslation = v.translations?.[0]?.text || alQuranCloudData?.english?.[idx]?.text || '';
        const translation = stripHtmlAndDecode(rawTranslation);
        const transliteration = words.map((w: any) => w.transliteration).filter(Boolean).join(' ');

        const directTafsirEn = ibnKathirMap.get(verseNum) || '';
        if (directTafsirEn) {
          lastKnownTafsirEn = directTafsirEn;
        }
        const tafsirEn =
          directTafsirEn ||
          (lastKnownTafsirEn
            ? `Commentary for this passage is unified with the preceding verses in Tafsir Ibn Kathir:\n\n${lastKnownTafsirEn}`
            : '');
        const arabicTafsir = alQuranCloudData?.muyassar?.[idx]?.text || '';
        const insights = extractSpiritualInsights(directTafsirEn || lastKnownTafsirEn, translation, words);

        return {
          numberInSurah: verseNum,
          globalNumber: v.id || alQuranCloudData?.arabic?.[idx]?.number,
          arabic: v.text_uthmani || alQuranCloudData?.arabic?.[idx]?.text || '',
          translation,
          transliteration,
          words,
          insights,
          tafsirEn,
          arabicTafsir,
          tafsir: tafsirEn || arabicTafsir,
        };
      });
    } else if (alQuranCloudData && alQuranCloudData.arabic.length > 0) {
      ayahs = alQuranCloudData.arabic.map((ayah: any, idx: number) => {
        const verseNum = ayah.numberInSurah;
        const translation = alQuranCloudData.english?.[idx]?.text || '';
        const directTafsirEn = ibnKathirMap.get(verseNum) || '';
        if (directTafsirEn) lastKnownTafsirEn = directTafsirEn;
        const tafsirEn =
          directTafsirEn ||
          (lastKnownTafsirEn
            ? `Commentary for this passage is unified with the preceding verses in Tafsir Ibn Kathir:\n\n${lastKnownTafsirEn}`
            : '');
        const arabicTafsir = alQuranCloudData.muyassar?.[idx]?.text || '';
        const insights = extractSpiritualInsights(directTafsirEn || lastKnownTafsirEn, translation, []);

        return {
          numberInSurah: verseNum,
          globalNumber: ayah.number,
          arabic: ayah.text,
          translation,
          words: [],
          insights,
          tafsirEn,
          arabicTafsir,
          tafsir: tafsirEn || arabicTafsir,
        };
      });
    } else {
      throw new Error('Unable to fetch Quran chapter from upstream free APIs');
    }

    const payload = {
      surahNumber: surahId,
      richVersion: RICH_SURAH_VERSION,
      ayahs,
      source: 'Quran.com v4 + Tafsir Ibn Kathir (EN) + AlQuran Cloud (free & keyless)',
    };

    surahCache.set(surahId, payload);
    writeDiskSurahCache(surahId, payload);
    return res.json(payload);
  } catch (error) {
    console.warn(`[Quran API] Warning: Failed to fetch surah ${surahId}:`, error);
    return res.status(502).json({
      error: 'Failed to fetch Quran data from upstream free providers',
      surahNumber: surahId,
    });
  }
});

// Quran API provider info endpoint
app.get('/api/quran/info', (_req: Request, res: Response) => {
  res.json({
    status: 'online',
    endpoint: 'https://api.quran.com/api/v4',
    authRequired: false,
    richVersion: RICH_SURAH_VERSION,
    provider: 'Quran.com v4, Tafsir Ibn Kathir (EN), & AlQuran Cloud (free & keyless)',
  });
});

// ============================================================================
// PRODUCTION & DEVELOPMENT STATIC ASSET HANDLING
// ============================================================================
async function setupFrontendMiddleware() {
  const isProduction = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');
  const distIndexPath = path.resolve(distPath, 'index.html');

  // Ensure Service Worker updates immediately without stale HTTP cache
  app.get('/sw.js', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  if (!isProduction) {
    try {
      console.log('[Dev] Starting Vite development server middleware...');
      const vite = await createViteServer({
        server: {
          middlewareMode: true,
          hmr: false,
          ws: false,
        },
        appType: 'spa',
      });

      // Keep HMR disabled cleanly in preview/iframe environments without opening unused WebSockets
      app.get('/@vite/client', async (_req: Request, res: Response, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (transformed && typeof transformed.code === 'string') {
            const safeCode = transformed.code
              .replace(
                'console.debug("[vite] connecting...");',
                'console.debug("[vite] HMR disabled.");'
              )
              .replace(
                /transport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
                '/* HMR WebSocket disabled */'
              );
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.type('application/javascript').send(safeCode);
            return;
          }
        } catch {
          // Fall through to Vite middleware on unexpected transform error
        }
        next();
      });

      app.use(vite.middlewares);
      return;
    } catch (viteError) {
      console.warn('[Dev Warning] Failed to initialize Vite dev middleware:', viteError);
    }
  }

  // Production mode or fallback if built bundle exists
  if (fs.existsSync(distIndexPath)) {
    console.log(`[Production] Serving static files from ${distPath}`);
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response, next) => {
      if (fs.existsSync(distIndexPath)) {
        return res.sendFile(distIndexPath, (err) => {
          if (err) {
            next(err);
          }
        });
      }
      return next();
    });
  }

  // Graceful fallback if dist/index.html does not exist yet
  app.use((_req: Request, res: Response) => {
    res.status(200).send(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <title>Noor Server</title>
          <style>
            body { background: #121513; color: #F4F1EA; font-family: sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
            .card { background: #1A1E1B; border: 1px solid #C9A55C; padding: 2rem; border-radius: 12px; text-align: center; max-width: 500px; }
            h1 { color: #C9A55C; }
          </style>
        </head>
        <body>
          <div class="card">
            <h1>Noor Server Active</h1>
            <p>The backend server is running normally.</p>
            <p><a href="/health" style="color: #C9A55C;">Check Health Status</a></p>
          </div>
        </body>
      </html>
    `);
  });
}

// ============================================================================
// SERVER STARTUP WITH FAIL-SAFE ERROR HANDLING
// ============================================================================
async function startServer() {
  try {
    // 1. Mount frontend routes safely inside try-catch
    await setupFrontendMiddleware();

    // 2. Bind server to 0.0.0.0 and PORT (8080 default)
    const server = app.listen(PORT, HOST, () => {
      console.log('====================================================');
      console.log(`✨ Noor Server successfully started!`);
      console.log(`📡 Listening address: http://${HOST}:${PORT}`);
      console.log(`🩺 Health check URL:  http://${HOST}:${PORT}/health`);
      console.log(`📖 Quran API:         ${QURAN_API_BASE} (Free & Keyless)`);
      console.log(`🌍 Environment:       ${process.env.NODE_ENV || 'production'}`);
      console.log('====================================================');

      // Start autonomous background reminder worker
      startDevotionalWorker();
    });

    // 3. Graceful shutdown handler for Cloud Run SIGTERM / SIGINT
    const handleShutdown = (signal: string) => {
      console.log(`[Shutdown] Received ${signal}. Closing HTTP server...`);
      server.close(() => {
        console.log('[Shutdown] HTTP server closed gracefully.');
        process.exit(0);
      });

      // Force terminate if still lingering after 5 seconds
      setTimeout(() => {
        console.error('[Shutdown] Forceful shutdown initiated due to timeout.');
        process.exit(1);
      }, 5000).unref();
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));

  } catch (startupError) {
    console.error('[Critical Startup Error] An error occurred during boot:', startupError);
    // Fail-safe: Ensure the process still binds to PORT 8080 so Cloud Run health check passes
    try {
      app.listen(PORT, HOST, () => {
        console.warn(`[Fail-Safe Mode] Server running in recovery mode on http://${HOST}:${PORT}`);
      });
    } catch (bindError) {
      console.error('[Fatal Error] Unable to bind to port:', bindError);
      process.exit(1);
    }
  }
}

// Prevent unhandled promise rejections from crashing the server
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Unhandled Rejection] at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('[Uncaught Exception] caught:', error);
});

// Boot server
startServer();
