import React, { useState, useEffect } from 'react';
import HeroSection from '../components/HeroSection';
import MovieCarousel from '../components/MovieCarousel';
import { api, getAuthToken } from '../services/api';
import { Compass, AlertCircle, RefreshCw, CalendarClock, PlayCircle } from 'lucide-react';

export default function DiscoverPage({
  onSelectMovie,
  onSelectSeries,
  onWatchProviders,
  watchlistState,
  onOpenGenre,
}) {
  const { user, watchlist, toggleWatchlist, liked, watched, toggleWatched } = watchlistState || {};
  const [featuredData, setFeaturedData] = useState(null);
  const [becauseWatchedMovies, setBecauseWatchedMovies] = useState(null);
  const [becauseMovieTitle, setBecauseMovieTitle] = useState('');
  const [trendingSeries, setTrendingSeries] = useState([]);
  const [continueWatching, setContinueWatching] = useState([]);
  const [upcomingMovies, setUpcomingMovies] = useState([]);
  const [nowPlayingMovies, setNowPlayingMovies] = useState([]);
  const [syncStatus, setSyncStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadFeaturedContent = () => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    Promise.all([
      api.getFeatured(),
      api.getTVTrending(1, 14).catch(() => ({ success: false, data: { shows: [] } })),
      api.getUpcomingMovies(1, 14).catch(() => ({ success: false, data: { movies: [] } })),
      api.getNowPlayingMovies(1, 14).catch(() => ({ success: false, data: { movies: [] } })),
      api.getCatalogSyncStatus().catch(() => ({ success: false, data: null })),
    ])
      .then(([resFeatured, resTV, resUpcoming, resNowPlaying, resSync]) => {
        if (!isMounted) return;
        if (resFeatured && resFeatured.success && resFeatured.data) {
          setFeaturedData(resFeatured.data);
        } else {
          setError(resFeatured?.error || 'Failed to load featured movies');
        }

        if (resTV && resTV.success && resTV.data?.shows) {
          setTrendingSeries(resTV.data.shows);
        }
        if (resUpcoming && resUpcoming.success && resUpcoming.data?.movies) {
          setUpcomingMovies(resUpcoming.data.movies);
        }
        if (resNowPlaying && resNowPlaying.success && resNowPlaying.data?.movies) {
          setNowPlayingMovies(resNowPlaying.data.movies);
        }
        if (resSync && resSync.success && resSync.data) {
          setSyncStatus(resSync.data);
        }
      })
      .catch((err) => {
        console.error('Error fetching featured content:', err);
        if (isMounted) {
          setError(err.message || 'Unable to connect to CineMatch server.');
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  };

  useEffect(() => {
    const cleanup = loadFeaturedContent();
    return cleanup;
  }, []);

  // Load "Continue Watching" TV progress shelf for signed-in users
  useEffect(() => {
    if (!(user?.isLoggedIn && !user?.isGuest && getAuthToken())) {
      setContinueWatching([]);
      return;
    }
    let active = true;
    api.getUserTVProgress()
      .then((res) => {
        if (!active) return;
        if (res.success && Array.isArray(res.data)) {
          setContinueWatching(res.data.filter((item) => item.status === 'watching'));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.isLoggedIn, user?.isGuest]);

  // Fetch "Because You Watched..." based on most recently liked or watched movie
  useEffect(() => {
    const seedId = (liked && liked.length > 0) ? liked[liked.length - 1] : 157336; // Default Interstellar
    if (!seedId) return;

    let isMounted = true;
    api.getSimilarMovies(seedId, 10)
      .then((res) => {
        if (isMounted && res.success) {
          setBecauseWatchedMovies(res.recommendations);
          // Look up title from seed
          api.getMovieDetail(seedId).then(d => {
            if (isMounted && d.movie) setBecauseMovieTitle(d.movie.title);
          }).catch(() => {});
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [liked, watched]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="w-full h-[450px] skeleton rounded-3xl mb-10" />
        <div className="space-y-8">
          <div className="w-48 h-6 skeleton rounded mb-4" />
          <div className="flex gap-4 overflow-hidden">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="w-[200px] h-[320px] skeleton rounded-2xl flex-shrink-0" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !featuredData) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-md mx-auto p-8 rounded-3xl glass-panel text-center space-y-4">
          <AlertCircle className="w-12 h-12 text-[#f43f5e] mx-auto" />
          <h2 className="font-display text-xl font-bold text-[#0f172a]">Could Not Load Movies</h2>
          <p className="text-xs text-[#64748b]">{error || 'Server returned empty featured catalogue.'}</p>
          <button
            onClick={loadFeaturedContent}
            className="btn-cinema-primary px-6 py-2.5 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  const { hero, sections } = featuredData;
  const inHeroWatchlist = hero && watchlist ? watchlist.some(m => m.id === hero.id) : false;

  // Pick 2 distinct flanking posters for the 3D Hero floating card fan
  const sidePosters = [];
  const heroId = hero?.id;
  for (const cand of [...(nowPlayingMovies || []), ...(upcomingMovies || []), ...(sections?.[0]?.movies || [])]) {
    if (cand && cand.id !== heroId && cand.poster_path && !sidePosters.some((s) => s.id === cand.id)) {
      sidePosters.push(cand);
    }
    if (sidePosters.length === 2) break;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 animate-in fade-in duration-300">

      {/* Hero 3D Cinema Stage */}
      <HeroSection
        movie={hero}
        sidePosters={sidePosters}
        onExplore={onSelectMovie}
        onWatchProviders={onWatchProviders}
        inWatchlist={inHeroWatchlist}
        onToggleWatchlist={toggleWatchlist}
        isWatched={hero && watched ? watched.includes(hero.id) : false}
        onToggleWatched={toggleWatched}
      />

      {/* Sleek Floating Bright Glass Genre Pill Rail */}
      <div className="mb-12 glass-panel rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-[#fff1f2] border border-[#fecdd3] flex items-center justify-center">
            <Compass className="w-3.5 h-3.5 text-[#f43f5e]" />
          </div>
          <span className="font-display text-xs font-bold uppercase tracking-wider text-[#0f172a]">
            Genres
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {['Science Fiction', 'Action', 'Drama', 'Comedy', 'Thriller', 'Animation', 'Crime', 'Romance'].map((genre) => (
            <button
              key={genre}
              onClick={() => onOpenGenre && onOpenGenre(genre)}
              className="text-xs font-semibold px-3 py-1.5 rounded-full bg-white hover:bg-gradient-to-r hover:from-[#f43f5e] hover:to-[#f97316] text-[#334155] hover:text-white border border-slate-200 hover:border-transparent transition-all duration-200 cursor-pointer shadow-sm hover:shadow-[0_8px_18px_-6px_rgba(244,63,94,0.55)] hover:-translate-y-0.5"
            >
              {genre}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#334155] bg-white/90 px-3 py-1.5 rounded-full border border-slate-200 shadow-sm font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse shrink-0" />
          <CalendarClock className="w-3.5 h-3.5 text-[#d97706] shrink-0" />
          <span>
            Live Sync: <strong className="text-[#0f172a]">Daily 12 AM IST</strong>
            {syncStatus?.last_synced_at && (
              <> • {new Date(syncStatus.last_synced_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</>
            )}
          </span>
        </div>
      </div>

      {/* "Continue Watching" TV Progress Shelf (Authenticated users) */}
      {continueWatching.length > 0 && (
        <section className="mb-10">
          <div className="flex items-center gap-2 mb-4">
            <PlayCircle className="w-5 h-5 text-[#10b981]" />
            <h2 className="font-display text-xl font-bold text-[#0f172a] tracking-tight">Continue Watching</h2>
            <span className="text-xs text-[#64748b] font-medium">Pick up right where you left off</span>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 custom-scrollbar">
            {continueWatching.map((item) => (
              <button
                key={item.tmdb_id}
                onClick={() => (onSelectSeries ? onSelectSeries(item) : onSelectMovie(item))}
                className="flex-shrink-0 w-72 text-left p-3.5 rounded-2xl glass-panel hover:border-[#10b981]/55 hover:-translate-y-1 transition-all duration-200 cursor-pointer group"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={item.poster_path || 'https://image.tmdb.org/t/p/w200/xJHokMbljvjADYdit5fK5VQsXEG.jpg'}
                    alt={item.name}
                    className="w-12 h-18 rounded-lg object-cover bg-slate-100 flex-shrink-0 shadow-sm"
                  />
                  <div className="min-w-0 flex-grow space-y-1">
                    <div className="text-sm font-bold text-[#0f172a] truncate group-hover:text-[#059669] transition-colors">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-bold text-[#2563eb]">
                      Next: {item.next_episode_label || `S${String(item.watched_season || 1).padStart(2, '0')}E${String((item.watched_episode || 0) + 1).padStart(2, '0')}`}
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#6366f1] to-[#10b981]"
                        style={{ width: `${Math.min(100, item.completion_percent || 0)}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-[#64748b] font-medium">
                      {item.watched_episodes_count || 0}/{item.number_of_episodes || '?'} eps watched ({item.completion_percent || 0}%)
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* "Upcoming Movies (Coming Soon)" Carousel Shelf */}
      {upcomingMovies && upcomingMovies.length > 0 && (
        <MovieCarousel
          title="Upcoming Movies"
          subtitle="Confirmed upcoming theatrical releases with dates — refreshed daily at 12:00 AM IST"
          movies={upcomingMovies}
          onSelectMovie={onSelectMovie}
          onWatchProviders={onWatchProviders}
          watchlist={watchlist}
          onToggleWatchlist={toggleWatchlist}
          watched={watched}
          onToggleWatched={toggleWatched}
        />
      )}

      {/* "New & Now Playing" Carousel Shelf */}
      {nowPlayingMovies && nowPlayingMovies.length > 0 && (
        <MovieCarousel
          title="New & Now Playing"
          subtitle="Latest releases currently in theatres & fresh from TMDB"
          movies={nowPlayingMovies}
          onSelectMovie={onSelectMovie}
          onWatchProviders={onWatchProviders}
          watchlist={watchlist}
          onToggleWatchlist={toggleWatchlist}
          watched={watched}
          onToggleWatched={toggleWatched}
        />
      )}

      {/* "Trending Web Series" Carousel Shelf */}
      {trendingSeries && trendingSeries.length > 0 && (
        <div className="mb-8">
          <MovieCarousel
            title="Trending Web Series"
            subtitle="Top rated television and streaming series with persistent episode tracking"
            movies={trendingSeries}
            onSelectMovie={(show) => (onSelectSeries ? onSelectSeries(show) : onSelectMovie(show))}
            onWatchProviders={onWatchProviders}
            watchlist={watchlist}
            onToggleWatchlist={toggleWatchlist}
            watched={watched}
            onToggleWatched={toggleWatched}
          />
        </div>
      )}

      {/* "Because You Watched..." Dynamic ML Recommendation Shelf */}
      {becauseWatchedMovies && becauseWatchedMovies.length > 0 && (
        <MovieCarousel
          title={`Because You Liked ${becauseMovieTitle || 'Sci-Fi'}`}
          subtitle="Direct content-based vector similarity calculated by our ML model"
          movies={becauseWatchedMovies}
          onSelectMovie={onSelectMovie}
          onWatchProviders={onWatchProviders}
          watchlist={watchlist}
          onToggleWatchlist={toggleWatchlist}
          watched={watched}
          onToggleWatched={toggleWatched}
        />
      )}

      {/* Curated Curated Rows */}
      {sections.map((section) => (
        <MovieCarousel
          key={section.id}
          title={section.title}
          subtitle={section.subtitle}
          movies={section.movies}
          onSelectMovie={onSelectMovie}
          onWatchProviders={onWatchProviders}
          watchlist={watchlist}
          onToggleWatchlist={toggleWatchlist}
          watched={watched}
          onToggleWatched={toggleWatched}
        />
      ))}

    </div>
  );
}
