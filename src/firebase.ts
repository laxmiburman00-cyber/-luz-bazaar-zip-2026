import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  initializeAuth,
  indexedDBLocalPersistence,
  GoogleAuthProvider, 
  signInWithPopup, 
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  updateProfile,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  browserPopupRedirectResolver,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  initializeFirestore, 
  doc, 
  getDoc,
  setDoc, 
  updateDoc, 
  collection, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  deleteDoc,
  serverTimestamp,
  getDocFromServer,
  setLogLevel
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Suppress internal SDK backoff retry noise on mobile/iframe networks; handleFirestoreError still logs permission/operational errors explicitly
setLogLevel('silent');

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Force HTTP long-polling so WebChannel streaming never stalls/fails behind mobile carriers, proxies, or preview iframes
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
  ignoreUndefinedProperties: true,
}, firebaseConfig.firestoreDatabaseId);
// Initialize Auth without eager popupRedirectResolver so mobile browsers / preview iframes
// do not proactively ping cross-origin __/auth/iframe on boot (which throws auth/network-request-failed).
// browserPopupRedirectResolver is supplied on-demand inside signInWithGoogle().
export const auth = (() => {
  try {
    return initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence, browserSessionPersistence],
    });
  } catch {
    return getAuth(app);
  }
})();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

const GOOGLE_REDIRECT_PENDING_KEY = 'luz_google_redirect_pending';
const GOOGLE_POPUP_NOTICE_KEY = 'luz_google_popup_blocked_notice';

// Ensure Firebase Auth session is always persistent across reloads and tab closures
const persistenceReadyPromise: Promise<void> =
  typeof window !== 'undefined'
    ? setPersistence(auth, browserLocalPersistence).catch((err) => {
        console.warn('Firebase persistence warning:', err);
      })
    : Promise.resolve();

// Helper to ensure Firebase persistence & auth state readiness without creating anonymous guest accounts
export async function ensureFirebaseConnected() {
  if (typeof window === 'undefined') return;
  try {
    await persistenceReadyPromise;
    await auth.authStateReady();
  } catch {
    // Non-fatal auth state check
  }
}

// Skill-mandated error handling
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Test connection to Firestore on boot
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error: any) {
    const code = error?.code || '';
    const msg = error instanceof Error ? error.message : String(error);
    if (code === 'unavailable' || msg.includes('the client is offline') || msg.includes('unavailable')) {
      console.warn("Firestore operating in offline sync mode.");
    } else {
      console.warn("Firestore initial connection check note:", msg);
    }
    return false;
  }
}

// Trigger initial boot test
testConnection();

// --- Authentication Error Helper ---
export function formatFirebaseAuthError(error: any): string {
  if (!error) return 'An unexpected error occurred.';
  const code = error.code || '';
  if (code === 'auth/popup-blocked') {
    return 'Your browser blocked the sign-in popup. Please allow popups for this site or log in using Phone OTP.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in window was closed before completing.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Vercel Domain Notice: This domain is not yet added in Firebase Console. Go to Firebase Console -> Authentication -> Settings -> Authorized Domains -> Add your Vercel URL.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Firebase Notice: Email/Password sign-in method is not enabled in Firebase Console. Please enable it under Authentication -> Sign-in method.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Account already exists. Please login instead.';
  }
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'Invalid email or password. Please check your credentials.';
  }
  if (code === 'auth/weak-password') {
    return 'Password is too weak. Please use at least 6 characters.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network connection issue. Please check your internet connection.';
  }
  return error.message || 'Authentication operation failed.';
}

// --- Authentication Service Functions ---
function isPopupBlockedAuthError(error: any): boolean {
  const code = String(error?.code || '').toLowerCase();
  const msg = String(error?.message || '').toLowerCase();
  if (code === 'auth/popup-blocked') return true;
  if (msg.includes('popup') && (msg.includes('blocked') || msg.includes('unable to open'))) {
    return true;
  }
  return false;
}

export interface GoogleSignInOptions {
  onPopupBlocked?: (message: string) => void;
}

