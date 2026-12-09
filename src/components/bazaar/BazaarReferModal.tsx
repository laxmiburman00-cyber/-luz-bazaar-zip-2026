import React, { useState } from 'react';
import { X, Gift, Copy, Check, Share2, Users, Coins } from 'lucide-react';
import { SupportedCurrency, formatPrice } from '../../utils/currency';

interface BazaarReferModalProps {
  isOpen: boolean;
  onClose: () => void;
  referralCode?: string;
  selectedCurrency?: SupportedCurrency;
}

export const BazaarReferModal: React.FC<BazaarReferModalProps> = ({
  isOpen,
  onClose,
  referralCode = 'LUZ942',
  selectedCurrency = 'INR'
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const rewardText = formatPrice(100, selectedCurrency);

  const handleCopy = () => {
    navigator.clipboard.writeText(`Shop on Luz Bazaar & get ${rewardText} OFF on your first order! Use referral code: ${referralCode} - https://luzbazaar.com/invite/${referralCode}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl border border-slate-200 animate-scaleUp">
        
        {/* Header */}
        <div className="bg-gradient-to-br from-pink-600 to-rose-700 p-6 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-white/80 hover:text-white p-1 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center mx-auto text-amber-300 shadow-inner mb-2">
            <Gift className="w-7 h-7" />
          </div>

          <h3 className="text-lg font-black tracking-tight">Refer & Earn {rewardText}</h3>
          <p className="text-xs text-pink-100 mt-1">
            Invite friends to Luz Bazaar and get {rewardText} direct cash discount on every friend's first order!
          </p>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Your Exclusive Referral Code</span>
            <div className="text-xl font-black font-mono text-pink-700 tracking-wider">
              {referralCode}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleCopy}
              className="py-2.5 px-3 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-bold text-slate-800 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4 text-slate-500" />}
              <span>{copied ? 'Copied!' : 'Copy Code'}</span>
            </button>

            <button
              onClick={handleCopy}
              className="py-2.5 px-3 rounded-xl bg-pink-700 hover:bg-pink-800 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-colors"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Link</span>
            </button>
          </div>

          <div className="text-xs space-y-2 text-slate-600 pt-1">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-pink-600 shrink-0" />
              <span>Friend signs up & gets {rewardText} discount coupon</span>
            </div>
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-600 shrink-0" />
              <span>You receive {rewardText} referral reward in your wallet</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
