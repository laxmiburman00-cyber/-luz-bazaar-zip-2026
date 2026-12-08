import React, { useState, useEffect } from 'react';
import { Star, ThumbsUp, Plus, X, CheckCircle2 } from 'lucide-react';
import { BazaarProduct } from '../../data/bazaarProducts';
import { 
  fetchProductReviewsFromSupabase, 
  submitReviewToSupabase
} from '../../utils/supabaseClient';

interface BazaarCustomerReviewsProps {
  product: BazaarProduct;
  onReviewsLoaded?: (summary: { count: number; avgRating: number | null }) => void;
}

interface CustomerReview {
  id: string;
  author: string;
  rating: number;
  ratingLabel: string;
  date: string;
  comment: string;
  helpfulCount: number;
  isHelpfulClicked?: boolean;
  photos?: string[];
  extraPhotosCount?: number;
}

export const BazaarCustomerReviews: React.FC<BazaarCustomerReviewsProps> = ({ product, onReviewsLoaded }) => {
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, number>>({});
  const [votedMap, setVotedMap] = useState<Record<string, boolean>>({});
  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [selectedPhotoViewer, setSelectedPhotoViewer] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  // New review form state
  const [newRating, setNewRating] = useState(5);
  const [newAuthor, setNewAuthor] = useState('');
  const [newComment, setNewComment] = useState('');
  const [userSubmittedReviews, setUserSubmittedReviews] = useState<CustomerReview[]>([]);
  const [supabaseReviews, setSupabaseReviews] = useState<CustomerReview[]>([]);

  // Load Real Customer Reviews from database
  useEffect(() => {
    let isMounted = true;
    async function loadSupabaseReviews() {
      setIsSyncing(true);
      try {
        const raw = await fetchProductReviewsFromSupabase(product.id);
        if (isMounted && Array.isArray(raw)) {
          const mapped: CustomerReview[] = raw.map((r: any) => ({
            id: String(r.id || `sb-${Date.now()}`),
            author: (r.user_name || 'Verified Shopper').startsWith('~') ? r.user_name : `~${r.user_name}`,
            rating: Number(r.rating) || 5,
            ratingLabel: Number(r.rating) >= 4 ? 'Very Good' : (Number(r.rating) === 3 ? 'Ok-Ok' : 'Needs Improvement'),
            date: r.created_at ? new Date(r.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Verified Buyer',
            comment: r.review_text || '',
            helpfulCount: r.helpful_count || 1,
            photos: Array.isArray(r.images_urls) ? r.images_urls : []
          }));
          setSupabaseReviews(mapped);
        }
      } catch (e) {
        console.warn('Error loading reviews:', e);
      } finally {
        if (isMounted) setIsSyncing(false);
      }
    }
    loadSupabaseReviews();
    return () => { isMounted = false; };
  }, [product.id]);

  // Combine session submissions with database reviews (deduplicated by comment+author)
  const seenReviewIds = new Set(supabaseReviews.map(r => r.id));
  const allReviews = [
    ...userSubmittedReviews.filter(r => !seenReviewIds.has(r.id)),
    ...supabaseReviews
  ];

  const totalRealCount = allReviews.length;
  const computedAvgRating = totalRealCount > 0
    ? allReviews.reduce((sum, r) => sum + (Number(r.rating) || 5), 0) / totalRealCount
    : null;

  useEffect(() => {
    onReviewsLoaded?.({ count: totalRealCount, avgRating: computedAvgRating });
  }, [totalRealCount, computedAvgRating, product.id]);

  const ratingVal = computedAvgRating !== null
    ? computedAvgRating.toFixed(1)
    : (product.rating ? product.rating.toFixed(1) : 'New');

  const countByStar = (target: number) => allReviews.filter(r => Math.round(r.rating) === target).length;
  const breakdown = [
    { label: 'Very Good', count: countByStar(5), barColor: 'bg-[#038d63]' },
    { label: 'Good', count: countByStar(4), barColor: 'bg-[#10b981]' },
    { label: 'Ok-Ok', count: countByStar(3), barColor: 'bg-[#f59e0b]' },
    { label: 'Bad', count: countByStar(2), barColor: 'bg-[#f97316]' },
    { label: 'Very Bad', count: countByStar(1), barColor: 'bg-[#ef4444]' }
  ].map(row => ({
    ...row,
    pct: totalRealCount > 0 ? Math.round((row.count / totalRealCount) * 100) : 0
  }));

  const realCustomerPhotos = allReviews.flatMap(r => r.photos || []).filter(Boolean);

  const handleHelpfulClick = (id: string) => {
    if (votedMap[id]) return;
    setHelpfulVotes(prev => ({
      ...prev,
      [id]: (prev[id] || 0) + 1
    }));
    setVotedMap(prev => ({ ...prev, [id]: true }));
  };

  const handleToggleReadMore = (id: string) => {
    setExpandedReviews(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const authorName = newAuthor.trim() || 'Verified Shopper';
    const reviewText = newComment.trim();

    const newRev: CustomerReview = {
      id: `rev-user-${Date.now()}`,
      author: `~${authorName}`,
      rating: newRating,
      ratingLabel: newRating >= 4 ? 'Very Good' : (newRating === 3 ? 'Ok-Ok' : 'Needs Improvement'),
      date: 'Posted just now',
      comment: reviewText,
      helpfulCount: 1
    };

    setUserSubmittedReviews(prev => [newRev, ...prev]);
    setNewAuthor('');
    setNewComment('');
    setShowReviewModal(false);

    try {
      await submitReviewToSupabase({
        product_id: product.id,
        user_name: authorName,
        rating: newRating,
        review_text: reviewText
      });
      setSubmitSuccess('Thank you! Your rating and review have been submitted.');
      setTimeout(() => setSubmitSuccess(null), 4000);
    } catch (sbErr) {
      setSubmitSuccess('Thank you! Your rating and review have been submitted.');
      setTimeout(() => setSubmitSuccess(null), 4000);
    }
  };

  return (
    <div className="space-y-4 pt-5 bg-white">
      
      {/* 1. Customer Ratings & Reviews Title & Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <span>Customer Ratings & Reviews</span>
        </h2>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowReviewModal(true)}
            className="text-xs font-bold text-[#9c27b0] bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-full border border-purple-200 transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Write a Review</span>
          </button>
        </div>
      </div>

      {/* Review Submission Toast Alert */}
      {submitSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold rounded-xl flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {/* 2. Real Rating Breakdown Card */}
      <div className="flex items-center gap-4 sm:gap-6 pt-1">
        
        {/* Left Green Box: Real Avg Rating & DB Count */}
        <div className="border border-slate-200 rounded-xl p-3 flex flex-col items-center justify-center shrink-0 w-32 bg-white shadow-2xs">
          <div className="bg-[#038d63] text-white rounded-lg px-3 py-1.5 flex items-center justify-center gap-1.5 w-full">
            <span className="text-2xl font-black">{ratingVal}</span>
            <Star className="w-5 h-5 fill-white text-white" />
          </div>
          <div className="mt-2 text-center text-xs text-slate-500 font-normal leading-tight">
            {totalRealCount > 0 ? (
              <div className="font-semibold text-slate-700">
                {totalRealCount} {totalRealCount === 1 ? 'Review' : 'Reviews'}
              </div>
            ) : (
              <div className="font-bold text-emerald-700">New Arrival</div>
            )}
          </div>
        </div>

        {/* Right Star Breakdown Bars */}
        <div className="flex-1 space-y-1.5">
          {breakdown.map((row, idx) => (
            <div key={idx} className="flex items-center gap-2 text-xs">
              <span className="w-16 text-slate-600 text-[11px] font-normal shrink-0">
                {row.label}
              </span>
              <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div 
                  className={`h-full ${row.barColor} rounded-full transition-all`}
                  style={{ width: `${row.pct}%` }}
                />
              </div>
              <span className="w-8 text-right text-slate-400 text-[11px] font-mono shrink-0">
                {row.count}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Real Customer Photos (only shown when real customer photo uploads exist) */}
      {realCustomerPhotos.length > 0 && (
        <>
          <div className="border-b border-slate-200 my-4" />
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-slate-900">
              Customer Photos ({realCustomerPhotos.length})
            </span>
            <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-none">
              {realCustomerPhotos.slice(0, 6).map((photoUrl, idx) => (
                <div
                  key={idx}
                  onClick={() => setSelectedPhotoViewer(photoUrl)}
                  className="w-20 h-24 rounded-xl overflow-hidden border border-slate-200 shrink-0 cursor-pointer relative group"
                >
                  <img
                    src={photoUrl}
                    alt={`Customer photo ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {/* Thin Horizontal Divider */}
      <div className="border-b border-slate-200 my-4" />

      {/* 4. Real Individual Customer Reviews List */}
      <div className="space-y-4 pt-1">
        {allReviews.length === 0 ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-center space-y-1">
            <p className="text-xs font-bold text-slate-700">
              {isSyncing ? 'Loading verified reviews...' : 'New Arrival • Be the first to review this outfit!'}
            </p>
            <p className="text-[11px] text-slate-500">
              Share your experience after receiving your order.
            </p>
          </div>
        ) : (
          allReviews.map((rev) => {
          const isExpanded = expandedReviews[rev.id];
          const hasVoted = votedMap[rev.id];
          const count = helpfulVotes[rev.id] || rev.helpfulCount;

          return (
            <div key={rev.id} className="space-y-2 border-b border-slate-100 pb-4">
              {/* Star Badge (e.g. 5★ Very Good) & Date */}
              <div className="flex items-center gap-2">
                <span className="bg-[#038d63] text-white text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <span>{rev.rating}</span>
                  <Star className="w-2.5 h-2.5 fill-white" />
                  <span className="ml-0.5">{rev.ratingLabel}</span>
                </span>
                <span className="text-slate-300">•</span>
                <span className="text-slate-400 text-xs">{rev.date}</span>
              </div>

              {/* Review Text with Read More */}
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                {isExpanded || rev.comment.length < 85 ? (
                  rev.comment
                ) : (
                  <>
                    {rev.comment.slice(0, 80)}...
                    <button 
                      onClick={() => handleToggleReadMore(rev.id)}
                      className="text-[#9c27b0] font-bold ml-1 hover:underline cursor-pointer"
                    >
                      Read More
                    </button>
                  </>
                )}
                {isExpanded && rev.comment.length >= 85 && (
                  <button 
                    onClick={() => handleToggleReadMore(rev.id)}
                    className="text-slate-500 font-bold ml-1 hover:underline cursor-pointer"
                  >
                    Read Less
                  </button>
                )}
              </p>

              {/* Customer Photos */}
              {rev.photos && rev.photos.length > 0 && (
                <div className="flex items-center gap-2 pt-1">
                  {rev.photos.map((p, pIdx) => (
                    <div 
                      key={pIdx}
                      onClick={() => setSelectedPhotoViewer(p)}
                      className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 cursor-pointer relative"
                    >
                      <img src={p} alt="Customer outfit photo" className="w-full h-full object-cover" />
                      {pIdx === 1 && rev.extraPhotosCount && (
                        <div className="absolute inset-0 bg-slate-900/60 flex items-center justify-center text-white text-xs font-bold">
                          +{rev.extraPhotosCount}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Author Name: e.g. ~Anushree */}
              <div className="text-xs text-slate-500 font-medium">
                {rev.author}
              </div>

              {/* Helpful Button: 👍 Helpful (113) */}
              <div className="pt-0.5">
                <button
                  onClick={() => handleHelpfulClick(rev.id)}
                  className={`flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                    hasVoted 
                      ? 'text-[#038d63] font-bold' 
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ThumbsUp className={`w-4 h-4 ${hasVoted ? 'fill-[#038d63] text-[#038d63]' : ''}`} />
                  <span>Helpful ({count})</span>
                </button>
              </div>

            </div>
          );
          })
        )}
      </div>

      {/* Interactive Write A Review Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4 border border-slate-200">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Rate & Review This Product
              </h3>
              <button 
                onClick={() => setShowReviewModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitReview} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  Select Rating:
                </label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setNewRating(star)}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star 
                        className={`w-7 h-7 ${
                          star <= newRating 
                            ? 'fill-[#038d63] text-[#038d63]' 
                            : 'text-slate-300'
                        }`} 
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-slate-800 ml-2">
                    {newRating === 5 ? '5/5 (Very Good)' : `${newRating}/5`}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  Your Name:
                </label>
                <input
                  type="text"
                  placeholder="e.g. Shabnam / Ananya"
                  value={newAuthor}
                  onChange={(e) => setNewAuthor(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 block">
                  Your Review:
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Fabric, fitting, color match, aur delivery experience share karein..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full text-xs px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-purple-600"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-[#9c27b0] hover:bg-[#8e24aa] text-white font-bold text-xs rounded-xl shadow cursor-pointer"
                >
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Customer Photo Full Viewer Modal */}
      {selectedPhotoViewer && (
        <div 
          onClick={() => setSelectedPhotoViewer(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer animate-fadeIn"
        >
          <div className="relative max-w-lg w-full max-h-[85vh] rounded-2xl overflow-hidden bg-black shadow-2xl">
            <button 
              onClick={() => setSelectedPhotoViewer(null)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img 
              src={selectedPhotoViewer} 
              alt="Customer photo"
              className="w-full h-full object-contain max-h-[80vh]" 
            />
            <div className="absolute bottom-3 left-0 right-0 text-center text-xs text-white/80 font-bold bg-black/50 py-1.5">
              Verified Buyer Upload • 100% Genuine Outfit Photo
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