export async function signInWithGoogle(options?: GoogleSignInOptions): Promise<FirebaseUser | null> {
  try {
    // Call signInWithPopup immediately without prior await so browsers preserve user-click activation and do not block the popup
    const result = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    if (result.user) {
      persistLocalActiveSession({
        uid: result.user.uid,
        email: result.user.email || '',
        displayName: result.user.displayName || result.user.email?.split('@')[0] || 'Shopper',
        phone: result.user.phoneNumber || '',
        provider: 'google'
      });
      void registerAccountInDatabase({
        uid: result.user.uid,
        email: result.user.email || '',
        phone: result.user.phoneNumber || '',
        displayName: result.user.displayName || '',
        provider: 'google'
      });
    }
    return result.user;
  } catch (error: any) {
    if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
      console.warn("Google sign-in popup closed by user.");
      return null;
    }

    if (isPopupBlockedAuthError(error)) {
      const isEmbeddedIframe = typeof window !== 'undefined' && window.self !== window.top;
      const popupBlockedNotice = isEmbeddedIframe
        ? 'Your browser blocked the Google sign-in popup. Please allow popups for this site in your browser settings and try again, or open the app in a full browser tab.'
        : 'Popup was blocked by your browser. Please allow popups for this site in your browser settings. Redirecting you to Google Sign-In...';

      options?.onPopupBlocked?.(popupBlockedNotice);

      if (!isEmbeddedIframe) {
        try {
          sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, String(Date.now()));
          sessionStorage.setItem(
            GOOGLE_POPUP_NOTICE_KEY,
            'Your browser blocked the Google sign-in popup. Please allow popups for this site for faster sign-in next time.'
          );
        } catch {
          // Ignore storage restrictions
        }

        // Briefly allow UI alert to render so the user sees the popup-permission message before navigation
        await new Promise((resolve) => setTimeout(resolve, 900));

        try {
          await persistenceReadyPromise;
          await signInWithRedirect(auth, googleProvider, browserPopupRedirectResolver);
          return null;
        } catch (redirectErr: any) {
          try {
            sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
          } catch {
            // Ignore
          }
          console.warn("Redirect fallback notice:", redirectErr?.message || redirectErr);
          const wrappedErr: any = new Error(
            'Your browser blocked the Google sign-in popup and redirect sign-in could not start. Please allow popups for this site in your browser settings and tap Continue with Google again.'
          );
          wrappedErr.code = 'auth/popup-blocked';
          throw wrappedErr;
        }
      }

      const iframeErr: any = new Error(popupBlockedNotice);
      iframeErr.code = 'auth/popup-blocked';
      iframeErr.isIframeBlocked = true;
      throw iframeErr;
    }

    if (error?.code === 'auth/network-request-failed') {
      console.warn("Google sign-in network connection note:", error?.message || error);
      throw new Error("Unable to reach Google Sign-In due to network or embedded browser restrictions. Please allow popups or sign in with Phone SMS OTP or Email Login.");
    }

    console.warn("Google sign-in notice:", error?.message || error);
    throw new Error(formatFirebaseAuthError(error));
  }
}

export interface GoogleRedirectConsumptionResult {
  user: FirebaseUser | null;
  popupNotice: string | null;
  error: string | null;
}

let googleRedirectResultPromise: Promise<GoogleRedirectConsumptionResult> | null = null;

export function consumeGoogleRedirectResult(): Promise<GoogleRedirectConsumptionResult> {
  if (googleRedirectResultPromise) {
    return googleRedirectResultPromise;
  }

  googleRedirectResultPromise = (async () => {
    if (typeof window === 'undefined') {
      return { user: null, popupNotice: null, error: null };
    }

    let pendingFlag: string | null = null;
    let storedPopupNotice: string | null = null;
    try {
      pendingFlag = sessionStorage.getItem(GOOGLE_REDIRECT_PENDING_KEY);
      storedPopupNotice = sessionStorage.getItem(GOOGLE_POPUP_NOTICE_KEY);
    } catch {
      // Ignore storage access errors
    }

    try {
      await persistenceReadyPromise;
      const result = await getRedirectResult(auth, browserPopupRedirectResolver);

      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
      } catch {
        // Ignore
      }

      if (result?.user) {
        try {
          sessionStorage.removeItem(GOOGLE_POPUP_NOTICE_KEY);
        } catch {
          // Ignore
        }
        persistLocalActiveSession({
          uid: result.user.uid,
          email: result.user.email || '',
          displayName: result.user.displayName || result.user.email?.split('@')[0] || 'Shopper',
          phone: result.user.phoneNumber || '',
          provider: 'google'
        });
        await registerAccountInDatabase({
          uid: result.user.uid,
          email: result.user.email || '',
          phone: result.user.phoneNumber || '',
          displayName: result.user.displayName || '',
          provider: 'google'
        });
        return {
          user: result.user,
          popupNotice: storedPopupNotice,
          error: null
        };
      }

      await auth.authStateReady();
      if (isRealAuthenticatedFirebaseUser(auth.currentUser)) {
        try {
          sessionStorage.removeItem(GOOGLE_POPUP_NOTICE_KEY);
        } catch {
          // Ignore
        }
        return {
          user: auth.currentUser,
          popupNotice: storedPopupNotice,
          error: null
        };
      }

      if (pendingFlag) {
        try {
          sessionStorage.removeItem(GOOGLE_POPUP_NOTICE_KEY);
        } catch {
          // Ignore
        }
        return {
          user: null,
          popupNotice: storedPopupNotice,
          error: 'Google redirect sign-in could not finish because browser cookies or storage are restricted. Please allow popups for this site and tap Continue with Google again.'
        };
      }

      return { user: null, popupNotice: null, error: null };
    } catch (err: any) {
      try {
        sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
        sessionStorage.removeItem(GOOGLE_POPUP_NOTICE_KEY);
      } catch {
        // Ignore
      }
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return { user: null, popupNotice: storedPopupNotice, error: null };
      }
      return {
        user: null,
        popupNotice: storedPopupNotice,
        error: formatFirebaseAuthError(err)
      };
    }
  })();

  return googleRedirectResultPromise;
}

