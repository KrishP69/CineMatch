import React, { useState } from 'react';
import { Sparkles, Tv, Check, Plus, Eye, RefreshCw, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

const QUICK_PROMPTS = [
  'A mind-bending psychological thriller with plot twists and non-linear timelines',
  'An epic historical drama with high emotions, brotherhood, and rebellion',
  'A tense detective investigation in a rain-soaked noir city',
  'A clever, high-stakes heist where nothing goes as planned',
  'Emotional journey through space, time dilation, and family sacrifice',
  'Dark atmospheric neo-noir with philosophical depth and high stakes',
];

const GENRE_CHIPS = [
  'Science Fiction', 'Action', 'Drama', 'Thriller', 'Crime',
  'Comedy', 'Romance', 'Mystery', 'Animation', 'Adventure'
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

export default function ForYouAIAgent({
  onSelectMovie,
  onWatchProviders,
  watchlistState,
}) {
  const { watchlist, toggleWatchlist, watched, toggleWatched } = watchlistState;

  const [selectedGenres, setSelectedGenres] = useState(['Science Fiction', 'Thriller']);
  const [description, setDescription] = useState('');
  const [mood] = useState('Mind-Bending');
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [hasQueried, setHasQueried] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const toggleGenre = (genre) => {
    setSelectedGenres(prev =>
      prev.includes(genre)
        ? prev.filter(g => g !== genre)
        : [...prev, genre]
    );
  };

  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (!description.trim() && selectedGenres.length === 0) {
      setErrorMsg('Please select at least one genre or describe what you want to watch.');
      return;
    }
    setErrorMsg('');
    setLoading(true);
    setHasQueried(true);

    try {
      const res = await api.aiDescribeMatch({
        description: description.trim(),
        preferred_genres: selectedGenres,
        mood: mood,
        exclude_ids: watched,
        count: 10,
      });

      if (res.success && res.recommendations) {
        setRecommendations(res.recommendations);
      } else {
        setErrorMsg(res.error || 'Unable to retrieve AI matches. Please try again.');
      }
    } catch (err) {
      console.error('AI match error:', err);
      setErrorMsg('Unable to retrieve AI matches. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-3xl bg-white/90 backdrop-blur-2xl border border-slate-200/80 p-6 sm:p-8 shadow-[0_24px_60px_-24px_rgba(15,23,42,0.16)] relative overflow-hidden mb-12">

      {/* Soft daylight ambient spheres */}
      <div className="absolute -top-24 right-1/4 w-96 h-96 bg-[#38bdf8]/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 left-1/4 w-96 h-96 bg-[#2dd4bf]/15 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#2563eb] to-[#0d9488] flex items-center justify-center shadow-lg shadow-[#2563eb]/20 shrink-0">
            <Sparkles className="w-6 h-6 text-white keep-white" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fef3c7] border border-[#fcd34d] text-[11px] font-bold text-[#92400e] uppercase tracking-wider mb-1">
              <span>Interactive CineMatch AI Assistant</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-black text-[#0b1220] tracking-tight">
              For You AI — Natural Language Movie Matcher
            </h2>
          </div>
        </div>

        {hasQueried && (
          <button
            type="button"
            onClick={() => {
              setHasQueried(false);
              setRecommendations([]);
              setDescription('');
              setErrorMsg('');
            }}
            className="self-start md:self-auto px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-[#334155] flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>New Prompt</span>
          </button>
        )}
      </div>

      <p className="relative z-10 text-xs sm:text-sm text-[#475569] mb-6 max-w-2xl leading-relaxed font-medium">
        Tell our AI agent what you want to watch in your own words. We vectorize your plot description,
        cross-reference director styles, themes, and genres, and recommend your exact <strong className="text-[#0b1220]">Top 10 matches</strong>.
      </p>

      {/* Input Form */}
      <form onSubmit={handleSearch} className="relative z-10 space-y-5">

        {/* Step 1: Genre Preference Chips */}
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#334155] mb-2.5 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[#dbeafe] text-[#1d4ed8] text-[11px] flex items-center justify-center font-extrabold">1</span>
            Which genres are you in the mood for?
          </span>
          <div className="flex flex-wrap gap-2">
            {GENRE_CHIPS.map((g) => {
              const active = selectedGenres.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleGenre(g)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer border flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#2563eb] text-white keep-white border-[#2563eb] shadow-md shadow-[#2563eb]/20'
                      : 'bg-white hover:bg-slate-50 text-[#334155] border-slate-200'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  <span>{g}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Natural Language Plot / Vibe Description */}
        <div>
          <label htmlFor="ai-match-description" className="text-xs font-bold uppercase tracking-wider text-[#334155] mb-2.5 flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-[#ccfbf1] text-[#0f766e] text-[11px] flex items-center justify-center font-extrabold">2</span>
            Describe what you want to watch in your own words:
          </label>
          <div className="relative">
            <textarea
              id="ai-match-description"
              name="description"
              aria-label="Describe the movie you want to watch"
              rows={3}
              placeholder="e.g. A dark, rain-soaked detective mystery where nothing is what it seems and there is a shocking plot twist at the climax..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-[#0b1220] placeholder-[#64748b] focus:outline-none focus:bg-white focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15 transition-all leading-relaxed"
            />
          </div>

          {/* Quick Prompt Inspiration Chips */}
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-[#64748b] mr-1">Inspirations:</span>
            {QUICK_PROMPTS.map((p, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setDescription(p)}
                className="text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-[#eff6ff] text-[#334155] hover:text-[#1d4ed8] border border-slate-200 hover:border-[#bfdbfe] transition-colors cursor-pointer text-left truncate whitespace-nowrap max-w-[260px] leading-normal font-medium"
                title={p}
              >
                "{p}"
              </button>
            ))}
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#92400e] font-semibold">
            {errorMsg}
          </div>
        )}

        {/* Submit Button */}
        <div>
          <button
            type="submit"
            disabled={loading}
            className="btn-cobalt keep-white w-full sm:w-auto px-8 py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2.5 transition-all cursor-pointer hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                <span>AI Analyzing Semantic Vectors...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Curate Top 10 Matches</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

      </form>

      {/* RESULTS DISPLAY: Top 10 Ranked Matches */}
      {hasQueried && !loading && recommendations.length > 0 && (
        <div className="relative z-10 mt-10 pt-8 border-t border-slate-200 animate-in fade-in duration-300">

          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0b1220] flex items-center gap-2">
                <span className="w-2 h-5 bg-gradient-to-b from-[#2563eb] to-[#0d9488] rounded-full" />
                Top 10 Curated Matches For Your Description
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5 font-medium">
                Ranked strictly by semantic cosine similarity with your prompt &amp; selected genres.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recommendations.slice(0, 10).map((movie, idx) => {
              const inWl = watchlist.some(m => m.id === movie.id);
              const isW = watched.includes(movie.id);
              const pct = movie.similarity_score ? Math.round(movie.similarity_score * 100) : 92;
              const posterSrc = movie.poster_path
                ? (movie.poster_path.startsWith('http')
                    ? movie.poster_path
                    : `https://image.tmdb.org/t/p/w500${movie.poster_path.startsWith('/') ? '' : '/'}${movie.poster_path}`)
                : POSTER_FALLBACK_SVG;

              return (
                <div
                  key={movie.id}
                  className="bg-white rounded-2xl border border-slate-200/90 hover:border-[#2563eb]/50 p-3.5 flex gap-4 transition-all duration-200 hover:shadow-lg hover:shadow-blue-500/10 group/agent"
                >
                  {/* Poster Thumbnail + Rank Badge */}
                  <div
                    onClick={() => onSelectMovie(movie)}
                    className="relative w-24 sm:w-28 aspect-[2/3] rounded-xl overflow-hidden bg-slate-200 flex-shrink-0 cursor-pointer"
                  >
                    <img
                      src={posterSrc}
                      alt={movie.title}
                      className="w-full h-full object-cover group-hover/agent:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = POSTER_FALLBACK_SVG;
                      }}
                    />
                    <div className="absolute top-1.5 left-1.5 w-6 h-6 rounded-lg bg-[#0b1220]/85 backdrop-blur-md text-[11px] font-black text-white keep-white flex items-center justify-center shadow">
                      #{idx + 1}
                    </div>
                  </div>

                  {/* Info & AI Reasoning */}
                  <div className="flex flex-col justify-between flex-grow min-w-0">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <h4
                          onClick={() => onSelectMovie(movie)}
                          className="font-display text-sm sm:text-base font-bold text-[#0b1220] tracking-tight line-clamp-1 group-hover/agent:text-[#2563eb] transition-colors cursor-pointer"
                          title={movie.title}
                        >
                          {movie.title}
                        </h4>

                        <span className="bg-[#2563eb] text-white keep-white text-[10px] font-extrabold px-2 py-0.5 rounded-md flex-shrink-0">
                          {pct}% MATCH
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[#64748b] mb-2 font-medium">
                        <span className="text-[#b45309] font-bold">★ {Number(movie.vote_average || 8).toFixed(1)}</span>
                        <span>•</span>
                        <span>{movie.release_year || '—'}</span>
                        {movie.director && (
                          <>
                            <span>•</span>
                            <span className="line-clamp-1">Dir: {movie.director}</span>
                          </>
                        )}
                      </div>

                      {/* AI Reasoning Box */}
                      {movie.recommendation_reason && (
                        <div className="p-2 rounded-xl bg-[#eff6ff] border border-[#bfdbfe] text-[11px] text-[#1e40af] font-medium mb-2.5 line-clamp-2 leading-relaxed">
                          {movie.recommendation_reason}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons Tray */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {movie.in_theatres_only || movie.is_upcoming ? (
                        <span className="py-1.5 px-2.5 rounded-lg bg-[#0b1220] text-[#5eead4] keep-white text-[11px] font-bold flex items-center gap-1">
                          {movie.is_upcoming ? 'Coming Soon' : 'In Theatres'}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onWatchProviders(movie)}
                          className="py-1.5 px-2.5 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-white keep-white text-[11px] font-bold flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
                        >
                          <Tv className="w-3 h-3" />
                          Where to Watch
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleWatchlist(movie)}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                          inWl
                            ? 'bg-[#d1fae5] border-[#6ee7b7] text-[#065f46]'
                            : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-[#0b1220]'
                        }`}
                      >
                        {inWl ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        {inWl ? 'Saved' : 'Watchlist'}
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleWatched(movie.id)}
                        className={`py-1.5 px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                          isW
                            ? 'bg-[#dbeafe] border-[#93c5fd] text-[#1d4ed8]'
                            : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-[#475569] hover:text-[#0b1220]'
                        }`}
                        title={isW ? 'Marked as Watched' : 'Mark as Already Watched'}
                      >
                        <Eye className="w-3 h-3" />
                        {isW ? 'Seen' : 'Watched'}
                      </button>
                    </div>

                  </div>
                </div>
              );
            })}
          </div>

        </div>
      )}

      {hasQueried && !loading && !errorMsg && recommendations.length === 0 && (
        <div className="relative z-10 mt-8 p-8 rounded-2xl bg-slate-50 border border-slate-200 text-center">
          <p className="text-sm font-bold text-[#0b1220] mb-1">No matching movies found</p>
          <p className="text-xs text-[#64748b]">Try broadening your prompt or selecting fewer genres.</p>
        </div>
      )}

    </div>
  );
}
