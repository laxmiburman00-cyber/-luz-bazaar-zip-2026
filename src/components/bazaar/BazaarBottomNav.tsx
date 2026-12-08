import React from 'react';
import { 
  Home, 
  Grid, 
  ShieldCheck, 
  PlaySquare, 
  Package,
  Layers
} from 'lucide-react';

export type BazaarTab = 'home' | 'categories' | 'mall' | 'video_finds' | 'orders';

interface BazaarBottomNavProps {
  activeTab: BazaarTab;
  onSelectTab: (tab: BazaarTab) => void;
  orderCount?: number;
}

export const BazaarBottomNav: React.FC<BazaarBottomNavProps> = ({
  activeTab,
  onSelectTab,
  orderCount = 0
}) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-[0_-4px_20px_rgba(0,0,0,0.05)] px-2 py-1.5 pb-2.5 sm:pb-1.5 flex items-center justify-around select-none">
      
      {/* 1. Home */}
      <button
        onClick={() => onSelectTab('home')}
        className={`flex-1 py-1 flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
          activeTab === 'home'
            ? 'text-pink-700 font-extrabold'
            : 'text-slate-600 hover:text-slate-900 font-medium'
        }`}
      >
        <div className={`p-1 rounded-full ${activeTab === 'home' ? 'bg-pink-50' : ''}`}>
          <Home className={`w-5 h-5 ${activeTab === 'home' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        </div>
        <span className="text-[10px] tracking-tight">Home</span>
      </button>

      {/* 2. Categories */}
      <button
        onClick={() => onSelectTab('categories')}
        className={`flex-1 py-1 flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
          activeTab === 'categories'
            ? 'text-pink-700 font-extrabold'
            : 'text-slate-600 hover:text-slate-900 font-medium'
        }`}
      >
        <div className={`p-1 rounded-full ${activeTab === 'categories' ? 'bg-pink-50' : ''}`}>
          <Grid className={`w-5 h-5 ${activeTab === 'categories' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        </div>
        <span className="text-[10px] tracking-tight">Categories</span>
      </button>

      {/* 3. Mall */}
      <button
        onClick={() => onSelectTab('mall')}
        className={`flex-1 py-1 flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
          activeTab === 'mall'
            ? 'text-pink-700 font-extrabold'
            : 'text-slate-600 hover:text-slate-900 font-medium'
        }`}
      >
        <div className={`p-1 rounded-full ${activeTab === 'mall' ? 'bg-pink-50' : ''}`}>
          <ShieldCheck className={`w-5 h-5 ${activeTab === 'mall' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        </div>
        <span className="text-[10px] tracking-tight">Mall</span>
      </button>

      {/* 4. Video Finds */}
      <button
        onClick={() => onSelectTab('video_finds')}
        className={`flex-1 py-1 flex flex-col items-center gap-0.5 transition-all cursor-pointer ${
          activeTab === 'video_finds'
            ? 'text-pink-700 font-extrabold'
            : 'text-slate-600 hover:text-slate-900 font-medium'
        }`}
      >
        <div className={`p-1 rounded-full ${activeTab === 'video_finds' ? 'bg-pink-50' : ''}`}>
          <PlaySquare className={`w-5 h-5 ${activeTab === 'video_finds' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        </div>
        <span className="text-[10px] tracking-tight">Video Finds</span>
      </button>

      {/* 5. My Orders */}
      <button
        onClick={() => onSelectTab('orders')}
        className={`flex-1 py-1 flex flex-col items-center gap-0.5 transition-all relative cursor-pointer ${
          activeTab === 'orders'
            ? 'text-pink-700 font-extrabold'
            : 'text-slate-600 hover:text-slate-900 font-medium'
        }`}
      >
        <div className={`p-1 rounded-full ${activeTab === 'orders' ? 'bg-pink-50' : ''}`}>
          <Package className={`w-5 h-5 ${activeTab === 'orders' ? 'stroke-[2.5]' : 'stroke-2'}`} />
        </div>
        <span className="text-[10px] tracking-tight">My Orders</span>
        {orderCount > 0 && (
          <span className="absolute top-0.5 right-4 w-2 h-2 bg-emerald-500 rounded-full ring-2 ring-white"></span>
        )}
      </button>

    </nav>
  );
};