const ACTIVE_SESSION_STORAGE_KEY = 'luz_active_session';

export interface LocalActiveSession {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  provider: string;
  sessionToken?: string;
}

function buildDeterministicEmailFallbackUid(email: string): string {
  const normalized = email.trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i++) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `cust_email_${(hash >>> 0).toString(36)}`;
}

export function sanitizeUserEmail(rawEmail?: string | null): string {
  const trimmed = String(rawEmail || '').trim();
  if (!trimmed) return '';
  if (
    /@luzbazaar\.com$/i.test(trimmed) ||
    /@luzmarketing\.io$/i.test(trimmed) ||
    /luz\.trader/i.test(trimmed) ||
    /^investor\.pro@coinflow\.in$/i.test(trimmed) ||
    /^guest@/i.test(trimmed)
  ) {
    return '';
  }
  return trimmed;
}

let isSigningOutFlag = false;

export function isSigningOutNow(): boolean {
  return isSigningOutFlag;
}

export function isRealAuthenticatedFirebaseUser(fbUser: Partial<FirebaseUser> | null | undefined): boolean {
  if (isSigningOutFlag) return false;
  return Boolean(fbUser && fbUser.uid && fbUser.isAnonymous !== true);
}

export function getStoredActiveSession(): LocalActiveSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === 'string' && parsed.uid.trim()) {
      return {
        ...parsed,
        email: sanitizeUserEmail(parsed.email),
      } as LocalActiveSession;
    }
  } catch {
    // Ignore malformed storage
  }
  return null;
}

export function persistLocalActiveSession(session: LocalActiveSession): void {
  isSigningOutFlag = false;
  if (typeof window === 'undefined') return;
  try {
    const existing = getStoredActiveSession();
    const merged: LocalActiveSession = {
      ...session,
      email: sanitizeUserEmail(session.email),
      sessionToken:
        session.sessionToken ||
        (existing && existing.uid === session.uid ? existing.sessionToken : undefined)
    };
    localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota errors
  }
}

export function persistCustomerSessionToken(params: {
  uid: string;
  email?: string;
  displayName?: string;
  phone?: string;
  provider?: string;
  sessionToken: string;
}): void {
  if (!params.sessionToken || !params.uid) return;
  persistLocalActiveSession({
    uid: params.uid,
    email: params.email || '',
    displayName: params.displayName || 'Customer',
    phone: params.phone,
    provider: params.provider || 'session',
    sessionToken: params.sessionToken
  });
}

