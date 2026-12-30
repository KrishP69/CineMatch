import React, { useState, useEffect } from 'react';
import {
  X, Star, Plus, Check, Heart, Eye, Tv, ExternalLink, Calendar,
  Clock, Sparkles, Share2,
  ThumbsUp, ThumbsDown, Flag, MessageSquare, ShieldAlert,
  Send, ChevronDown
} from 'lucide-react';
import { api } from '../services/api';

const COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
];

const POSTER_FALLBACK_SVG =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='300' height='450' viewBox='0 0 300 450'>
      <rect width='300' height='450' fill='#e2e8f0'/>
      <text x='150' y='218' fill='#475569' font-family='sans-serif' font-size='18' font-weight='700' text-anchor='middle'>Poster</text>
      <text x='150' y='244' fill='#64748b' font-family='sans-serif' font-size='13' text-anchor='middle'>Unavailable</text>
    </svg>`
  );

export default function MovieDetailModal({
  movieId,
  onClose,
  country = 'IN',
  setCountry,
  watchlist = [],
  onToggleWatchlist,
  watched = [],
  onToggleWatched,
  liked = [],
  onToggleLiked,
  onSelectMovie,
  onWatchProviders,
  user = null,
  onOpenAuth = () => {},
}) {
  const [movie, setMovie] = useState(null);
  const [providers, setProviders] = useState(null);
  const [similarMovies, setSimilarMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Community Ratings & Reviews State
  const [ratingsSummary, setRatingsSummary] = useState(null);
  const [reviewsData, setReviewsData] = useState({ reviews: [], external_reviews: [], total: 0 });
  const [, setReviewsLoading] = useState(false);
  const [reviewSort, setReviewSort] = useState('most_helpful');
  const [hoverRating, setHoverRating] = useState(0);

  // Review Form State
  const [isWritingReview, setIsWritingReview] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formRating, setFormRating] = useState(8);
  const [formSpoilers, setFormSpoilers] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [, setReviewSuccess] = useState('');

  // Unblurred spoilers set
  const [revealedSpoilers, setRevealedSpoilers] = useState(new Set());

  // Load Movie Details & Ratings
  const fetchMovieData = async () => {
    if (!movieId) return;
    setLoading(true);

    try {
      const res = await api.getMovieDetail(movieId, country);
      if (res.success) {
        setMovie(res.movie);
        setProviders(res.watch_providers);
        setSimilarMovies(res.similar_movies || []);
      }
    } catch (err) {
      console.error('Failed to load movie details:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRatingsAndReviews = async () => {
    if (!movieId) return;
    setReviewsLoading(true);
    try {
      const [ratingsRes, reviewsRes] = await Promise.all([
        api.getMovieRatings(movieId).catch(() => ({ success: false })),
        api.getMovieReviews(movieId, reviewSort).catch(() => ({ success: false })),
      ]);

      if (ratingsRes.success) setRatingsSummary(ratingsRes.data);
      if (reviewsRes.success) setReviewsData(reviewsRes.data);
    } catch (err) {
      console.error('Failed to load ratings/reviews:', err);
    } finally {
      setReviewsLoading(false);
    }
  };

  useEffect(() => {
    fetchMovieData();
  }, [movieId, country]);

  useEffect(() => {
    fetchRatingsAndReviews();
  }, [movieId, reviewSort]);

  if (!movieId) return null;

  const inWatchlist = movie ? watchlist.some((m) => m.id === movie.id) : false;
  const isWatched = movie ? watched.includes(movie.id) : false;
  const isLiked = movie ? liked.includes(movie.id) : false;

  const handleShare = () => {
    if (navigator.clipboard && movie) {
      navigator.clipboard.writeText(window.location.origin + `?movie=${movie.id}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleRate = async (ratingVal) => {
    if (!user || !user.isLoggedIn) {
      onOpenAuth();
      return;
    }
    try {
      const res = await api.rateMovie(movie.id, ratingVal);
      if (res.success) {
        setRatingsSummary(res.data);
      }
    } catch (err) {
      console.error('Error submitting rating:', err);
    }
  };

  const handleDeleteRating = async () => {
    if (!user || !user.isLoggedIn) return;
    try {
      const res = await api.deleteRating(movie.id);
      if (res.success) {
        setRatingsSummary(res.data);
      }
    } catch (err) {
      console.error('Error deleting rating:', err);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!user || !user.isLoggedIn) {
      onOpenAuth();
      return;
    }

    setReviewError('');
    setReviewSuccess('');
    setSubmittingReview(true);

    try {
      const res = await api.submitReview(movie.id, {
        title: formTitle,
        content: formContent,
        rating: formRating,
        contains_spoilers: formSpoilers,
      });

      if (res.success) {
        setReviewSuccess('Review published successfully with VADER sentiment classification!');
        setFormTitle('');
        setFormContent('');
        setIsWritingReview(false);
        await fetchRatingsAndReviews();
      } else {
        setReviewError(res.error || 'Failed to submit review');
      }
    } catch (err) {
      setReviewError(err.message || 'Error publishing review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleVoteReview = async (reviewId, voteType) => {
    if (!user || !user.isLoggedIn) {
      onOpenAuth();
      return;
    }

    try {
      const res = await api.voteReview(reviewId, voteType);
      if (res.success) {
        setReviewsData((prev) => ({
          ...prev,
          reviews: prev.reviews.map((r) =>
            r.id === reviewId
              ? {
                  ...r,
                  helpful_count: res.helpful_count,
                  unhelpful_count: res.unhelpful_count,
                  user_vote: res.user_vote,
                }
              : r
          ),
        }));
      }
    } catch (err) {
      console.error('Failed to vote review:', err);
    }
  };

  const handleReportReview = async (reviewId) => {
    if (!user || !user.isLoggedIn) {
      onOpenAuth();
      return;
    }
    const reason = prompt('Please describe why this review violates community guidelines:');
    if (!reason || !reason.trim()) return;

    try {
      await api.reportReview(reviewId, reason.trim());
      alert('Thank you. The review has been flagged for moderation.');
    } catch (err) {
      console.error('Report error:', err);
    }
  };

  const toggleRevealSpoiler = (reviewId) => {
    setRevealedSpoilers((prev) => {
      const next = new Set(prev);
      if (next.has(reviewId)) next.delete(reviewId);
      else next.add(reviewId);
      return next;
    });
  };

  const selectedCountry = COUNTRIES.find((c) => c.code === country) || COUNTRIES[0];
  const userPersonalRating = ratingsSummary?.user_rating || null;
  const communityAvg = ratingsSummary?.community?.average_rating;
  const communityCount = ratingsSummary?.community?.total_ratings || 0;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/45 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 md:p-8 animate-in fade-in duration-200">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-4xl bg-[#f8fafc] border border-white/80 rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col my-auto text-[#0b1220]">
        <button
          onClick={onClose}
          aria-label="Close movie details modal"
          className="absolute top-4 right-4 z-30 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-white flex items-center justify-center transition-colors cursor-pointer border border-white/15"
        >
          <X className="w-4 h-4" />
        </button>

        {loading || !movie ? (
          <div className="p-8 space-y-6 bg-[#f8fafc]">
            <div className="w-full h-64 skeleton rounded-2xl" />
            <div className="w-2/3 h-8 skeleton rounded" />
            <div className="w-full h-24 skeleton rounded" />
          </div>
        ) : (
          <div className="overflow-y-auto flex-1 custom-scrollbar">
            {/* Backdrop Banner */}
            <div className="relative h-64 sm:h-80 md:h-96 w-full overflow-hidden bg-[#0b1220]">
              <img
                src={movie.backdrop_path}
                alt={movie.title}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  e.currentTarget.src =
                    'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1200&q=80';
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220] via-[#0b1220]/55 to-transparent" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#0b1220]/85 via-transparent to-transparent" />

              <div className="absolute bottom-6 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-tight drop-shadow-md">
                    {movie.title}
                  </h1>
                  {movie.tagline && (
                    <p className="text-xs sm:text-sm text-slate-200 italic mt-1 drop-shadow">
                      "{movie.tagline}"
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => onToggleWatched(movie.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer backdrop-blur-md ${
                      isWatched
                        ? 'bg-[#2563eb] text-white shadow-lg shadow-[#2563eb]/30'
                        : 'bg-black/60 hover:bg-black/80 text-white border border-white/20'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isWatched ? 'Watched' : 'Mark Watched'}</span>
                  </button>

                  <button
                    onClick={() => onToggleLiked(movie.id)}
                    aria-label={isLiked ? 'Remove from liked movies' : 'Like movie'}
                    className={`p-2.5 rounded-xl transition-all cursor-pointer backdrop-blur-md ${
                      isLiked
                        ? 'bg-[#db2777] text-white shadow-lg shadow-[#db2777]/30'
                        : 'bg-black/60 hover:bg-black/80 text-white border border-white/20'
                    }`}
                  >
                    <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    onClick={() => onToggleWatchlist(movie)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      inWatchlist
                        ? 'bg-[#047857] hover:bg-[#065f46] text-white shadow-md'
                        : 'bg-[#2563eb] hover:bg-[#1d4ed8] text-white shadow-lg shadow-[#2563eb]/25'
                    }`}
                  >
                    {inWatchlist ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>{inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}</span>
                  </button>

                  <button
                    onClick={handleShare}
                    aria-label="Copy share link"
                    className="p-2.5 rounded-xl bg-black/60 hover:bg-black/80 text-white border border-white/20 transition-all cursor-pointer"
                    title="Copy Share Link"
                  >
                    {copied ? <Check className="w-4 h-4 text-[#34d399]" /> : <Share2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-8 bg-[#f8fafc]">
              {/* Ratings Breakdown Grid (TMDB vs Community vs User) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
                {/* 1. TMDB Verified Rating */}
                <div className="flex items-center gap-3 border-b sm:border-b-0 sm:border-r border-slate-200 pb-3 sm:pb-0 sm:pr-3">
                  <div className="w-10 h-10 rounded-xl bg-[#032541] flex items-center justify-center font-black text-[#01b4e4] text-xs shrink-0">
                    TMDB
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-[#f59e0b] fill-current" />
                      <span className="text-base font-extrabold text-[#0b1220]">
                        {Number(movie.vote_average || 0) > 0 ? Number(movie.vote_average).toFixed(1) : '—'}
                      </span>
                      <span className="text-xs text-[#64748b]">/ 10</span>
                    </div>
                    <p className="text-[10px] text-[#64748b] uppercase font-bold">
                      {(movie.vote_count || 0).toLocaleString()} Verified TMDB Votes
                    </p>
                  </div>
                </div>

                {/* 2. CineMatch Community Average */}
                <div className="flex items-center gap-3 border-b sm:border-b-0 sm:border-r border-slate-200 pb-3 sm:pb-0 sm:pr-3">
                  <div className="w-10 h-10 rounded-xl bg-[#eff6ff] border border-[#bfdbfe] flex items-center justify-center text-[#1d4ed8] font-black text-xs shrink-0">
                    CM
                  </div>
                  <div>
                    <div className="flex items-center gap-1">
                      <Star className={`w-4 h-4 ${communityCount > 0 ? 'text-[#2563eb] fill-current' : 'text-slate-300'}`} />
                      <span className="text-base font-extrabold text-[#0b1220]">
                        {communityCount > 0 && communityAvg ? communityAvg.toFixed(1) : '—'}
                      </span>
                      {communityCount > 0 && <span className="text-xs text-[#64748b]">/ 10</span>}
                    </div>
                    <p className="text-[10px] text-[#64748b] uppercase font-bold">
                      {communityCount > 0 ? `${communityCount} Community Ratings` : 'No reviews yet'}
                    </p>
                  </div>
                </div>

                {/* 3. Your Personal Rating */}
                <div className="flex flex-col justify-center">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase font-bold text-[#334155]">
                      Your Rating:
                    </span>
                    {userPersonalRating && (
                      <button
                        onClick={handleDeleteRating}
                        className="text-[10px] font-bold text-[#b91c1c] hover:underline cursor-pointer"
                      >
                        Remove ({userPersonalRating}/10)
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        aria-label={`Rate ${starVal} out of 10`}
                        onClick={() => handleRate(starVal)}
                        onMouseEnter={() => setHoverRating(starVal)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-0.5 transition-transform hover:scale-125 cursor-pointer"
                        title={`Rate ${starVal}/10`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            (hoverRating || userPersonalRating || 0) >= starVal
                              ? 'text-[#f59e0b] fill-current'
                              : 'text-slate-300'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Movie Info & Overview */}
              <div className="grid grid-cols-1 md:grid-cols-[1fr_200px] gap-6 items-start">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2">
                    {movie.genres?.map((g) => (
                      <span
                        key={g}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-[#334155] border border-slate-200 shadow-xs"
                      >
                        {g}
                      </span>
                    ))}
                    <span className="text-xs text-[#475569] font-medium flex items-center gap-1 ml-1">
                      <Clock className="w-3.5 h-3.5 text-[#64748b]" /> {movie.runtime ? `${movie.runtime} min` : 'Runtime N/A'}
                    </span>
                    <span className="text-xs text-[#475569] font-medium flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-[#64748b]" /> {movie.release_year || movie.release_date?.slice(0, 4) || 'TBA'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs font-extrabold text-[#0b1220] uppercase tracking-wider mb-1.5">Overview</h3>
                    <p className="text-xs sm:text-sm text-[#334155] leading-relaxed">
                      {movie.overview || 'No synopsis available for this title.'}
                    </p>
                  </div>

                  {(movie.director || (movie.cast && movie.cast.length > 0)) && (
                    <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
                      {movie.director && (
                        <p className="text-[#475569]">
                          <strong className="text-[#0b1220]">Director:</strong> {movie.director}
                        </p>
                      )}
                      {movie.cast && movie.cast.length > 0 && (
                        <p className="text-[#475569]">
                          <strong className="text-[#0b1220]">Cast:</strong> {movie.cast.join(', ')}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Poster Card */}
                <div className="hidden md:block">
                  <img
                    src={movie.poster_path || POSTER_FALLBACK_SVG}
                    alt={movie.title}
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = POSTER_FALLBACK_SVG;
                    }}
                    className="w-full max-w-[200px] aspect-[2/3] rounded-2xl object-cover shadow-lg border border-slate-200 bg-slate-200"
                  />
                </div>
              </div>

              {/* Where to Watch (OTT) */}
              <div className="pt-6 border-t border-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <Tv className="w-5 h-5 text-[#2563eb]" />
                    <h3 className="text-base font-bold text-[#0b1220]">Where to Watch in {selectedCountry.name}</h3>
                    {providers?.is_live ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#065f46] border border-[#6ee7b7]">
                        ● Live TMDB
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-[#334155]">
                        Catalogue
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {onWatchProviders && (
                      <button
                        type="button"
                        onClick={() => onWatchProviders(movie)}
                        className="px-3 py-1.5 rounded-xl bg-white hover:bg-[#eff6ff] text-[11px] font-bold text-[#1d4ed8] border border-[#bfdbfe] shadow-xs cursor-pointer whitespace-nowrap"
                      >
                        All Regions ↗
                      </button>
                    )}
                    <select
                      id="movie-detail-country"
                    name="country"
                    aria-label="Select streaming country"
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="bg-white text-xs font-bold text-[#0b1220] px-2.5 py-1.5 rounded-xl border border-slate-200 shadow-xs cursor-pointer"
                  >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {providers?.message && (
                  <p className="text-[11px] text-[#64748b] mb-3 leading-relaxed">
                    {providers.message}
                  </p>
                )}

                {providers?.subscription?.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {providers.subscription.map((p, idx) => (
                      <a
                        key={idx}
                        href={p.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-xl bg-white hover:bg-[#eff6ff] border border-slate-200 hover:border-[#2563eb] shadow-xs transition-all"
                      >
                        <div className="flex items-center gap-3">
                          {p.logo && (
                            <img
                              src={p.logo}
                              alt={p.name}
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              className="w-8 h-8 rounded-lg object-cover"
                            />
                          )}
                          <div>
                            <p className="text-xs font-bold text-[#0b1220]">{p.name}</p>
                            <span className="text-[10px] font-semibold text-[#047857]">Subscription</span>
                          </div>
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-[#2563eb]" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-[#334155] flex flex-wrap items-center justify-between gap-2 shadow-xs">
                    <span>Available on Rent or Buy via Apple TV, Google Play &amp; Amazon.</span>
                    <a
                      href={providers?.justwatch_url || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1d4ed8] font-bold hover:underline"
                    >
                      Check JustWatch ↗
                    </a>
                  </div>
                )}
              </div>

              {/* COMMUNITY REVIEWS & VADER SENTIMENT CLASSIFICATION */}
              <div className="pt-6 border-t border-slate-200 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#0284c7]" />
                    <h3 className="text-base font-bold text-[#0b1220]">Community Reviews &amp; Critic Reactions</h3>
                    <span className="text-xs text-[#64748b] font-medium">
                      ({reviewsData.reviews?.length || 0} reviews)
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      id="movie-review-sort"
                      name="review_sort"
                      aria-label="Sort movie reviews"
                      value={reviewSort}
                      onChange={(e) => setReviewSort(e.target.value)}
                      className="bg-white border border-slate-200 text-xs font-bold text-[#0b1220] px-3 py-1.5 rounded-xl cursor-pointer shadow-xs"
                    >
                      <option value="most_helpful">Most Helpful</option>
                      <option value="newest">Newest</option>
                      <option value="highest_rated">Highest Rated</option>
                      <option value="lowest_rated">Lowest Rated</option>
                    </select>

                    <button
                      onClick={() => {
                        if (!user || !user.isLoggedIn) onOpenAuth();
                        else setIsWritingReview((prev) => !prev);
                      }}
                      className="btn-cobalt px-3.5 py-1.5 rounded-xl text-white text-xs font-bold shadow-md cursor-pointer flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Write Review</span>
                    </button>
                  </div>
                </div>

                {/* Review Form Drawer */}
                {isWritingReview && (
                  <form
                    onSubmit={handleSubmitReview}
                    className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3.5 animate-in fade-in"
                  >
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-extrabold text-[#0b1220] uppercase tracking-wider">
                        Share Your Cinephile Verdict
                      </h4>
                      <span className="text-[10px] text-[#0369a1] bg-[#e0f2fe] px-2 py-0.5 rounded-full font-mono font-bold">
                        VADER NLP Sentiment Enabled
                      </span>
                    </div>

                    {reviewError && (
                      <p className="text-xs text-[#991b1b] bg-red-50 border border-red-200 p-2 rounded-lg font-medium">{reviewError}</p>
                    )}

                    <div>
                      <input
                        id="movie-review-title"
                        name="review_title"
                        aria-label="Review headline"
                        autoComplete="off"
                        type="text"
                        required
                        placeholder="Headline / Summary (e.g. A visual masterpiece of sci-fi cinema)"
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0b1220] placeholder-[#64748b] focus:outline-none focus:bg-white focus:border-[#2563eb]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-[#334155] font-bold">Your Rating:</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                          <button
                            key={num}
                            type="button"
                            onClick={() => setFormRating(num)}
                            className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              formRating === num
                                ? 'bg-[#2563eb] text-white'
                                : 'bg-slate-100 text-[#475569] hover:text-[#0b1220]'
                            }`}
                          >
                            {num}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <textarea
                        id="movie-review-content"
                        name="review_content"
                        aria-label="Review body"
                        required
                        rows={3}
                        placeholder="Write your in-depth review, thoughts on performance, pacing, cinematography..."
                        value={formContent}
                        onChange={(e) => setFormContent(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0b1220] placeholder-[#64748b] focus:outline-none focus:bg-white focus:border-[#2563eb]"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <label htmlFor="movie-review-spoilers" className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer font-medium">
                        <input
                          id="movie-review-spoilers"
                          name="contains_spoilers"
                          type="checkbox"
                          checked={formSpoilers}
                          onChange={(e) => setFormSpoilers(e.target.checked)}
                          className="rounded accent-[#2563eb]"
                        />
                        <span>Contains Spoilers (Will blur text for other users)</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsWritingReview(false)}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 text-xs font-bold text-[#334155] hover:bg-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={submittingReview}
                          className="px-4 py-1.5 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-xs font-bold text-white shadow-md cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{submittingReview ? 'Publishing...' : 'Publish Review'}</span>
                        </button>
                      </div>
                    </div>
                  </form>
                )}

                {/* Reviews List */}
                <div className="space-y-3">
                  {reviewsData.reviews?.length > 0 ? (
                    reviewsData.reviews.map((rev) => {
                      const isSpoilerHidden = rev.contains_spoilers && !revealedSpoilers.has(rev.id);
                      return (
                        <div
                          key={rev.id}
                          className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-2.5 transition-colors"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <span className="text-xl">{rev.avatar || '🎬'}</span>
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-bold text-[#0b1220]">{rev.username}</span>
                                  <span
                                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                                      rev.sentiment === 'positive'
                                        ? 'bg-[#d1fae5] text-[#065f46]'
                                        : rev.sentiment === 'negative'
                                        ? 'bg-red-100 text-red-800'
                                        : 'bg-slate-100 text-[#334155]'
                                    }`}
                                  >
                                    {rev.sentiment} ({rev.sentiment_score > 0 ? `+${rev.sentiment_score}` : rev.sentiment_score})
                                  </span>
                                </div>
                                <span className="text-[10px] text-[#64748b]">{rev.created_at?.slice(0, 10)}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                              <Star className="w-3.5 h-3.5 text-[#f59e0b] fill-current" />
                              <span className="text-xs font-bold text-[#0b1220]">{rev.rating}/10</span>
                            </div>
                          </div>

                          <h4 className="text-xs font-bold text-[#0b1220]">{rev.title}</h4>

                          {isSpoilerHidden ? (
                            <div
                              onClick={() => toggleRevealSpoiler(rev.id)}
                              className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#92400e] cursor-pointer hover:bg-amber-100 flex items-center justify-between font-medium"
                            >
                              <span className="flex items-center gap-1.5">
                                <ShieldAlert className="w-4 h-4" />
                                Review contains spoilers. Click to reveal.
                              </span>
                              <ChevronDown className="w-4 h-4" />
                            </div>
                          ) : (
                            <p className="text-xs text-[#334155] leading-relaxed whitespace-pre-line">
                              {rev.content}
                            </p>
                          )}

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#64748b]">
                            <div className="flex items-center gap-3">
                              <button
                                onClick={() => handleVoteReview(rev.id, 1)}
                                className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors cursor-pointer font-semibold ${
                                  rev.user_vote === 1
                                    ? 'bg-[#d1fae5] text-[#065f46]'
                                    : 'hover:text-[#0b1220] hover:bg-slate-100'
                                }`}
                              >
                                <ThumbsUp className="w-3 h-3" />
                                <span>Helpful ({rev.helpful_count || 0})</span>
                              </button>

                              <button
                                onClick={() => handleVoteReview(rev.id, -1)}
                                className={`flex items-center gap-1 px-2 py-1 rounded-lg transition-colors cursor-pointer font-semibold ${
                                  rev.user_vote === -1
                                    ? 'bg-red-100 text-red-800'
                                    : 'hover:text-[#0b1220] hover:bg-slate-100'
                                }`}
                              >
                                <ThumbsDown className="w-3 h-3" />
                                <span>Not Helpful ({rev.unhelpful_count || 0})</span>
                              </button>
                            </div>

                            <button
                              onClick={() => handleReportReview(rev.id)}
                              className="hover:text-[#b91c1c] transition-colors flex items-center gap-1 cursor-pointer font-medium"
                              title="Flag review for moderation"
                            >
                              <Flag className="w-3 h-3" />
                              <span>Report</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-6 text-center rounded-2xl bg-white border border-slate-200 shadow-xs">
                      <p className="text-xs text-[#64748b] font-medium">
                        No community reviews yet. Be the first cinephile to share your thoughts!
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Similar Movies Carousel */}
              {similarMovies && similarMovies.length > 0 && (
                <div className="pt-6 border-t border-slate-200">
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles className="w-4 h-4 text-[#d97706]" />
                    <h3 className="text-base font-bold text-[#0b1220]">More Like This</h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
                    {similarMovies.slice(0, 6).map((sim) => (
                      <div
                        key={sim.id}
                        onClick={() => onSelectMovie(sim)}
                        className="group/sim bg-white rounded-xl overflow-hidden border border-slate-200 hover:border-[#2563eb] shadow-xs hover:shadow-md p-1.5 cursor-pointer transition-all"
                      >
                        <img
                          src={sim.poster_path || POSTER_FALLBACK_SVG}
                          alt={sim.title}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = POSTER_FALLBACK_SVG;
                          }}
                          className="w-full aspect-[2/3] object-cover rounded-lg bg-slate-200 group-hover/sim:scale-105 transition-transform"
                        />
                        <p className="text-xs font-bold text-[#0b1220] mt-1.5 truncate">{sim.title}</p>
                        <p className="text-[10px] font-semibold text-[#64748b]">★ {Number(sim.vote_average || 0) > 0 ? Number(sim.vote_average).toFixed(1) : '—'}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
