import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import axios from 'axios';
import { getEffectiveIntegrationKeysAsync } from './adminSettingsService.ts';
import { issueCustomerSessionToken } from './adminAuthGuard.ts';
import {
  checkAccountExists,
  registerAccountEverywhere,
  DUPLICATE_ACCOUNT_MESSAGE
} from './accountRegistryService.ts';

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 20 * 1000; // 20 seconds between dispatches per number
const MAX_VERIFY_ATTEMPTS = 5;

const DATA_OTP_FILE = path.join(process.cwd(), 'data', 'sms_otp_db.json');
const TMP_OTP_FILE = path.join('/tmp', 'luz_bazaar_otps.json');
const DATA_LOGS_FILE = path.join(process.cwd(), 'data', 'fast2sms_logs_db.json');
const TMP_LOGS_FILE = path.join('/tmp', 'luz_fast2sms_logs.json');
const DATA_OTP_SECRET_FILE = path.join(process.cwd(), 'data', '.otp_hmac_secret');
const TMP_OTP_SECRET_FILE = path.join('/tmp', '.luz_otp_hmac_secret');

export interface StoredOtpChallenge {
  challengeId: string;
  phone: string;
  nonce: string;
  otpHash: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
  consumed: boolean;
  gateway: string;
  reason?: string;
  orderId?: string;
  mode?: string;
}

interface OtpDbState {
  byPhone: Record<string, StoredOtpChallenge>;
  byChallengeId: Record<string, StoredOtpChallenge>;
  consumedIds: Record<string, number>;
}

const memoryOtpState: OtpDbState = {
  byPhone: {},
  byChallengeId: {},
  consumedIds: {}
};

const memorySmsLogs: Array<{
  id: string;
  phone: string;
  numbers: string;
  timestamp: string;
  gateway: string;
  route?: string;
  status: string;
  fast2smsStatusCode?: number;
  message: string;
  details?: any;
}> = [];

let cachedOtpHmacSecret = '';

function getOtpHmacSecret(): string {
  const envSecret = (
    process.env.OTP_HMAC_SECRET ||
    process.env.SESSION_SECRET ||
    process.env.ADMIN_ACCESS_KEY ||
    process.env.JWT_SECRET ||
    process.env.FAST2SMS_API_KEY ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    ''
  ).trim();
  if (envSecret) {
    return crypto.createHash('sha256').update(`otp-hmac-v1:${envSecret}`).digest('hex');
  }
  if (cachedOtpHmacSecret) return cachedOtpHmacSecret;

  for (const filePath of [DATA_OTP_SECRET_FILE, TMP_OTP_SECRET_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const saved = fs.readFileSync(filePath, 'utf-8').trim();
        if (saved.length >= 32) {
          cachedOtpHmacSecret = saved;
          return saved;
        }
      }
    } catch {
      // Try next fallback
    }
  }

  const generated = crypto.randomBytes(32).toString('hex');
  cachedOtpHmacSecret = generated;

  for (const filePath of [DATA_OTP_SECRET_FILE, TMP_OTP_SECRET_FILE]) {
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

function hashOtpCode(challengeId: string, phone: string, nonce: string, otp: string): string {
  return crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(`${challengeId}:${phone}:${nonce}:${otp}`)
    .digest('hex');
}

function signOtpToken(challenge: StoredOtpChallenge): string {
  const payloadObj: Record<string, any> = {
    v: 1,
    cid: challenge.challengeId,
    phone: challenge.phone,
    nonce: challenge.nonce,
    h: challenge.otpHash,
    iat: challenge.createdAt,
    exp: challenge.expiresAt
  };
  if (challenge.orderId) {
    payloadObj.oid = challenge.orderId;
  }
  if (challenge.mode) {
    payloadObj.mode = challenge.mode;
  }
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(payloadB64)
    .digest('base64url');
  return `otp1.${payloadB64}.${sig}`;
}

function verifyOtpTokenSignature(rawToken: string): {
  valid: boolean;
  error?: string;
  payload?: {
    cid: string;
    phone: string;
    nonce: string;
    h: string;
    iat: number;
    exp: number;
    oid?: string;
    mode?: string;
  };
} {
  const token = String(rawToken || '').trim();
  if (!token) {
    return { valid: false, error: 'Missing OTP verification session token.' };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'otp1') {
    return { valid: false, error: 'Invalid OTP verification session. Please request a new SMS OTP.' };
  }
  const [, payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) {
    return { valid: false, error: 'Invalid OTP verification session. Please request a new SMS OTP.' };
  }

  const expectedSig = crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(payloadB64)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf-8');
  const bufB = Buffer.from(expectedSig, 'utf-8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false, error: 'Invalid or tampered OTP session. Please request a new SMS OTP.' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (
      !parsed ||
      parsed.v !== 1 ||
      typeof parsed.cid !== 'string' ||
      typeof parsed.phone !== 'string' ||
      typeof parsed.nonce !== 'string' ||
      typeof parsed.h !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false, error: 'Malformed OTP session. Please request a new SMS OTP.' };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false, error: 'Invalid OTP session payload. Please request a new SMS OTP.' };
  }
}

