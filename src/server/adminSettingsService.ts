import fs from 'fs';
import path from 'path';
import { getServerSupabaseClient } from './cjAdminService.ts';

export interface StoredAdminSettings {
  id: string;
  storeName: string;
  supportPhone: string;
  razorpayMode: 'test' | 'live';
  razorpayKeyId: string;
  razorpayKeySecret: string;
  razorpayWebhookSecret: string;
  fast2smsApiKey: string;
  fast2smsAutoConfirmed: boolean;
  fast2smsAutoShipped: boolean;
  cjApiKey: string;
  updatedAt: string;
}

export interface SanitizedAdminSettings {
  storeName: string;
  supportPhone: string;
  razorpay: {
    mode: 'test' | 'live';
    keyId: string;
    keyIdConfigured: boolean;
    keySecretConfigured: boolean;
    keySecretPreview: string;
    webhookSecretConfigured: boolean;
    source: 'admin_panel' | 'env' | 'not_configured';
  };
  fast2sms: {
    apiKeyConfigured: boolean;
    apiKeyPreview: string;
    autoConfirmed: boolean;
    autoShipped: boolean;
    source: 'admin_panel' | 'env' | 'not_configured';
  };
  cj: {
    apiKeyConfigured: boolean;
    apiKeyPreview: string;
    source: 'admin_panel' | 'env' | 'not_configured';
  };
  supabase: {
    configured: boolean;
    url: string;
  };
  updatedAt: string;
}

const DEFAULT_SETTINGS: StoredAdminSettings = {
  id: 'default',
  storeName: 'Luz Bazaar',
  supportPhone: '',
  razorpayMode: 'test',
  razorpayKeyId: '',
  razorpayKeySecret: '',
  razorpayWebhookSecret: '',
  fast2smsApiKey: '',
  fast2smsAutoConfirmed: true,
  fast2smsAutoShipped: true,
  cjApiKey: '',
  updatedAt: ''
};

function getSettingsPaths(): { primary: string; tmp: string } {
  return {
    primary: path.join(process.cwd(), 'data', 'admin_settings_db.json'),
    tmp: path.join('/tmp', 'luz_admin_settings_db.json')
  };
}

export function readStoredAdminSettings(): StoredAdminSettings {
  const { primary, tmp } = getSettingsPaths();
  for (const filePath of [tmp, primary]) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        return { ...DEFAULT_SETTINGS, ...(parsed || {}) };
      }
    } catch {
      // Try next file
    }
  }
  return { ...DEFAULT_SETTINGS };
}

export function writeStoredAdminSettings(settings: StoredAdminSettings): void {
  const { primary, tmp } = getSettingsPaths();
  try {
    const dir = path.dirname(primary);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(primary, JSON.stringify(settings, null, 2), 'utf-8');
  } catch {
    // Workspace filesystem may be read-only in serverless environments
  }
  try {
    fs.writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf-8');
  } catch {
    // Ignore /tmp write error
  }
}

