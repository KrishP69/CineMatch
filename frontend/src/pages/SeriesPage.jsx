import React, { useState, useEffect } from 'react';
import { Tv, Search, Star, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../services/api';
import MovieCard from '../components/MovieCard';

const GENRE_PILLS = [
  'All',
  'Drama',
  'Crime',
  'Sci-Fi & Fantasy',
  'Action & Adventure',
  'Comedy',
  'Animation',
  'Mystery'
];

export default function SeriesPage({
  onSelectSeries,
  onWatchProviders,
  watchlistState,
}) {
  const { watchlist, toggleWatchlist, watched, toggleWatched } = watchlistState || {};
  const [activeCategory, setActiveCategory] = useState('trending'); // 'trending' | 'popular' | 'top_rated'
  const [activeGenre, setActiveGenre] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [shows, setShows] = useState([]);
  const [spotlightShow, setSpotlightShow] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Load TV Catalog
  const loadShows = (targetPage = page) => {
    setLoading(true);
    setError(null);

    let fetchPromise;
    if (debouncedQuery.trim()) {
      fetchPromise = api.searchTV(debouncedQuery.trim(), targetPage, 24);
    } else if (activeGenre !== 'All') {
      fetchPromise = api.getTVShows({ genre: activeGenre, page: targetPage, per_page: 24 });
    } else if (activeCategory === 'top_rated') {
      fetchPromise = api.getTVTopRated(targetPage, 24);
    } else if (activeCategory === 'popular') {
      fetchPromise = api.getTVPopular(targetPage, 24);
    } else {
      fetchPromise = api.getTVTrending(targetPage, 24);
    }

    fetchPromise
      .then((res) => {
        if (res.success && res.data) {
          const fetchedShows = res.data.shows || [];
          setShows(fetchedShows);
          setTotalPages(res.data.total_pages || 1);
          if (!spotlightShow && fetchedShows.length > 0) {
            setSpotlightShow(fetchedShows[0]);
          }
        } else {
          setError(res.error || 'Failed to load web series.');
        }
      })
      .catch((err) => {
        console.error('Error fetching series:', err);
        setError(err.message || 'Unable to connect to web series service.');
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    loadShows(page);
  }, [activeCategory, activeGenre, debouncedQuery, page]);

  const formatImg = (path) => {
    if (!path) return 'https://image.tmdb.org/t/p/original/xJHokMbljvjADYdit5fK5VQsXEG.jpg';
    if (path.startsWith('http')) return path;
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `https://image.tmdb.org/t/p/original${clean}`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 animate-in fade-in duration-300 space-y-8">
      
      {/* Bright Frosted Spotlight Series Banner */}
      {spotlightShow && !searchQuery && (
        <div className="relative w-full rounded-[28px] overflow-hidden bg-white border border-white shadow-[0_24px_60px_-24px_rgba(11,18,32,0.16),0_0_0_1px_rgba(11,18,32,0.06)] min-h-[340px] md:min-h-[410px] flex items-end">
          <img
            src={formatImg(spotlightShow.backdrop_path || spotlightShow.poster_path)}
            alt={spotlightShow.name}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-36 saturate-[1.22]"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white/95 via-[#f5f7ff]/82 to-[#eef2ff]/32" />
          <div className="absolute inset-0 bg-gradient-to-t from-white/85 via-transparent to-white/18" />

          <div className="relative z-10 p-6 sm:p-10 max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-gradient-to-r from-[#4f46e5] to-[#2563eb] text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-[0.12em] flex items-center gap-1 shadow-sm whitespace-nowrap shrink-0 keep-white">
                <Tv className="w-3 h-3" />
                Spotlight Series
              </span>
              <div className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-full text-xs font-bold text-[#0b1220] border border-slate-200 shadow-xs whitespace-nowrap shrink-0">
                <Star className="w-3 h-3 fill-[#f59e0b] text-[#f59e0b]" />
                <span>{spotlightShow.tmdb_rating ? Number(spotlightShow.tmdb_rating).toFixed(1) : '8.6'}</span>
              </div>
              <span className="text-xs text-[#334155] bg-white px-2.5 py-1 rounded-full border border-slate-200 font-semibold whitespace-nowrap shrink-0 shadow-xs">
                {spotlightShow.number_of_seasons || 1} Season{spotlightShow.number_of_seasons > 1 ? 's' : ''}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-bold text-[#0b1220] tracking-[-0.03em]">
              {spotlightShow.name}
            </h1>

            <p className="text-xs sm:text-sm text-[#475569] line-clamp-3 leading-relaxed font-medium">
              {spotlightShow.overview}
            </p>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                onClick={() => onSelectSeries(spotlightShow)}
                className="btn-ink px-5 py-2.5 rounded-full text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap keep-white"
              >
                <Tv className="w-4 h-4 text-[#5eead4]" />
                Explore Series
              </button>
              <button
                onClick={() => onWatchProviders && onWatchProviders(spotlightShow)}
                className="btn-cobalt px-5 py-2.5 rounded-full text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap keep-white"
              >
                Where to Watch
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header, Search & Filter Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <Tv className="w-6 h-6 text-[#6366f1]" />
              Web Series Catalogue
            </h2>
            <p className="text-xs sm:text-sm text-[#94a3b8]">
              Discover, rate, and track binge-worthy series with persistent episode tracking
            </p>
          </div>

          {/* Quick Search */}
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" />
            <input
              id="series-search-input"
              name="series_search"
              type="text"
              autoComplete="off"
              aria-label="Search web series"
              placeholder="Search series (e.g. Dark, Breaking Bad)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-full bg-white border border-slate-200 text-[#0b1220] text-xs font-medium focus:outline-none focus:border-[#2563eb] shadow-xs transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear series search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0b1220] cursor-pointer text-sm font-bold"
              >
                ×
              </button>
            )}
          </div>
        </div>

        {/* Category Selector Tabs (always clean, no native scrollbar clutter) */}
        {!searchQuery && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-2 rounded-2xl glass-panel">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'trending', label: 'Trending' },
                { id: 'popular', label: 'Most Popular' },
                { id: 'top_rated', label: 'Top Classics' },
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setActiveGenre('All');
                    setPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    activeCategory === cat.id && activeGenre === 'All'
                      ? 'bg-[#0b1220] text-white shadow-sm keep-white'
                      : 'text-[#475569] hover:text-[#0b1220] hover:bg-slate-100'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Genre Pills */}
            <div className="flex flex-wrap items-center gap-1">
              {GENRE_PILLS.map((genre) => (
                <button
                  key={genre}
                  onClick={() => {
                    setActiveGenre(genre);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    activeGenre === genre
                      ? 'bg-[#2563eb] text-white keep-white'
                      : 'text-[#475569] hover:text-[#0b1220] hover:bg-slate-100'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Series Cards Grid / Loading / Error State */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
            <div key={i} className="aspect-[2/3] skeleton rounded-2xl" />
          ))}
        </div>
      ) : error ? (
        <div className="p-8 rounded-3xl bg-[#161622] border border-[#2a2a3e] text-center space-y-4 max-w-lg mx-auto">
          <AlertCircle className="w-12 h-12 text-[#2563eb] mx-auto" />
          <h3 className="text-lg font-bold text-white">Unable to Load Series</h3>
          <p className="text-xs text-[#94a3b8]">{error}</p>
          <button
            onClick={() => loadShows(page)}
            className="px-5 py-2.5 bg-[#6366f1] hover:bg-[#4f46e5] text-white font-bold rounded-xl text-xs transition-colors cursor-pointer inline-flex items-center gap-2 shadow"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      ) : shows.length > 0 ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
            {shows.map((show) => (
              <MovieCard
                key={show.id || show.tmdb_id}
                movie={show}
                fullWidth
                onSelect={() => onSelectSeries(show)}
                onWatchProviders={onWatchProviders}
                inWatchlist={watchlist ? watchlist.some(m => m.id === show.id || m.tmdb_id === show.tmdb_id) : false}
                onToggleWatchlist={toggleWatchlist}
                isWatched={watched ? (watched.includes(show.id) || watched.includes(show.tmdb_id)) : false}
                onToggleWatched={toggleWatched}
              />
            ))}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-6">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="px-4 py-2 rounded-xl bg-[#181824] hover:bg-[#222234] disabled:opacity-40 text-xs font-bold text-white border border-white/5 transition-colors cursor-pointer"
              >
                Previous
              </button>
              <span className="text-xs text-[#94a3b8]">
                Page <strong className="text-white">{page}</strong> of <strong className="text-white">{totalPages}</strong>
              </span>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="px-4 py-2 rounded-xl bg-[#181824] hover:bg-[#222234] disabled:opacity-40 text-xs font-bold text-white border border-white/5 transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="p-12 text-center rounded-3xl bg-[#161622] border border-[#262638] space-y-3">
          <Tv className="w-12 h-12 text-[#64748b] mx-auto" />
          <h3 className="text-base font-bold text-white">No Web Series Found</h3>
          <p className="text-xs text-[#94a3b8]">
            {searchQuery ? `No series match query "${searchQuery}".` : 'No series found in this category.'}
          </p>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-xs text-[#6366f1] font-bold underline"
            >
              Clear Search Query
            </button>
          )}
        </div>
      )}

    </div>
  );
}

