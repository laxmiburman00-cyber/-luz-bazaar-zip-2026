import React, { useState, useEffect } from 'react';
import {
  FileText,
  Check,
  Edit3,
  Trash2,
  Truck,
  MessageSquare,
} from 'lucide-react';

interface BazaarDeliveryNotesCardProps {
  orderId: string;
  initialNotes?: string;
  isDelivered?: boolean;
  isCancelled?: boolean;
  courierPartner?: string;
  onSaveNotes?: (orderId: string, notes: string) => void;
  compact?: boolean;
}

const PRESET_INSTRUCTIONS = [
  'Leave at gate',
  'Call upon arrival',
  'Leave with guard / neighbor',
  'Do not ring bell',
  'Deliver after 5 PM',
];

export const BazaarDeliveryNotesCard: React.FC<BazaarDeliveryNotesCardProps> = ({
  orderId,
  initialNotes = '',
  isDelivered = false,
  isCancelled = false,
  courierPartner = 'Delhivery Express',
  onSaveNotes,
  compact = false,
}) => {
  const [savedNotes, setSavedNotes] = useState<string>(initialNotes || '');
  const [draftNotes, setDraftNotes] = useState<string>(initialNotes || '');
  const [isEditing, setIsEditing] = useState<boolean>(!initialNotes && !isDelivered && !isCancelled);
  const [justSaved, setJustSaved] = useState<boolean>(false);

  useEffect(() => {
    setSavedNotes(initialNotes || '');
    setDraftNotes(initialNotes || '');
    if (!initialNotes && !isDelivered && !isCancelled) {
      setIsEditing(false);
    }
  }, [initialNotes, isDelivered, isCancelled]);

  const handleSave = () => {
    const trimmed = draftNotes.trim();
    setSavedNotes(trimmed);
    setIsEditing(false);
    setJustSaved(true);
    if (onSaveNotes) {
      onSaveNotes(orderId, trimmed);
    }
    setTimeout(() => {
      setJustSaved(false);
    }, 4000);
  };

  const handleClear = () => {
    setDraftNotes('');
    setSavedNotes('');
    setIsEditing(false);
    if (onSaveNotes) {
      onSaveNotes(orderId, '');
    }
  };

  if (isCancelled) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-500 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="font-medium text-[11px]">Delivery Instructions: Disabled (Order Cancelled)</span>
        </div>
        {savedNotes && (
          <span className="text-[11px] text-slate-500 italic truncate max-w-[180px]">
            "{savedNotes}"
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`bg-white border rounded-2xl transition-colors ${
        justSaved ? 'border-emerald-300' : 'border-slate-200'
      } ${compact ? 'p-3' : 'p-3.5 sm:p-4'}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-slate-500 shrink-0" />
          <h4 className="text-xs font-bold text-slate-900">Delivery Instructions</h4>
        </div>

        <div className="text-[11px] text-slate-500 font-medium flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-slate-400" />
          <span>{courierPartner}</span>
        </div>
      </div>

      {/* Save Confirmation */}
      {justSaved && (
        <div className="mb-2.5 px-3 py-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg text-[11px] font-medium flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Delivery instructions saved for {courierPartner}.</span>
          </div>
        </div>
      )}

      {/* Saved Note Display */}
      {savedNotes && !isEditing && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <MessageSquare className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 break-words">"{savedNotes}"</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isDelivered
                  ? 'Attached to completed delivery.'
                  : `Shared with ${courierPartner} delivery team.`}
              </p>
            </div>
          </div>

          {!isDelivered && (
            <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDraftNotes(savedNotes);
                  setIsEditing(true);
                }}
                className="px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                title="Edit instruction"
              >
                <Edit3 className="w-3 h-3" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                title="Remove instruction"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Empty Prompt */}
      {!savedNotes && !isEditing && !isDelivered && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
          <div className="text-[11px] text-slate-600">
            Add special delivery notes (e.g., leave at gate or call upon arrival).
          </div>
          <button
            type="button"
            onClick={() => {
              setDraftNotes('');
              setIsEditing(true);
            }}
            className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 font-semibold text-xs rounded-lg border border-slate-300 transition-colors cursor-pointer flex items-center gap-1.5 self-start sm:self-center shrink-0 whitespace-nowrap"
          >
            <Edit3 className="w-3 h-3" />
            <span>Add Instructions</span>
          </button>
        </div>
      )}

      {/* Editing Form */}
      {isEditing && !isDelivered && (
        <div className="space-y-2.5 pt-1">
          <div>
            <div className="text-[10px] text-slate-500 font-semibold mb-1.5">
              Quick Presets
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {PRESET_INSTRUCTIONS.map((label) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => setDraftNotes(label)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                    draftNotes === label
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <textarea
              rows={2}
              maxLength={150}
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="e.g., Leave package at gate, call upon arrival, or leave with security..."
              className="w-full text-xs text-slate-900 bg-slate-50 border border-slate-300 rounded-xl p-2.5 pr-14 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500 resize-none placeholder:text-slate-400"
            />
            <span className="absolute right-2.5 bottom-2 text-[10px] font-mono tabular-nums text-slate-400">
              {draftNotes.length}/150
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[10px] text-slate-500">
              Printed on the courier delivery manifest
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setDraftNotes(savedNotes);
                  setIsEditing(false);
                }}
                className="px-2.5 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
              >
                {savedNotes ? 'Cancel' : 'Close'}
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={!draftNotes.trim()}
                className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delivered mode with no notes */}
      {isDelivered && !savedNotes && (
        <div className="text-[11px] text-slate-500 bg-slate-50 rounded-xl p-2.5 border border-slate-200">
          No special delivery instructions were attached to this order.
        </div>
      )}
    </div>
  );
};
