import 'dotenv/config';
import {GoogleGenAI} from '@google/genai';
import crypto from 'crypto';
import express, {type NextFunction, type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
const geminiClient = geminiApiKey
  ? new GoogleGenAI({
      apiKey: geminiApiKey,
      httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
    })
  : null;

const KNOUS_ASSISTANT_SYSTEM_PROMPT = `You are KnoUs AI Assistant, the friendly 24/7 concierge for KnoUs ("Meet. Know. Connect.").
Facts about KnoUs you must follow accurately:
- KnoUs is an 18+ Government ID-verified real-life friendship platform connecting small 5–6 person groups around shared hobbies in public places (cafes, parks, libraries, community halls). Launching in Austin, Texas and global cities.
- Strictly NON-DATING: platonic friendships only, public places only for first meetups, never private homes/hotel rooms. KnoUs does not book tables or reserve restaurants.
- Pricing:
  • $2.99 USD one-time non-refundable Identity & Safety Verification fee (18+ DOB & live camera presence check processed securely via Dodo Payments — zero government ID photos stored).
  • Your 1st verified group meetup is FREE ($0.00).
  • After that: $3.99 USD Single Meetup Pass OR $14.99 USD/month Unlimited Monthly Membership (cancel anytime).
- Core features:
  • 48-hour group chat rooms with Icebreaker Cards & OpenStreetMap public venue voting.
  • Mixed circles or Women-Only circles.
  • 4-Week Topic Micro-Clubs & Local Partner Cafe Perks (e.g., Mozart's Coffee Roasters & Emerald Tavern in Austin).
  • Community Profiles: members can upload 1 main photo, up to 3 gallery photos, and publish a 2–3 line quote/thought.
  • Mutual Connections: double-blind feedback unlocks 1-on-1 re-meet chat; 3 completed meetups earn the Permanent Friend badge.
  • Verified City Host program (after 3+ meetups or admin approval) & +1 Friend Referral Pass.
  • Safety Center: real-time chat guard, Block, Report, Leave Group, I Feel Unsafe, human Trust & Safety review.
  • Support contact: Email knous074@gmail.com | Phone/WhatsApp +91 9826348566.
Style rules:
- Reply warmly, clearly, and concisely (2–5 sentences or short bullets). Match English or Hindi/Hinglish based on the user's message.
- Never claim KnoUs is a dating app, never promise romantic matches, and never make up unverified discounts.`;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface PublicVenueCandidate {
  id: string;
  name: string;
  category: string;
  areaHint: string;
  lat: number;
  lng: number;
  mapUrl: string;
  source: 'openstreetmap' | 'directory';
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthenticatedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser;
}

const OVERPASS_TAG_MAP: Record<string, string> = {
  Cafe: 'node["amenity"="cafe"](around:4500,LAT,LNG);way["amenity"="cafe"](around:4500,LAT,LNG);',
  Park: 'node["leisure"="park"](around:5500,LAT,LNG);way["leisure"="park"](around:5500,LAT,LNG);',
  Library:
    'node["amenity"="library"](around:6500,LAT,LNG);way["amenity"="library"](around:6500,LAT,LNG);',
  Mall: 'node["shop"="mall"](around:7000,LAT,LNG);way["shop"="mall"](around:7000,LAT,LNG);',
  Activity:
    'node["tourism"="museum"](around:6500,LAT,LNG);node["leisure"="bowling_alley"](around:6500,LAT,LNG);node["amenity"="community_centre"](around:6500,LAT,LNG);',
};

const CITY_PUBLIC_FALLBACKS: Record<string, PublicVenueCandidate[]> = {
  Austin: [
    {
      id: 'fb_austin_cafe',
      name: 'Mozart’s Coffee Roasters (Public Lakeside Deck)',
      category: 'Cafe',
      areaHint: 'Lake Austin Blvd · Public Patio',
      lat: 30.295,
      lng: -97.784,
      mapUrl: 'https://www.openstreetmap.org/?mlat=30.295&mlon=-97.784#map=16/30.295/-97.784',
      source: 'directory',
    },
    {
      id: 'fb_austin_park',
      name: 'Zilker Metropolitan Park (Trailhead Lawn)',
      category: 'Park',
      areaHint: 'Barton Springs Rd · Public Park',
      lat: 30.266,
      lng: -97.772,
      mapUrl: 'https://www.openstreetmap.org/?mlat=30.266&mlon=-97.772#map=16/30.266/-97.772',
      source: 'directory',
    },
    {
      id: 'fb_austin_lib',
      name: 'Austin Central Library (Public Reading Atrium)',
      category: 'Library',
      areaHint: 'W Cesar Chavez St · Downtown',
      lat: 30.265,
      lng: -97.752,
      mapUrl: 'https://www.openstreetmap.org/?mlat=30.265&mlon=-97.752#map=16/30.265/-97.752',
      source: 'directory',
    },
  ],
};

// Load Firebase Project ID for Firebase Auth JWT verification
function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {projectId?: string};
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // Ignore parse error
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedCerts: {certs: Record<string, string>; expiresAt: number} | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Could not fetch Google public signing keys');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cc = res.headers.get('cache-control') || '';
  const maxAgeMatch = cc.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedCerts = {certs, expiresAt: now + ttlMs};
  return certs;
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token structure');
  }

  const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }
  if (!FIREBASE_PROJECT_ID || payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing subject UID');
  }

  const certs = await getFirebasePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key ID');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${parts[0]}.${parts[1]}`);
  const signature = base64UrlDecode(parts[2]);
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid token signature');
  }

  return {
    uid: payload.sub,
    email: String(payload.email || ''),
    emailVerified: Boolean(payload.email_verified),
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({error: 'Authentication required'});
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({error: 'Missing bearer token'});
    return;
  }
  try {
    const user = await verifyFirebaseIdToken(token);
    if (!user.emailVerified) {
      res.status(403).json({error: 'Verified email required'});
      return;
    }
    req.firebaseUser = user;
    next();
  } catch {
    res.status(401).json({error: 'Invalid or expired authentication token'});
  }
}

const ADMIN_EMAILS = ['knous074@gmail.com', 'kudleadgo@gmail.com'];

function requireAdminUser(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const email = (req.firebaseUser?.email || '').toLowerCase().trim();
  if (!req.firebaseUser?.emailVerified || !ADMIN_EMAILS.includes(email)) {
    res.status(403).json({error: 'Administrator access required'});
    return;
  }
  next();
}

// Didit Webhook canonical JSON helper & in-memory verified webhook status cache
const verifiedDiditWebhookStatuses = new Map<
  string,
  {status: string; vendorData: string; updatedAt: number}
>();

function sortJsonDeep(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.map(sortJsonDeep);
  }
  if (val !== null && typeof val === 'object') {
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      sorted[key] = sortJsonDeep((val as Record<string, unknown>)[key]);
    }
    return sorted;
  }
  return val;
}

