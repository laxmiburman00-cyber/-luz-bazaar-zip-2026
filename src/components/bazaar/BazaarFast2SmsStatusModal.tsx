import React, { useState, useEffect } from 'react';
import { 
  X, 
  Smartphone, 
  CheckCircle2, 
  AlertTriangle, 
  RotateCcw, 
  ExternalLink, 
  ShieldCheck, 
  Wallet, 
  Send,
  Loader2,
  Copy,
  Info
} from 'lucide-react';

interface BazaarFast2SmsStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BazaarFast2SmsStatusModal: React.FC<BazaarFast2SmsStatusModalProps> = ({
  isOpen,
  onClose
}) => {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);
  const [testPhone, setTestPhone] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const websiteUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/sms/status');
      const json = await res.json();
      setData(json);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchStatus();
      setTestResult(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = testPhone.replace(/\D/g, '').slice(-10);
    if (clean.length !== 10) {
      setTestResult({ error: 'Please enter a valid 10-digit mobile number' });
      return;
    }
    setIsSending(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ numbers: clean, phone: clean, reason: 'Live Fast2SMS Gateway Test' })
      });
      const resJson = await res.json();
      setTestResult(resJson);
      fetchStatus(); // refresh logs
    } catch (e: any) {
      setTestResult({ error: e.message || 'Network request failed' });
    } finally {
      setIsSending(false);
    }
  };

  const copyWebsiteUrl = () => {
    navigator.clipboard.writeText(websiteUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-4 sm:p-5 text-white flex items-center justify-between relative shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base sm:text-lg">Fast2SMS Real Gateway Status</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                  LIVE API
                </span>
              </div>
              <p className="text-xs text-slate-300">Fast2SMS Official API Key & Real-Time Cellular SMS Dispatch</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-slate-800">

          {/* Top Info Banner with Fast2SMS Wallet & Key Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Wallet & Key Card */}
            <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-emerald-600" />
                  Fast2SMS Wallet
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${data?.configured ? 'bg-emerald-200 text-emerald-900' : 'bg-amber-200 text-amber-900'}`}>
                  {data?.configured ? 'ACTIVE' : 'NOT CONFIGURED'}
                </span>
              </div>
              <div className="text-2xl font-black text-emerald-950">
                ₹{data?.walletInfo?.wallet || '0.00'}
                <span className="text-xs font-semibold text-emerald-700 ml-2">
                  ({data?.walletInfo?.sms_count || '0'} SMS Credits)
                </span>
              </div>
              <div className="text-[11px] text-emerald-800 mt-2 font-mono flex items-center justify-between">
                <span>API Key: {data?.keyMasked || 'Not set in environment'}</span>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 inline" />
              </div>
            </div>

            {/* TRAI Verification Requirements Card */}
            <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col justify-between">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-600" />
                  Fast2SMS TRAI Regulation
                </span>
                <span className="px-2 py-0.5 bg-amber-200 text-amber-900 rounded-full text-[10px] font-extrabold">
                  Verification Notice
                </span>
              </div>
              <p className="text-xs text-amber-900 font-medium leading-relaxed">
                Fast2SMS requires 1-minute Website Verification & ₹100 minimum transaction before delivering direct OTPs without DLT template.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <a
                  href="https://www.fast2sms.com/panel/otp-sms"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 hover:text-amber-950 underline"
                >
                  <span>Open Fast2SMS OTP Panel</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          </div>

          {/* Explanation Box on Why OTP was not arriving on phone */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
              <Info className="w-4 h-4 text-blue-600" />
              OTP Phone Par Kyu Nahi Gaya? (Explanation & Resolution)
            </h4>
            <div className="text-xs text-slate-700 space-y-1.5 leading-relaxed">
              <p>
                1. <strong>Strict SMS-Only OTP Verification:</strong> Demo autofill aur fallback random OTP bypass poori tarah hata diya gaya hai. Ab sirf wahi 6-digit OTP accept hoga jo real SMS ke zariye aapke phone par aayega.
              </p>
              <p>
                2. <strong>Fast2SMS Wallet & Key:</strong> Status: {data?.configured ? `Configured (${data?.keyMasked})` : 'FAST2SMS_API_KEY env/Admin Settings me configure karein'} — Wallet Balance: ₹{data?.walletInfo?.wallet || '0.00'}.
              </p>
              <p>
                3. <strong>Fast2SMS TRAI Rule (Zaroori Kadam):</strong> Fast2SMS panel me direct mobile phone par cellular SMS bhejne ke liye 2 aasan cheezein chahiye:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-slate-800 font-medium">
                <li>
                  <strong>Website URL Add Karein:</strong> Fast2SMS dashboard me <strong>OTP SMS</strong> menu par jayein, <strong>Website Verification</strong> par click karein aur apni website ka link submit karein:
                  <div className="flex items-center gap-2 mt-1">
                    <code className="bg-white px-2 py-1 rounded border border-slate-300 text-[11px] font-mono select-all text-pink-700 truncate max-w-sm">
                      {websiteUrl}
                    </code>
                    <button
                      type="button"
                      onClick={copyWebsiteUrl}
                      className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-800 text-[11px] font-bold rounded flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedUrl ? 'Copied!' : 'Copy Link'}</span>
                    </button>
                  </div>
                </li>
                <li>
                  <strong>₹50 Recharge (₹100 Minimum Requirement):</strong> Fast2SMS API unlock karne ke liye account me total ₹100 ka ek transaction mangta hai (abhi ₹50 hai, ₹50 aur add karne par API unrestricted ho jayegi).
                </li>
              </ul>
            </div>
          </div>

          {/* Live Interactive Fast2SMS Test Tool */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <Send className="w-4 h-4 text-pink-600" />
                Live Fast2SMS API Test Dispatch (Test Any Mobile Number)
              </h4>
              <button
                type="button"
                onClick={fetchStatus}
                className="text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh Status</span>
              </button>
            </div>

            <form onSubmit={handleTestSend} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  maxLength={10}
                  value={testPhone}
                  onChange={(e) => setTestPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="Enter 10-digit mobile number to test"
                  className="w-full pl-12 pr-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl focus:border-pink-600 focus:outline-none font-medium"
                />
              </div>

              <button
                type="submit"
                disabled={isSending || testPhone.length < 10}
                className="px-5 py-2.5 bg-pink-700 hover:bg-pink-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all"
              >
                {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                <span>Send Real Fast2SMS OTP</span>
              </button>
            </form>

            {testResult && (
              <div className={`p-3 rounded-xl text-xs font-medium border ${
                testResult.isLiveSms 
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900' 
                  : (testResult.fast2smsStatusCode === 996 || testResult.fast2smsStatusCode === 999 
                      ? 'bg-amber-50 border-amber-200 text-amber-900' 
                      : 'bg-rose-50 border-rose-200 text-rose-900')
              }`}>
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  {testResult.isLiveSms ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-600" />
                  )}
                  <span>Status: {testResult.message}</span>
                </div>
                {testResult.fast2smsNotice && (
                  <p className="mt-1 text-[11px] leading-relaxed font-semibold">
                    {testResult.fast2smsNotice}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Recent Fast2SMS Dispatch History */}
          <div className="space-y-2">
            <h4 className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
              Recent Fast2SMS Gateway Logs ({data?.recentLogs?.length || 0})
            </h4>
            {(!data?.recentLogs || data.recentLogs.length === 0) ? (
              <p className="text-xs text-slate-400 italic">No SMS dispatched yet. Try sending a test OTP above.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {data.recentLogs.map((log: any, idx: number) => (
                  <div key={log.id || idx} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-bold text-slate-900">
                        +91 {log.phone}
                        <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                          log.status === 'DELIVERED_TO_CARRIER' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {log.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {log.message}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0 ml-2">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-500 font-medium">
            Fast2SMS Gateway • Dev API Bulk V2
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl cursor-pointer"
          >
            Done
          </button>
        </div>

      </div>
    </div>
  );
};
