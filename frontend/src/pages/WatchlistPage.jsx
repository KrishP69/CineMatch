import React, { useState, useEffect } from 'react';
import { Bookmark, Eye, Trash2, Clock, Tv, Zap } from 'lucide-react';
import MovieCard from '../components/MovieCard';
import { api, getAuthToken } from '../services/api';

export default function WatchlistPage({
  onSelectMovie,
  onWatchProviders,
  watchlistState,
  onNavigateDiscover,
  onNavigateSeries,
}) {
  const {
    user,
    watchlist,
    toggleWatchlist,
    removeFromWatchlist,
    watched,
    toggleWatched,
    removeFromWatched,
  } = watchlistState;

  const [activeTab, setActiveTab] = useState('watchlist'); // 'watchlist' | 'history' | 'series'
  const [filterGenre, setFilterGenre] = useState('All');
  const [catalogMovies, setCatalogMovies] = useState([]);
  const [savedSeries, setSavedSeries] = useState([]);

  useEffect(() => {
    api.getMovies({ per_page: 100 })
      .then((res) => {
        if (res.data?.movies) {
          setCatalogMovies(res.data.movies);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch details for any watched movie IDs not in top 100 catalog
  useEffect(() => {
    if (!watched || watched.length === 0) return;
    const knownIds = new Set([
      ...watchlist.map((m) => m.id),
      ...catalogMovies.map((m) => m.id),
    ]);
    const missing = watched.filter((id) => !knownIds.has(id)).slice(0, 20);
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.map((id) =>
        api.getMovieDetail(id).then((r) => (r.success ? r.movie : null)).catch(() => null)
      )
    ).then((fetched) => {
      if (cancelled) return;
      const valid = fetched.filter(Boolean);
      if (valid.length > 0) {
        setCatalogMovies((prev) => {
          const existing = new Set(prev.map((m) => m.id));
          return [...prev, ...valid.filter((m) => !existing.has(m.id))];
        });
      }
    });
    return () => { cancelled = true; };
  }, [watched, watchlist, catalogMovies]);

  // Fetch saved TV series when authenticated
  useEffect(() => {
    if (!user?.isLoggedIn || user?.isGuest || !getAuthToken()) {
      setSavedSeries([]);
      return;
    }
    api.getUserTVWatchlist()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setSavedSeries(res.data);
        }
      })
      .catch(() => {});
  }, [user]);

  // Compute stats
  const totalRuntimeMin = watchlist.reduce((acc, m) => acc + (m.runtime || 120), 0);
  const totalHours = Math.floor(totalRuntimeMin / 60);
  const totalMin = totalRuntimeMin % 60;

  // Extract distinct genres from saved watchlist
  const watchlistGenres = Array.from(
    new Set(watchlist.flatMap(m => m.genres || []))
  );

  // Combine watched from watchlist + catalog
  const watchedMoviesList = [
    ...watchlist.filter(m => watched.includes(m.id)),
    ...catalogMovies.filter(m => watched.includes(m.id) && !watchlist.some(w => w.id === m.id)),
  ];

  const displayedMovies = activeTab === 'watchlist'
    ? watchlist.filter(m => filterGenre === 'All' || (m.genres || []).includes(filterGenre))
    : activeTab === 'series'
    ? savedSeries
    : watchedMoviesList;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-in fade-in duration-300">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Bookmark className="w-6 h-6 text-[#a855f7]" />
            My Movie Library & Watched History
          </h1>
          <p className="text-xs sm:text-sm text-[#94a3b8] mt-1">
            Track saved titles to watch, see movies you've already experienced, and feed continuous learning recommendations.
          </p>
        </div>

        {/* Stats Pill */}
        <div className="flex items-center gap-3 bg-[#181824] px-4 py-2.5 rounded-2xl border border-[#2a2a3c]">
          <div className="flex items-center gap-1.5 text-xs text-[#cbd5e1]">
            <Bookmark className="w-4 h-4 text-[#a855f7]" />
            <strong>{watchlist.length}</strong> To Watch
          </div>
          <span className="text-[#3a3a52]">•</span>
          <div className="flex items-center gap-1.5 text-xs text-[#cbd5e1]">
            <Eye className="w-4 h-4 text-[#3b82f6]" />
            <strong>{watched.length}</strong> Watched
          </div>
          <span className="text-[#3a3a52]">•</span>
          <div className="flex items-center gap-1.5 text-xs text-[#334155]">
            <Clock className="w-4 h-4 text-[#0284c7]" />
            <span>To Watch: <strong>{totalHours}h {totalMin}m</strong></span>
          </div>
        </div>
      </div>

      {/* Tabs Switcher: Want to Watch vs Watched */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 mb-6">
        <button
          onClick={() => setActiveTab('watchlist')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 border ${
            activeTab === 'watchlist'
              ? 'bg-[#7c3aed] border-[#7c3aed] text-white keep-white shadow-sm'
              : 'text-[#475569] border-transparent hover:text-[#0b1220] hover:bg-white'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Want to Watch ({watchlist.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 border ${
            activeTab === 'history'
              ? 'bg-[#2563eb] border-[#2563eb] text-white keep-white shadow-sm'
              : 'text-[#475569] border-transparent hover:text-[#0b1220] hover:bg-white'
          }`}
        >
          <Eye className="w-4 h-4" />
          <span>Already Watched ({watched.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('series')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 border ${
            activeTab === 'series'
              ? 'bg-[#4f46e5] border-[#4f46e5] text-white keep-white shadow-sm'
              : 'text-[#475569] border-transparent hover:text-[#0b1220] hover:bg-white'
          }`}
        >
          <Tv className="w-4 h-4" />
          <span>Saved Series ({savedSeries.length})</span>
        </button>

        {/* Genre Filter if multiple genres in watchlist */}
        {activeTab === 'watchlist' && watchlistGenres.length > 1 && (
          <div className="ml-auto flex items-center gap-2">
            <label htmlFor="wl-genre-filter" className="text-xs text-[#64748b] hidden sm:inline font-medium">Filter Genre:</label>
            <select
              id="wl-genre-filter"
              name="watchlist_genre"
              value={filterGenre}
              onChange={(e) => setFilterGenre(e.target.value)}
              className="bg-white border border-slate-200 text-xs font-bold text-[#0b1220] px-2.5 py-1.5 rounded-xl focus:outline-none cursor-pointer"
            >
              <option value="All">All ({watchlist.length})</option>
              {watchlistGenres.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Watched info callout */}
      {activeTab === 'history' && (
        <div className="mb-6 p-4 rounded-2xl bg-[#eff6ff] border border-[#bfdbfe] flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#dbeafe] flex items-center justify-center flex-shrink-0">
            <Zap className="w-5 h-5 text-[#2563eb]" />
          </div>
          <div>
            <p className="text-xs font-bold text-[#0b1220]">Continuous Learning Negative Filtering Active</p>
            <p className="text-[11px] text-[#334155]">
              Titles marked as Already Watched are automatically excluded from your recommendation pools while positively reinforcing your taste vector.
            </p>
          </div>
        </div>
      )}

      {/* Movies Grid */}
      {displayedMovies.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
          {displayedMovies.map((movie) => (
            <div key={movie.tmdb_id || movie.id} className="relative group/item flex flex-col">
              <MovieCard
                movie={movie}
                fullWidth
                onSelect={onSelectMovie}
                onWatchProviders={onWatchProviders}
                inWatchlist={watchlist.some(m => m.id === movie.id)}
                onToggleWatchlist={toggleWatchlist}
                isWatched={watched.includes(movie.id)}
                onToggleWatched={toggleWatched}
              />
              {/* Extra Actions bar */}
              {activeTab !== 'series' && (
              <div className="flex items-center justify-between pt-2 px-1 text-xs">
                <button
                  onClick={() => toggleWatched(movie.id)}
                  className={`flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    watched.includes(movie.id) ? 'text-[#3b82f6]' : 'text-[#94a3b8] hover:text-white'
                  }`}
                >
                  <Eye className="w-3 h-3" />
                  <span>{watched.includes(movie.id) ? 'Watched' : 'Mark Seen'}</span>
                </button>

                {activeTab === 'watchlist' ? (
                  <button
                    onClick={() => removeFromWatchlist(movie.id)}
                    className="text-[#ef4444]/80 hover:text-[#ef4444] transition-colors cursor-pointer p-1"
                    title="Remove from Watchlist"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    onClick={() => removeFromWatched(movie.id)}
                    className="text-[#94a3b8] hover:text-[#ef4444] transition-colors cursor-pointer p-1"
                    title="Unmark Watched"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="py-20 text-center bg-[#14141e] rounded-3xl border border-[#242434] p-8 max-w-lg mx-auto my-6">
          <div className="w-16 h-16 rounded-2xl bg-[#a855f7]/15 border border-[#a855f7]/30 flex items-center justify-center mx-auto mb-4">
            {activeTab === 'watchlist' ? (
              <Bookmark className="w-8 h-8 text-[#a855f7]" />
            ) : activeTab === 'series' ? (
              <Tv className="w-8 h-8 text-[#6366f1]" />
            ) : (
              <Eye className="w-8 h-8 text-[#3b82f6]" />
            )}
          </div>
          <h3 className="text-lg font-bold text-white mb-2">
            {activeTab === 'watchlist'
              ? 'Your Watchlist is Empty'
              : activeTab === 'series'
              ? 'No Saved Web Series Yet'
              : 'No Watched Films Marked Yet'}
          </h3>
          <p className="text-xs sm:text-sm text-[#94a3b8] max-w-sm mx-auto mb-6">
            {activeTab === 'watchlist'
              ? 'Save films you discover to track them and get instant notifications on where to watch them legally.'
              : activeTab === 'series'
              ? (user?.isLoggedIn && !user?.isGuest
                ? 'Open any web series and click Add to Watchlist to track it here across devices.'
                : 'Sign in with a CineMatch account to save and track web series progress.')
              : 'Mark films as seen from movie cards while browsing to train your continuous learning recommendation profile.'}
          </p>
          <button
            onClick={() => (activeTab === 'series' && onNavigateSeries ? onNavigateSeries() : onNavigateDiscover())}
            className="btn-cobalt keep-white px-6 py-3 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer"
          >
            {activeTab === 'series' ? 'Browse Web Series' : 'Explore Discover Catalog'}
          </button>
        </div>
      )}

    </div>
  );
}