export function signCancelVerificationToken(params: {
  challengeId: string;
  phone: string;
  orderId?: string;
}): string {
  const now = Date.now();
  const payloadObj = {
    v: 1,
    purpose: 'cancel_order',
    cid: params.challengeId,
    phone: params.phone,
    oid: String(params.orderId || '').trim(),
    iat: now,
    exp: now + 10 * 60 * 1000
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(payloadB64)
    .digest('base64url');
  return `cancel1.${payloadB64}.${sig}`;
}

export function verifyAndConsumeCancelToken(params: {
  token: unknown;
  phone?: unknown;
  orderId?: unknown;
}): {
  valid: boolean;
  phone?: string;
  orderId?: string;
  error?: string;
} {
  const raw = typeof params.token === 'string' ? params.token.trim() : '';
  if (!raw) {
    return { valid: false, error: 'Missing SMS OTP cancellation verification token.' };
  }
  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'cancel1') {
    return { valid: false, error: 'Invalid cancellation verification token.' };
  }
  const [, payloadB64, providedSig] = parts;
  if (!payloadB64 || !providedSig) {
    return { valid: false, error: 'Invalid cancellation verification token.' };
  }
  const expectedSig = crypto
    .createHmac('sha256', getOtpHmacSecret())
    .update(payloadB64)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf-8');
  const bufB = Buffer.from(expectedSig, 'utf-8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return { valid: false, error: 'Invalid or tampered OTP cancellation verification.' };
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8'));
    if (
      !parsed ||
      parsed.v !== 1 ||
      parsed.purpose !== 'cancel_order' ||
      typeof parsed.cid !== 'string' ||
      typeof parsed.phone !== 'string' ||
      typeof parsed.exp !== 'number'
    ) {
      return { valid: false, error: 'Malformed cancellation verification token.' };
    }
    if (Date.now() > parsed.exp) {
      return { valid: false, error: 'Cancellation OTP verification expired. Please request a fresh OTP.' };
    }

    const reqPhone = sanitizeIndianPhone(params.phone);
    if (reqPhone && parsed.phone !== reqPhone) {
      return { valid: false, error: 'Mobile number does not match verified SMS OTP.' };
    }

    const reqOrderId = String(params.orderId || '').trim();
    if (parsed.oid && reqOrderId && parsed.oid !== reqOrderId) {
      return { valid: false, error: 'Verified OTP belongs to a different order.' };
    }

    const dbState = readOtpDbState();
    const cancelConsumedKey = `cancel_used:${parsed.cid}`;
    if (dbState.consumedIds[cancelConsumedKey]) {
      return { valid: false, error: 'This cancellation OTP verification has already been used.' };
    }
    dbState.consumedIds[cancelConsumedKey] = parsed.exp;
    writeOtpDbState(dbState);

    return {
      valid: true,
      phone: parsed.phone,
      orderId: parsed.oid || reqOrderId
    };
  } catch {
    return { valid: false, error: 'Invalid cancellation verification payload.' };
  }
}

function readOtpDbState(): OtpDbState {
  const empty: OtpDbState = { byPhone: {}, byChallengeId: {}, consumedIds: {} };
  let merged: OtpDbState = {
    byPhone: { ...memoryOtpState.byPhone },
    byChallengeId: { ...memoryOtpState.byChallengeId },
    consumedIds: { ...memoryOtpState.consumedIds }
  };

  for (const filePath of [TMP_OTP_FILE, DATA_OTP_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8') || '{}');
        if (raw && typeof raw === 'object' && raw.byPhone && raw.byChallengeId) {
          merged = {
            byPhone: { ...raw.byPhone, ...merged.byPhone },
            byChallengeId: { ...raw.byChallengeId, ...merged.byChallengeId },
            consumedIds: { ...(raw.consumedIds || {}), ...merged.consumedIds }
          };
          break;
        }
      }
    } catch {
      // Ignore corrupt/legacy file
    }
  }

  const now = Date.now();
  // Prune expired entries cleanly
  for (const [phone, rec] of Object.entries(merged.byPhone)) {
    if (!rec || !rec.otpHash || now > rec.expiresAt + 60_000) {
      delete merged.byPhone[phone];
    }
  }
  for (const [cid, rec] of Object.entries(merged.byChallengeId)) {
    if (!rec || !rec.otpHash || now > rec.expiresAt + 60_000) {
      delete merged.byChallengeId[cid];
    }
  }
  for (const [cid, exp] of Object.entries(merged.consumedIds)) {
    if (now > exp + 60_000) {
      delete merged.consumedIds[cid];
    }
  }

  return merged || empty;
}

