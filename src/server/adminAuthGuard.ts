import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import axios from 'axios';

const DEFAULT_ADMIN_EMAILS = ['shabdkumar038@gmail.com'];

const tokenVerifyCache = new Map<
  string,
  { email: string; expiresAt: number }
>();

function getFirebaseWebApiKey(): string {
  const envKey = (
    process.env.VITE_FIREBASE_API_KEY ||
    process.env.FIREBASE_API_KEY ||
    ''
  ).trim();
  if (envKey) return envKey;

  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      if (parsed?.apiKey) return String(parsed.apiKey).trim();
    }
  } catch {
    // Ignore file read error
  }
  return '';
}

function getAllowedAdminEmails(): Set<string> {
  const extra = (process.env.ADMIN_OWNER_EMAIL || '')
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...DEFAULT_ADMIN_EMAILS, ...extra]);
}

export function isLocalDeveloperHost(headers: Record<string, any>): boolean {
  const isVercel = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
  if (isVercel) return false;

  const reqHost = String(
    headers['x-forwarded-host'] || headers.host || ''
  ).toLowerCase();

  if (!reqHost) return false;
  if (reqHost.startsWith('ais-pre-')) return false;

  return (
    reqHost.includes('localhost') ||
    reqHost.includes('127.0.0.1') ||
    reqHost.includes('0.0.0.0') ||
    reqHost.startsWith('ais-dev-')
  );
}

async function verifyFirebaseOwnerIdToken(
  idToken: string
): Promise<{ valid: boolean; email?: string }> {
  const cleanToken = (idToken || '').trim();
  if (!cleanToken || cleanToken.split('.').length !== 3) {
    return { valid: false };
  }

  const hash = crypto.createHash('sha256').update(cleanToken).digest('hex').slice(0, 24);
  const cached = tokenVerifyCache.get(hash);
  if (cached && cached.expiresAt > Date.now()) {
    return { valid: true, email: cached.email };
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return { valid: false };

  try {
    const res = await axios.post(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      { idToken: cleanToken },
      { headers: { 'Content-Type': 'application/json' }, timeout: 6000 }
    );

    const user = Array.isArray(res.data?.users) ? res.data.users[0] : null;
    const email = String(user?.email || '').trim().toLowerCase();
    const emailVerified = Boolean(user?.emailVerified);
    const allowedEmails = getAllowedAdminEmails();

    if (email && emailVerified && allowedEmails.has(email)) {
      tokenVerifyCache.set(hash, {
        email,
        expiresAt: Date.now() + 5 * 60 * 1000
      });
      return { valid: true, email };
    }
  } catch {
    // Invalid or expired Firebase token
  }

  return { valid: false };
}

export async function verifyAdminAccessRequest(params: {
  headers: Record<string, any>;
  bodyAdminKey?: string;
  bodyIdToken?: string;
}): Promise<{
  authorized: boolean;
  mode: 'admin_key' | 'firebase_owner' | 'dev_host' | 'denied';
  email?: string;
}> {
  const headers = params.headers || {};

  // 1. Check ADMIN_ACCESS_KEY (header or body)
  const expectedAdminKey = (process.env.ADMIN_ACCESS_KEY || '').trim();
  const providedKey = String(
    headers['x-admin-key'] || params.bodyAdminKey || ''
  ).trim();

  if (expectedAdminKey && providedKey && providedKey === expectedAdminKey) {
    return { authorized: true, mode: 'admin_key' };
  }

  // 2. Check Firebase Google Auth Bearer token for verified store owner/developer email
  const authHeader = String(headers.authorization || headers.Authorization || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';
  const candidateIdToken = bearerToken || String(params.bodyIdToken || '').trim();

  if (candidateIdToken) {
    const fbCheck = await verifyFirebaseOwnerIdToken(candidateIdToken);
    if (fbCheck.valid) {
      return {
        authorized: true,
        mode: 'firebase_owner',
        email: fbCheck.email
      };
    }
  }

  // 3. Local / AI Studio developer environment (never Vercel or ais-pre-* shared URL)
  if (isLocalDeveloperHost(headers)) {
    return { authorized: true, mode: 'dev_host' };
  }

  return { authorized: false, mode: 'denied' };
}

const userTokenCache = new Map<
  string,
  { uid: string; email?: string; isAnonymous: boolean; expiresAt: number }
>();

export async function verifyFirebaseUserIdToken(
  idToken: string
): Promise<{ valid: boolean; uid?: string; email?: string; isAnonymous?: boolean }> {
  const cleanToken = (idToken || '').trim();
  if (!cleanToken || cleanToken.split('.').length !== 3) {
    return { valid: false };
  }

  const hash = crypto.createHash('sha256').update(cleanToken).digest('hex').slice(0, 24);
  const cached = userTokenCache.get(hash);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      valid: !cached.isAnonymous && Boolean(cached.uid),
      uid: cached.uid,
      email: cached.email,
      isAnonymous: cached.isAnonymous
    };
  }

  const apiKey = getFirebaseWebApiKey();
  if (!apiKey) return { valid: false };

  try {
    const res = await axios.post(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      { idToken: cleanToken },
      { headers: { 'Content-Type': 'application/json' }, timeout: 6000 }
    );

    const user = Array.isArray(res.data?.users) ? res.data.users[0] : null;
    const uid = String(user?.localId || '').trim();
    const email = user?.email ? String(user.email).trim().toLowerCase() : undefined;
    const providers = Array.isArray(user?.providerUserInfo) ? user.providerUserInfo : [];
    const isAnonymous = !uid || (!email && !user?.phoneNumber && providers.length === 0);

    if (uid) {
      userTokenCache.set(hash, {
        uid,
        email,
        isAnonymous,
        expiresAt: Date.now() + 5 * 60 * 1000
      });
      if (!isAnonymous) {
        return { valid: true, uid, email, isAnonymous: false };
      }
    }
  } catch {
    // Invalid or expired Firebase ID token
  }

  return { valid: false };
}

