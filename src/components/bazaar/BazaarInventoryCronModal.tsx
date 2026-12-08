import React, { useState, useEffect } from 'react';
import { 
  X, 
  RefreshCw, 
  Clock, 
  Calendar, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  Package, 
  Layers, 
  Sliders, 
  ArrowRight,
  TrendingDown,
  Sparkles,
  Zap,
  Info
} from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { adminFetch } from '../../utils/adminAuthFetch';

interface BazaarInventoryCronModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInventoryUpdated?: (products: any[]) => void;
}

export const BazaarInventoryCronModal: React.FC<BazaarInventoryCronModalProps> = ({
  isOpen,
  onClose,
  onInventoryUpdated
}) => {
  const [inventory, setInventory] = useState<any[]>([]);
  const [cronInfo, setCronInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [editingStock, setEditingStock] = useState<Record<string, number>>({});
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Load live inventory & cron status
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [invRes, cronRes] = await Promise.all([
        adminFetch('/api/inventory/products'),
        adminFetch('/api/cron/status')
      ]);
      const invData = await invRes.json();
      const cronData = await cronRes.json();

      if (invData.success && Array.isArray(invData.products)) {
        setInventory(invData.products);
        const stockMap: Record<string, number> = {};
        invData.products.forEach((p: any) => {
          stockMap[p.id] = p.supplierStock !== undefined ? p.supplierStock : (p.inStock ? 25 : 0);
        });
        setEditingStock(stockMap);
        if (onInventoryUpdated) {
          onInventoryUpdated(invData.products);
        }
      }

      if (cronData.success && cronData.cron) {
        setCronInfo(cronData.cron);
      }
    } catch (err) {
      console.warn('Failed to fetch inventory cron data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  // Run Daily Cron Job manually on demand
  const handleTriggerCronSync = async (updates?: any[]) => {
    setIsSyncing(true);
    setSyncFeedback(null);
    setSyncError(null);
    try {
      const res = await adminFetch('/api/inventory/sync-now', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'MANUAL_DASHBOARD_CRON_TRIGGER',
          updates: updates || Object.entries(editingStock).map(([productId, supplierStock]) => ({
            productId,
            supplierStock
          }))
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSyncFeedback(`✓ Daily Cron Job Executed: ${data.syncResult.statusChanges.length} status change(s). ${data.syncResult.outOfStockCount} items currently Out of Stock.`);
        await loadData();
      } else {
        setSyncError(data.error || `Failed to run inventory sync (${res.status}). Admin access is required.`);
      }
    } catch (e: any) {
      setSyncError(`Error executing cron: ${e.message}`);
    } finally {
      setIsSyncing(false);
    }
  };

  // Instant simulation: set supplier stock to 0 or 25 and sync
  const handleSetStockAndSync = async (productId: string, stockVal: number) => {
    setEditingStock(prev => ({ ...prev, [productId]: stockVal }));
    await handleTriggerCronSync([{ productId, supplierStock: stockVal }]);
  };

  if (!isOpen) return null;

  const inStockCount = inventory.filter(p => p.inStock).length;
  const outOfStockCount = inventory.filter(p => !p.inStock).length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center p-3 sm:p-4 animate-fadeIn">
      {/* Backdrop */}
      <div 
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-4xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[92vh] my-auto animate-zoomIn">
        
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between border-b border-indigo-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md ring-2 ring-indigo-400/30">
              <Clock className="w-5 h-5 text-indigo-200" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-white">
                  Supplier Inventory Daily Cron Job
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Active • 00:00 Daily</span>
                </span>
              </div>
              <p className="text-[11px] text-indigo-200/80 font-medium">
                Supplier stock 0 hone par website par automatically product 'Out of Stock' ho jata hai.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleTriggerCronSync()}
              disabled={isSyncing}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing...' : 'Run Cron Now'}</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          
          {/* Feedback Toast Banner if action performed */}
          {syncFeedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-900 flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{syncFeedback}</span>
            </div>
          )}
          {syncError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs font-bold text-rose-900 flex items-center gap-2 animate-fadeIn">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{syncError}</span>
            </div>
          )}

          {/* Key Cron Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>Cron Frequency</span>
              </div>
              <div className="text-xs sm:text-sm font-black text-slate-900 mt-1">
                Daily at Midnight
              </div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                cron: 0 0 * * *
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl">
              <div className="flex items-center gap-1.5 text-slate-500 text-[11px] font-bold">
                <Package className="w-3.5 h-3.5 text-blue-600" />
                <span>Monitored SKUs</span>
              </div>
              <div className="text-xs sm:text-sm font-black text-slate-900 mt-1">
                {inventory.length} Products
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Live Supplier Feed
              </div>
            </div>

            <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-2xl">
              <div className="flex items-center gap-1.5 text-emerald-800 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>In Stock Active</span>
              </div>
              <div className="text-xs sm:text-sm font-black text-emerald-900 mt-1">
                {inStockCount} Products
              </div>
              <div className="text-[10px] text-emerald-700 mt-0.5 font-medium">
                Supplier Stock &gt; 0
              </div>
            </div>

            <div className="p-3 bg-rose-50/70 border border-rose-200 rounded-2xl">
              <div className="flex items-center gap-1.5 text-rose-800 text-[11px] font-bold">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>Out of Stock</span>
              </div>
              <div className="text-xs sm:text-sm font-black text-rose-900 mt-1">
                {outOfStockCount} Products
              </div>
              <div className="text-[10px] text-rose-700 mt-0.5 font-medium">
                Supplier Stock == 0
              </div>
            </div>
          </div>

          {/* Core Automation Rule Explainer Box */}
          <div className="p-3.5 bg-gradient-to-r from-amber-50/90 via-orange-50/80 to-amber-50/90 border border-amber-300 rounded-2xl flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs font-bold text-sm">
              ⚡
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-xs font-black text-amber-950 uppercase tracking-wide">
                Active Automation Rule: Stock Sync Guarantee
              </h4>
              <p className="text-[11px] text-amber-900 font-medium mt-0.5 leading-relaxed">
                "Supplier ke product stock ko website database se sync karne ke liye daily cron job chalti hai. 
                Jaise hi supplier ke pass stock <strong>0</strong> hota hai, website par product automatically 
                <span className="bg-rose-600 text-white px-1.5 py-0.2 rounded font-extrabold mx-1 text-[10px]">Out of Stock</span> 
                mark ho jata hai aur cart / buy buttons disable ho jate hain."
              </p>
            </div>
          </div>

          {/* Interactive Products Stock Simulation Table */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-3 bg-slate-100 border-b border-slate-200 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
                <Sliders className="w-4 h-4 text-slate-600" />
                <span>Live Product Inventory & Supplier Stock Simulator</span>
              </div>
              <span className="text-[11px] text-slate-500">
                Change any supplier stock below and click <strong>Run Cron</strong> to test!
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                  <tr>
                    <th className="py-2.5 px-3">Product</th>
                    <th className="py-2.5 px-3">Supplier SKU</th>
                    <th className="py-2.5 px-3 text-center">Supplier Stock</th>
                    <th className="py-2.5 px-3 text-center">Website Status</th>
                    <th className="py-2.5 px-3 text-right">Quick Test Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                  {inventory.map((item) => {
                    const isOutOfStock = !item.inStock || item.supplierStock === 0;
                    const currentStock = editingStock[item.id] !== undefined ? editingStock[item.id] : item.supplierStock;

                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                        {/* Product Info */}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            <img 
                              src={item.image || 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=100'} 
                              alt="" 
                              className="w-9 h-9 object-cover rounded-lg border border-slate-200 shrink-0"
                            />
                            <div className="min-w-0 max-w-[200px] sm:max-w-[280px]">
                              <span className="font-bold text-slate-900 block truncate" title={item.title}>
                                {item.title}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                ID: {item.id} • ₹{item.price}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Supplier SKU */}
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                          {item.supplierSku || `SKU_${item.id.toUpperCase()}`}
                        </td>

                        {/* Supplier Stock Input */}
                        <td className="py-2.5 px-3 text-center">
                          <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white shadow-2xs">
                            <input 
                              type="number"
                              min="0"
                              value={currentStock}
                              onChange={(e) => {
                                const val = Math.max(0, parseInt(e.target.value) || 0);
                                setEditingStock(prev => ({ ...prev, [item.id]: val }));
                              }}
                              className="w-14 px-1.5 py-1 text-center font-bold text-slate-900 text-xs focus:outline-none"
                            />
                          </div>
                        </td>

                        {/* Website Live Status */}
                        <td className="py-2.5 px-3 text-center">
                          {isOutOfStock ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>
                              <span>Out of Stock</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                              <span>In Stock ({item.stockCount})</span>
                            </span>
                          )}
                        </td>

                        {/* Quick Test Actions */}
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* Set Stock 0 Button */}
                            <button
                              type="button"
                              onClick={() => handleSetStockAndSync(item.id, 0)}
                              className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-extrabold text-[10.5px] rounded-lg border border-rose-200 transition-colors cursor-pointer"
                              title="Set Supplier stock to 0 to trigger automatic Out of Stock on website"
                            >
                              <span>Set Stock 0</span>
                            </button>

                            {/* Restock 25 Button */}
                            <button
                              type="button"
                              onClick={() => handleSetStockAndSync(item.id, 25)}
                              className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-extrabold text-[10.5px] rounded-lg border border-emerald-200 transition-colors cursor-pointer"
                              title="Set Supplier stock to 25 to mark In Stock on website"
                            >
                              <span>Restock 25</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Cron Runs Execution Log */}
          {cronInfo?.runsHistory && cronInfo.runsHistory.length > 0 && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-slate-800">
                <div className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Cron Job Execution Audit Log</span>
                </div>
                <span className="text-[10px] text-slate-500 font-mono">
                  Total Runs: {cronInfo.totalExecutions || 1}
                </span>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {cronInfo.runsHistory.slice(0, 5).map((run: any) => (
                  <div key={run.runId} className="p-2 bg-white rounded-xl border border-slate-200 text-[10.5px] flex items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-slate-900">{run.triggerSource}</span>
                      <span className="text-slate-400 font-mono ml-2">
                        {new Date(run.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-700 font-bold">In Stock: {run.inStockCount}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-rose-700 font-bold">Out of Stock: {run.outOfStockCount}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-600 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Automated Daily Cron active on server. Backend persistent data synchronization enabled.</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