function writeOtpDbState(state: OtpDbState): void {
  memoryOtpState.byPhone = state.byPhone;
  memoryOtpState.byChallengeId = state.byChallengeId;
  memoryOtpState.consumedIds = state.consumedIds;

  for (const filePath of [DATA_OTP_FILE, TMP_OTP_FILE]) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, JSON.stringify(state, null, 2), 'utf-8');
    } catch {
      // Ignore write failures on read-only paths
    }
  }
}

function appendSmsLog(entry: {
  id: string;
  phone: string;
  numbers: string;
  timestamp: string;
  gateway: string;
  route?: string;
  status: string;
  fast2smsStatusCode?: number;
  message: string;
  details?: any;
}) {
  memorySmsLogs.unshift(entry);
  if (memorySmsLogs.length > 50) memorySmsLogs.pop();

  for (const filePath of [DATA_LOGS_FILE, TMP_LOGS_FILE]) {
    try {
      let existing: any[] = [];
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8') || '[]');
        if (Array.isArray(parsed)) existing = parsed;
      }
      existing.unshift(entry);
      if (existing.length > 50) existing = existing.slice(0, 50);
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), 'utf-8');
    } catch {
      // Non-fatal log write failure
    }
  }
}

export function readRecentSmsLogs(limit = 20) {
  for (const filePath of [TMP_LOGS_FILE, DATA_LOGS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8') || '[]');
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, limit);
        }
      }
    } catch {
      // Try next source
    }
  }
  return memorySmsLogs.slice(0, limit);
}

export function sanitizeIndianPhone(raw: unknown): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10 || /^0{10}$/.test(digits)) {
    return '';
  }
  return digits;
}

export interface ParsedOtpPhone {
  storageKey: string;
  displayPhone: string;
  e164: string;
  fast2smsNumber: string;
  isIndian10Digit: boolean;
}

export function sanitizePhoneForOtp(rawPhone: unknown, rawDialCode?: unknown): ParsedOtpPhone | null {
  const trimmed = String(rawPhone || '').trim();
  const allDigits = trimmed.replace(/\D/g, '');
  const dialDigits = String(rawDialCode || '').replace(/\D/g, '');

  if (!allDigits || /^0+$/.test(allDigits)) {
    return null;
  }

  // Handle explicit '+' E.164 input
  if (trimmed.startsWith('+')) {
    if (dialDigits && allDigits.startsWith(dialDigits)) {
      const national = allDigits.slice(dialDigits.length);
      if (national.length < 7 || national.length > 15 || /^0+$/.test(national)) {
        return null;
      }
      if (dialDigits === '91' && national.length === 10) {
        return {
          storageKey: national,
          displayPhone: `+91 ${national}`,
          e164: `+91${national}`,
          fast2smsNumber: national,
          isIndian10Digit: true
        };
      }
      const e164 = `+${allDigits}`;
      return {
        storageKey: e164,
        displayPhone: `+${dialDigits} ${national}`,
        e164,
        fast2smsNumber: '',
        isIndian10Digit: false
      };
    }

    if (allDigits.startsWith('91') && allDigits.length === 12) {
      const national = allDigits.slice(2);
      return {
        storageKey: national,
        displayPhone: `+91 ${national}`,
        e164: `+91${national}`,
        fast2smsNumber: national,
        isIndian10Digit: true
      };
    }

    if (allDigits.length < 7 || allDigits.length > 15) {
      return null;
    }

    const e164 = `+${allDigits}`;
    return {
      storageKey: e164,
      displayPhone: e164,
      e164,
      fast2smsNumber: '',
      isIndian10Digit: false
    };
  }

  // Handle national digits with explicit dial code
  if (dialDigits) {
    if (allDigits.length < 7 || allDigits.length > 15) {
      return null;
    }
    if (dialDigits === '91' && allDigits.length === 10) {
      return {
        storageKey: allDigits,
        displayPhone: `+91 ${allDigits}`,
        e164: `+91${allDigits}`,
        fast2smsNumber: allDigits,
        isIndian10Digit: true
      };
    }
    const e164 = `+${dialDigits}${allDigits}`;
    return {
      storageKey: e164,
      displayPhone: `+${dialDigits} ${allDigits}`,
      e164,
      fast2smsNumber: '',
      isIndian10Digit: false
    };
  }

  // Legacy bare digits without dialCode
  if (allDigits.length === 10) {
    return {
      storageKey: allDigits,
      displayPhone: `+91 ${allDigits}`,
      e164: `+91${allDigits}`,
      fast2smsNumber: allDigits,
      isIndian10Digit: true
    };
  }
  if (allDigits.length === 12 && allDigits.startsWith('91')) {
    const national = allDigits.slice(2);
    return {
      storageKey: national,
      displayPhone: `+91 ${national}`,
      e164: `+91${national}`,
      fast2smsNumber: national,
      isIndian10Digit: true
    };
  }
  if (allDigits.length >= 7 && allDigits.length <= 15) {
    const e164 = `+${allDigits}`;
    return {
      storageKey: e164,
      displayPhone: e164,
      e164,
      fast2smsNumber: '',
      isIndian10Digit: false
    };
  }

  return null;
}