export function clearLocalActiveSession(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function getCurrentAuthenticatedUserId(
  userProfile?: { id?: string; isVerified?: boolean } | null,
  fbUser?: Partial<FirebaseUser> | null
): string | null {
  if (isSigningOutFlag) {
    return null;
  }
  if (isRealAuthenticatedFirebaseUser(fbUser)) {
    return fbUser!.uid!;
  }
  if (isRealAuthenticatedFirebaseUser(auth.currentUser)) {
    return auth.currentUser!.uid;
  }
  const activeSession = getStoredActiveSession();
  if (activeSession?.uid) {
    return activeSession.uid;
  }
  const profileId = userProfile?.id?.trim();
  if (
    userProfile?.isVerified &&
    profileId &&
    profileId !== 'CUST-NEW' &&
    profileId !== 'CUST-GUEST' &&
    profileId !== 'CUST-SHOPPER' &&
    !profileId.startsWith('usr_luz_pro')
  ) {
    return profileId;
  }
  return null;
}

export async function getFirebaseAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  try {
    if (isRealAuthenticatedFirebaseUser(auth.currentUser)) {
      const token = await auth.currentUser!.getIdToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }
  } catch {
    // Token retrieval non-fatal
  }
  const activeSession = getStoredActiveSession();
  if (activeSession?.sessionToken) {
    headers['X-Luz-Session'] = activeSession.sessionToken;
  }
  return headers;
}

export class AlreadyRegisteredError extends Error {
  code = 'auth/email-already-in-use';
  alreadyRegistered = true;
  constructor(message: string, code = 'auth/email-already-in-use') {
    super(message);
    this.name = 'AlreadyRegisteredError';
    this.code = code;
  }
}

function normalizeEmailForRegistry(raw?: string | null): string {
  const cleaned = sanitizeUserEmail(raw).trim().toLowerCase();
  if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return '';
  return cleaned;
}

function normalizePhoneForRegistry(raw?: string | null): string {
  const trimmed = String(raw || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits || /^0+$/.test(digits)) return '';
  if (trimmed.startsWith('+')) {
    if (digits.startsWith('91') && digits.length === 12) {
      return digits.slice(2);
    }
    if (digits.length >= 7 && digits.length <= 15) {
      return `+${digits}`;
    }
    return '';
  }
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length >= 7 && digits.length <= 15) return digits;
  return '';
}

export async function hashAccountLookupKey(kind: 'email' | 'phone', normalizedValue: string): Promise<string> {
  const input = `${kind}:${normalizedValue}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const bytes = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `${kind}_${hex}`;
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${kind}_${(h >>> 0).toString(16)}`;
}

const KNOWN_ACCOUNT_HASHES_KEY = 'luz_known_account_hashes';

function readLocalKnownAccountHashes(): Record<string, true> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(KNOWN_ACCOUNT_HASHES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveLocalKnownAccountHash(lookupId: string): void {
  if (typeof window === 'undefined' || !lookupId) return;
  try {
    const map = readLocalKnownAccountHashes();
    map[lookupId] = true;
    localStorage.setItem(KNOWN_ACCOUNT_HASHES_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota issues
  }
}

async function checkFirestoreAccountLookup(kind: 'email' | 'phone', normalizedValue: string): Promise<boolean> {
  if (!normalizedValue) return false;
  try {
    const lookupId = await hashAccountLookupKey(kind, normalizedValue);
    if (readLocalKnownAccountHashes()[lookupId]) {
      return true;
    }
    const ref = doc(db, 'account_registry', lookupId);
    let snap;
    try {
      snap = await getDocFromServer(ref);
    } catch {
      snap = await getDoc(ref);
    }
    return Boolean(snap && snap.exists());
  } catch {
    return false;
  }
}

export async function checkAccountExistsInDatabase(params: {
  email?: string;
  phone?: string;
}): Promise<{
  exists: boolean;
  emailExists: boolean;
  phoneExists: boolean;
  message?: string;
}> {
  const cleanEmail = normalizeEmailForRegistry(params.email);
  const cleanPhone = normalizePhoneForRegistry(params.phone);

  if (!cleanEmail && !cleanPhone) {
    return { exists: false, emailExists: false, phoneExists: false };
  }

  const serverCheckPromise = fetch('/api/auth/check-exists', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: cleanEmail || undefined, phone: cleanPhone || undefined })
  })
    .then(async (r) => (r.ok ? await r.json() : null))
    .catch(() => null);

  const [fsEmailExists, fsPhoneExists, serverRes] = await Promise.all([
    cleanEmail ? checkFirestoreAccountLookup('email', cleanEmail) : Promise.resolve(false),
    cleanPhone ? checkFirestoreAccountLookup('phone', cleanPhone) : Promise.resolve(false),
    serverCheckPromise
  ]);

  const emailExists = Boolean(fsEmailExists || serverRes?.emailExists);
  const phoneExists = Boolean(fsPhoneExists || serverRes?.phoneExists);
  const exists = emailExists || phoneExists;
  const message = exists ? 'Account already exists. Please login instead.' : undefined;

  return { exists, emailExists, phoneExists, message };
}

