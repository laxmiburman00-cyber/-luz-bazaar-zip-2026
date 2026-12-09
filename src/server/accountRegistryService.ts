import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import axios from 'axios';

const DATA_ACCOUNTS_FILE = path.join(process.cwd(), 'data', 'local_accounts_db.json');
const TMP_ACCOUNTS_FILE = path.join('/tmp', 'luz_accounts_db.json');
const DATA_USERS_FILE = path.join(process.cwd(), 'data', 'users_db.json');

export const DUPLICATE_ACCOUNT_MESSAGE = 'Account already exists. Please login instead.';

export interface StoredAccountRecord {
  uid: string;
  email?: string;
  phone?: string;
  displayName?: string;
  provider?: string;
  salt?: string;
  passwordHash?: string;
  createdAt: string;
  updatedAt?: string;
}

type AccountsMap = Record<string, StoredAccountRecord>;

const memoryAccountsCache: AccountsMap = {};

function getFirebaseConfigSafe(): { projectId: string; apiKey: string; firestoreDatabaseId: string } {
  try {
    const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
      return {
        projectId: String(parsed?.projectId || '').trim(),
        apiKey: String(parsed?.apiKey || '').trim(),
        firestoreDatabaseId: String(parsed?.firestoreDatabaseId || '(default)').trim()
      };
    }
  } catch {
    // Ignore config read issues
  }
  return {
    projectId: '',
    apiKey: (process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY || '').trim(),
    firestoreDatabaseId: '(default)'
  };
}

export function normalizeRegistryEmail(raw: unknown): string {
  const cleaned = String(raw || '').trim().toLowerCase();
  if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return '';
  }
  if (
    /@luzbazaar\.com$/i.test(cleaned) ||
    /@luzmarketing\.io$/i.test(cleaned) ||
    /^guest@/i.test(cleaned)
  ) {
    return '';
  }
  return cleaned;
}

export function normalizeRegistryPhone(raw: unknown): string {
  const trimmed = String(raw || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) {
    return '';
  }
  if (trimmed.startsWith('+')) {
    if (digits.startsWith('91') && digits.length === 12) {
      return digits.slice(2);
    }
    if (digits.length >= 7 && digits.length <= 15) {
      return `+${digits}`;
    }
    return '';
  }
  if (digits.length === 10) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length >= 7 && digits.length <= 15) {
    return digits;
  }
  return '';
}

export function hashRegistryLookupId(kind: 'email' | 'phone', normalizedValue: string): string {
  const digest = crypto
    .createHash('sha256')
    .update(`${kind}:${normalizedValue}`)
    .digest('hex');
  return `${kind}_${digest}`;
}

export function readAccountsStore(): AccountsMap {
  const merged: AccountsMap = { ...memoryAccountsCache };

  for (const filePath of [DATA_ACCOUNTS_FILE, TMP_ACCOUNTS_FILE]) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8') || '{}');
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          for (const [key, val] of Object.entries(raw)) {
            if (val && typeof val === 'object') {
              merged[key] = { ...(merged[key] || {}), ...(val as StoredAccountRecord) };
            }
          }
        }
      }
    } catch {
      // Ignore corrupt/unreadable file
    }
  }

  return merged;
}

export function writeAccountsStore(accounts: AccountsMap): void {
  for (const [k, v] of Object.entries(accounts)) {
    memoryAccountsCache[k] = v;
  }

  for (const filePath of [DATA_ACCOUNTS_FILE, TMP_ACCOUNTS_FILE]) {
    try {
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(filePath, JSON.stringify(accounts, null, 2), 'utf-8');
    } catch {
      // Ignore read-only filesystem errors in serverless environments
    }
  }
}

function readLegacyUsersList(): Array<{ email?: string; phone?: string; id?: string }> {
  try {
    if (fs.existsSync(DATA_USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_USERS_FILE, 'utf-8') || '[]');
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore
  }
  return [];
}