async function sendViaFast2Sms(
  phone10Digit: string,
  otpCode: string,
  apiKey: string,
  options?: { mode?: string; reason?: string }
): Promise<{
  success: boolean;
  statusCode: number;
  message: string;
  notice?: string;
  details?: any;
}> {
  try {
    const isCancelFlow =
      String(options?.mode || '').trim().toLowerCase() === 'cancel' ||
      /cancel/i.test(String(options?.reason || ''));
    const messageText = isCancelFlow
      ? `Your OTP code to cancel your Luz Bazaar parcel is ${otpCode}. Valid for 5 minutes. Do not share this OTP.`
      : `Your OTP code for Luz Bazaar is ${otpCode}. Valid for 5 minutes. Please do not share this OTP.`;

    const qPayload = {
      route: 'q',
      message: messageText,
      language: 'english',
      flash: 0,
      numbers: phone10Digit
    };

    const qResponse = await axios.post(
      'https://www.fast2sms.com/dev/bulkV2',
      qPayload,
      {
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json'
        },
        timeout: 12000
      }
    );

    const respData = qResponse.data;
    const isSuccess = Boolean(respData && (respData.return === true || respData.status_code === 200));
    const msg = Array.isArray(respData?.message)
      ? respData.message.join(', ')
      : String(respData?.message || (isSuccess ? 'SMS OTP sent.' : 'SMS carrier rejected dispatch.'));

    if (isSuccess) {
      return {
        success: true,
        statusCode: respData?.status_code || 200,
        message: msg,
        details: respData
      };
    }

    const adminDiagnostic =
      respData?.status_code === 999
        ? 'Fast2SMS requires a minimum ₹100 wallet recharge in your Fast2SMS dashboard to deliver cellular SMS.'
        : respData?.status_code === 996
        ? 'Fast2SMS requires website verification before delivering OTP SMS.'
        : msg;

    return {
      success: false,
      statusCode: respData?.status_code || 502,
      message: adminDiagnostic,
      notice: adminDiagnostic,
      details: respData
    };
  } catch (err: any) {
    const apiData = err?.response?.data;
    const statusCode = Number(apiData?.status_code || err?.response?.status || 502);
    const rawMsg = Array.isArray(apiData?.message)
      ? apiData.message.join(', ')
      : String(apiData?.message || err?.message || 'SMS gateway connection failed.');
    const adminDiagnostic =
      statusCode === 999
        ? 'Fast2SMS requires a minimum ₹100 wallet recharge in your Fast2SMS dashboard to deliver cellular SMS.'
        : statusCode === 996
        ? 'Fast2SMS requires website verification before delivering OTP SMS.'
        : rawMsg;

    return {
      success: false,
      statusCode,
      message: adminDiagnostic,
      notice: adminDiagnostic,
      details: apiData
    };
  }
}

async function sendViaTwilio(phoneOrE164: string, otpCode: string): Promise<{
  configured: boolean;
  success: boolean;
  statusCode: number;
  message: string;
}> {
  const sid = (process.env.TWILIO_ACCOUNT_SID || '').trim();
  const token = (process.env.TWILIO_AUTH_TOKEN || '').trim();
  const fromPhone = (process.env.TWILIO_PHONE_NUMBER || '').trim();
  if (!sid || !token || !fromPhone) {
    return {
      configured: false,
      success: false,
      statusCode: 503,
      message: 'Twilio is not configured.'
    };
  }

  try {
    const toNumber = phoneOrE164.trim().startsWith('+')
      ? phoneOrE164.trim()
      : `+91${phoneOrE164.trim()}`;
    const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
    const body = new URLSearchParams({
      To: toNumber,
      From: fromPhone,
      Body: `Your Luz Bazaar login OTP is ${otpCode}. Valid for 5 minutes. Do not share this code.`
    });

    const resp = await axios.post(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      body.toString(),
      {
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        timeout: 12000
      }
    );

    return {
      configured: true,
      success: resp.status >= 200 && resp.status < 300,
      statusCode: resp.status,
      message: 'Real SMS OTP sent via Twilio.'
    };
  } catch (err: any) {
    return {
      configured: true,
      success: false,
      statusCode: err?.response?.status || 502,
      message: err?.response?.data?.message || err?.message || 'Twilio SMS delivery failed.'
    };
  }
}