export async function registerAccountInDatabase(params: {
  uid: string;
  email?: string;
  phone?: string;
  displayName?: string;
  provider?: string;
  sessionToken?: string;
}): Promise<void> {
  const cleanEmail = normalizeEmailForRegistry(params.email);
  const cleanPhone = normalizePhoneForRegistry(params.phone);
  if (!cleanEmail && !cleanPhone) return;

  const isRealFbUser = isRealAuthenticatedFirebaseUser(auth.currentUser);
  const now = new Date().toISOString();

  const writeLookup = async (kind: 'email' | 'phone', val: string) => {
    try {
      const lookupId = await hashAccountLookupKey(kind, val);
      saveLocalKnownAccountHash(lookupId);

      // Email registry entries require a real Firebase Auth user; phone entries allow deterministic non-PII ownerUid
      if (kind === 'email' && !isRealFbUser) {
        return;
      }

      const ownerUid = isRealFbUser
        ? auth.currentUser!.uid
        : `acct_${lookupId.slice(6, 30)}`;

      const ref = doc(db, 'account_registry', lookupId);
      const existing = await getDoc(ref).catch(() => null);
      if (!existing || !existing.exists()) {
        await setDoc(ref, {
          id: lookupId,
          kind,
          ownerUid,
          createdAt: now
        });
      }
    } catch {
      // Non-fatal if offline or already claimed
    }
  };

  await Promise.all([
    cleanEmail ? writeLookup('email', cleanEmail) : Promise.resolve(),
    cleanPhone ? writeLookup('phone', cleanPhone) : Promise.resolve()
  ]);

  // 2. Sync to server account registry with authenticated header
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(await getFirebaseAuthHeaders())
    };
    if (params.sessionToken) {
      headers['X-Luz-Session'] = params.sessionToken;
    }
    await fetch('/api/auth/register', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: cleanEmail || undefined,
        phone: cleanPhone || undefined,
        displayName: params.displayName,
        provider: params.provider
      })
    });
  } catch {
    // Non-fatal network sync
  }
}