async function checkFirestoreRegistryExists(kind: 'email' | 'phone', normalizedValue: string): Promise<boolean> {
  if (!normalizedValue) return false;
  const cfg = getFirebaseConfigSafe();
  if (!cfg.projectId || !cfg.apiKey) return false;

  const lookupId = hashRegistryLookupId(kind, normalizedValue);
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents/account_registry/${encodeURIComponent(lookupId)}?key=${encodeURIComponent(cfg.apiKey)}`;

  try {
    const res = await axios.get(url, { timeout: 3500 });
    return res.status === 200 && Boolean(res.data?.name);
  } catch {
    return false;
  }
}

export async function writeFirestoreAccountLookup(
  kind: 'email' | 'phone',
  normalizedValue: string,
  opts?: { uid?: string; idToken?: string }
): Promise<boolean> {
  if (!normalizedValue) return false;
  const cfg = getFirebaseConfigSafe();
  if (!cfg.projectId || !cfg.apiKey) return false;

  const lookupId = hashRegistryLookupId(kind, normalizedValue);
  const dbId = cfg.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(dbId)}/documents/account_registry?documentId=${encodeURIComponent(lookupId)}&key=${encodeURIComponent(cfg.apiKey)}`;

  let ownerUid = '';
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (kind === 'email') {
    if (!opts?.idToken || !opts?.uid) return false;
    ownerUid = opts.uid;
    headers.Authorization = `Bearer ${opts.idToken}`;
  } else {
    if (opts?.idToken && opts?.uid) {
      ownerUid = opts.uid;
      headers.Authorization = `Bearer ${opts.idToken}`;
    } else {
      ownerUid = `acct_${lookupId.slice(6, 30)}`;
    }
  }

  try {
    await axios.post(
      url,
      {
        fields: {
          id: { stringValue: lookupId },
          kind: { stringValue: kind },
          ownerUid: { stringValue: ownerUid },
          createdAt: { stringValue: new Date().toISOString() }
        }
      },
      { headers, timeout: 4000 }
    );
    return true;
  } catch (err: any) {
    // 409 ALREADY_EXISTS means the registry record is already safely stored
    if (err?.response?.status === 409) {
      return true;
    }
    return false;
  }
}

export function findLocalAccountByEmail(cleanEmail: string): StoredAccountRecord | null {
  if (!cleanEmail) return null;
  const accounts = readAccountsStore();
  if (accounts[cleanEmail]) return accounts[cleanEmail];
  for (const rec of Object.values(accounts)) {
    if (rec && normalizeRegistryEmail(rec.email) === cleanEmail) {
      return rec;
    }
  }
  return null;
}

export function findLocalAccountByPhone(cleanPhone: string): StoredAccountRecord | null {
  if (!cleanPhone) return null;
  const accounts = readAccountsStore();
  const phoneKey = `phone:${cleanPhone}`;
  if (accounts[phoneKey]) return accounts[phoneKey];
  for (const rec of Object.values(accounts)) {
    if (rec && normalizeRegistryPhone(rec.phone) === cleanPhone) {
      return rec;
    }
  }
  return null;
}

export async function checkAccountExists(params: {
  email?: unknown;
  phone?: unknown;
}): Promise<{
  exists: boolean;
  emailExists: boolean;
  phoneExists: boolean;
  message?: string;
}> {
  const cleanEmail = normalizeRegistryEmail(params.email);
  const cleanPhone = normalizeRegistryPhone(params.phone);

  let emailExists = false;
  let phoneExists = false;

  if (cleanEmail) {
    if (findLocalAccountByEmail(cleanEmail)) {
      emailExists = true;
    } else {
      const legacyUsers = readLegacyUsersList();
      if (legacyUsers.some((u) => normalizeRegistryEmail(u?.email) === cleanEmail)) {
        emailExists = true;
      }
    }
  }

  if (cleanPhone) {
    if (findLocalAccountByPhone(cleanPhone)) {
      phoneExists = true;
    } else {
      const legacyUsers = readLegacyUsersList();
      if (legacyUsers.some((u) => normalizeRegistryPhone(u?.phone) === cleanPhone)) {
        phoneExists = true;
      }
    }
  }

  const [fsEmailExists, fsPhoneExists] = await Promise.all([
    cleanEmail && !emailExists ? checkFirestoreRegistryExists('email', cleanEmail) : Promise.resolve(false),
    cleanPhone && !phoneExists ? checkFirestoreRegistryExists('phone', cleanPhone) : Promise.resolve(false)
  ]);

  if (fsEmailExists) emailExists = true;
  if (fsPhoneExists) phoneExists = true;

  const exists = emailExists || phoneExists;
  const message = exists ? DUPLICATE_ACCOUNT_MESSAGE : undefined;

  return {
    exists,
    emailExists,
    phoneExists,
    message
  };
}