export async function dispatchSmsOtpChallenge(params: {
  rawPhone: unknown;
  dialCode?: unknown;
  reason?: string;
  mode?: string;
  orderId?: string;
  requireFast2Sms?: boolean;
}): Promise<{
  httpStatus: number;
  body: Record<string, any>;
}> {
  const parsedPhone = sanitizePhoneForOtp(params.rawPhone, params.dialCode);
  if (!parsedPhone) {
    return {
      httpStatus: 400,
      body: {
        success: false,
        isLiveSms: false,
        error: 'Please enter a valid mobile number (7 to 15 digits).'
      }
    };
  }

  const cleanPhone = parsedPhone.storageKey;
  const displayPhone = parsedPhone.displayPhone;
  const normalizedMode = String(params.mode || '').trim().toLowerCase();
  const isCancelFlow = normalizedMode === 'cancel' || /cancel/i.test(String(params.reason || ''));
  const enforceFast2SmsOnly = Boolean(params.requireFast2Sms || normalizedMode === 'cancel');
  const cleanOrderId = String(params.orderId || '').trim();

  if (normalizedMode === 'signup') {
    const dupCheck = await checkAccountExists({ phone: cleanPhone });
    if (dupCheck.phoneExists) {
      return {
        httpStatus: 409,
        body: {
          success: false,
          isLiveSms: false,
          code: 'ACCOUNT_ALREADY_EXISTS',
          error: DUPLICATE_ACCOUNT_MESSAGE
        }
      };
    }
  }

  const dbState = readOtpDbState();
  const existingForPhone = dbState.byPhone[cleanPhone];
  const now = Date.now();
  if (
    existingForPhone &&
    !existingForPhone.consumed &&
    now - existingForPhone.createdAt < RESEND_COOLDOWN_MS
  ) {
    const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - existingForPhone.createdAt)) / 1000);
    return {
      httpStatus: 429,
      body: {
        success: false,
        isLiveSms: false,
        error: `Please wait ${waitSeconds}s before requesting another SMS OTP.`
      }
    };
  }

  const effectiveKeys = await getEffectiveIntegrationKeysAsync();
  const fast2smsApiKey = (effectiveKeys.fast2smsApiKey || '').trim();
  const generatedOtp = crypto.randomInt(100000, 1000000).toString();

  let gatewayUsed = '';
  let dispatchSuccess = false;
  let dispatchStatusCode = 503;
  let dispatchNotice = '';
  let fast2smsFailureNotice = '';

  if (parsedPhone.isIndian10Digit && parsedPhone.fast2smsNumber && fast2smsApiKey) {
    gatewayUsed = 'Fast2SMS Quick SMS (route: q)';
    const f2sRes = await sendViaFast2Sms(parsedPhone.fast2smsNumber, generatedOtp, fast2smsApiKey, {
      mode: normalizedMode,
      reason: params.reason
    });
    dispatchSuccess = f2sRes.success;
    dispatchStatusCode = f2sRes.statusCode;
    dispatchNotice = f2sRes.notice || f2sRes.message;
    if (!dispatchSuccess) {
      fast2smsFailureNotice = dispatchNotice;
    }

    appendSmsLog({
      id: `sms_${Date.now()}`,
      phone: cleanPhone,
      numbers: parsedPhone.fast2smsNumber,
      timestamp: new Date().toISOString(),
      gateway: gatewayUsed,
      route: 'q',
      status: dispatchSuccess ? 'DELIVERED_TO_CARRIER' : 'SMS_GATEWAY_REJECTED',
      fast2smsStatusCode: dispatchStatusCode,
      message: dispatchSuccess
        ? isCancelFlow
          ? 'Parcel cancellation OTP SMS accepted by Fast2SMS carrier.'
          : 'OTP SMS accepted by Fast2SMS carrier.'
        : dispatchNotice,
      details: dispatchSuccess ? { return: true, status_code: dispatchStatusCode } : f2sRes.details
    });
  }

  if (!dispatchSuccess && !enforceFast2SmsOnly) {
    const twilioRes = await sendViaTwilio(parsedPhone.e164, generatedOtp);
    if (twilioRes.configured) {
      gatewayUsed = 'Twilio Programmable SMS';
      dispatchSuccess = twilioRes.success;
      dispatchStatusCode = twilioRes.statusCode;
      dispatchNotice = twilioRes.success
        ? twilioRes.message
        : fast2smsFailureNotice || twilioRes.message;

      appendSmsLog({
        id: `sms_${Date.now()}`,
        phone: cleanPhone,
        numbers: parsedPhone.e164,
        timestamp: new Date().toISOString(),
        gateway: gatewayUsed,
        status: dispatchSuccess ? 'DELIVERED_TO_CARRIER' : 'SMS_GATEWAY_REJECTED',
        fast2smsStatusCode: dispatchStatusCode,
        message: twilioRes.message
      });
    }
  }

  if (!dispatchSuccess) {
    if (!gatewayUsed || enforceFast2SmsOnly) {
      return {
        httpStatus: 422,
        body: {
          success: false,
          isLiveSms: false,
          error: 'SMS OTP service is temporarily unavailable. Please try again later.',
          fast2smsNotice: 'SMS OTP service is currently not configured.'
        }
      };
    }

    const sanitizedUserNotice =
      dispatchStatusCode === 999 || dispatchStatusCode === 996
        ? 'SMS OTP delivery is temporarily unavailable. Please try again shortly.'
        : String(dispatchNotice || 'Unable to send SMS OTP right now. Please try again later.')
            .replace(/fast\s*2?\s*sms/gi, 'SMS gateway');

    return {
      httpStatus: 422,
      body: {
        success: false,
        isLiveSms: false,
        error: sanitizedUserNotice,
        fast2smsStatusCode: dispatchStatusCode,
        fast2smsNotice: sanitizedUserNotice
      }
    };
  }

  // Real SMS dispatch succeeded -> create hashed OTP challenge + signed challenge token
  const challengeId = crypto.randomUUID();
  const nonce = crypto.randomBytes(16).toString('hex');
  const createdAt = Date.now();
  const expiresAt = createdAt + OTP_TTL_MS;
  const otpHash = hashOtpCode(challengeId, cleanPhone, nonce, generatedOtp);

  const challenge: StoredOtpChallenge = {
    challengeId,
    phone: cleanPhone,
    nonce,
    otpHash,
    createdAt,
    expiresAt,
    attempts: 0,
    consumed: false,
    gateway: gatewayUsed,
    reason: params.reason || 'Authentication',
    ...(cleanOrderId ? { orderId: cleanOrderId } : {}),
    ...(normalizedMode ? { mode: normalizedMode } : {})
  };

  // Invalidate previous unconsumed challenge for this phone number
  if (existingForPhone && existingForPhone.challengeId) {
    dbState.consumedIds[existingForPhone.challengeId] = expiresAt;
    delete dbState.byChallengeId[existingForPhone.challengeId];
  }
  dbState.byPhone[cleanPhone] = challenge;
  dbState.byChallengeId[challengeId] = challenge;
  writeOtpDbState(dbState);

  const otpToken = signOtpToken(challenge);

  return {
    httpStatus: 200,
    body: {
      success: true,
      isLiveSms: true,
      otpToken,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      phone: cleanPhone,
      numbers: cleanPhone,
      displayPhone,
      gateway: 'SMS',
      message: isCancelFlow
        ? `Parcel cancellation OTP sent via SMS to ${displayPhone}. Enter the 6-digit OTP to cancel your parcel.`
        : `SMS OTP dispatched to ${displayPhone}. Please enter the exact 6-digit OTP received on your phone.`
    }
  };
}