export async function resolveAuthenticatedUserFromRequest(headers: Record<string, any>): Promise<{
  authenticated: boolean;
  uid?: string;
  email?: string;
}> {
  const authHeader = String(headers?.authorization || headers?.Authorization || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  if (!bearerToken) {
    return { authenticated: false };
  }

  const check = await verifyFirebaseUserIdToken(bearerToken);
  if (check.valid && check.uid && !check.isAnonymous) {
    return {
      authenticated: true,
      uid: check.uid,
      email: check.email
    };
  }
  return { authenticated: false };
}

const GUEST_USER_IDS = new Set([
  '',
  'cust-new',
  'cust-guest',
  'cust-shopper',
  'guest',
  'anonymous',
  'user',
  'customer',
  'null',
  'undefined'
]);

export function isValidNonGuestUserId(uid?: string | null): boolean {
  const clean = String(uid || '').trim();
  if (!clean || clean.length < 4 || clean.length > 128) return false;
  const lower = clean.toLowerCase();
  if (GUEST_USER_IDS.has(lower)) return false;
  if (lower.startsWith('usr_luz_pro')) return false;
  return true;
}

const DATA_SESSION_SECRET_FILE = path.join(process.cwd(), 'data', '.session_hmac_secret');
const SESSION_SECRET_FILE = '/tmp/luz_customer_session_secret.key';
let cachedSessionSecret = '';

function getCustomerSessionSecret(): string {
  const envSecret = (
    process.env.SESSION_SECRET ||
    process.env.OTP_HMAC_SECRET ||
    process.env.ADMIN_ACCESS_KEY ||
    process.env.JWT_SECRET ||
    process.env.FAST2SMS_API_KEY ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (envSecret) {
    return crypto.createHash('sha256').update(`session-hmac-v1:${envSecret}`).digest('hex');
  }
  if (cachedSessionSecret) return cachedSessionSecret;

  for (const filePath of [DATA_SESSION_SECRET_FILE, SESSION_SECRET_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const saved = fs.readFileSync(filePath, 'utf-8').trim();
        if (saved.length >= 32) {
          cachedSessionSecret = saved;
          return saved;
        }
      }
    } catch {
      // Try next file
    }
  }

  const generated = crypto.randomBytes(32).toString('hex');
  cachedSessionSecret = generated;

  for (const filePath of [DATA_SESSION_SECRET_FILE, SESSION_SECRET_FILE]) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, generated, { encoding: 'utf-8', mode: 0o600 });
    } catch {
      // Read-only filesystem in some serverless environments
    }
  }

  return generated;
}