export function registerAccountInStore(params: {
  uid: string;
  email?: unknown;
  phone?: unknown;
  displayName?: string;
  provider?: string;
}): void {
  const cleanEmail = normalizeRegistryEmail(params.email);
  const cleanPhone = normalizeRegistryPhone(params.phone);
  if (!cleanEmail && !cleanPhone) return;

  const accounts = readAccountsStore();
  const now = new Date().toISOString();

  if (cleanEmail) {
    const existing = accounts[cleanEmail];
    accounts[cleanEmail] = {
      ...(existing || {}),
      uid: existing?.uid || params.uid,
      email: cleanEmail,
      phone: cleanPhone || existing?.phone || '',
      displayName: params.displayName?.trim() || existing?.displayName || cleanEmail.split('@')[0],
      provider: params.provider || existing?.provider || 'email',
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
  }

  if (cleanPhone) {
    const phoneKey = `phone:${cleanPhone}`;
    const existing = accounts[phoneKey];
    accounts[phoneKey] = {
      ...(existing || {}),
      uid: existing?.uid || params.uid || `CUST-${cleanPhone}`,
      email: cleanEmail || existing?.email || '',
      phone: cleanPhone,
      displayName: params.displayName?.trim() || existing?.displayName || `Customer ${cleanPhone.slice(-4)}`,
      provider: params.provider || existing?.provider || 'phone_otp',
      createdAt: existing?.createdAt || now,
      updatedAt: now
    };
  }

  writeAccountsStore(accounts);
}

export async function registerAccountEverywhere(params: {
  uid: string;
  email?: unknown;
  phone?: unknown;
  displayName?: string;
  provider?: string;
  idToken?: string;
}): Promise<void> {
  registerAccountInStore(params);

  const cleanEmail = normalizeRegistryEmail(params.email);
  const cleanPhone = normalizeRegistryPhone(params.phone);

  await Promise.all([
    cleanPhone
      ? writeFirestoreAccountLookup('phone', cleanPhone, {
          uid: params.uid,
          idToken: params.idToken
        })
      : Promise.resolve(false),
    cleanEmail && params.idToken
      ? writeFirestoreAccountLookup('email', cleanEmail, {
          uid: params.uid,
          idToken: params.idToken
        })
      : Promise.resolve(false)
  ]);
}

export async function handleEmailSessionAuth(params: {
  mode?: unknown;
  email?: unknown;
  password?: unknown;
  displayName?: unknown;
  issueTokenFn: (args: { uid: string; email?: string; provider?: string }) => string;
}): Promise<{
  httpStatus: number;
  body: Record<string, any>;
}> {
  const mode = String(params.mode || 'login').trim().toLowerCase();
  const cleanEmail = normalizeRegistryEmail(params.email);
  const password = String(params.password || '');
  const displayName = String(params.displayName || '').trim();

  if (!cleanEmail) {
    return {
      httpStatus: 400,
      body: { success: false, error: 'Valid email address is required.' }
    };
  }
  if (!password || password.length < 6) {
    return {
      httpStatus: 400,
      body: { success: false, error: 'Password must be at least 6 characters.' }
    };
  }

  const cfg = getFirebaseConfigSafe();
  const accounts = readAccountsStore();
  const existing = findLocalAccountByEmail(cleanEmail);

  const hashPassword = (rawPass: string, saltHex: string) =>
    crypto.scryptSync(rawPass, saltHex, 32).toString('hex');

  let accountUid: string;
  let accountName: string;

  if (mode === 'signup') {
    const dupCheck = await checkAccountExists({ email: cleanEmail });
    if (existing || dupCheck.emailExists) {
      return {
        httpStatus: 409,
        body: {
          success: false,
          code: 'ACCOUNT_ALREADY_EXISTS',
          error: DUPLICATE_ACCOUNT_MESSAGE
        }
      };
    }

    // Authoritative check & creation against Firebase Identity Toolkit (enforces uniqueness even with Email Enumeration Protection enabled)
    let firebaseSignupHandled = false;
    if (cfg.apiKey) {
      try {
        const fbRes = await axios.post(
          `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            email: cleanEmail,
            password,
            returnSecureToken: true
          },
          { headers: { 'Content-Type': 'application/json' }, timeout: 6000 }
        );

        if (fbRes.data?.localId && fbRes.data?.idToken) {
          firebaseSignupHandled = true;
          accountUid = String(fbRes.data.localId);
          accountName = displayName || cleanEmail.split('@')[0];

          // Set Firebase displayName non-fatally
          await axios
            .post(
              `https://identitytoolkit.googleapis.com/v1/accounts:update?key=${encodeURIComponent(cfg.apiKey)}`,
              { idToken: fbRes.data.idToken, displayName: accountName },
              { headers: { 'Content-Type': 'application/json' }, timeout: 3500 }
            )
            .catch(() => {});

          const saltHex = crypto.randomBytes(16).toString('hex');
          const passwordHash = hashPassword(password, saltHex);
          accounts[cleanEmail] = {
            uid: accountUid,
            email: cleanEmail,
            displayName: accountName,
            provider: 'email',
            salt: saltHex,
            passwordHash,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          writeAccountsStore(accounts);

          await writeFirestoreAccountLookup('email', cleanEmail, {
            uid: accountUid,
            idToken: fbRes.data.idToken
          });

          const sessionToken = params.issueTokenFn({
            uid: accountUid,
            email: cleanEmail,
            provider: 'email'
          });

          return {
            httpStatus: 200,
            body: {
              success: true,
              uid: accountUid,
              email: cleanEmail,
              displayName: accountName,
              sessionToken
            }
          };
        }
      } catch (fbErr: any) {
        const fbMsg = String(fbErr?.response?.data?.error?.message || '');
        if (fbMsg.includes('EMAIL_EXISTS')) {
          registerAccountInStore({
            uid: `fb_existing_${crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 12)}`,
            email: cleanEmail,
            displayName: displayName || cleanEmail.split('@')[0],
            provider: 'firebase_existing'
          });
          return {
            httpStatus: 409,
            body: {
              success: false,
              code: 'ACCOUNT_ALREADY_EXISTS',
              error: DUPLICATE_ACCOUNT_MESSAGE
            }
          };
        }
        if (fbMsg.includes('WEAK_PASSWORD')) {
          return {
            httpStatus: 400,
            body: { success: false, error: 'Password must be at least 6 characters.' }
          };
        }
        // Only fall back to local scrypt record if Firebase email/password is disabled or unreachable
        if (!fbMsg.includes('OPERATION_NOT_ALLOWED') && fbMsg) {
          return {
            httpStatus: 400,
            body: { success: false, error: 'Unable to create account with this email. Please try again.' }
          };
        }
      }
    }

    if (!firebaseSignupHandled) {
      const saltHex = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(password, saltHex);
      const hash = crypto.createHash('sha256').update(cleanEmail).digest('hex').slice(0, 12);
      accountUid = `cust_email_${hash}`;
      accountName = displayName || cleanEmail.split('@')[0];
      accounts[cleanEmail] = {
        uid: accountUid,
        email: cleanEmail,
        displayName: accountName,
        provider: 'email_local_resilient',
        salt: saltHex,
        passwordHash,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      writeAccountsStore(accounts);
    }
  } else {
    // LOGIN FLOW: Try authoritative Firebase Auth signInWithPassword first, then local resilient store
    if (cfg.apiKey) {
      try {
        const fbLoginRes = await axios.post(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(cfg.apiKey)}`,
          {
            email: cleanEmail,
            password,
            returnSecureToken: true
          },
          { headers: { 'Content-Type': 'application/json' }, timeout: 6000 }
        );

        if (fbLoginRes.data?.localId && fbLoginRes.data?.idToken) {
          const uid = String(fbLoginRes.data.localId);
          const resolvedName = String(fbLoginRes.data.displayName || existing?.displayName || displayName || cleanEmail.split('@')[0]);

          await registerAccountEverywhere({
            uid,
            email: cleanEmail,
            displayName: resolvedName,
            provider: 'email',
            idToken: fbLoginRes.data.idToken
          });

          const sessionToken = params.issueTokenFn({
            uid,
            email: cleanEmail,
            provider: 'email'
          });

          return {
            httpStatus: 200,
            body: {
              success: true,
              uid,
              email: cleanEmail,
              displayName: resolvedName,
              sessionToken
            }
          };
        }
      } catch (fbLoginErr: any) {
        const fbMsg = String(fbLoginErr?.response?.data?.error?.message || '');
        if (fbMsg.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
          return {
            httpStatus: 429,
            body: { success: false, error: 'Too many login attempts. Please wait a moment and try again.' }
          };
        }
        // Continue to local store fallback check below if local scrypt credentials exist
      }
    }

    if (!existing || !existing.salt || !existing.passwordHash) {
      return {
        httpStatus: 401,
        body: {
          success: false,
          error: 'Invalid email or password.'
        }
      };
    }
    const checkHash = hashPassword(password, existing.salt);
    const bufA = Buffer.from(checkHash, 'utf-8');
    const bufB = Buffer.from(String(existing.passwordHash || ''), 'utf-8');
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      return {
        httpStatus: 401,
        body: { success: false, error: 'Invalid email or password.' }
      };
    }
    accountUid = existing.uid;
    accountName = existing.displayName || displayName || cleanEmail.split('@')[0];
  }

  const sessionToken = params.issueTokenFn({
    uid: accountUid!,
    email: cleanEmail,
    provider: 'email_local_resilient'
  });

  return {
    httpStatus: 200,
    body: {
      success: true,
      uid: accountUid!,
      email: cleanEmail,
      displayName: accountName!,
      sessionToken
    }
  };
}