export async function verifySmsOtpChallenge(params: {
  rawPhone: unknown;
  dialCode?: unknown;
  rawOtp: unknown;
  otpToken?: unknown;
  mode?: string;
  orderId?: string;
  displayName?: string;
}): Promise<{
  httpStatus: number;
  body: Record<string, any>;
}> {
  const parsedPhone = sanitizePhoneForOtp(params.rawPhone, params.dialCode);
  const cleanOtp = String(params.rawOtp || '').trim();
  const rawToken = typeof params.otpToken === 'string' ? params.otpToken.trim() : '';

  if (!parsedPhone) {
    return {
      httpStatus: 400,
      body: {
        success: false,
        verified: false,
        error: 'Please provide a valid mobile number (7 to 15 digits).'
      }
    };
  }

  const cleanPhone = parsedPhone.storageKey;
  const displayPhone = parsedPhone.displayPhone;

  if (String(params.mode || '').trim().toLowerCase() === 'signup') {
    const dupCheck = await checkAccountExists({ phone: cleanPhone });
    if (dupCheck.phoneExists) {
      return {
        httpStatus: 409,
        body: {
          success: false,
          verified: false,
          code: 'ACCOUNT_ALREADY_EXISTS',
          error: DUPLICATE_ACCOUNT_MESSAGE
        }
      };
    }
  }

  if (!/^\d{6}$/.test(cleanOtp)) {
    return {
      httpStatus: 400,
      body: {
        success: false,
        verified: false,
        error: 'Please enter a valid 6-digit numeric OTP code.'
      }
    };
  }

  const dbState = readOtpDbState();
  let challenge: StoredOtpChallenge | undefined;
  let cid = '';
  let nonce = '';
  let expectedOtpHash = '';
  let expiresAt = 0;

  if (rawToken) {
    const tokenCheck = verifyOtpTokenSignature(rawToken);
    if (!tokenCheck.valid || !tokenCheck.payload) {
      return {
        httpStatus: 401,
        body: {
          success: false,
          verified: false,
          error: tokenCheck.error || 'Invalid OTP verification session. Please request a new SMS OTP.'
        }
      };
    }

    const tp = tokenCheck.payload;
    if (tp.phone !== cleanPhone) {
      return {
        httpStatus: 400,
        body: {
          success: false,
          verified: false,
          error: 'Phone number does not match the OTP request.'
        }
      };
    }

    const reqOrderId = String(params.orderId || '').trim();
    if (tp.oid && reqOrderId && tp.oid !== reqOrderId) {
      return {
        httpStatus: 400,
        body: {
          success: false,
          verified: false,
          error: 'OTP token does not match this order. Please request a fresh cancellation OTP.'
        }
      };
    }

    if (Date.now() > tp.exp) {
      return {
        httpStatus: 400,
        body: {
          success: false,
          verified: false,
          error: 'This OTP has expired. Please request a fresh SMS OTP.'
        }
      };
    }

    if (dbState.consumedIds[tp.cid]) {
      return {
        httpStatus: 400,
        body: {
          success: false,
          verified: false,
          error: 'This OTP has already been used or invalidated. Please request a new SMS OTP.'
        }
      };
    }

    challenge = dbState.byChallengeId[tp.cid];
    if (challenge && challenge.consumed) {
      return {
        httpStatus: 400,
        body: {
          success: false,
          verified: false,
          error: 'This OTP has already been used. Please request a new SMS OTP.'
        }
      };
    }

    cid = tp.cid;
    nonce = tp.nonce;
    expectedOtpHash = tp.h;
    expiresAt = tp.exp;
  } else {
    challenge = dbState.byPhone[cleanPhone];
    if (!challenge) {
      return {
        httpStatus: 404,
        body: {
          success: false,
          verified: false,
          error: `No active OTP found for ${displayPhone}. Please request an SMS OTP first.`
        }
      };
    }
    cid = challenge.challengeId;
    nonce = challenge.nonce;
    expectedOtpHash = challenge.otpHash;
    expiresAt = challenge.expiresAt;
  }

  if (Date.now() > expiresAt) {
    if (cid) {
      dbState.consumedIds[cid] = expiresAt;
      delete dbState.byChallengeId[cid];
    }
    delete dbState.byPhone[cleanPhone];
    writeOtpDbState(dbState);
    return {
      httpStatus: 400,
      body: {
        success: false,
        verified: false,
        error: 'This OTP has expired. Please request a fresh SMS OTP.'
      }
    };
  }

  // Track attempts strictly (materialize record on warm serverless instance even if created on another)
  if (!challenge) {
    challenge = {
      challengeId: cid,
      phone: cleanPhone,
      nonce,
      otpHash: expectedOtpHash,
      createdAt: Date.now(),
      expiresAt,
      attempts: 0,
      consumed: false,
      gateway: 'SMS OTP'
    };
  }

  if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
    challenge.consumed = true;
    dbState.consumedIds[cid] = expiresAt;
    delete dbState.byChallengeId[cid];
    delete dbState.byPhone[cleanPhone];
    writeOtpDbState(dbState);
    return {
      httpStatus: 429,
      body: {
        success: false,
        verified: false,
        error: 'Too many incorrect OTP attempts. Please request a new SMS OTP.'
      }
    };
  }

  challenge.attempts += 1;

  const candidateHash = hashOtpCode(cid, cleanPhone, nonce, cleanOtp);
  const candidateBuf = Buffer.from(candidateHash, 'hex');
  const expectedBuf = Buffer.from(expectedOtpHash, 'hex');
  const isExactMatch =
    candidateBuf.length === expectedBuf.length &&
    expectedBuf.length > 0 &&
    crypto.timingSafeEqual(candidateBuf, expectedBuf);

  if (!isExactMatch) {
    if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
      challenge.consumed = true;
      dbState.consumedIds[cid] = expiresAt;
      delete dbState.byChallengeId[cid];
      delete dbState.byPhone[cleanPhone];
      writeOtpDbState(dbState);
      return {
        httpStatus: 429,
        body: {
          success: false,
          verified: false,
          error: 'Too many incorrect OTP attempts. Please request a new SMS OTP.'
        }
      };
    }

    dbState.byChallengeId[cid] = challenge;
    dbState.byPhone[cleanPhone] = challenge;
    writeOtpDbState(dbState);

    return {
      httpStatus: 400,
      body: {
        success: false,
        verified: false,
        error: 'Incorrect OTP code. Please enter the exact 6-digit OTP received on your phone.'
      }
    };
  }

  // Exact match: consume challenge immediately (single-use)
  challenge.consumed = true;
  dbState.consumedIds[cid] = expiresAt;
  delete dbState.byChallengeId[cid];
  delete dbState.byPhone[cleanPhone];
  writeOtpDbState(dbState);

  const verifyMode = String(params.mode || challenge.mode || '').trim().toLowerCase();
  const customerUid = `CUST-${cleanPhone.replace(/^\+/, '')}`;
  if (verifyMode === 'cancel') {
    const cancelOrderId = String(params.orderId || challenge.orderId || '').trim();
    const cancelVerificationToken = signCancelVerificationToken({
      challengeId: cid,
      phone: cleanPhone,
      orderId: cancelOrderId
    });
    return {
      httpStatus: 200,
      body: {
        success: true,
        verified: true,
        mode: 'cancel',
        cancelVerificationToken,
        message: `SMS OTP verified for parcel cancellation (${displayPhone}).`,
        numbers: cleanPhone,
        phone: cleanPhone
      }
    };
  }

  const sessionToken = issueCustomerSessionToken({
    uid: customerUid,
    phone: displayPhone,
    provider: 'phone_otp'
  });

  await registerAccountEverywhere({
    uid: customerUid,
    phone: cleanPhone,
    displayName: params.displayName,
    provider: 'phone_otp'
  });

  return {
    httpStatus: 200,
    body: {
      success: true,
      verified: true,
      sessionToken,
      message: `Mobile number ${displayPhone} verified successfully!`,
      numbers: cleanPhone,
      phone: cleanPhone,
      displayPhone,
      user: {
        id: customerUid,
        phone: displayPhone,
        role: 'customer',
        isVerified: true
      }
    }
  };
}