export function issueCustomerSessionToken(params: {
  uid: string;
  email?: string;
  phone?: string;
  provider?: string;
  ttlSeconds?: number;
}): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + (params.ttlSeconds || 60 * 60 * 24 * 30);
  const payloadObj = {
    uid: String(params.uid || '').trim(),
    email: params.email ? String(params.email).trim().toLowerCase() : undefined,
    phone: params.phone ? String(params.phone).trim() : undefined,
    provider: params.provider || 'session',
    iat: nowSec,
    exp: expSec
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getCustomerSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `v1.${payloadB64}.${sig}`;
}

export function verifyCustomerSessionToken(token?: string | null): {
  valid: boolean;
  uid?: string;
  email?: string;
  phone?: string;
} {
  const raw = String(token || '').trim();
  if (!raw) return { valid: false };
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return { valid: false };

  const [, payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) return { valid: false };

  const expectedSig = crypto
    .createHmac('sha256', getCustomerSessionSecret())
    .update(payloadB64)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf-8');
  const bufB = Buffer.from(expectedSig, 'utf-8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    const nowSec = Math.floor(Date.now() / 1000);
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < nowSec) {
      return { valid: false };
    }
    if (!isValidNonGuestUserId(parsed.uid)) {
      return { valid: false };
    }
    return {
      valid: true,
      uid: String(parsed.uid).trim(),
      email: parsed.email ? String(parsed.email).trim() : undefined,
      phone: parsed.phone ? String(parsed.phone).trim() : undefined
    };
  } catch {
    return { valid: false };
  }
}

export async function resolveAuthenticatedOrderUser(req: {
  headers?: Record<string, any>;
  body?: Record<string, any>;
}): Promise<{
  authenticated: boolean;
  uid?: string;
  email?: string;
  phone?: string;
  method?: 'firebase' | 'session_token';
  error?: string;
}> {
  const headers = req?.headers || {};

  // 1. Primary: Real Firebase Auth Bearer ID Token (verified via Identity Toolkit, rejects anonymous)
  const fbUser = await resolveAuthenticatedUserFromRequest(headers);
  if (fbUser.authenticated && fbUser.uid && isValidNonGuestUserId(fbUser.uid)) {
    return {
      authenticated: true,
      uid: fbUser.uid,
      email: fbUser.email,
      method: 'firebase'
    };
  }

  // 2. Secondary: Server HMAC-signed customer session token (issued by /api/verify-otp or /api/auth/session)
  const sessionHeader = String(headers['x-luz-session'] || headers['X-Luz-Session'] || '').trim();
  if (sessionHeader) {
    const sessionCheck = verifyCustomerSessionToken(sessionHeader);
    if (sessionCheck.valid && sessionCheck.uid) {
      return {
        authenticated: true,
        uid: sessionCheck.uid,
        email: sessionCheck.email,
        phone: sessionCheck.phone,
        method: 'session_token'
      };
    }
  }

  return {
    authenticated: false,
    error: 'Authentication required. Please log in or create an account before placing an order.'
  };
}

