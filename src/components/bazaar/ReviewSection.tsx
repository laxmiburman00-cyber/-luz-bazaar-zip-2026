import React, { useState, useEffect } from 'react';
import {
  fetchProductReviewsFromSupabase,
  submitReviewToSupabase,
  SupabaseReview
} from '../../utils/supabaseClient';

export default function ReviewSection({ productId }: { productId: string }) {
  const [reviews, setReviews] = useState<SupabaseReview[]>([]);
  const [name, setName] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function fetchReviews() {
      if (!productId) return;
      const data = await fetchProductReviewsFromSupabase(productId);
      if (data) setReviews(data);
    }
    fetchReviews();
  }, [productId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!name.trim() || !text.trim()) {
      setStatusMsg({ type: 'error', text: 'Please fill all fields.' });
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await submitReviewToSupabase({
        product_id: productId,
        user_name: name.trim(),
        rating,
        review_text: text.trim()
      });

      if (res && res.review) {
        setReviews([res.review, ...reviews]);
        setName('');
        setText('');
        setStatusMsg({ type: 'success', text: 'Review submitted successfully!' });
      }
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: `Error submitting review: ${err?.message || 'Unable to submit'}` });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px', margin: 'auto', fontFamily: 'sans-serif' }}>
      <h3 style={{ fontSize: '1.2rem', fontWeight: 'bold', marginBottom: '15px' }}>Customer Reviews &amp; Ratings (Real)</h3>

      <div style={{ marginBottom: '30px' }}>
        {reviews.length === 0 ? (
          <p style={{ color: '#666' }}>No reviews yet. Be the first!</p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} style={{ borderBottom: '1px solid #eee', padding: '10px 0' }}>
              <strong>{r.user_name}</strong> — {'⭐'.repeat(r.rating)}
              <p style={{ margin: '5px 0', color: '#555' }}>{r.review_text}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px', background: '#f9f9f9', padding: '15px', borderRadius: '8px' }}>
        <h4 style={{ fontWeight: 'bold' }}>Write a Real Review</h4>
        {statusMsg && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              fontSize: '0.85rem',
              background: statusMsg.type === 'success' ? '#ecfdf5' : '#fef2f2',
              color: statusMsg.type === 'success' ? '#065f46' : '#991b1b',
              border: `1px solid ${statusMsg.type === 'success' ? '#a7f3d0' : '#fecaca'}`
            }}
          >
            {statusMsg.text}
          </div>
        )}
        <input type="text" placeholder="Your Name" value={name} onChange={e => setName(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', color: '#000' }} />
        <select value={rating} onChange={e => setRating(Number(e.target.value))} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', color: '#000' }}>
          <option value="5">5 Stars ⭐⭐⭐⭐⭐</option>
          <option value="4">4 Stars ⭐⭐⭐⭐</option>
          <option value="3">3 Stars ⭐⭐⭐</option>
          <option value="2">2 Stars ⭐⭐</option>
          <option value="1">1 Star ⭐</option>
        </select>
        <textarea placeholder="Write your review here..." value={text} onChange={e => setText(e.target.value)} style={{ padding: '8px', borderRadius: '4px', border: '1px solid #ccc', minHeight: '60px', color: '#000' }} />
        <button type="submit" disabled={isSubmitting} style={{ padding: '10px', background: '#000', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>
          {isSubmitting ? 'Submitting...' : 'Submit Review'}
        </button>
      </form>
    </div>
  );
}