export async function sendFast2SmsCancellationConfirmation(params: {
  phone?: string;
  orderNumber: string;
  cancellationRef: string;
  customerName?: string;
  refundAmount?: number;
  paymentMethod?: string;
}): Promise<{
  success: boolean;
  status: string;
  details?: any;
}> {
  const cleanPhone = sanitizeIndianPhone(params.phone);
  if (!cleanPhone) {
    return { success: false, status: 'INVALID_PHONE' };
  }
  const effectiveKeys = await getEffectiveIntegrationKeysAsync();
  const apiKey = (effectiveKeys.fast2smsApiKey || '').trim();
  if (!apiKey) {
    return { success: false, status: 'MISSING_FAST2SMS_API_KEY' };
  }

  const customerName = String(params.customerName || 'Customer').trim().split(/\s+/)[0] || 'Customer';
  const refundNote =
    params.paymentMethod === 'COD'
      ? 'No charges applied.'
      : `Refund Rs.${Math.round(Number(params.refundAmount) || 0)} initiated (2-4 days).`;
  const message = `Parcel Cancelled! Hi ${customerName}, Luz Bazaar order #${params.orderNumber} cancelled (Ref: ${params.cancellationRef}). ${refundNote}`;

  try {
    const res = await axios.post(
      'https://www.fast2sms.com/dev/bulkV2',
      {
        route: 'q',
        message,
        language: 'english',
        flash: 0,
        numbers: cleanPhone
      },
      {
        headers: {
          authorization: apiKey,
          'Content-Type': 'application/json'
        },
        timeout: 10000
      }
    );
    const respData = res.data;
    const isOk = Boolean(respData && (respData.return === true || respData.status_code === 200));
    appendSmsLog({
      id: `sms_can_${Date.now()}`,
      phone: cleanPhone,
      numbers: cleanPhone,
      timestamp: new Date().toISOString(),
      gateway: 'Fast2SMS Cancellation Alert (route: q)',
      route: 'q',
      status: isOk ? 'DELIVERED_TO_CARRIER' : 'SMS_GATEWAY_REJECTED',
      fast2smsStatusCode: respData?.status_code || 200,
      message: isOk ? `Cancellation SMS #${params.cancellationRef} accepted by Fast2SMS.` : String(respData?.message || 'Fast2SMS notice'),
      details: respData
    });
    return { success: isOk, status: isOk ? 'DELIVERED_TO_CARRIER' : 'FAST2SMS_NOTICE', details: respData };
  } catch (err: any) {
    const errData = err?.response?.data;
    const code = errData?.status_code || err?.response?.status || 502;
    return { success: false, status: `HTTP_${code}`, details: errData || err?.message };
  }
}

