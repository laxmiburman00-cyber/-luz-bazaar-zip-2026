import React, { useEffect, useState } from 'react';
import { CheckCircle2, Copy, Eye, EyeOff, KeyRound, Save, ShieldCheck } from 'lucide-react';
import { adminFetch } from '../../utils/adminAuthFetch';

interface AdminSettingsPageProps {
  onShowToast?: (message: string) => void;
}

interface SettingsState {
  storeName: string;
  supportPhone: string;
  razorpay: {
    mode: 'test' | 'live';
    keyId: string;
    keyIdConfigured: boolean;
    keySecretConfigured: boolean;
    keySecretPreview: string;
    webhookSecretConfigured: boolean;
    source: string;
  };
  fast2sms: {
    apiKeyConfigured: boolean;
    apiKeyPreview: string;
    autoConfirmed: boolean;
    autoShipped: boolean;
    source: string;
  };
  cj: {
    apiKeyConfigured: boolean;
    apiKeyPreview: string;
    source: string;
  };
  supabase: {
    configured: boolean;
    url: string;
  };
  updatedAt: string;
}

export const AdminSettingsPage: React.FC<AdminSettingsPageProps> = ({ onShowToast }) => {
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Editable form values (secrets start blank so existing saved/env keys are never echoed back in plaintext)
  const [storeName, setStoreName] = useState('Luz Bazaar');
  const [supportPhone, setSupportPhone] = useState('');
  const [razorpayMode, setRazorpayMode] = useState<'test' | 'live'>('test');
  const [razorpayKeyId, setRazorpayKeyId] = useState('');
  const [razorpayKeySecret, setRazorpayKeySecret] = useState('');
  const [razorpayWebhookSecret, setRazorpayWebhookSecret] = useState('');
  const [fast2smsApiKey, setFast2smsApiKey] = useState('');
  const [autoConfirmedSms, setAutoConfirmedSms] = useState(true);
  const [autoShippedSms, setAutoShippedSms] = useState(true);
  const [cjApiKey, setCjApiKey] = useState('');

  const [showRzpSecret, setShowRzpSecret] = useState(false);
  const [showSmsKey, setShowSmsKey] = useState(false);
  const [showCjKey, setShowCjKey] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const loadSettings = async () => {
    setIsLoading(true);
    try {
      const res = await adminFetch('/api/admin/settings').then((r) => r.json());
      if (res?.success && res.settings) {
        const s: SettingsState = res.settings;
        setSettings(s);
        setStoreName(s.storeName || 'Luz Bazaar');
        setSupportPhone(s.supportPhone || '');
        setRazorpayMode(s.razorpay.mode || 'test');
        setRazorpayKeyId(s.razorpay.keyId || '');
        setAutoConfirmedSms(s.fast2sms.autoConfirmed !== false);
        setAutoShippedSms(s.fast2sms.autoShipped !== false);
      }
    } catch {
      // Non-fatal
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveNotice(null);
    try {
      const payload: Record<string, any> = {
        storeName,
        supportPhone,
        razorpayMode,
        fast2smsAutoConfirmed: autoConfirmedSms,
        fast2smsAutoShipped: autoShippedSms
      };
      if (razorpayKeyId.trim()) payload.razorpayKeyId = razorpayKeyId.trim();
      if (razorpayKeySecret.trim()) payload.razorpayKeySecret = razorpayKeySecret.trim();
      if (razorpayWebhookSecret.trim()) payload.razorpayWebhookSecret = razorpayWebhookSecret.trim();
      if (fast2smsApiKey.trim()) payload.fast2smsApiKey = fast2smsApiKey.trim();
      if (cjApiKey.trim()) payload.cjApiKey = cjApiKey.trim();

      const res = await adminFetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then((r) => r.json());

      if (res?.success && res.settings) {
        setSettings(res.settings);
        setRazorpayKeySecret('');
        setRazorpayWebhookSecret('');
        setFast2smsApiKey('');
        setCjApiKey('');
        const msg = `Settings saved${res.supabaseSynced ? ' and synced to Supabase' : ' on server'}.`;
        setSaveNotice(msg);
        onShowToast?.(msg);
      } else {
        throw new Error(res?.error || 'Failed to save settings');
      }
    } catch (err: any) {
      onShowToast?.(err?.message || 'Unable to save settings');
    } finally {
      setIsSaving(false);
    }
  };

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const copyText = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      onShowToast?.(`${label} copied`);
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
          Payment & Notification Settings
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure Razorpay checkout credentials, Fast2SMS order alerts, and CJ Dropshipping automation
        </p>
      </div>

      {/* Integration Status Summary Strip */}
      <section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500 block">Razorpay</span>
          <span
            className={`text-sm font-semibold mt-1 block ${
              settings?.razorpay.keyIdConfigured && settings?.razorpay.keySecretConfigured
                ? 'text-emerald-700'
                : 'text-amber-700'
            }`}
          >
            {settings?.razorpay.keyIdConfigured && settings?.razorpay.keySecretConfigured
              ? `${settings.razorpay.mode.toUpperCase()} Connected`
              : 'Key / Secret Missing'}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500 block">Fast2SMS</span>
          <span
            className={`text-sm font-semibold mt-1 block ${
              settings?.fast2sms.apiKeyConfigured ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {settings?.fast2sms.apiKeyConfigured ? 'Configured' : 'Using Default / Missing'}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500 block">CJ Dropshipping</span>
          <span
            className={`text-sm font-semibold mt-1 block ${
              settings?.cj.apiKeyConfigured ? 'text-emerald-700' : 'text-slate-700'
            }`}
          >
            {settings?.cj.apiKeyConfigured ? 'API Key Connected' : 'Pending API Key'}
          </span>
        </div>
        <div className="p-4">
          <span className="text-xs font-medium text-slate-500 block">Supabase</span>
          <span
            className={`text-sm font-semibold mt-1 block ${
              settings?.supabase.configured ? 'text-emerald-700' : 'text-slate-700'
            }`}
          >
            {settings?.supabase.configured ? 'PostgreSQL Synced' : 'Local Fallback'}
          </span>
        </div>
      </section>

      {saveNotice && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{saveNotice}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Store Identity */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Store Profile</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Store Name
              </label>
              <input
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                disabled={isLoading}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Customer Support Phone
              </label>
              <input
                type="text"
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                disabled={isLoading}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Razorpay Credentials */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-slate-700" />
                <span>Razorpay Gateway Keys</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Stored securely on the server and synced to Supabase <code className="font-mono">admin_settings</code>. Secrets are never echoed back in plaintext.
              </p>
            </div>
            <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200/70 self-start">
              {(['test', 'live'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setRazorpayMode(m)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer uppercase ${
                    razorpayMode === m
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Razorpay Key ID
              </label>
              <input
                type="text"
                value={razorpayKeyId}
                onChange={(e) => setRazorpayKeyId(e.target.value)}
                placeholder="rzp_test_xxxxxxxxxxxxxx"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Razorpay Key Secret{' '}
                {settings?.razorpay.keySecretConfigured && (
                  <span className="text-emerald-700 font-normal">
                    (Saved: {settings.razorpay.keySecretPreview})
                  </span>
                )}
              </label>
              <div className="relative">
                <input
                  type={showRzpSecret ? 'text' : 'password'}
                  value={razorpayKeySecret}
                  onChange={(e) => setRazorpayKeySecret(e.target.value)}
                  placeholder={
                    settings?.razorpay.keySecretConfigured
                      ? 'Leave blank to keep existing secret'
                      : 'Enter Razorpay Key Secret'
                  }
                  className="w-full pl-3 pr-9 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowRzpSecret((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label="Toggle Razorpay Key Secret visibility"
                >
                  {showRzpSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Razorpay Webhook Secret{' '}
                {settings?.razorpay.webhookSecretConfigured && (
                  <span className="text-emerald-700 font-normal">(Configured)</span>
                )}
              </label>
              <input
                type="password"
                value={razorpayWebhookSecret}
                onChange={(e) => setRazorpayWebhookSecret(e.target.value)}
                placeholder={
                  settings?.razorpay.webhookSecretConfigured
                    ? 'Leave blank to keep existing webhook secret'
                    : 'Optional HMAC secret for /api/webhooks/razorpay'
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {origin && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                Webhook URL:{' '}
                <code className="font-mono text-slate-800">{origin}/api/webhooks/razorpay</code>
              </span>
              <button
                type="button"
                onClick={() => copyText(`${origin}/api/webhooks/razorpay`, 'Razorpay Webhook URL')}
                className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy URL</span>
              </button>
            </div>
          )}
        </section>

        {/* Fast2SMS Credentials */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-slate-700" />
              <span>Fast2SMS Notification Keys</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Used for automatic Quick SMS (<code className="font-mono">route: q</code>) when orders are confirmed and shipped
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Fast2SMS API Key{' '}
              {settings?.fast2sms.apiKeyConfigured && (
                <span className="text-emerald-700 font-normal">
                  (Saved: {settings.fast2sms.apiKeyPreview})
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type={showSmsKey ? 'text' : 'password'}
                value={fast2smsApiKey}
                onChange={(e) => setFast2smsApiKey(e.target.value)}
                placeholder={
                  settings?.fast2sms.apiKeyConfigured
                    ? 'Leave blank to keep current Fast2SMS API Key'
                    : 'Paste Fast2SMS Authorization Key'
                }
                className="w-full pl-3 pr-9 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowSmsKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Toggle Fast2SMS API Key visibility"
              >
                {showSmsKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <div>
                <span className="text-xs font-medium text-slate-900 block">
                  Auto-send Order Confirmed SMS
                </span>
                <span className="text-[11px] text-slate-500">
                  Notify customer on payment success
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoConfirmedSms}
                onChange={(e) => setAutoConfirmedSms(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 cursor-pointer"
              />
            </label>

            <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50">
              <div>
                <span className="text-xs font-medium text-slate-900 block">
                  Auto-send Order Shipped SMS
                </span>
                <span className="text-[11px] text-slate-500">
                  Notify customer when tracking number arrives
                </span>
              </div>
              <input
                type="checkbox"
                checked={autoShippedSms}
                onChange={(e) => setAutoShippedSms(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-slate-900 cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* CJ Dropshipping API Key (Optional Override) */}
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              CJ Dropshipping API Credentials
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Used for automatic CJ product imports and order creation upon payment
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              CJ API Key / Access Token{' '}
              {settings?.cj.apiKeyConfigured && (
                <span className="text-emerald-700 font-normal">
                  (Saved: {settings.cj.apiKeyPreview})
                </span>
              )}
            </label>
            <div className="relative">
              <input
                type={showCjKey ? 'text' : 'password'}
                value={cjApiKey}
                onChange={(e) => setCjApiKey(e.target.value)}
                placeholder={
                  settings?.cj.apiKeyConfigured
                    ? 'Leave blank to keep existing CJ API Key'
                    : 'Paste CJ Dropshipping Open API Key'
                }
                className="w-full pl-3 pr-9 py-2 border border-slate-200 rounded-lg bg-white text-slate-900 font-mono focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCjKey((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Toggle CJ API Key visibility"
              >
                {showCjKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {origin && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span>
                CJ Tracking Webhook:{' '}
                <code className="font-mono text-slate-800">{origin}/api/webhooks/cj</code>
              </span>
              <button
                type="button"
                onClick={() => copyText(`${origin}/api/webhooks/cj`, 'CJ Webhook URL')}
                className="inline-flex items-center gap-1 text-slate-700 hover:text-slate-900 font-medium cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy URL</span>
              </button>
            </div>
          )}
        </section>

        <div className="flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving Settings...' : 'Save Settings'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