export async function signUpWithEmail(email: string, pass: string, displayName: string) {
  const cleanEmail = email.trim().toLowerCase();
  const resolvedName = displayName?.trim() || cleanEmail.split('@')[0];

  // Authoritative duplicate check before attempting account creation
  const existingCheck = await checkAccountExistsInDatabase({ email: cleanEmail });
  if (existingCheck.emailExists) {
    throw new AlreadyRegisteredError(
      'Account already exists. Please login instead.',
      'auth/email-already-in-use'
    );
  }

  try {
    await persistenceReadyPromise;
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
    if (resolvedName && cred.user) {
      await updateProfile(cred.user, { displayName: resolvedName });
    }
    persistLocalActiveSession({
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      displayName: resolvedName,
      provider: 'email'
    });
    await registerAccountInDatabase({
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      displayName: resolvedName,
      provider: 'email'
    });
    return cred.user;
  } catch (error: any) {
    if (error instanceof AlreadyRegisteredError || error?.code === 'auth/email-already-in-use') {
      const lookupId = await hashAccountLookupKey('email', cleanEmail).catch(() => '');
      if (lookupId) saveLocalKnownAccountHash(lookupId);
      throw new AlreadyRegisteredError('Account already exists. Please login instead.', 'auth/email-already-in-use');
    }

    console.warn("Sign up with email note:", error?.message || error);
    // If domain isn't authorized or network request failed, allow customer to proceed with credential-backed server session
    if (error.code === 'auth/unauthorized-domain' || error.code === 'auth/operation-not-allowed' || error.code === 'auth/network-request-failed') {
      console.warn("Using credential-backed customer session during domain/network fallback.");
      const srvRes = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'signup', email: cleanEmail, password: pass, displayName: resolvedName })
      });
      let srvData: any = null;
      try {
        srvData = await srvRes.json();
      } catch {
        srvData = null;
      }
      if (srvRes.status === 409 || srvData?.code === 'ACCOUNT_ALREADY_EXISTS') {
        const lookupId = await hashAccountLookupKey('email', cleanEmail).catch(() => '');
        if (lookupId) saveLocalKnownAccountHash(lookupId);
        throw new AlreadyRegisteredError(
          'Account already exists. Please login instead.',
          'auth/email-already-in-use'
        );
      }
      if (!srvRes.ok || !srvData?.uid) {
        throw new Error(srvData?.error || 'Could not create account. Please try again.');
      }

      const fallbackId = srvData.uid || buildDeterministicEmailFallbackUid(cleanEmail);
      const serverSessionToken = srvData.sessionToken;
      const localUser = {
        uid: fallbackId,
        email: cleanEmail,
        displayName: resolvedName,
        emailVerified: true,
        isAnonymous: false,
      } as unknown as FirebaseUser;
      persistLocalActiveSession({
        uid: fallbackId,
        email: cleanEmail,
        displayName: resolvedName,
        provider: 'email_local_resilient',
        sessionToken: serverSessionToken
      });
      return localUser;
    }
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function loginWithEmail(email: string, pass: string) {
  const cleanEmail = email.trim().toLowerCase();
  try {
    await persistenceReadyPromise;
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, pass);
    const resolvedName = cred.user.displayName || cleanEmail.split('@')[0];
    persistLocalActiveSession({
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      displayName: resolvedName,
      provider: 'email'
    });
    void registerAccountInDatabase({
      uid: cred.user.uid,
      email: cred.user.email || cleanEmail,
      displayName: resolvedName,
      provider: 'email'
    });
    return cred.user;
  } catch (error: any) {
    console.warn("Login with email note:", error?.message || error);
    if (error.code === 'auth/unauthorized-domain' || error.code === 'auth/operation-not-allowed' || error.code === 'auth/network-request-failed') {
      console.warn("Using credential-backed customer login during domain/network fallback.");
      const srvRes = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'login', email: cleanEmail, password: pass })
      });
      let srvData: any = null;
      try {
        srvData = await srvRes.json();
      } catch {
        srvData = null;
      }
      if (!srvRes.ok || !srvData?.uid) {
        throw new Error(srvData?.error || 'Invalid email or password.');
      }

      const fallbackId = srvData.uid || buildDeterministicEmailFallbackUid(cleanEmail);
      const resolvedName = srvData.displayName || cleanEmail.split('@')[0];
      const serverSessionToken = srvData.sessionToken;
      const localUser = {
        uid: fallbackId,
        email: cleanEmail,
        displayName: resolvedName,
        emailVerified: true,
        isAnonymous: false,
      } as unknown as FirebaseUser;
      persistLocalActiveSession({
        uid: fallbackId,
        email: cleanEmail,
        displayName: resolvedName,
        provider: 'email_local_resilient',
        sessionToken: serverSessionToken
      });
      return localUser;
    }
    throw new Error(formatFirebaseAuthError(error));
  }
}

export async function loginWithPhone(phoneNumber: string, displayName?: string) {
  const trimmed = String(phoneNumber || '').trim();
  const digits = trimmed.replace(/\D/g, '');
  const isIndiaExplicit10 = trimmed.startsWith('+91') && digits.length === 12;
  const isIndiaBare10 = !trimmed.startsWith('+') && digits.length === 10;

  let uidDigits = digits;
  let formattedPhone = trimmed;
  let e164Phone = trimmed.startsWith('+') ? `+${digits}` : `+${digits}`;

  if (isIndiaExplicit10 || isIndiaBare10) {
    const nat10 = digits.slice(-10);
    uidDigits = nat10;
    formattedPhone = `+91 ${nat10}`;
    e164Phone = `+91${nat10}`;
  } else if (trimmed.startsWith('+')) {
    uidDigits = digits;
    formattedPhone = trimmed;
    e164Phone = `+${digits}`;
  } else {
    uidDigits = digits;
    formattedPhone = `+${digits}`;
    e164Phone = `+${digits}`;
  }

  const customerName = displayName || `Customer ${uidDigits.slice(-4)}`;
  const uid = `CUST-${uidDigits}`;

  persistLocalActiveSession({
    uid,
    email: '',
    displayName: customerName,
    phone: formattedPhone,
    provider: 'phone_otp'
  });

  return {
    uid,
    phoneNumber: e164Phone,
    email: '',
    displayName: customerName,
    isAnonymous: false,
  } as unknown as FirebaseUser;
}

export async function logOut() {
  isSigningOutFlag = true;
  clearLocalActiveSession();
  try {
    await signOut(auth);
  } catch (error: any) {
    console.error("Error signing out:", error);
    throw error;
  } finally {
    isSigningOutFlag = false;
  }
}

export { onAuthStateChanged };
export type { FirebaseUser };