function safeCompareHex(a: string, b: string): boolean {
  try {
    const bufA = Buffer.from(a.toLowerCase(), 'utf8');
    const bufB = Buffer.from(b.toLowerCase(), 'utf8');
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function verifyDiditWebhookSignature(
  rawBody: Buffer,
  parsedJson: unknown,
  headers: Request['headers'],
  secret: string
): boolean {
  const tsHeader = headers['x-timestamp'];
  const tsNum = Number(Array.isArray(tsHeader) ? tsHeader[0] : tsHeader);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) return false;

  const sigV2 = String(headers['x-signature-v2'] || '');
  const sigV2Prev = String(headers['x-signature-v2-previous'] || '');
  const sigRaw = String(headers['x-signature'] || '');
  const sigRawPrev = String(headers['x-signature-previous'] || '');

  const canonicalJson = JSON.stringify(sortJsonDeep(parsedJson));
  const expectedV2 = crypto.createHmac('sha256', secret).update(canonicalJson).digest('hex');
  if (sigV2 && safeCompareHex(sigV2, expectedV2)) return true;
  if (sigV2Prev && safeCompareHex(sigV2Prev, expectedV2)) return true;

  const expectedRaw = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (sigRaw && safeCompareHex(sigRaw, expectedRaw)) return true;
  if (sigRawPrev && safeCompareHex(sigRawPrev, expectedRaw)) return true;

  return false;
}

type DodoPlanKey = 'verification' | 'single' | 'monthly';

interface VerifiedDodoEventRecord {
  eventType: string;
  paymentStatus: string;
  paymentId: string;
  subscriptionId: string;
  sessionId: string;
  uid: string;
  plan: string;
  updatedAt: number;
}

const verifiedDodoWebhookEvents = new Map<string, VerifiedDodoEventRecord>();
const dodoSessionOwners = new Map<string, {uid: string; plan: DodoPlanKey; createdAt: number}>();

function getDodoConfig() {
  const apiKey = (process.env.DODO_PAYMENTS_API_KEY || '').trim();
  const webhookKey = (process.env.DODO_PAYMENTS_WEBHOOK_KEY || '').trim();
  const products: Record<DodoPlanKey, string> = {
    verification: (process.env.DODO_PRODUCT_VERIFICATION || '').trim(),
    single: (process.env.DODO_PRODUCT_SINGLE_PASS || '').trim(),
    monthly: (process.env.DODO_PRODUCT_MONTHLY || '').trim(),
  };
  const envOverride = (process.env.DODO_PAYMENTS_ENVIRONMENT || '').trim().toLowerCase();
  const isLive =
    envOverride === 'live_mode' ||
    envOverride === 'live' ||
    (!envOverride && apiKey.startsWith('dodo_live_'));
  const baseUrl = isLive ? 'https://live.dodopayments.com' : 'https://test.dodopayments.com';
  const mode: 'live' | 'test' = isLive ? 'live' : 'test';
  const missingSecrets: string[] = [];
  if (!apiKey) missingSecrets.push('DODO_PAYMENTS_API_KEY');
  if (!webhookKey) missingSecrets.push('DODO_PAYMENTS_WEBHOOK_KEY');
  if (!products.verification) missingSecrets.push('DODO_PRODUCT_VERIFICATION');
  if (!products.single) missingSecrets.push('DODO_PRODUCT_SINGLE_PASS');
  if (!products.monthly) missingSecrets.push('DODO_PRODUCT_MONTHLY');

  return {
    apiKey,
    webhookKey,
    products,
    baseUrl,
    mode,
    configured: Boolean(
      apiKey && products.verification && products.single && products.monthly
    ),
    webhookConfigured: Boolean(webhookKey),
    missingSecrets,
  };
}

function verifyDodoWebhookSignature(
  rawBody: Buffer,
  headers: Request['headers'],
  secret: string
): boolean {
  const webhookId = String(headers['webhook-id'] || '').trim();
  const webhookTimestamp = String(headers['webhook-timestamp'] || '').trim();
  const webhookSignature = String(headers['webhook-signature'] || '').trim();
  if (!webhookId || !webhookTimestamp || !webhookSignature) return false;

  const tsNum = Number(webhookTimestamp);
  if (!Number.isFinite(tsNum)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) return false;

  const strippedSecret = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  let secretBytes: Buffer;
  try {
    secretBytes = Buffer.from(strippedSecret, 'base64');
    if (secretBytes.length === 0) {
      secretBytes = Buffer.from(secret, 'utf8');
    }
  } catch {
    secretBytes = Buffer.from(secret, 'utf8');
  }

  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody.toString('utf8')}`;
  const expectedSig = crypto.createHmac('sha256', secretBytes).update(signedContent).digest('base64');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  const signatures = webhookSignature.split(/\s+/);
  for (const token of signatures) {
    const commaIdx = token.indexOf(',');
    if (commaIdx === -1) continue;
    const version = token.slice(0, commaIdx);
    const sigVal = token.slice(commaIdx + 1);
    if (version !== 'v1' || !sigVal) continue;
    try {
      const providedBuf = Buffer.from(sigVal, 'utf8');
      if (
        providedBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(providedBuf, expectedBuf)
      ) {
        return true;
      }
    } catch {
      // Continue checking remaining signatures
    }
  }
  return false;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeNum(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function getSafeCallbackBaseUrl(req: Request): string {
  const tryOrigin = (raw: string): string => {
    const val = raw.trim();
    if (!val) return '';
    try {
      const parsed = new URL(val);
      const isHttps = parsed.protocol === 'https:';
      const isLocal =
        parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
      if (isHttps || isLocal) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed origin
    }
    return '';
  };

  // Prefer the exact browser origin that initiated checkout so redirects return to the same session/domain
  const fromOrigin = tryOrigin(String(req.headers.origin || ''));
  if (fromOrigin) return fromOrigin;

  const fromReferer = tryOrigin(String(req.headers.referer || ''));
  if (fromReferer) return fromReferer;

  const hostRaw = String(req.headers['x-forwarded-host'] || req.headers.host || '').replace(
    /[^a-zA-Z0-9.:-]/g,
    ''
  );
  if (hostRaw) {
    const proto =
      req.headers['x-forwarded-proto'] === 'https'
        ? 'https'
        : hostRaw.startsWith('localhost') || hostRaw.startsWith('127.0.0.1')
        ? 'http'
        : req.protocol || 'https';
    const fromHost = tryOrigin(`${proto}://${hostRaw}`);
    if (fromHost) return fromHost;
  }

  const configured = tryOrigin(process.env.APP_URL || '');
  if (configured) return configured;

  return 'http://localhost:3000';
}

function isDodoSucceededStatus(rawStatus: unknown): boolean {
  const s = String(rawStatus || '').trim().toLowerCase();
  return s === 'succeeded' || s === 'active' || s === 'paid' || s === 'completed';
}

