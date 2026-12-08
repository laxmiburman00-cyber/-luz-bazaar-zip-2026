import React, { useState, useEffect } from 'react';
import { 
  X, 
  Database, 
  CheckCircle2, 
  AlertTriangle, 
  Copy, 
  ExternalLink, 
  RefreshCw, 
  Star, 
  ShieldCheck,
  Save,
  Layers,
  Sparkles
} from 'lucide-react';
import { 
  getStoredSupabaseUrl, 
  getStoredSupabaseKey, 
  saveSupabaseConfig, 
  isSupabaseActive,
  getSupabaseClient
} from '../../utils/supabaseClient';

interface BazaarSupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigSaved?: () => void;
}

export const BazaarSupabaseModal: React.FC<BazaarSupabaseModalProps> = ({
  isOpen,
  onClose,
  onConfigSaved
}) => {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [isConnected, setIsConnected] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [copiedSql, setCopiedSql] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<'config' | 'sql' | 'tables'>('config');

  useEffect(() => {
    if (isOpen) {
      const storedUrl = getStoredSupabaseUrl();
      const storedKey = getStoredSupabaseKey();
      setUrl(storedUrl);
      setKey(storedKey);
      setSavedSuccess(false);
      setTestResult(null);

      // Check live connection
      if (storedUrl && storedUrl.includes('.supabase.co')) {
        testConnection(storedUrl, storedKey);
      }
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const testConnection = async (testUrl: string, testKey: string) => {
    setIsTesting(true);
    setTestResult(null);

    if (!testUrl || !testUrl.startsWith('https://') || !testUrl.includes('.supabase.co')) {
      setIsConnected(false);
      setIsTesting(false);
      setTestResult('Please enter a valid Project URL (format: https://your-project.supabase.co)');
      return;
    }

    try {
      const client = getSupabaseClient();
      if (!client) {
        setIsConnected(false);
        setTestResult('Invalid Supabase configuration.');
        setIsTesting(false);
        return;
      }

      // Quick test query to reviews table
      const { data, error } = await client
        .from('reviews')
        .select('count', { count: 'exact', head: true });

      if (error && error.code === '42P01') {
        // Table doesn't exist yet, but connection succeeded!
        setIsConnected(true);
        setTestResult('✓ Connected to Supabase! (Note: Run the SQL Schema from the "SQL Setup" tab to create the reviews table).');
      } else if (error) {
        setIsConnected(false);
        setTestResult(`Connection response: ${error.message}`);
      } else {
        setIsConnected(true);
        setTestResult('✓ Supabase Database successfully connected & reviews table is active!');
      }
    } catch (e: any) {
      setIsConnected(false);
      setTestResult(`Network error: ${e.message}`);
    } finally {
      setIsTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setTestResult('Please enter your Supabase Project URL');
      return;
    }
    saveSupabaseConfig(url.trim(), key.trim());
    setSavedSuccess(true);
    testConnection(url.trim(), key.trim());
    if (onConfigSaved) onConfigSaved();
    setTimeout(() => {
      setSavedSuccess(false);
    }, 3000);
  };

  const sqlCode = `-- ============================================================================
-- LUZ BAZAAR SUPABASE DATABASE SCHEMA (1-CLICK RUN IN SUPABASE SQL EDITOR)
-- ============================================================================

-- 1. REVIEWS & RATINGS TABLE (Real dynamic reviews per product)
CREATE TABLE IF NOT EXISTS reviews (
  id BIGSERIAL PRIMARY KEY,
  product_id VARCHAR(128) NOT NULL,
  user_name VARCHAR(100) NOT NULL,
  user_id VARCHAR(128) DEFAULT 'anonymous',
  rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review_text TEXT NOT NULL,
  images_urls JSONB DEFAULT '[]'::jsonb,
  helpful_count INT DEFAULT 1,
  verified_buyer BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reviews are viewable by everyone" ON reviews FOR SELECT USING (true);
CREATE POLICY "Anyone can submit reviews" ON reviews FOR INSERT WITH CHECK (true);

-- 2. ORDERS TABLE (Supabase PostgreSQL sync for orders)
CREATE TABLE IF NOT EXISTS orders (
  id VARCHAR(128) PRIMARY KEY,
  order_number VARCHAR(50) NOT NULL,
  user_id VARCHAR(128),
  customer_name VARCHAR(100),
  customer_phone VARCHAR(30),
  total_amount NUMERIC(10, 2) NOT NULL,
  currency VARCHAR(10) DEFAULT 'INR',
  payment_method VARCHAR(50),
  payment_status VARCHAR(50) DEFAULT 'Pending',
  order_status VARCHAR(50) DEFAULT 'placed',
  shipping_address JSONB,
  items JSONB,
  tracking_id VARCHAR(100),
  courier_partner VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Orders can be viewed" ON orders FOR SELECT USING (true);
CREATE POLICY "Orders can be created" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Orders can be updated" ON orders FOR UPDATE USING (true);

-- 3. PRODUCTS CATALOG TABLE (For custom outfits & live stock)
CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(128) PRIMARY KEY,
  product_name VARCHAR(255) NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  images_urls JSONB NOT NULL,
  sizes JSONB NOT NULL,
  stock_quantity INT NOT NULL DEFAULT 0,
  in_stock BOOLEAN DEFAULT TRUE,
  category VARCHAR(100),
  fabric VARCHAR(100),
  description TEXT,
  rating NUMERIC(3, 2) DEFAULT 4.5,
  reviews_count INT DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Products catalog viewable by all" ON products FOR SELECT USING (true);
CREATE POLICY "Products can be modified" ON products FOR ALL USING (true);
`;

  const handleCopySql = () => {
    navigator.clipboard.writeText(sqlCode);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-600 to-teal-700 px-5 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-white/10 rounded-xl">
              <Database className="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h3 className="text-base font-bold flex items-center gap-2">
                Supabase Cloud Database
                <span className="text-[10px] bg-emerald-400/20 text-emerald-100 border border-emerald-300/30 px-2 py-0.5 rounded-full font-mono uppercase">
                  PostgreSQL
                </span>
              </h3>
              <p className="text-xs text-emerald-100/90">
                Real Customer Reviews, Ratings & Order Cloud Sync
              </p>
            </div>
          </div>
          <button 
            onClick={onClose} 
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Indicator */}
        <div className={`px-5 py-2.5 text-xs font-semibold flex items-center justify-between border-b ${
          isConnected 
            ? 'bg-emerald-50 text-emerald-800 border-emerald-100' 
            : 'bg-amber-50 text-amber-800 border-amber-100'
        }`}>
          <div className="flex items-center gap-2">
            <div className={`w-2.5 h-2.5 rounded-full ${isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span>
              {isConnected ? '✓ Supabase Connected & Active' : '⚠️ Supabase Setup: Enter Project URL below'}
            </span>
          </div>
          <button
            onClick={() => testConnection(url, key)}
            disabled={isTesting}
            className="text-[11px] underline flex items-center gap-1 hover:opacity-80 cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isTesting ? 'animate-spin' : ''}`} />
            {isTesting ? 'Testing...' : 'Test Connection'}
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-5 text-xs font-bold">
          <button
            onClick={() => setActiveTab('config')}
            className={`py-3 px-3 border-b-2 cursor-pointer transition-colors ${
              activeTab === 'config'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            1. API Credentials
          </button>
          <button
            onClick={() => setActiveTab('sql')}
            className={`py-3 px-3 border-b-2 cursor-pointer transition-colors flex items-center gap-1.5 ${
              activeTab === 'sql'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            2. SQL Setup (1-Click)
          </button>
          <button
            onClick={() => setActiveTab('tables')}
            className={`py-3 px-3 border-b-2 cursor-pointer transition-colors ${
              activeTab === 'tables'
                ? 'border-emerald-600 text-emerald-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            3. Features Enabled
          </button>
        </div>

        {/* Content */}
        <div className="p-5 max-h-[60vh] overflow-y-auto">
          {activeTab === 'config' && (
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Supabase Project URL:
                </label>
                <input
                  type="text"
                  placeholder="https://your-project-id.supabase.co"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-slate-900 bg-white"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Copy from: <strong>Supabase Dashboard</strong> $\rightarrow$ <strong>Project Settings</strong> $\rightarrow$ <strong>API</strong> $\rightarrow$ <strong>Project URL</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Supabase API Key (Publishable / Anon):
                </label>
                <input
                  type="text"
                  placeholder="sb_publishable_... or eyJhbGci..."
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none text-slate-900 bg-white"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Your publishable key provided in <code>src/components/bazaar/ReviewSection.tsx</code> is already prefilled.
                </p>
              </div>

              {testResult && (
                <div className={`p-3 rounded-lg text-xs leading-relaxed ${
                  isConnected ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}>
                  {testResult}
                </div>
              )}

              {savedSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Credentials saved in website memory!
                </div>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 px-4 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  Save & Connect Supabase
                </button>
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-slate-600 hover:text-slate-900 font-bold px-3 py-2.5 rounded-lg border border-slate-300 flex items-center gap-1.5 transition-colors"
                >
                  <span>Open Supabase</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </form>
          )}

          {activeTab === 'sql' && (
            <div className="space-y-3">
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-xs text-amber-900 leading-relaxed">
                <strong>How to run:</strong> Go to your <strong>Supabase Dashboard</strong> $\rightarrow$ Click <strong>SQL Editor</strong> on the left $\rightarrow$ Click <strong>New Query</strong> $\rightarrow$ Paste this code and press <strong>RUN</strong>!
              </div>

              <div className="relative">
                <pre className="bg-slate-900 text-slate-100 p-3.5 rounded-xl text-[11px] font-mono overflow-x-auto max-h-56 leading-relaxed">
                  {sqlCode}
                </pre>
                <button
                  onClick={handleCopySql}
                  className="absolute top-2.5 right-2.5 bg-white/20 hover:bg-white/30 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-xs"
                >
                  {copiedSql ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy SQL</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {activeTab === 'tables' && (
            <div className="space-y-3 text-xs">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="font-bold text-slate-900 flex items-center gap-2 mb-1">
                  <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
                  <span>1. Real Reviews & Ratings (table: reviews)</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Har outfit aur product par user apna name, rating (1-5 stars) aur honest review text submit kar sakta hai. Submissions directly Supabase PostgreSQL me store hoti hain aur live update hoti hain.
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="font-bold text-slate-900 flex items-center gap-2 mb-1">
                  <Layers className="w-4 h-4 text-emerald-600" />
                  <span>2. Order Records Backup (table: orders)</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Customer order numbers, payable amount, shipping address aur live AWB tracking Supabase cloud database me automatically replicate hoti hai.
                </p>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="font-bold text-slate-900 flex items-center gap-2 mb-1">
                  <Database className="w-4 h-4 text-blue-600" />
                  <span>3. Outfits & Custom Products Catalog (table: products)</span>
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Naye outfits aur unki images, sizes, stock levels aur prices Supabase me store karke centralized inventory manage ki ja sakti hai.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>RLS Security Rules Supported</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