export function maskSecret(value: string): string {
  const clean = (value || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••••${clean.slice(-4)}`;
}

const DEPRECATED_RAZORPAY_KEYS = new Set([
  'rzp_test_Tk4hbSfsGlA3xR',
  'rzp_test_LUZBazaarDefault'
]);

function normalizeServerRazorpayKey(raw?: string): string {
  const clean = (raw || '').trim().split(/\s+/)[0] || '';
  return DEPRECATED_RAZORPAY_KEYS.has(clean) ? '' : clean;
}

export function getEffectiveIntegrationKeys() {
  const saved = readStoredAdminSettings();

  const envRzpId = normalizeServerRazorpayKey(process.env.RAZORPAY_KEY_ID);
  const envRzpSecret = (process.env.RAZORPAY_KEY_SECRET || '').trim().split(/\s+/)[0] || '';
  const envRzpWebhook = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  const envFast2Sms = (process.env.FAST2SMS_API_KEY || '').trim();
  const envCjKey = (process.env.CJ_API_KEY || '').trim();
  const envCjToken = (process.env.CJ_ACCESS_TOKEN || '').trim();

  const razorpayKeyId = normalizeServerRazorpayKey(saved.razorpayKeyId) || envRzpId;
  const razorpayKeySecret = (saved.razorpayKeySecret || envRzpSecret).trim().split(/\s+/)[0] || '';
  const razorpayWebhookSecret = (saved.razorpayWebhookSecret || envRzpWebhook).trim();
  const fast2smsApiKey = (saved.fast2smsApiKey || envFast2Sms).trim();
  const cjApiKey = (saved.cjApiKey || envCjKey).trim();

  const inferredMode: 'test' | 'live' =
    razorpayKeyId.startsWith('rzp_live_')
      ? 'live'
      : razorpayKeyId.startsWith('rzp_test_')
      ? 'test'
      : saved.razorpayMode || 'test';

  return {
    storeName: saved.storeName || 'Luz Bazaar',
    supportPhone: saved.supportPhone || '',
    razorpayKeyId,
    razorpayKeySecret,
    razorpayWebhookSecret,
    razorpayMode: inferredMode,
    fast2smsApiKey,
    fast2smsAutoConfirmed: saved.fast2smsAutoConfirmed !== false,
    fast2smsAutoShipped: saved.fast2smsAutoShipped !== false,
    cjApiKey,
    cjAccessToken: envCjToken
  };
}

export async function getEffectiveIntegrationKeysAsync() {
  const current = getEffectiveIntegrationKeys();
  if (current.razorpayKeyId && current.razorpayKeySecret && current.fast2smsApiKey) {
    return current;
  }
  const saved = readStoredAdminSettings();
  const supabase = getServerSupabaseClient();
  if (supabase && !saved.updatedAt) {
    try {
      const { data } = await supabase
        .from('admin_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (data) {
        writeStoredAdminSettings({
          id: 'default',
          storeName: data.store_name || 'Luz Bazaar',
          supportPhone: data.support_phone || '',
          razorpayMode: data.razorpay_mode === 'live' ? 'live' : 'test',
          razorpayKeyId: data.razorpay_key_id || '',
          razorpayKeySecret: data.razorpay_key_secret || '',
          razorpayWebhookSecret: data.razorpay_webhook_secret || '',
          fast2smsApiKey: data.fast2sms_api_key || '',
          fast2smsAutoConfirmed: data.fast2sms_auto_confirmed !== false,
          fast2smsAutoShipped: data.fast2sms_auto_shipped !== false,
          cjApiKey: data.cj_api_key || '',
          updatedAt: data.updated_at || new Date().toISOString()
        });
      }
    } catch {
      // Ignore if admin_settings table is not configured
    }
  }
  return getEffectiveIntegrationKeys();
}

export async function getSanitizedAdminSettings(): Promise<SanitizedAdminSettings> {
  // Check Supabase first if local stored settings are empty
  let saved = readStoredAdminSettings();
  const supabase = getServerSupabaseClient();
  if (supabase && !saved.updatedAt) {
    try {
      const { data } = await supabase
        .from('admin_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (data) {
        saved = {
          id: 'default',
          storeName: data.store_name || 'Luz Bazaar',
          supportPhone: data.support_phone || '',
          razorpayMode: data.razorpay_mode === 'live' ? 'live' : 'test',
          razorpayKeyId: data.razorpay_key_id || '',
          razorpayKeySecret: data.razorpay_key_secret || '',
          razorpayWebhookSecret: data.razorpay_webhook_secret || '',
          fast2smsApiKey: data.fast2sms_api_key || '',
          fast2smsAutoConfirmed: data.fast2sms_auto_confirmed !== false,
          fast2smsAutoShipped: data.fast2sms_auto_shipped !== false,
          cjApiKey: data.cj_api_key || '',
          updatedAt: data.updated_at || new Date().toISOString()
        };
        writeStoredAdminSettings(saved);
      }
    } catch {
      // Table may not exist yet; continue with local + env
    }
  }

  const effective = getEffectiveIntegrationKeys();
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();

  return {
    storeName: effective.storeName,
    supportPhone: effective.supportPhone,
    razorpay: {
      mode: effective.razorpayMode,
      keyId: effective.razorpayKeyId,
      keyIdConfigured: Boolean(effective.razorpayKeyId),
      keySecretConfigured: Boolean(effective.razorpayKeySecret),
      keySecretPreview: maskSecret(effective.razorpayKeySecret),
      webhookSecretConfigured: Boolean(effective.razorpayWebhookSecret),
      source: saved.razorpayKeyId || saved.razorpayKeySecret
        ? 'admin_panel'
        : effective.razorpayKeyId
        ? 'env'
        : 'not_configured'
    },
    fast2sms: {
      apiKeyConfigured: Boolean(effective.fast2smsApiKey),
      apiKeyPreview: maskSecret(effective.fast2smsApiKey),
      autoConfirmed: effective.fast2smsAutoConfirmed,
      autoShipped: effective.fast2smsAutoShipped,
      source: saved.fast2smsApiKey
        ? 'admin_panel'
        : effective.fast2smsApiKey
        ? 'env'
        : 'not_configured'
    },
    cj: {
      apiKeyConfigured: Boolean(effective.cjApiKey || effective.cjAccessToken),
      apiKeyPreview: maskSecret(effective.cjApiKey || effective.cjAccessToken),
      source: saved.cjApiKey
        ? 'admin_panel'
        : effective.cjApiKey || effective.cjAccessToken
        ? 'env'
        : 'not_configured'
    },
    supabase: {
      configured: Boolean(supabase && supabaseUrl),
      url: supabaseUrl
    },
    updatedAt: saved.updatedAt || ''
  };
}

export async function saveAdminSettings(input: {
  storeName?: string;
  supportPhone?: string;
  razorpayMode?: 'test' | 'live';
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
  razorpayWebhookSecret?: string;
  fast2smsApiKey?: string;
  fast2smsAutoConfirmed?: boolean;
  fast2smsAutoShipped?: boolean;
  cjApiKey?: string;
}): Promise<{ settings: SanitizedAdminSettings; supabaseSynced: boolean }> {
  const existing = readStoredAdminSettings();
  const now = new Date().toISOString();

  const next: StoredAdminSettings = {
    id: 'default',
    storeName: input.storeName !== undefined ? String(input.storeName).trim() || 'Luz Bazaar' : existing.storeName,
    supportPhone: input.supportPhone !== undefined ? String(input.supportPhone).trim() : existing.supportPhone,
    razorpayMode: input.razorpayMode === 'live' ? 'live' : input.razorpayMode === 'test' ? 'test' : existing.razorpayMode,
    razorpayKeyId:
      input.razorpayKeyId !== undefined && input.razorpayKeyId.trim() !== ''
        ? input.razorpayKeyId.trim().split(/\s+/)[0]
        : existing.razorpayKeyId,
    razorpayKeySecret:
      input.razorpayKeySecret !== undefined && input.razorpayKeySecret.trim() !== ''
        ? input.razorpayKeySecret.trim().split(/\s+/)[0]
        : existing.razorpayKeySecret,
    razorpayWebhookSecret:
      input.razorpayWebhookSecret !== undefined && input.razorpayWebhookSecret.trim() !== ''
        ? input.razorpayWebhookSecret.trim()
        : existing.razorpayWebhookSecret,
    fast2smsApiKey:
      input.fast2smsApiKey !== undefined && input.fast2smsApiKey.trim() !== ''
        ? input.fast2smsApiKey.trim()
        : existing.fast2smsApiKey,
    fast2smsAutoConfirmed:
      input.fast2smsAutoConfirmed !== undefined ? Boolean(input.fast2smsAutoConfirmed) : existing.fast2smsAutoConfirmed,
    fast2smsAutoShipped:
      input.fast2smsAutoShipped !== undefined ? Boolean(input.fast2smsAutoShipped) : existing.fast2smsAutoShipped,
    cjApiKey:
      input.cjApiKey !== undefined && input.cjApiKey.trim() !== ''
        ? input.cjApiKey.trim()
        : existing.cjApiKey,
    updatedAt: now
  };

  writeStoredAdminSettings(next);

  let supabaseSynced = false;
  const supabase = getServerSupabaseClient();
  if (supabase) {
    try {
      const { error } = await supabase.from('admin_settings').upsert(
        [
          {
            id: 'default',
            store_name: next.storeName,
            support_phone: next.supportPhone,
            razorpay_mode: next.razorpayMode,
            razorpay_key_id: next.razorpayKeyId,
            razorpay_key_secret: next.razorpayKeySecret,
            razorpay_webhook_secret: next.razorpayWebhookSecret,
            fast2sms_api_key: next.fast2smsApiKey,
            fast2sms_auto_confirmed: next.fast2smsAutoConfirmed,
            fast2sms_auto_shipped: next.fast2smsAutoShipped,
            cj_api_key: next.cjApiKey,
            updated_at: now
          }
        ],
        { onConflict: 'id' }
      );
      supabaseSynced = !error;
    } catch {
      supabaseSynced = false;
    }
  }

  return {
    settings: await getSanitizedAdminSettings(),
    supabaseSynced
  };
}