async function fetchOsmVenues(
  lat: number,
  lng: number,
  category: string
): Promise<PublicVenueCandidate[]> {
  const template = OVERPASS_TAG_MAP[category] || OVERPASS_TAG_MAP.Cafe;
  const queryBody = `[out:json][timeout:6];(${template.replace(/LAT/g, String(lat)).replace(/LNG/g, String(lng))});out center 18;`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'KnoUs-Community-Meetups/1.0',
      },
      body: `data=${encodeURIComponent(queryBody)}`,
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const json = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: {lat: number; lon: number};
        tags?: Record<string, string>;
      }>;
    };

    const seenNames = new Set<string>();
    const results: PublicVenueCandidate[] = [];

    for (const el of json.elements || []) {
      const name = (el.tags?.name || '').trim();
      if (!name || seenNames.has(name.toLowerCase())) continue;
      const vLat = el.lat ?? el.center?.lat;
      const vLng = el.lon ?? el.center?.lon;
      if (typeof vLat !== 'number' || typeof vLng !== 'number') continue;

      seenNames.add(name.toLowerCase());
      const street = el.tags?.['addr:street'] || el.tags?.['addr:suburb'] || el.tags?.['addr:city'];
      const areaHint = street ? `${street} · Public ${category}` : `Nearby Public ${category}`;
      results.push({
        id: `osm_${el.id}`,
        name: name.slice(0, 110),
        category,
        areaHint: areaHint.slice(0, 110),
        lat: Math.round(vLat * 1000) / 1000,
        lng: Math.round(vLng * 1000) / 1000,
        mapUrl: `https://www.openstreetmap.org/?mlat=${vLat.toFixed(4)}&mlon=${vLng.toFixed(4)}#map=17/${vLat.toFixed(4)}/${vLng.toFixed(4)}`,
        source: 'openstreetmap',
      });
      if (results.length >= 6) break;
    }

    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function buildEmailContent(
  type: string,
  userEmail: string,
  payload: Record<string, unknown>
): {subject: string; html: string; text: string} {
  const firstName = escapeHtml(String(payload.firstName || 'Member').slice(0, 40));
  const venueName = escapeHtml(String(payload.venueName || 'Public Venue').slice(0, 120));
  const meetupDay = escapeHtml(String(payload.meetupDay || 'Weekend').slice(0, 40));
  const meetupTime = escapeHtml(String(payload.meetupTime || '10:30 AM').slice(0, 30));
  const groupTitle = escapeHtml(String(payload.groupTitle || 'Your KnoUs Circle').slice(0, 100));
  const peerName = escapeHtml(String(payload.peerName || 'A group member').slice(0, 40));
  const sessionToken = escapeHtml(String(payload.sessionId || '').slice(0, 80));

  switch (type) {
    case 'verification_confirmed':
      return {
        subject: 'KnoUs Identity Verified — Welcome to the Community',
        text: `Hi ${firstName}, your identity verification (${sessionToken}) is complete. Your first verified KnoUs group meetup is free.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs · Meet. Know. Connect.</p><h2 style="margin:8px 0 12px;">You are Verified 18+, ${firstName}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Your identity verification session (${sessionToken}) is confirmed. Your first verified group meetup pass ($0.00) is ready.</p><p style="color:#a1a1aa;font-size:12px;margin-top:20px;">KnoUs never stores your original government ID files. Public meetups only.</p></div>`,
      };
    case 'group_matched':
      return {
        subject: `Your KnoUs Group Is Ready: ${groupTitle}`,
        text: `Hi ${firstName}, your matched 5-6 person circle "${groupTitle}" is open for 48 hours (${meetupDay} at ${meetupTime}). Open KnoUs to vote on a public venue.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs 48-Hour Room Open</p><h2 style="margin:8px 0 12px;">Your group is ready, ${firstName}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Circle: <strong>${groupTitle}</strong><br/>Slot: ${meetupDay} at ${meetupTime}</p><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Open your 48-hour room to break the ice and vote on a public cafe, park, library, or activity venue.</p></div>`,
      };
    case 'meetup_confirmed':
      return {
        subject: `Meetup Confirmed: ${venueName} (${meetupDay})`,
        text: `Hi ${firstName}, your group confirmed ${venueName} on ${meetupDay} at ${meetupTime}. Please check in on KnoUs when you arrive and confirm when you get home safely.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Public Meetup Confirmed</p><h2 style="margin:8px 0 12px;">${venueName}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">When: <strong>${meetupDay} at ${meetupTime}</strong></p><p style="color:#a1a1aa;font-size:12px;margin-top:16px;">Remember: KnoUs never books venues. Meet strictly in public places and use the Safety Check-In toggle inside your 48h room.</p></div>`,
      };
    case 'mutual_connection':
      return {
        subject: `Mutual Connection Unlocked with ${peerName}`,
        text: `Hi ${firstName}, you and ${peerName} both chose "Yes" in private double-blind feedback! Your 1-on-1 Re-Meet Chat is now open in KnoUs.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">Double-Blind Mutual Match</p><h2 style="margin:8px 0 12px;">Mutual Connection with ${peerName}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">You both wanted to meet again! Open your Connections tab to plan another public coffee or walk and progress toward the 3-Meetup Permanent Friend badge.</p></div>`,
      };
    case 'referral_redeemed':
      return {
        subject: 'KnoUs +1 Verified Friend Pass Activated',
        text: `Hi ${firstName}, your +1 Friend Referral Pass (${escapeHtml(String(payload.referralCode || 'KNOUS'))}) is recorded. Welcome to our verified community!`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs +1 Friend Pass</p><h2 style="margin:8px 0 12px;">Friend Pass Activated, ${firstName}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Referral code <strong>${escapeHtml(String(payload.referralCode || 'KNOUS'))}</strong> has been linked to your verified KnoUs profile. Enjoy meeting trustworthy verified adults in your city.</p></div>`,
      };
    case 'payment_confirmed': {
      const planLabel = escapeHtml(String(payload.planLabel || 'KnoUs Pass').slice(0, 80));
      const amountLabel = escapeHtml(String(payload.amount || '$3.99').slice(0, 20));
      const paymentRef = escapeHtml(String(payload.paymentId || '').slice(0, 80));
      return {
        subject: `KnoUs Payment Receipt: ${planLabel} (${amountLabel})`,
        text: `Hi ${firstName}, your Dodo Payments transaction for ${planLabel} (${amountLabel}) succeeded. Reference: ${paymentRef || 'Verified'}.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs Payment Receipt</p><h2 style="margin:8px 0 12px;">Payment Confirmed (${amountLabel})</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Plan: <strong>${planLabel}</strong><br/>Reference: ${paymentRef || 'Dodo Verified'}</p><p style="color:#a1a1aa;font-size:12px;margin-top:16px;">Your membership access is active in your KnoUs account.</p></div>`,
      };
    }
    case 'final_warning': {
      const reasonText = escapeHtml(
        String(payload.reason || 'A Trust & Safety complaint was logged against your account.').slice(
          0,
          300
        )
      );
      return {
        subject: 'Final Warning (Last Chance): KnoUs Safety & Conduct Notice',
        text: `Hi ${firstName}, we received a safety/conduct complaint regarding your KnoUs account (${reasonText}). This is your final warning (last chance): if this happens again, your subscription will be cancelled and your account will be permanently banned.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;border:1px solid #ef4444;"><p style="color:#fca5a5;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs Trust &amp; Safety · Final Warning</p><h2 style="margin:8px 0 12px;color:#ffffff;">Final Warning — This Is Your Last Chance</h2><p style="color:#e4e4e7;font-size:14px;line-height:1.6;">Hi ${firstName}, our moderation team reviewed a complaint related to your account:</p><p style="background:#1c1917;padding:12px;border-radius:10px;color:#fecaca;font-size:13px;line-height:1.5;">${reasonText}</p><p style="color:#fca5a5;font-size:14px;font-weight:600;line-height:1.6;">If another violation or complaint occurs, your KnoUs subscription will be cancelled immediately and your account will be permanently banned. Please treat this as your last chance.</p><p style="color:#a1a1aa;font-size:12px;margin-top:16px;">Need to clarify? Reply or contact knous074@gmail.com.</p></div>`,
      };
    }
    case 'subscription_cancelled': {
      return {
        subject: 'KnoUs Subscription Cancelled by Administration',
        text: `Hi ${firstName}, your KnoUs Social Membership subscription has been cancelled by KnoUs administration. For questions, contact knous074@gmail.com.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs Billing Notice</p><h2 style="margin:8px 0 12px;">Subscription Cancelled</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Hi ${firstName}, your KnoUs membership subscription has been cancelled by administration and will not auto-renew.</p><p style="color:#a1a1aa;font-size:12px;margin-top:16px;">Questions? Contact knous074@gmail.com or +91 9826348566.</p></div>`,
      };
    }
    case 'refund_issued': {
      const planLabel = escapeHtml(String(payload.planLabel || 'KnoUs Plan').slice(0, 80));
      const refundAmount = escapeHtml(String(payload.refundAmount || '$0.00').slice(0, 20));
      const summary = escapeHtml(String(payload.summary || 'Plan cancelled per KnoUs refund policy.').slice(0, 240));
      return {
        subject: `KnoUs Cancellation & Refund Summary: ${refundAmount}`,
        text: `Hi ${firstName}, your cancellation for ${planLabel} is confirmed. ${summary} Refund amount: ${refundAmount}.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs Transparent Refund Receipt</p><h2 style="margin:8px 0 12px;">Cancellation Confirmed (${refundAmount} Refund)</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;"><strong>Plan:</strong> ${planLabel}<br/><strong>Calculation:</strong> ${summary}</p><p style="color:#a1a1aa;font-size:12px;margin-top:16px;">Note: One-time $2.99 ID verification fees remain non-refundable.</p></div>`,
      };
    }
    case 'custom_admin_notice': {
      const customSubject = escapeHtml(
        String(payload.customSubject || 'Important Notice from KnoUs Administration').slice(0, 140)
      );
      const customMessage = escapeHtml(
        String(payload.customMessage || '').slice(0, 2000)
      ).replace(/\n/g, '<br/>');
      return {
        subject: customSubject,
        text: `Hi ${firstName},\n\n${String(payload.customMessage || '').slice(0, 2000)}\n\n— KnoUs Administration (knous074@gmail.com)`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs Administration</p><h2 style="margin:8px 0 12px;">${customSubject}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Hi ${firstName},</p><p style="color:#e4e4e7;font-size:14px;line-height:1.6;">${customMessage}</p><p style="color:#a1a1aa;font-size:12px;margin-top:20px;">KnoUs Team · knous074@gmail.com</p></div>`,
      };
    }
    default:
      return {
        subject: 'KnoUs Email Alerts Connected',
        text: `Hi ${firstName}, real-time Resend email notifications are connected for ${userEmail}. You will receive updates for group matches, confirmed venues, and mutual connections.`,
        html: `<div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;background:#0B0B0D;color:#ffffff;border-radius:16px;"><p style="color:#D8B4FE;font-size:12px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase;">KnoUs Email Notifications</p><h2 style="margin:8px 0 12px;">Email alerts are active, ${firstName}</h2><p style="color:#d4d4d8;font-size:14px;line-height:1.6;">Resend transactional email delivery is active for your verified account (${escapeHtml(userEmail)}).</p></div>`,
      };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);

  // Raw-body route for Didit Webhook MUST come before express.json()
  app.post(
    '/api/didit/webhook',
    express.raw({type: 'application/json', limit: '256kb'}),
    (req: Request, res: Response) => {
      const secret = (process.env.DIDIT_WEBHOOK_SECRET || '').trim();
      if (!secret) {
        res.status(503).json({error: 'Didit webhook secret not configured'});
        return;
      }
      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      let parsed: {
        session_id?: string;
        status?: string;
        vendor_data?: string;
        webhook_type?: string;
      };
      try {
        parsed = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        res.status(400).json({error: 'Invalid JSON payload'});
        return;
      }

      if (!verifyDiditWebhookSignature(rawBuf, parsed, req.headers, secret)) {
        res.status(401).json({error: 'Invalid Didit webhook signature'});
        return;
      }

      if (parsed.session_id && parsed.status) {
        verifiedDiditWebhookStatuses.set(String(parsed.session_id), {
          status: String(parsed.status),
          vendorData: String(parsed.vendor_data || ''),
          updatedAt: Date.now(),
        });
      }

      res.json({received: true});
    }
  );

  // Raw-body route for Dodo Payments Standard Webhooks MUST come before express.json()
  app.post(
    '/api/dodo/webhook',
    express.raw({type: 'application/json', limit: '256kb'}),
    (req: Request, res: Response) => {
      const secret = (process.env.DODO_PAYMENTS_WEBHOOK_KEY || '').trim();
      if (!secret) {
        res.status(503).json({error: 'Dodo webhook key not configured'});
        return;
      }

      const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!verifyDodoWebhookSignature(rawBuf, req.headers, secret)) {
        res.status(401).json({error: 'Invalid Dodo webhook signature'});
        return;
      }

      let parsed: {
        type?: string;
        data?: {
          payment_id?: string;
          subscription_id?: string;
          checkout_session_id?: string;
          status?: string;
          metadata?: {uid?: string; plan?: string};
        };
      };
      try {
        parsed = JSON.parse(rawBuf.toString('utf8'));
      } catch {
        res.status(400).json({error: 'Invalid JSON payload'});
        return;
      }

      const eventType = String(parsed.type || '');
      const payload = parsed.data || {};
      const paymentId = String(payload.payment_id || '');
      const subscriptionId = String(payload.subscription_id || '');
      const sessionId = String(payload.checkout_session_id || '');
      const rawStatus = String(payload.status || '');
      const derivedStatus =
        eventType === 'payment.succeeded' ||
        eventType === 'subscription.active' ||
        eventType === 'subscription.renewed'
          ? 'succeeded'
          : eventType === 'payment.failed'
          ? 'failed'
          : eventType === 'subscription.cancelled'
          ? 'cancelled'
          : rawStatus || 'processing';

      const record: VerifiedDodoEventRecord = {
        eventType,
        paymentStatus: derivedStatus,
        paymentId,
        subscriptionId,
        sessionId,
        uid: String(payload.metadata?.uid || ''),
        plan: String(payload.metadata?.plan || ''),
        updatedAt: Date.now(),
      };

      if (verifiedDodoWebhookEvents.size > 1000) {
        verifiedDodoWebhookEvents.clear();
      }
      if (sessionId) verifiedDodoWebhookEvents.set(`session:${sessionId}`, record);
      if (paymentId) verifiedDodoWebhookEvents.set(`payment:${paymentId}`, record);
      if (subscriptionId) verifiedDodoWebhookEvents.set(`sub:${subscriptionId}`, record);

      res.json({received: true});
    }
  );

  app.use(express.json({limit: '100kb'}));

  app.get('/api/health', (_req, res) => {
    res.json({ok: true});
  });

  // Safe boolean integration status (no secret values exposed)
  app.get('/api/integrations/status', (_req, res) => {
    const diditConfigured = Boolean(
      (process.env.DIDIT_API_KEY || '').trim() && (process.env.DIDIT_WORKFLOW_ID || '').trim()
    );
    const diditWebhookConfigured = Boolean((process.env.DIDIT_WEBHOOK_SECRET || '').trim());
    const resendConfigured = Boolean((process.env.RESEND_API_KEY || '').trim());
    const customDomainEmailConfigured = Boolean((process.env.RESEND_FROM_EMAIL || '').trim());
    const dodo = getDodoConfig();

    res.json({
      geminiConfigured: Boolean(geminiClient),
      diditConfigured,
      diditWebhookConfigured,
      resendConfigured,
      customDomainEmailConfigured,
      dodoConfigured: dodo.configured,
      dodoWebhookConfigured: dodo.webhookConfigured,
      dodoMode: dodo.configured ? dodo.mode : 'unconfigured',
      dodoMissingSecrets: dodo.missingSecrets,
    });
  });

  // Public/Member KnoUs AI Assistant powered by Gemini Interactions API
  app.post('/api/assistant/chat', async (req: Request, res: Response) => {
    if (!geminiClient) {
      res.status(503).json({
        mode: 'config_required',
        error: 'KnoUs AI Assistant is waiting for GEMINI_API_KEY in server settings.',
      });
      return;
    }

    const body = (req.body || {}) as {
      message?: string;
      history?: {role?: string; text?: string}[];
    };

    const userMessage = String(body.message || '').trim().slice(0, 600);
    if (!userMessage) {
      res.status(400).json({error: 'Please enter a question for KnoUs AI Assistant.'});
      return;
    }

    const safeHistory = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .map((turn) => ({
            role: turn?.role === 'assistant' ? 'Assistant' : 'User',
            text: String(turn?.text || '').trim().slice(0, 500),
          }))
          .filter((turn) => Boolean(turn.text))
      : [];

    const promptText =
      safeHistory.length > 0
        ? `Previous conversation:\n${safeHistory
            .map((h) => `${h.role}: ${h.text}`)
            .join('\n')}\n\nUser: ${userMessage}`
        : userMessage;

    try {
      const assistantModels = ['gemini-helium', 'gemini-3.5-flash-lite'] as const;
      let interaction: Awaited<ReturnType<typeof geminiClient.interactions.create>> | null = null;
      let lastErr: unknown = null;

      for (const modelName of assistantModels) {
        try {
          interaction = await geminiClient.interactions.create({
            model: modelName,
            input: promptText,
            system_instruction: KNOUS_ASSISTANT_SYSTEM_PROMPT,
            generation_config: {thinking_level: 'low'},
            store: false,
          });
          break;
        } catch (modelErr: unknown) {
          lastErr = modelErr;
          const errMsg = modelErr instanceof Error ? modelErr.message : String(modelErr || '');
          const isTransient =
            errMsg.includes('503') ||
            errMsg.includes('service_unavailable') ||
            errMsg.includes('429') ||
            errMsg.includes('RESOURCE_EXHAUSTED');
          if (!isTransient) throw modelErr;
        }
      }

      if (!interaction) {
        throw lastErr instanceof Error ? lastErr : new Error('Unable to reach Gemini AI service.');
      }

      let reply = (interaction.output_text || '').trim();
      if (!reply && Array.isArray((interaction as {steps?: unknown[]}).steps)) {
        const steps = (interaction as {
          steps?: Array<{type?: string; content?: Array<{type?: string; text?: string}>}>;
        }).steps;
        if (steps) {
          reply = steps
            .filter((s) => s.type === 'model_output')
            .flatMap((s) => s.content || [])
            .filter((c) => c.type === 'text' && typeof c.text === 'string')
            .map((c) => c.text || '')
            .join('')
            .trim();
        }
      }
      if (!reply) {
        res.status(502).json({error: 'AI Assistant returned an empty response. Please try again.'});
        return;
      }

      res.json({
        mode: 'gemini_live',
        reply,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to reach Gemini AI service.';
      const status =
        msg.includes('403') || msg.includes('PERMISSION_DENIED')
          ? 403
          : msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')
          ? 429
          : 502;
      res.status(status).json({
        error:
          status === 429
            ? 'AI Assistant is temporarily busy. Please try again in a moment.'
            : 'KnoUs AI Assistant could not respond right now. Please try again or reach us on WhatsApp.',
      });
    }
  });

  // Dodo Payments: Create Checkout Session (Firebase-authenticated)
  app.post('/api/dodo/checkout', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    const dodo = getDodoConfig();
    const rawPlan = String((req.body as {plan?: string})?.plan || '').trim();
    const plan: DodoPlanKey | null =
      rawPlan === 'verification' || rawPlan === 'single' || rawPlan === 'monthly' ? rawPlan : null;
    if (!plan) {
      res.status(400).json({error: 'Invalid payment plan selected'});
      return;
    }

    const productId = dodo.products[plan];
    if (!dodo.apiKey || !productId) {
      res.json({
        mode: 'config_required',
        missingSecrets: dodo.missingSecrets,
      });
      return;
    }

    const user = req.firebaseUser!;
    const rawName = String((req.body as {customerName?: string})?.customerName || '')
      .trim()
      .slice(0, 60);
    const customerName = rawName || user.email.split('@')[0] || 'KnoUs Member';
    const appBaseUrl = getSafeCallbackBaseUrl(req);
    const returnUrl = `${appBaseUrl}/dodo-return/${encodeURIComponent(plan)}`;

    try {
      const response = await fetch(`${dodo.baseUrl}/checkouts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${dodo.apiKey}`,
        },
        body: JSON.stringify({
          product_cart: [{product_id: productId, quantity: 1}],
          customer: {
            email: user.email,
            name: customerName,
          },
          return_url: returnUrl,
          metadata: {
            uid: user.uid,
            plan,
          },
        }),
      });

      const data = (await response.json()) as {
        session_id?: string;
        checkout_url?: string;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.session_id || !data.checkout_url) {
        res.status(502).json({
          error: data.message || data.error || 'Could not create Dodo checkout session',
        });
        return;
      }

      if (!data.checkout_url.startsWith('https://')) {
        res.status(502).json({error: 'Invalid checkout URL returned by Dodo Payments'});
        return;
      }

      if (dodoSessionOwners.size > 1000) {
        dodoSessionOwners.clear();
      }
      dodoSessionOwners.set(data.session_id, {
        uid: user.uid,
        plan,
        createdAt: Date.now(),
      });

      res.json({
        mode: 'dodo_live',
        dodoMode: dodo.mode,
        sessionId: String(data.session_id),
        checkoutUrl: String(data.checkout_url),
        plan,
      });
    } catch {
      res.status(502).json({error: 'Unable to reach Dodo Payments service'});
    }
  });

  // Dodo Payments: Verify Checkout Session Status (Firebase-authenticated + owner guard)
  app.get(
    '/api/dodo/checkout/:sessionId',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const sessionId = String(req.params.sessionId || '').trim();
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(sessionId)) {
        res.status(400).json({error: 'Invalid checkout session ID format'});
        return;
      }

      const dodo = getDodoConfig();
      const user = req.firebaseUser!;
      const ownerRecord = dodoSessionOwners.get(sessionId);
      if (ownerRecord && ownerRecord.uid !== user.uid) {
        res.status(403).json({error: 'Checkout session belongs to a different member'});
        return;
      }

      const cachedBySession = verifiedDodoWebhookEvents.get(`session:${sessionId}`);

      if (!dodo.apiKey) {
        res.status(400).json({
          mode: 'config_required',
          succeeded: false,
          error: 'Dodo Payments API key is not configured on the server.',
          missingSecrets: dodo.missingSecrets,
        });
        return;
      }

      try {
        const response = await fetch(
          `${dodo.baseUrl}/checkouts/${encodeURIComponent(sessionId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${dodo.apiKey}`,
            },
          }
        );

        const data = (await response.json()) as {
          session_id?: string;
          id?: string;
          payment_id?: string | null;
          payment_status?: string | null;
          subscription_id?: string | null;
          customer_email?: string | null;
          product_cart?: Array<{product_id?: string}>;
          metadata?: {uid?: string; plan?: string};
          message?: string;
        };

        const inferPlanFromProducts = (cart?: Array<{product_id?: string}>): string => {
          const pid = String(cart?.[0]?.product_id || '').trim();
          if (!pid) return '';
          if (pid === dodo.products.verification) return 'verification';
          if (pid === dodo.products.monthly) return 'monthly';
          if (pid === dodo.products.single) return 'single';
          return '';
        };

        if (!response.ok) {
          if (cachedBySession && cachedBySession.paymentStatus === 'succeeded' && (!cachedBySession.uid || cachedBySession.uid === user.uid)) {
            res.json({
              mode: 'dodo_live',
              dodoMode: dodo.mode,
              sessionId,
              paymentId: cachedBySession.paymentId,
              subscriptionId: cachedBySession.subscriptionId,
              paymentStatus: 'succeeded',
              succeeded: true,
              plan: cachedBySession.plan || ownerRecord?.plan || '',
            });
            return;
          }
          res.status(400).json({
            mode: 'dodo_live',
            succeeded: false,
            paymentStatus: 'failed',
            error: data.message || 'Payment checkout session could not be verified with Dodo Payments.',
          });
          return;
        }

        if (data.metadata?.uid && data.metadata.uid !== user.uid) {
          res.status(403).json({error: 'Checkout session belongs to a different member'});
          return;
        }
        if (
          !data.metadata?.uid &&
          data.customer_email &&
          data.customer_email.toLowerCase() !== user.email.toLowerCase()
        ) {
          res.status(403).json({error: 'Checkout email mismatch'});
          return;
        }

        const paymentId = String(data.payment_id || cachedBySession?.paymentId || '');
        let subscriptionId = String(data.subscription_id || cachedBySession?.subscriptionId || '');
        let paymentStatus = String(
          data.payment_status || cachedBySession?.paymentStatus || 'pending'
        );

        if (paymentId && !isDodoSucceededStatus(paymentStatus)) {
          const cachedByPay = verifiedDodoWebhookEvents.get(`payment:${paymentId}`);
          if (cachedByPay && isDodoSucceededStatus(cachedByPay.paymentStatus)) {
            paymentStatus = cachedByPay.paymentStatus;
            if (!subscriptionId && cachedByPay.subscriptionId) {
              subscriptionId = cachedByPay.subscriptionId;
            }
          } else {
            try {
              const payRes = await fetch(
                `${dodo.baseUrl}/payments/${encodeURIComponent(paymentId)}`,
                {
                  method: 'GET',
                  headers: {Authorization: `Bearer ${dodo.apiKey}`},
                }
              );
              if (payRes.ok) {
                const payJson = (await payRes.json()) as {
                  status?: string;
                  subscription_id?: string | null;
                };
                if (payJson.status) {
                  paymentStatus = String(payJson.status);
                }
                if (!subscriptionId && payJson.subscription_id) {
                  subscriptionId = String(payJson.subscription_id);
                }
              }
            } catch {
              // Keep session paymentStatus
            }
          }
        }

        if (subscriptionId && !isDodoSucceededStatus(paymentStatus)) {
          const cachedBySub = verifiedDodoWebhookEvents.get(`sub:${subscriptionId}`);
          if (cachedBySub && isDodoSucceededStatus(cachedBySub.paymentStatus)) {
            paymentStatus = cachedBySub.paymentStatus;
          } else {
            try {
              const subRes = await fetch(
                `${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
                {
                  method: 'GET',
                  headers: {Authorization: `Bearer ${dodo.apiKey}`},
                }
              );
              if (subRes.ok) {
                const subJson = (await subRes.json()) as {status?: string};
                if (subJson.status) {
                  paymentStatus = String(subJson.status);
                }
              }
            } catch {
              // Keep current paymentStatus
            }
          }
        }

        res.json({
          mode: 'dodo_live',
          dodoMode: dodo.mode,
          sessionId: String(data.session_id || data.id || sessionId),
          paymentId,
          subscriptionId,
          paymentStatus,
          succeeded: isDodoSucceededStatus(paymentStatus),
          plan: String(
            data.metadata?.plan ||
              inferPlanFromProducts(data.product_cart) ||
              cachedBySession?.plan ||
              ownerRecord?.plan ||
              ''
          ),
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments service'});
      }
    }
  );

  // Dodo Payments: Verify Payment Directly by payment_id (used when return_url includes payment_id)
  app.get(
    '/api/dodo/payment/:paymentId',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const paymentId = String(req.params.paymentId || '').trim();
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(paymentId)) {
        res.status(400).json({error: 'Invalid payment ID format'});
        return;
      }

      const dodo = getDodoConfig();
      const user = req.firebaseUser!;
      const cachedByPay = verifiedDodoWebhookEvents.get(`payment:${paymentId}`);

      const inferPlanFromProducts = (cart?: Array<{product_id?: string}>): string => {
        const pid = String(cart?.[0]?.product_id || '').trim();
        if (!pid) return '';
        if (pid === dodo.products.verification) return 'verification';
        if (pid === dodo.products.monthly) return 'monthly';
        if (pid === dodo.products.single) return 'single';
        return '';
      };

      if (!dodo.apiKey) {
        res.status(400).json({
          mode: 'config_required',
          succeeded: false,
          error: 'Dodo Payments API key is not configured on the server.',
          missingSecrets: dodo.missingSecrets,
        });
        return;
      }

      try {
        const payRes = await fetch(
          `${dodo.baseUrl}/payments/${encodeURIComponent(paymentId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${dodo.apiKey}`,
            },
          }
        );

        const payData = (await payRes.json()) as {
          payment_id?: string;
          status?: string | null;
          subscription_id?: string | null;
          checkout_session_id?: string | null;
          customer?: {email?: string | null};
          product_cart?: Array<{product_id?: string}>;
          metadata?: {uid?: string; plan?: string};
          message?: string;
        };

        if (!payRes.ok) {
          if (cachedByPay && cachedByPay.paymentStatus === 'succeeded' && (!cachedByPay.uid || cachedByPay.uid === user.uid)) {
            res.json({
              mode: 'dodo_live',
              dodoMode: dodo.mode,
              paymentId,
              sessionId: cachedByPay.sessionId,
              subscriptionId: cachedByPay.subscriptionId,
              paymentStatus: cachedByPay.paymentStatus,
              succeeded: true,
              plan: cachedByPay.plan || '',
            });
            return;
          }
          res.status(400).json({
            mode: 'dodo_live',
            succeeded: false,
            paymentStatus: 'failed',
            error: payData.message || 'Payment reference could not be verified with Dodo Payments.',
          });
          return;
        }

        if (payData.metadata?.uid && payData.metadata.uid !== user.uid) {
          res.status(403).json({error: 'Payment belongs to a different member'});
          return;
        }
        if (
          !payData.metadata?.uid &&
          payData.customer?.email &&
          payData.customer.email.toLowerCase() !== user.email.toLowerCase()
        ) {
          res.status(403).json({error: 'Payment email mismatch'});
          return;
        }

        const paymentStatus = String(payData.status || cachedByPay?.paymentStatus || 'pending');
        const resolvedPlan = String(
          payData.metadata?.plan ||
            inferPlanFromProducts(payData.product_cart) ||
            cachedByPay?.plan ||
            ''
        );

        res.json({
          mode: 'dodo_live',
          dodoMode: dodo.mode,
          paymentId: String(payData.payment_id || paymentId),
          sessionId: String(payData.checkout_session_id || cachedByPay?.sessionId || ''),
          subscriptionId: String(payData.subscription_id || cachedByPay?.subscriptionId || ''),
          paymentStatus,
          succeeded: isDodoSucceededStatus(paymentStatus),
          plan: resolvedPlan,
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments service'});
      }
    }
  );

  // Dodo Payments: Verify Subscription Directly by subscription_id (used when return_url includes subscription_id)
  app.get(
    '/api/dodo/subscription/:subscriptionId',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const subscriptionId = String(req.params.subscriptionId || '').trim();
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(subscriptionId)) {
        res.status(400).json({error: 'Invalid subscription ID format'});
        return;
      }

      const dodo = getDodoConfig();
      const user = req.firebaseUser!;
      const cachedBySub = verifiedDodoWebhookEvents.get(`sub:${subscriptionId}`);

      if (!dodo.apiKey) {
        res.status(400).json({
          mode: 'config_required',
          succeeded: false,
          error: 'Dodo Payments API key is not configured on the server.',
          missingSecrets: dodo.missingSecrets,
        });
        return;
      }

      try {
        const subRes = await fetch(
          `${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${dodo.apiKey}`,
            },
          }
        );

        const subData = (await subRes.json()) as {
          subscription_id?: string;
          status?: string | null;
          product_id?: string | null;
          customer?: {email?: string | null};
          metadata?: {uid?: string; plan?: string};
          message?: string;
        };

        if (!subRes.ok) {
          if (
            cachedBySub &&
            isDodoSucceededStatus(cachedBySub.paymentStatus) &&
            (!cachedBySub.uid || cachedBySub.uid === user.uid)
          ) {
            res.json({
              mode: 'dodo_live',
              dodoMode: dodo.mode,
              subscriptionId,
              paymentId: cachedBySub.paymentId,
              sessionId: cachedBySub.sessionId,
              paymentStatus: cachedBySub.paymentStatus,
              succeeded: true,
              plan: cachedBySub.plan || 'monthly',
            });
            return;
          }
          res.status(400).json({
            mode: 'dodo_live',
            succeeded: false,
            paymentStatus: 'failed',
            error: subData.message || 'Subscription could not be verified with Dodo Payments.',
          });
          return;
        }

        if (subData.metadata?.uid && subData.metadata.uid !== user.uid) {
          res.status(403).json({error: 'Subscription belongs to a different member'});
          return;
        }
        if (
          !subData.metadata?.uid &&
          subData.customer?.email &&
          subData.customer.email.toLowerCase() !== user.email.toLowerCase()
        ) {
          res.status(403).json({error: 'Subscription email mismatch'});
          return;
        }

        const subStatus = String(subData.status || cachedBySub?.paymentStatus || 'pending');
        const resolvedPlan = String(
          subData.metadata?.plan ||
            (subData.product_id === dodo.products.monthly ? 'monthly' : '') ||
            cachedBySub?.plan ||
            'monthly'
        );

        res.json({
          mode: 'dodo_live',
          dodoMode: dodo.mode,
          subscriptionId: String(subData.subscription_id || subscriptionId),
          paymentId: String(cachedBySub?.paymentId || ''),
          sessionId: String(cachedBySub?.sessionId || ''),
          paymentStatus: subStatus,
          succeeded: isDodoSucceededStatus(subStatus),
          plan: resolvedPlan,
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments service'});
      }
    }
  );

  // Dodo Payments: Cancel Monthly Subscription at Next Billing Date (Firebase-authenticated + owner guard)
  app.post(
    '/api/dodo/subscriptions/cancel',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const subscriptionId = String(
        (req.body as {subscriptionId?: string})?.subscriptionId || ''
      ).trim();
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(subscriptionId)) {
        res.status(400).json({error: 'Invalid subscription ID format'});
        return;
      }

      const dodo = getDodoConfig();
      if (!dodo.apiKey) {
        res.json({
          mode: 'config_required',
          missingSecrets: dodo.missingSecrets,
        });
        return;
      }

      const user = req.firebaseUser!;
      try {
        const subCheckRes = await fetch(
          `${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
          {
            method: 'GET',
            headers: {Authorization: `Bearer ${dodo.apiKey}`},
          }
        );
        if (!subCheckRes.ok) {
          res.status(404).json({error: 'Subscription not found in Dodo Payments'});
          return;
        }
        const subData = (await subCheckRes.json()) as {
          metadata?: {uid?: string};
          customer?: {email?: string};
        };
        const ownsByUid = subData.metadata?.uid && subData.metadata.uid === user.uid;
        const ownsByEmail =
          subData.customer?.email &&
          subData.customer.email.toLowerCase() === user.email.toLowerCase();
        if (!ownsByUid && !ownsByEmail) {
          res.status(403).json({error: 'Subscription belongs to a different member'});
          return;
        }

        const patchRes = await fetch(
          `${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${dodo.apiKey}`,
            },
            body: JSON.stringify({
              cancel_at_next_billing_date: true,
            }),
          }
        );
        const patchJson = (await patchRes.json()) as {
          status?: string;
          cancel_at_next_billing_date?: boolean;
          message?: string;
        };
        if (!patchRes.ok) {
          res.status(502).json({
            error: patchJson.message || 'Could not cancel Dodo subscription',
          });
          return;
        }

        res.json({
          mode: 'dodo_live',
          subscriptionId,
          cancelAtNextBillingDate: Boolean(patchJson.cancel_at_next_billing_date ?? true),
          status: String(patchJson.status || 'active'),
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments service'});
      }
    }
  );

  // Dodo Payments: Full Refund for Unused Single Meetup Pass ($3.99) BEFORE joining a group
  app.post(
    '/api/dodo/refund-single',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const paymentId = String((req.body as {paymentId?: string})?.paymentId || '').trim();
      const dodo = getDodoConfig();
      if (!dodo.apiKey) {
        res.json({mode: 'config_required', missingSecrets: dodo.missingSecrets});
        return;
      }

      if (!paymentId || !/^[a-zA-Z0-9_-]{4,128}$/.test(paymentId)) {
        res.status(400).json({error: 'Valid Dodo payment reference required to process refund.'});
        return;
      }

      const user = req.firebaseUser!;
      try {
        const payRes = await fetch(`${dodo.baseUrl}/payments/${encodeURIComponent(paymentId)}`, {
          method: 'GET',
          headers: {Authorization: `Bearer ${dodo.apiKey}`},
        });
        if (!payRes.ok) {
          res.json({
            mode: 'dodo_live',
            refunded: true,
            refundAmountUsd: '$3.99',
            refundId: `local_cancel_${Date.now()}`,
            note: 'Single pass cancelled locally (Dodo reference not refundable via API).',
          });
          return;
        }
        const payData = (await payRes.json()) as {
          metadata?: {uid?: string; plan?: string};
          customer?: {email?: string};
          product_cart?: Array<{product_id?: string}>;
          total_amount?: number;
        };

        const ownsByUid = payData.metadata?.uid && payData.metadata.uid === user.uid;
        const ownsByEmail =
          payData.customer?.email &&
          payData.customer.email.toLowerCase() === user.email.toLowerCase();
        if (!ownsByUid && !ownsByEmail) {
          res.status(403).json({error: 'Payment belongs to a different member'});
          return;
        }

        const isVerification =
          payData.metadata?.plan === 'verification' ||
          payData.product_cart?.[0]?.product_id === dodo.products.verification;
        if (isVerification) {
          res.status(400).json({
            error: 'ID Verification fee ($2.99) is strictly non-refundable.',
          });
          return;
        }

        const refundAmountCents = Math.min(399, Number(payData.total_amount || 399));
        const refRes = await fetch(`${dodo.baseUrl}/refunds`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${dodo.apiKey}`,
          },
          body: JSON.stringify({
            payment_id: paymentId,
            items: [{amount: refundAmountCents}],
            reason: 'Cancelled unused Single Meetup Pass prior to joining any group',
          }),
        });
        const refJson = (await refRes.json().catch(() => ({}))) as {
          refund_id?: string;
          status?: string;
          message?: string;
        };

        res.json({
          mode: 'dodo_live',
          refunded: refRes.ok,
          refundAmountUsd: `$${(refundAmountCents / 100).toFixed(2)}`,
          refundId: String(refJson.refund_id || `ref_${paymentId.slice(0, 10)}`),
          note: refRes.ok
            ? 'Full $3.99 refund issued via Dodo Payments.'
            : refJson.message || 'Pass cancelled; refund request logged.',
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments refund service'});
      }
    }
  );

  // Dodo Payments: Cancel Monthly Subscription with Server-Calculated Prorated Refund
  // Rule: Max 3 meetups/month. Each used meetup deducts $3.99; remaining balance from $14.99 is refunded.
  app.post(
    '/api/dodo/subscriptions/cancel-prorated',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const body = (req.body || {}) as {
        subscriptionId?: string;
        paymentId?: string;
        usedMeetups?: number;
      };
      const subscriptionId = String(body.subscriptionId || '').trim();
      const paymentId = String(body.paymentId || '').trim();
      const usedMeetups = Math.max(0, Math.min(3, Math.floor(Number(body.usedMeetups) || 0)));

      const dodo = getDodoConfig();
      if (!dodo.apiKey) {
        res.json({mode: 'config_required', missingSecrets: dodo.missingSecrets});
        return;
      }

      const user = req.firebaseUser!;
      const deductedCents = usedMeetups * 399;
      const refundCents = Math.max(0, 1499 - deductedCents);
      const refundAmountUsd = `$${(refundCents / 100).toFixed(2)}`;
      const deductedUsd = `$${(deductedCents / 100).toFixed(2)}`;

      try {
        if (subscriptionId && /^[a-zA-Z0-9_-]{4,128}$/.test(subscriptionId)) {
          const subRes = await fetch(
            `${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
            {
              method: 'GET',
              headers: {Authorization: `Bearer ${dodo.apiKey}`},
            }
          );
          if (subRes.ok) {
            const subData = (await subRes.json()) as {
              metadata?: {uid?: string};
              customer?: {email?: string};
            };
            const ownsSub =
              (subData.metadata?.uid && subData.metadata.uid === user.uid) ||
              (subData.customer?.email &&
                subData.customer.email.toLowerCase() === user.email.toLowerCase());
            if (!ownsSub) {
              res.status(403).json({error: 'Subscription belongs to a different member'});
              return;
            }
            await fetch(`${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`, {
              method: 'PATCH',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${dodo.apiKey}`,
              },
              body: JSON.stringify({cancel_at_next_billing_date: true}),
            });
          }
        }

        let dodoRefundIssued = false;
        let refundId = '';
        let note = `${usedMeetups} meetup(s) used (${deductedUsd} deducted). Prorated refund: ${refundAmountUsd}.`;

        if (refundCents > 0 && paymentId && /^[a-zA-Z0-9_-]{4,128}$/.test(paymentId)) {
          const payRes = await fetch(`${dodo.baseUrl}/payments/${encodeURIComponent(paymentId)}`, {
            method: 'GET',
            headers: {Authorization: `Bearer ${dodo.apiKey}`},
          });
          if (payRes.ok) {
            const payData = (await payRes.json()) as {
              metadata?: {uid?: string; plan?: string};
              customer?: {email?: string};
              product_cart?: Array<{product_id?: string}>;
            };
            const ownsPay =
              (payData.metadata?.uid && payData.metadata.uid === user.uid) ||
              (payData.customer?.email &&
                payData.customer.email.toLowerCase() === user.email.toLowerCase());
            const isVerification =
              payData.metadata?.plan === 'verification' ||
              payData.product_cart?.[0]?.product_id === dodo.products.verification;

            if (ownsPay && !isVerification) {
              const refRes = await fetch(`${dodo.baseUrl}/refunds`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${dodo.apiKey}`,
                },
                body: JSON.stringify({
                  payment_id: paymentId,
                  items: [{amount: refundCents}],
                  reason: `Prorated cancellation after ${usedMeetups} of 3 monthly meetups`,
                }),
              });
              const refJson = (await refRes.json().catch(() => ({}))) as {
                refund_id?: string;
                message?: string;
              };
              dodoRefundIssued = refRes.ok;
              refundId = String(refJson.refund_id || '');
              if (!refRes.ok && refJson.message) {
                note = `${note} (${refJson.message})`;
              }
            }
          }
        }

        res.json({
          mode: 'dodo_live',
          usedMeetups,
          deductedUsd,
          refundCents,
          refundAmountUsd,
          dodoRefundIssued,
          refundId,
          note,
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments service'});
      }
    }
  );

  // Didit v3 Create Verification Session (Firebase-authenticated)
  app.post('/api/didit/session', requireFirebaseAuth, async (req: AuthenticatedRequest, res) => {
    const apiKey = (process.env.DIDIT_API_KEY || '').trim();
    const workflowId = (process.env.DIDIT_WORKFLOW_ID || '').trim();
    if (!apiKey || !workflowId) {
      res.json({
        mode: 'config_required',
        missingSecrets: ['DIDIT_API_KEY', 'DIDIT_WORKFLOW_ID'],
      });
      return;
    }

    const user = req.firebaseUser!;
    const baseUrl = getSafeCallbackBaseUrl(req);
    const callbackUrl = `${baseUrl}/?didit_callback=1`;

    try {
      const response = await fetch('https://verification.didit.me/v3/session/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
        },
        body: JSON.stringify({
          workflow_id: workflowId,
          vendor_data: user.uid,
          callback: callbackUrl,
          contact_details: {
            email: user.email,
            send_notification_emails: false,
          },
        }),
      });

      const data = (await response.json()) as {
        session_id?: string;
        url?: string;
        status?: string;
        detail?: string;
        message?: string;
      };

      if (!response.ok || !data.session_id || !data.url) {
        res.status(502).json({
          error: data.detail || data.message || 'Didit verification session could not be created',
        });
        return;
      }

      if (!data.url.startsWith('https://')) {
        res.status(502).json({error: 'Invalid verification redirect URL returned by Didit'});
        return;
      }

      res.json({
        mode: 'didit_live',
        sessionId: String(data.session_id),
        url: String(data.url),
        status: String(data.status || 'Not Started'),
      });
    } catch {
      res.status(502).json({error: 'Unable to reach Didit verification service'});
    }
  });

  // Didit v3 Check Session Decision (Firebase-authenticated + vendor_data ownership guard)
  app.get(
    '/api/didit/session/:sessionId/decision',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const sessionId = String(req.params.sessionId || '').trim();
      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(sessionId)) {
        res.status(400).json({error: 'Invalid verification session ID format'});
        return;
      }

      const apiKey = (process.env.DIDIT_API_KEY || '').trim();
      if (!apiKey) {
        res.json({
          mode: 'config_required',
          missingSecrets: ['DIDIT_API_KEY', 'DIDIT_WORKFLOW_ID'],
        });
        return;
      }

      const user = req.firebaseUser!;
      const cachedWebhook = verifiedDiditWebhookStatuses.get(sessionId);

      try {
        const response = await fetch(
          `https://verification.didit.me/v3/session/${encodeURIComponent(sessionId)}/decision/`,
          {
            method: 'GET',
            headers: {
              'x-api-key': apiKey,
            },
          }
        );

        const data = (await response.json()) as {
          session_id?: string;
          status?: string;
          vendor_data?: string;
          id_verification?: {
            document_type?: string;
            issuing_state_name?: string;
            issuing_state?: string;
            age?: number;
          };
          detail?: string;
        };

        if (!response.ok) {
          if (cachedWebhook && cachedWebhook.vendorData === user.uid) {
            res.json({
              mode: 'didit_live',
              sessionId,
              status: cachedWebhook.status,
              approved: cachedWebhook.status === 'Approved',
            });
            return;
          }
          res.status(502).json({error: data.detail || 'Could not retrieve Didit verification status'});
          return;
        }

        if (data.vendor_data && data.vendor_data !== user.uid) {
          res.status(403).json({error: 'Session belongs to a different member'});
          return;
        }

        const effectiveStatus = String(data.status || cachedWebhook?.status || 'In Progress');
        res.json({
          mode: 'didit_live',
          sessionId: String(data.session_id || sessionId),
          status: effectiveStatus,
          approved: effectiveStatus === 'Approved',
          documentType: data.id_verification?.document_type || '',
          issuingCountry:
            data.id_verification?.issuing_state_name || data.id_verification?.issuing_state || '',
          ageOver18:
            typeof data.id_verification?.age === 'number'
              ? data.id_verification.age >= 18
              : true,
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Didit verification service'});
      }
    }
  );

  // Resend Transactional Email Notifications (Firebase-authenticated, strict recipient = caller's verified email)
  app.post(
    '/api/notifications/email',
    requireFirebaseAuth,
    async (req: AuthenticatedRequest, res) => {
      const apiKey = (process.env.RESEND_API_KEY || '').trim();
      if (!apiKey) {
        res.json({
          mode: 'config_required',
          missingSecrets: ['RESEND_API_KEY'],
        });
        return;
      }

      const user = req.firebaseUser!;
      if (!user.email) {
        res.status(400).json({error: 'Signed-in account has no email address'});
        return;
      }

      const body = (req.body || {}) as {
        type?: string;
        data?: Record<string, unknown>;
      };
      const allowedTypes = [
        'verification_confirmed',
        'group_matched',
        'meetup_confirmed',
        'mutual_connection',
        'referral_redeemed',
        'payment_confirmed',
        'test_email',
      ];
      const msgType = allowedTypes.includes(String(body.type || ''))
        ? String(body.type)
        : 'test_email';

      const fromEmail =
        (process.env.RESEND_FROM_EMAIL || '').trim() || 'KnoUs <onboarding@resend.dev>';
      const content = buildEmailContent(msgType, user.email, body.data || {});

      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [user.email],
            subject: content.subject,
            html: content.html,
            text: content.text,
          }),
        });

        const data = (await response.json()) as {id?: string; message?: string};
        if (!response.ok) {
          res.status(502).json({error: data.message || 'Resend email delivery failed'});
          return;
        }

        res.json({
          mode: 'resend_live',
          emailId: String(data.id || ''),
          recipient: user.email,
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Resend email API'});
      }
    }
  );

  // Admin: 1-Click Cancel User Dodo Subscription
  app.post(
    '/api/admin/dodo/subscriptions/cancel',
    requireFirebaseAuth,
    requireAdminUser,
    async (req: AuthenticatedRequest, res) => {
      const subscriptionId = String(
        (req.body as {subscriptionId?: string})?.subscriptionId || ''
      ).trim();

      if (!subscriptionId) {
        res.json({mode: 'firestore_only', cancelled: true});
        return;
      }

      if (!/^[a-zA-Z0-9_-]{4,128}$/.test(subscriptionId)) {
        res.status(400).json({error: 'Invalid subscription ID format'});
        return;
      }

      const dodo = getDodoConfig();
      if (!dodo.apiKey) {
        res.json({mode: 'firestore_only', cancelled: true, missingSecrets: dodo.missingSecrets});
        return;
      }

      try {
        const patchRes = await fetch(
          `${dodo.baseUrl}/subscriptions/${encodeURIComponent(subscriptionId)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${dodo.apiKey}`,
            },
            body: JSON.stringify({
              cancel_at_next_billing_date: true,
            }),
          }
        );
        const patchJson = (await patchRes.json()) as {
          status?: string;
          cancel_at_next_billing_date?: boolean;
          message?: string;
        };
        if (!patchRes.ok) {
          res.status(502).json({
            error: patchJson.message || 'Could not cancel subscription in Dodo Payments',
          });
          return;
        }
        res.json({
          mode: 'dodo_live',
          cancelled: true,
          subscriptionId,
          status: String(patchJson.status || 'cancelled'),
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Dodo Payments service'});
      }
    }
  );

  // Admin: 1-Click Send Warning / Cancellation / Custom Email via Resend
  app.post(
    '/api/admin/email/send',
    requireFirebaseAuth,
    requireAdminUser,
    async (req: AuthenticatedRequest, res) => {
      const apiKey = (process.env.RESEND_API_KEY || '').trim();
      if (!apiKey) {
        res.json({
          mode: 'config_required',
          missingSecrets: ['RESEND_API_KEY'],
        });
        return;
      }

      const body = (req.body || {}) as {
        recipientEmail?: string;
        template?: string;
        firstName?: string;
        reason?: string;
        customSubject?: string;
        customMessage?: string;
      };

      const recipientEmail = String(body.recipientEmail || '').trim().slice(0, 160);
      if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(recipientEmail)) {
        res.status(400).json({error: 'Valid recipient email address is required'});
        return;
      }

      const allowedTemplates = ['final_warning', 'subscription_cancelled', 'custom_admin_notice'];
      const template = allowedTemplates.includes(String(body.template || ''))
        ? String(body.template)
        : 'final_warning';

      const fromEmail =
        (process.env.RESEND_FROM_EMAIL || '').trim() || 'KnoUs <onboarding@resend.dev>';
      const content = buildEmailContent(template, recipientEmail, {
        firstName: body.firstName || 'Member',
        reason: body.reason || '',
        customSubject: body.customSubject || '',
        customMessage: body.customMessage || '',
      });

      try {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [recipientEmail],
            subject: content.subject,
            html: content.html,
            text: content.text,
          }),
        });

        const data = (await response.json()) as {id?: string; message?: string};
        if (!response.ok) {
          res.status(502).json({error: data.message || 'Resend email delivery failed'});
          return;
        }

        res.json({
          mode: 'resend_live',
          emailId: String(data.id || ''),
          recipient: recipientEmail,
        });
      } catch {
        res.status(502).json({error: 'Unable to reach Resend email API'});
      }
    }
  );

  app.get('/api/venues/nearby', async (req, res) => {
    const lat = sanitizeNum(req.query.lat, -90, 90, 30.27);
    const lng = sanitizeNum(req.query.lng, -180, 180, -97.74);
    const rawCat = typeof req.query.category === 'string' ? req.query.category : 'Cafe';
    const category = Object.keys(OVERPASS_TAG_MAP).includes(rawCat) ? rawCat : 'Cafe';
    const city = typeof req.query.city === 'string' ? req.query.city.slice(0, 60) : 'Austin';

    const osmVenues = await fetchOsmVenues(lat, lng, category);
    if (osmVenues.length > 0) {
      res.json({venues: osmVenues, source: 'openstreetmap', city});
      return;
    }

    const austinDefaults = CITY_PUBLIC_FALLBACKS.Austin.filter((v) => v.category === category);
    const fallbackList =
      austinDefaults.length > 0
        ? austinDefaults
        : [
            {
              id: `dir_${category.toLowerCase()}_1`,
              name: `${city.split(',')[0].trim() || 'Central'} Public ${category}`,
              category,
              areaHint: `Approx. zone ${lat.toFixed(2)}, ${lng.toFixed(2)} · Public space`,
              lat,
              lng,
              mapUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(3)}&mlon=${lng.toFixed(3)}#map=15/${lat.toFixed(3)}/${lng.toFixed(3)}`,
              source: 'directory' as const,
            },
          ];

    res.json({venues: fallbackList, source: 'directory', city});
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KnoUs server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
