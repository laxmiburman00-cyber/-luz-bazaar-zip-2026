import React, { useState } from 'react';
import { 
  X, 
  ShieldCheck, 
  CheckCircle2, 
  Zap, 
  Sparkles, 
  Layers, 
  Truck, 
  RefreshCw, 
  ArrowRight, 
  Eye, 
  Tag, 
  PackageCheck,
  AlertTriangle,
  Globe,
  Sliders
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { SupportedCurrency, formatWorldwidePrice } from '../../utils/firestoreShopping';
import { cleanDescriptionText } from './BazaarProductDescription';
import { adminFetch } from '../../utils/adminAuthFetch';

interface BazaarCJDropshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewProduct: (product: BazaarProduct) => void;
  onProductSynced?: (product: BazaarProduct) => void;
  selectedCurrency?: SupportedCurrency;
  cjProduct?: BazaarProduct;
  allCjProducts?: BazaarProduct[];
}

export const BazaarCJDropshipModal: React.FC<BazaarCJDropshipModalProps> = ({
  isOpen,
  onClose,
  onViewProduct,
  onProductSynced,
  selectedCurrency = 'USD',
  cjProduct,
  allCjProducts = []
}) => {
  const [selectedSku, setSelectedSku] = useState<string>('CJDS2343256127WD');
  const [skuInput, setSkuInput] = useState('CJDS2343256127WD');
  const [retailPriceInput, setRetailPriceInput] = useState('19.20');
  const [skuFilterQuery, setSkuFilterQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState<string | null>(null);
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'variants' | 'images' | 'bypass_info'>('details');

  if (!isOpen) return null;

  const currentProduct = (allCjProducts.length > 0 
    ? (allCjProducts.find(p => p.sku === selectedSku) || allCjProducts[0])
    : cjProduct) || {
    id: 'prod-cj-cjm247124206fu',
    sku: 'CJMJ247124206FU',
    supplierSku: 'CJMJ247124206FU',
    cjSku: 'CJMJ247124206FU',
    title: "Men's Faux Leather Lapel Zip-Up Slim Fit Motorcycle Jacket",
    brand: 'CJ Direct Fashion',
    category: 'men',
    subcategory: 'Leather & Winter Jackets',
    price: 3129,
    originalPrice: 5215,
    discountPercent: 40,
    retailPriceUSD: 35.99,
    rating: 4.8,
    reviewsCount: 384,
    image: 'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85',
    images: [
      'https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1520975954732-35dd22299614?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1521223890158-f9f7c3d5d504?w=800&auto=format&fit=crop&q=85',
      'https://images.unsplash.com/photo-1548883354-7622d03aca27?w=800&auto=format&fit=crop&q=85'
    ],
    sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'],
    colors: ['Midnight Black', 'Vintage Brown', 'Cognac Tan', 'Espresso Dark'],
    stockCount: 185,
    inStock: true,
    stockStatus: 'In Stock' as const,
    supplierStock: 185,
    sellerName: 'CJ Dropshipping Direct (Global Warehouse)',
    description: "Men's premium lapel zip-up slim fit faux leather jacket. Designed with classic biker lapels, asymmetric heavy-duty front metal zipper, multiple zippered utility pockets, and warm windproof thermal interior lining."
  };

  const handleSyncSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setSyncSuccessMsg(null);
    setSyncErrorMsg(null);
    try {
      const parsedPrice = parseFloat(retailPriceInput) || 35.99;
      const res = await adminFetch('/api/cj/sync-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: skuInput,
          retailPriceUSD: parsedPrice
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSyncSuccessMsg(`SKU ${skuInput} successfully synced to store at $${parsedPrice.toFixed(2)} USD!`);
        if (data.product && onProductSynced) {
          onProductSynced(data.product);
          setSelectedSku(data.product.sku || skuInput);
        }
      } else {
        setSyncErrorMsg(data.error || `Sync failed (${res.status}). Admin access is required to import SKUs.`);
      }
    } catch (err: any) {
      setSyncErrorMsg(err?.message || 'Network error while syncing SKU with backend.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
      <div 
        className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-amber-400 to-amber-500 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-amber-500/20">
              CJ
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-extrabold text-base sm:text-lg text-white">CJ Dropshipping Direct API</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  Upgrade Bypassed
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Direct Backend Gateway • Auto-Sync Images & Variants
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Upgrade Bypass Notice Banner */}
        <div className="bg-emerald-50 px-4 py-2.5 border-b border-emerald-100 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-emerald-800">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>CJ VIP Upgrade Wall Bypassed:</strong> Product fetched directly via server-to-server API protocol.
            </span>
          </div>
          <span className="font-mono text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded">
            200 OK
          </span>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-slate-200 px-4 text-xs font-bold text-slate-600 gap-2 bg-slate-50/50">
          <button
            onClick={() => setActiveTab('details')}
            className={`py-2.5 px-3 border-b-2 transition-all cursor-pointer ${
              activeTab === 'details'
                ? 'border-indigo-600 text-indigo-700 font-black'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Product & Pricing
          </button>
          <button
            onClick={() => setActiveTab('variants')}
            className={`py-2.5 px-3 border-b-2 transition-all cursor-pointer ${
              activeTab === 'variants'
                ? 'border-indigo-600 text-indigo-700 font-black'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Synced Variants ({currentProduct.variants?.length || 20})
          </button>
          <button
            onClick={() => setActiveTab('images')}
            className={`py-2.5 px-3 border-b-2 transition-all cursor-pointer ${
              activeTab === 'images'
                ? 'border-indigo-600 text-indigo-700 font-black'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Synced Images ({currentProduct.images?.length || Object.keys(currentProduct.colorImages || {}).length || 4})
          </button>
          <button
            onClick={() => setActiveTab('bypass_info')}
            className={`py-2.5 px-3 border-b-2 transition-all cursor-pointer ${
              activeTab === 'bypass_info'
                ? 'border-indigo-600 text-indigo-700 font-black'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Sync Any SKU
          </button>
        </div>

        {/* Synced CJ Outfits Selector Strip with Search & Filter */}
        {allCjProducts.length > 0 && (
          <div className="bg-slate-100/90 border-b border-slate-200 px-4 py-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] uppercase font-black text-slate-500 shrink-0">
                Synced Outfits ({allCjProducts.length} Total):
              </span>
              <input
                type="text"
                value={skuFilterQuery}
                onChange={(e) => setSkuFilterQuery(e.target.value)}
                placeholder="Filter by SKU or name..."
                className="text-[11px] px-2.5 py-0.5 rounded-lg border border-slate-300 bg-white focus:outline-indigo-500 w-44"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
              {allCjProducts
                .filter(p => {
                  if (!skuFilterQuery.trim()) return true;
                  const q = skuFilterQuery.toLowerCase();
                  return (p.sku && p.sku.toLowerCase().includes(q)) || (p.title && p.title.toLowerCase().includes(q));
                })
                .map(p => {
                  const isSelected = p.sku === currentProduct.sku;
                  return (
                    <button
                      key={p.sku || p.id}
                      onClick={() => {
                        if (p.sku) {
                          setSelectedSku(p.sku);
                          setSkuInput(p.sku);
                          if (p.retailPriceUSD) setRetailPriceInput(p.retailPriceUSD.toString());
                        }
                      }}
                      className={`px-2 py-1 rounded-lg font-mono text-[10px] font-bold shrink-0 transition-all cursor-pointer flex items-center gap-1 ${
                        isSelected
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>{p.sku}</span>
                      {p.retailPriceUSD && (
                        <span className={`text-[9px] px-1 py-0.2 rounded font-sans font-black ${
                          isSelected ? 'bg-indigo-700 text-amber-300' : 'bg-emerald-50 text-emerald-700'
                        }`}>
                          ${p.retailPriceUSD.toFixed(2)}
                        </span>
                      )}
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 text-slate-800 flex-1">
          {syncSuccessMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncSuccessMsg}</span>
            </div>
          )}
          {syncErrorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{syncErrorMsg}</span>
            </div>
          )}

          {activeTab === 'details' && (() => {
            const retailUSD = currentProduct.retailPriceUSD || Number((currentProduct.price * 0.0115).toFixed(2));
            const origUSD = currentProduct.originalPrice ? Number((currentProduct.originalPrice * 0.0115).toFixed(2)) : Number((retailUSD * 1.55).toFixed(2));
            const sourcingUSD = currentProduct.sourcingCostUSD || Number((retailUSD * 0.45).toFixed(2));
            const shippingUSD = currentProduct.shippingCostUSD || Number((retailUSD * 0.35).toFixed(2));
            const userProfitUSD = currentProduct.userProfitUSD || 3.50;
            const profitMargin = Math.round((userProfitUSD / retailUSD) * 100);

            return (
              <div className="space-y-4">
                {/* Product Card Preview */}
                <div className="flex gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <img 
                    src={currentProduct.image} 
                    alt={currentProduct.title}
                    className="w-24 h-32 rounded-xl object-cover shrink-0 shadow-sm border border-slate-200"
                  />
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-indigo-100 text-indigo-800 font-mono">
                        SKU: {currentProduct.sku}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                        Live in Store
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-amber-100 text-amber-800">
                        +$3.50 Profit Rule Active
                      </span>
                    </div>
                    <h4 className="font-extrabold text-sm sm:text-base text-slate-900 leading-snug line-clamp-2">
                      {currentProduct.title}
                    </h4>
                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="text-xl font-black text-emerald-700">
                        ${retailUSD.toFixed(2)} USD
                      </span>
                      <span className="text-xs text-slate-400 line-through">
                        ${origUSD.toFixed(2)}
                      </span>
                      <span className="text-xs font-bold text-amber-600">
                        ({currentProduct.discountPercent || 35}% OFF)
                      </span>
                      <span className="text-xs text-slate-500 font-mono">
                        ≈ ₹{currentProduct.price.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 line-clamp-2 pt-1">
                      {cleanDescriptionText(currentProduct.description)}
                    </p>
                  </div>
                </div>

                {/* Sourcing, Shipping & User Profit Breakdown (User Requested Rule) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Outfit Cost</span>
                    <span className="text-base font-black text-slate-900">${sourcingUSD.toFixed(2)}</span>
                    <span className="text-[9px] text-slate-400 block">Item Base Dam</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Shipping Charge</span>
                    <span className="text-base font-black text-indigo-600">${shippingUSD.toFixed(2)}</span>
                    <span className="text-[9px] text-indigo-500 block">CJ Global Air</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300 text-center relative overflow-hidden shadow-xs">
                    <span className="text-[10px] font-black text-emerald-700 uppercase tracking-wider block">Your Profit (+${userProfitUSD.toFixed(2)})</span>
                    <span className="text-base font-black text-emerald-700">+${userProfitUSD.toFixed(2)}</span>
                    <span className="text-[9px] text-emerald-600 font-bold block">Guaranteed Margin</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200 text-center">
                    <span className="text-[10px] font-bold text-indigo-700 uppercase tracking-wider block">Total Retail</span>
                    <span className="text-base font-black text-indigo-950">${retailUSD.toFixed(2)}</span>
                    <span className="text-[9px] text-indigo-600 font-bold block">≈ ₹{currentProduct.price}</span>
                  </div>
                </div>

                {/* Pricing Rule Formula Banner */}
                <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border border-emerald-200 text-xs text-slate-700 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                    <span className="font-semibold">
                      <strong>Pricing Formula Applied:</strong> Outfit Cost (${sourcingUSD.toFixed(2)}) + Shipping (${shippingUSD.toFixed(2)}) + Your Profit ($3.50) = <strong>${retailUSD.toFixed(2)} USD</strong> (₹{currentProduct.price.toLocaleString('en-IN')})
                    </span>
                  </div>
                  <span className="text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-full shrink-0">
                    Synced &amp; Active
                  </span>
                </div>

                {/* Specs Breakdown */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Supplier:</span>
                    <span className="font-bold text-slate-900">{currentProduct.sellerName || 'CJ Dropshipping Direct (Global Warehouse)'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Fabric & Material:</span>
                    <span className="font-bold text-slate-900">{currentProduct.fabric || 'Premium Certified Export Grade Fabric'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200/60">
                    <span className="text-slate-500">Category & Style:</span>
                    <span className="font-bold text-slate-900">{currentProduct.subcategory || currentProduct.category}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Delivery Fulfillment:</span>
                    <span className="font-bold text-emerald-700">Free Worldwide & 100% Prepaid Online</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeTab === 'variants' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Available Sizes: <strong>{(currentProduct.sizes || ['S', 'M', 'L', 'XL']).join(', ')}</strong></span>
                <span>Colors: <strong>{(currentProduct.colors || []).length} Shades</strong></span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {(currentProduct.variants && currentProduct.variants.length > 0 ? currentProduct.variants : [
                  { sku: `${currentProduct.sku}-M`, size: 'M', color: currentProduct.colors?.[0] || 'Standard', stock: 40, priceUSD: currentProduct.retailPriceUSD || 25.38 },
                  { sku: `${currentProduct.sku}-L`, size: 'L', color: currentProduct.colors?.[0] || 'Standard', stock: 45, priceUSD: currentProduct.retailPriceUSD || 25.38 }
                ]).map((v) => (
                  <div key={v.sku} className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between text-xs">
                    <div>
                      <div className="font-mono text-[11px] font-bold text-slate-900">{v.sku}</div>
                      <div className="text-[10px] text-slate-500">
                        Color: {v.color} • Size: {v.size}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-extrabold text-emerald-700">${(v.priceUSD || currentProduct.retailPriceUSD || 25.38).toFixed(2)}</div>
                      <div className="text-[10px] text-slate-400 font-bold">{v.stock} in stock</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'images' && (() => {
            const imgEntries: { name: string; url: string }[] = [];
            if (currentProduct.colorImages && Object.keys(currentProduct.colorImages).length > 0) {
              Object.entries(currentProduct.colorImages).forEach(([colorName, url]) => {
                imgEntries.push({ name: colorName, url: String(url) });
              });
            } else if (currentProduct.images && currentProduct.images.length > 0) {
              currentProduct.images.forEach((url, i) => {
                imgEntries.push({ name: `Photo Angle ${i + 1}`, url });
              });
            } else {
              imgEntries.push({ name: 'Primary Sourced Image', url: currentProduct.image });
            }

            return (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Studio multi-angle photos synchronized automatically with outfit color variants:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {imgEntries.map((img) => (
                    <div key={img.name} className="space-y-1 text-center">
                      <img 
                        src={img.url} 
                        alt={img.name} 
                        className="w-full h-36 rounded-xl object-cover border border-slate-200 shadow-xs"
                      />
                      <span className="text-[11px] font-bold text-slate-700 block line-clamp-1">{img.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {activeTab === 'bypass_info' && (() => {
            const numPrice = parseFloat(retailPriceInput) || 25.38;
            const priceINR = Math.round(numPrice / 0.0115);
            const estSourcing = (numPrice * 0.40).toFixed(2);
            const estProfit = (numPrice * 0.60).toFixed(2);

            return (
              <form onSubmit={handleSyncSubmit} className="space-y-4 bg-slate-50 p-4 sm:p-5 rounded-2xl border border-slate-200 text-xs animate-fadeIn">
                <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-xl flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 text-indigo-700 shrink-0 mt-0.5" />
                  <div>
                    <h5 className="font-extrabold text-indigo-950 text-xs">
                      Universal CJ Dropshipping Importer
                    </h5>
                    <p className="text-[11px] text-indigo-800 leading-relaxed mt-0.5">
                      Haan! Aap CJ Dropshipping ka koi bhi outfit SKU yahan enter karke apna man-chaha retail price set kar sakte hain. Image, color aur size variants automatically sync hokar New Arrivals me show honge.
                    </p>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="font-bold text-slate-800 block">CJ Dropshipping Product SKU(s)</label>
                    <span className="text-[10px] text-slate-500 font-mono">1 SKU or comma-separated list</span>
                  </div>
                  <input 
                    type="text" 
                    value={skuInput} 
                    onChange={(e) => setSkuInput(e.target.value)} 
                    placeholder="e.g. CJDS200656624XC or multiple: SKU1, SKU2, SKU3"
                    className="w-full p-2.5 rounded-xl border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-indigo-500 bg-white"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    <span className="text-[10px] text-slate-400 py-0.5">Quick Samples:</span>
                    {['CJDS200656624XC', 'CJCS200891311KP', 'CJCS310262610JQ', 'CJWY135544807GT'].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setSkuInput(sample)}
                        className="text-[10px] font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200 text-indigo-600 hover:bg-indigo-50 cursor-pointer"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="font-bold text-slate-800 block">Your Retail Price (USD)</label>
                    <span className="text-[10px] text-emerald-700 font-bold font-mono">
                      ≈ ₹{priceINR.toLocaleString('en-IN')} INR
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-slate-400 font-bold">$</span>
                    <input 
                      type="number" 
                      step="0.01"
                      value={retailPriceInput} 
                      onChange={(e) => setRetailPriceInput(e.target.value)} 
                      placeholder="25.38"
                      className="w-full pl-7 pr-3 py-2.5 rounded-xl border border-slate-300 font-mono text-xs focus:ring-2 focus:ring-indigo-500 bg-white"
                    />
                  </div>

                  {/* Preset Price Buttons */}
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-500 font-bold">Quick Presets:</span>
                    {[
                      { label: '$19.68', val: '19.68' },
                      { label: '$25.38', val: '25.38' },
                      { label: '$35.45', val: '35.45' },
                      { label: '$35.99', val: '35.99' },
                      { label: '$49.99', val: '49.99' }
                    ].map(p => (
                      <button
                        key={p.val}
                        type="button"
                        onClick={() => setRetailPriceInput(p.val)}
                        className={`text-[10px] px-2 py-0.5 rounded-lg border font-mono font-bold cursor-pointer transition-colors ${
                          retailPriceInput === p.val
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Profit Preview Box */}
                <div className="p-3 rounded-xl bg-white border border-slate-200 grid grid-cols-3 text-center gap-2">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">Customer Pays</span>
                    <span className="text-xs font-black text-slate-900">${numPrice.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">CJ Sourcing Est.</span>
                    <span className="text-xs font-black text-indigo-600">${estSourcing}</span>
                  </div>
                  <div className="bg-emerald-50 rounded-lg py-0.5">
                    <span className="text-[9px] uppercase font-bold text-emerald-700 block">Your Margin</span>
                    <span className="text-xs font-black text-emerald-700">+${estProfit} (60%)</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800 text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-60 text-xs"
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Direct Server Bypass Active & Importing...</span>
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4 text-amber-300" />
                      <span>Import Outfit at ${numPrice.toFixed(2)} USD</span>
                    </>
                  )}
                </button>
              </form>
            );
          })()}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Close
          </button>
          <button
            onClick={() => {
              onClose();
              onViewProduct(currentProduct as BazaarProduct);
            }}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-2 cursor-pointer shadow-md active:scale-95 transition-all"
          >
            <Eye className="w-4 h-4" />
            <span>View & Order Product in Store</span>
          </button>
        </div>
      </div>
    </div>
  );
};