export async function getSmsGatewayStatus(appUrl?: string) {
  const effectiveKeys = await getEffectiveIntegrationKeysAsync();
  const apiKey = (effectiveKeys.fast2smsApiKey || '').trim();
  const twilioConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
  );

  let walletInfo: any = null;
  let walletBalance = '0.00';
  let isConnected = false;
  let walletError: any = null;

  if (apiKey) {
    try {
      const wallResp = await axios.get('https://www.fast2sms.com/dev/wallet', {
        headers: { authorization: apiKey },
        timeout: 6000
      });
      walletInfo = wallResp.data;
      if (wallResp.data && wallResp.data.wallet !== undefined) {
        walletBalance = Number(wallResp.data.wallet).toFixed(2);
        isConnected = true;
      }
    } catch (e: any) {
      walletError = e?.response?.data?.message || e?.message || 'Unable to query Fast2SMS wallet';
    }
  } else if (twilioConfigured) {
    isConnected = true;
  }

  return {
    success: true,
    configured: Boolean(apiKey || twilioConfigured),
    hasKey: Boolean(apiKey || twilioConfigured),
    isConnected,
    walletBalance: `₹${walletBalance}`,
    estimatedSmsRemaining: Math.floor(Number(walletBalance) / 0.25),
    keyMasked: apiKey ? `${apiKey.substring(0, 4)}••••••${apiKey.slice(-4)}` : null,
    apiKeyMasked: apiKey ? `${apiKey.substring(0, 4)}••••••${apiKey.slice(-4)}` : 'Not Configured',
    twilioConfigured,
    walletInfo,
    walletError,
    appUrl: appUrl || process.env.APP_URL || '',
    traiRequirements: {
      minimumRecharge: '₹100 minimum wallet recharge required on Fast2SMS for API cellular delivery',
      websiteVerification: 'Add Website URL in Fast2SMS OTP SMS Menu -> Website Verification'
    },
    recentLogs: readRecentSmsLogs(20)
  };
}
