import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  LayoutDashboard,
  Menu,
  Package,
  RefreshCw,
  Settings,
  ShoppingBag,
  X
} from 'lucide-react';
import { BazaarProduct, OrderItem } from '../../data/bazaarProducts';
import { AdminProductManagement } from '../bazaar/AdminProductManagement';
import { AdminDashboardMetrics, AdminDashboardPage } from './AdminDashboardPage';
import { AdminOrdersPage } from './AdminOrdersPage';
import { AdminSettingsPage } from './AdminSettingsPage';
import { adminFetch } from '../../utils/adminAuthFetch';

export type AdminTabId = 'dashboard' | 'products' | 'orders' | 'settings';

interface AdminPanelProps {
  initialTab?: AdminTabId;
  products: BazaarProduct[];
  onProductsChange: (updater: (prev: BazaarProduct[]) => BazaarProduct[]) => void;
  orders: OrderItem[];
  onOrdersChange: React.Dispatch<React.SetStateAction<OrderItem[]>>;
  onBackToStorefront: () => void;
  onShowToast?: (message: string) => void;
}

const NAV_ITEMS: Array<{
  id: AdminTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'settings', label: 'Settings', icon: Settings }
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  initialTab = 'dashboard',
  products,
  onProductsChange,
  orders,
  onOrdersChange,
  onBackToStorefront,
  onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<AdminTabId>(initialTab);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dashboardMetrics, setDashboardMetrics] = useState<AdminDashboardMetrics | null>(null);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);

  const loadDashboard = useCallback(async () => {
    setIsLoadingDashboard(true);
    try {
      const res = await adminFetch('/api/admin/dashboard').then((r) => r.json());
      if (res?.success) {
        setDashboardMetrics(res);
      }
    } catch {
      // Fallback to local computed metrics
    } finally {
      setIsLoadingDashboard(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSelectTab = (tab: AdminTabId) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    if (tab === 'dashboard') {
      loadDashboard();
    }
  };

  const activeProductsCount = products.filter((p) => p.status !== 'disabled').length;
  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center justify-between">
          <span className="font-semibold text-base tracking-tight text-slate-900 whitespace-nowrap">
            Luz Bazaar Admin
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={onBackToStorefront}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Back to Storefront</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-semibold text-base text-slate-900">Luz Bazaar Admin</span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onBackToStorefront}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Storefront</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 font-medium whitespace-nowrap">Admin</span>
              <span className="text-slate-300">/</span>
              <h1 className="font-semibold text-slate-900 truncate">{activeNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeTab === 'dashboard' && (
              <button
                type="button"
                onClick={loadDashboard}
                disabled={isLoadingDashboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDashboard ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            )}
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Storefront</span>
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <AdminDashboardPage
              metrics={dashboardMetrics}
              orders={orders}
              productsCount={{ total: products.length, active: activeProductsCount }}
              isLoading={isLoadingDashboard}
              onNavigateTab={handleSelectTab}
            />
          )}

          {activeTab === 'products' && (
            <AdminProductManagement
              products={products}
              onProductsChange={onProductsChange}
              onBackToStorefront={onBackToStorefront}
              onShowToast={onShowToast}
              onOpenSettings={() => handleSelectTab('settings')}
              embedded={true}
            />
          )}

          {activeTab === 'orders' && (
            <AdminOrdersPage
              orders={orders}
              onOrdersChange={onOrdersChange}
              onShowToast={onShowToast}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsPage onShowToast={onShowToast} />
          )}
        </main>
      </div>
    </div>
  );
};
