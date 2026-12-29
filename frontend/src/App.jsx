import React, { useState, useEffect, useCallback, Suspense, lazy } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import DiscoverPage from './pages/DiscoverPage';
import CinemaAmbience3D from './components/CinemaAmbience3D';
import { useWatchlist } from './hooks/useWatchlist';
import { Zap } from 'lucide-react';

// Code-split secondary pages & heavy modals for smaller initial JS bundle
const SeriesPage = lazy(() => import('./pages/SeriesPage'));
const ForYouPage = lazy(() => import('./pages/ForYouPage'));
const GenresPage = lazy(() => import('./pages/GenresPage'));
const WatchlistPage = lazy(() => import('./pages/WatchlistPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const MovieDetailModal = lazy(() => import('./components/MovieDetailModal'));
const TVDetailModal = lazy(() => import('./components/TVDetailModal'));
const WhereToWatchModal = lazy(() => import('./components/WhereToWatchModal'));
const PersonalizationQuizModal = lazy(() => import('./components/PersonalizationQuizModal'));
const AuthModal = lazy(() => import('./components/AuthModal'));

const TAB_TO_PATH = {
  discover: '/',
  series: '/series',
  foryou: '/for-you',
  genres: '/genres',
  watchlist: '/watchlist',
  search: '/search',
};

function parseRoute(pathname, search) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search || '');

  const movieMatch = clean.match(/^\/movie\/(\d+)$/);
  if (movieMatch) {
    return { tab: 'discover', movieId: Number(movieMatch[1]), tvId: null, genre: 'All', query: '' };
  }
  const tvMatch = clean.match(/^\/(?:series|tv)\/(\d+)$/);
  if (tvMatch) {
    return { tab: 'series', movieId: null, tvId: Number(tvMatch[1]), genre: 'All', query: '' };
  }

  switch (clean) {
    case '/series':
      return { tab: 'series', movieId: null, tvId: null, genre: 'All', query: '' };
    case '/for-you':
      return { tab: 'foryou', movieId: null, tvId: null, genre: 'All', query: '' };
    case '/genres':
      return { tab: 'genres', movieId: null, tvId: null, genre: params.get('genre') || 'All', query: '' };
    case '/watchlist':
      return { tab: 'watchlist', movieId: null, tvId: null, genre: 'All', query: '' };
    case '/search':
      return { tab: 'search', movieId: null, tvId: null, genre: 'All', query: params.get('q') || '' };
    default:
      return { tab: 'discover', movieId: null, tvId: null, genre: 'All', query: '' };
  }
}

function PageFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="w-48 h-7 skeleton rounded-xl mb-6" />
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="aspect-[2/3] skeleton rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  const initialRoute = parseRoute(window.location.pathname, window.location.search);
  const [activeTab, setActiveTabState] = useState(initialRoute.tab);
  const [selectedMovieId, setSelectedMovieId] = useState(initialRoute.movieId);
  const [selectedTVId, setSelectedTVId] = useState(initialRoute.tvId);
  const [selectedOttMovie, setSelectedOttMovie] = useState(null);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeGenreFilter, setActiveGenreFilter] = useState(initialRoute.genre);
  const [searchQuery, setSearchQuery] = useState(initialRoute.query);

  const navigate = useCallback((path, replace = false) => {
    if (window.location.pathname + window.location.search === path) return;
    if (replace) window.history.replaceState({}, '', path);
    else window.history.pushState({}, '', path);
  }, []);

  const setActiveTab = useCallback((tab) => {
    setActiveTabState(tab);
    setSelectedMovieId(null);
    setSelectedTVId(null);
    navigate(TAB_TO_PATH[tab] || '/');
  }, [navigate]);

  // Sync browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      const next = parseRoute(window.location.pathname, window.location.search);
      setActiveTabState(next.tab);
      setSelectedMovieId(next.movieId);
      setSelectedTVId(next.tvId);
      setActiveGenreFilter(next.genre);
      setSearchQuery(next.query);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const watchlistState = useWatchlist();
  const {
    user,
    login,
    logout,
    watchlist,
    watched,
    liked,
    country,
    setCountry,
    hasOnboarded,
    favoriteGenres,
    modelTelemetry,
    trainingToast,
    completeOnboarding,
  } = watchlistState;

  // Show onboarding quiz on initial visit if user hasn't configured taste yet
  useEffect(() => {
    if (!hasOnboarded) {
      const timer = setTimeout(() => {
        setOnboardingOpen(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [hasOnboarded]);

  // Global keyboard shortcuts: Ctrl/Cmd+K -> search, Escape -> close top-most modal (LIFO stack!)
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('search');
        return;
      }
      if (e.key === 'Escape') {
        if (authModalOpen) {
          setAuthModalOpen(false);
        } else if (onboardingOpen) {
          setOnboardingOpen(false);
        } else if (selectedOttMovie) {
          setSelectedOttMovie(null);
        } else if (selectedTVId) {
          setSelectedTVId(null);
          navigate(TAB_TO_PATH[activeTab] || '/', true);
        } else if (selectedMovieId) {
          setSelectedMovieId(null);
          navigate(TAB_TO_PATH[activeTab] || '/', true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [authModalOpen, onboardingOpen, selectedOttMovie, selectedTVId, selectedMovieId, activeTab, navigate, setActiveTab]);

  const handleSelectMovie = (movie) => {
    if (movie.number_of_seasons || (movie.name && !movie.title)) {
      const tid = movie.tmdb_id || movie.id;
      setSelectedTVId(tid);
      setSelectedMovieId(null);
      navigate(`/series/${tid}`);
    } else {
      const mid = movie.id || movie.tmdb_id;
      setSelectedMovieId(mid);
      setSelectedTVId(null);
      navigate(`/movie/${mid}`);
    }
  };

  const handleSelectSeries = (show) => {
    const tid = show.tmdb_id || show.id;
    setSelectedTVId(tid);
    setSelectedMovieId(null);
    navigate(`/series/${tid}`);
  };

  const handleCloseMovieModal = () => {
    setSelectedMovieId(null);
    navigate(TAB_TO_PATH[activeTab] || '/', true);
  };

  const handleCloseTVModal = () => {
    setSelectedTVId(null);
    navigate(TAB_TO_PATH[activeTab] || '/', true);
  };

  const handleWatchProviders = (movie) => {
    setSelectedOttMovie(movie);
  };

  const handleOpenSearch = () => {
    setActiveTab('search');
  };

  const handleOpenGenre = (genreName) => {
    setActiveGenreFilter(genreName);
    setActiveTabState('genres');
    navigate(`/genres?genre=${encodeURIComponent(genreName)}`);
  };

  return (
    <div className="min-h-screen bg-transparent text-[#0b1220] flex flex-col font-sans selection:bg-[#2563eb] selection:text-white relative overflow-x-clip">

      {/* Global Interactive 3D Particle & Aperture Ring Ambience */}
      <CinemaAmbience3D />
      <div className="cinema-grain" aria-hidden="true" />

      <div className="relative z-10 flex flex-col min-h-screen">
      {/* Top Navigation Bar */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenSearch={handleOpenSearch}
        watchlistCount={watchlist.length}
        country={country}
        setCountry={setCountry}
        onOpenOnboarding={() => setOnboardingOpen(true)}
        user={user}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-grow">
        <Suspense fallback={<PageFallback />}>
          {activeTab === 'discover' && (
            <DiscoverPage
              onSelectMovie={handleSelectMovie}
              onSelectSeries={handleSelectSeries}
              onWatchProviders={handleWatchProviders}
              watchlistState={watchlistState}
              onOpenGenre={handleOpenGenre}
            />
          )}

          {activeTab === 'series' && (
            <div className="bright-scope">
            <SeriesPage
              onSelectSeries={handleSelectSeries}
              onWatchProviders={handleWatchProviders}
              watchlistState={watchlistState}
            />
            </div>
          )}

          {activeTab === 'foryou' && (
            <div className="bright-scope">
            <ForYouPage
              onSelectMovie={handleSelectMovie}
              onWatchProviders={handleWatchProviders}
              watchlistState={watchlistState}
              onOpenOnboarding={() => setOnboardingOpen(true)}
            />
            </div>
          )}

          {activeTab === 'genres' && (
            <div className="bright-scope">
            <GenresPage
              initialGenre={activeGenreFilter}
              onSelectMovie={handleSelectMovie}
              onWatchProviders={handleWatchProviders}
              watchlistState={watchlistState}
            />
            </div>
          )}

          {activeTab === 'watchlist' && (
            <div className="bright-scope">
            <WatchlistPage
              onSelectMovie={handleSelectMovie}
              onWatchProviders={handleWatchProviders}
              watchlistState={watchlistState}
              onNavigateDiscover={() => setActiveTab('discover')}
              onNavigateSeries={() => setActiveTab('series')}
            />
            </div>
          )}

          {activeTab === 'search' && (
            <div className="bright-scope">
            <SearchPage
              initialQuery={searchQuery}
              onSelectMovie={handleSelectMovie}
              onWatchProviders={handleWatchProviders}
              watchlistState={watchlistState}
            />
            </div>
          )}
        </Suspense>
      </main>

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        {selectedMovieId && (
          <MovieDetailModal
            movieId={selectedMovieId}
            onClose={handleCloseMovieModal}
            country={country}
            setCountry={setCountry}
            watchlist={watchlistState.watchlist}
            onToggleWatchlist={watchlistState.toggleWatchlist}
            watched={watchlistState.watched}
            onToggleWatched={watchlistState.toggleWatched}
            liked={watchlistState.liked}
            onToggleLiked={watchlistState.toggleLiked}
            onSelectMovie={(movie) => handleSelectMovie(movie)}
            onWatchProviders={handleWatchProviders}
            user={user}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {selectedTVId && (
          <TVDetailModal
            tvId={selectedTVId}
            onClose={handleCloseTVModal}
            country={country}
            setCountry={setCountry}
            user={user}
            onOpenAuth={() => setAuthModalOpen(true)}
            onWatchProviders={handleWatchProviders}
          />
        )}

        {selectedOttMovie && (
          <WhereToWatchModal
            movie={selectedOttMovie}
            onClose={() => setSelectedOttMovie(null)}
            country={country}
            setCountry={setCountry}
          />
        )}

        {authModalOpen && (
          <AuthModal
            isOpen={authModalOpen}
            onClose={() => setAuthModalOpen(false)}
            user={user}
            onLoginSuccess={(userData) => login(userData)}
            onLogout={logout}
            onOpenMCQ={() => setOnboardingOpen(true)}
            stats={{
              watchlistCount: watchlist.length,
              watchedCount: watched.length,
              likedCount: liked.length,
            }}
            modelTelemetry={modelTelemetry}
          />
        )}

        {onboardingOpen && (
          <PersonalizationQuizModal
            isOpen={onboardingOpen}
            onClose={() => setOnboardingOpen(false)}
            initialGenres={favoriteGenres}
            watchedIds={watched}
            onComplete={completeOnboarding}
            onSelectMovie={handleSelectMovie}
            onWatchProviders={handleWatchProviders}
          />
        )}
      </Suspense>

      {/* Continuous Learning Retraining Floating Toast */}
      {trainingToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-white/95 border border-indigo-200 text-[#0f172a] text-xs font-semibold shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-5 duration-300">
          <div className="w-6 h-6 rounded-lg bg-indigo-100 flex items-center justify-center">
            <Zap className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
          </div>
          <span>{trainingToast.message}</span>
        </div>
      )}

      {/* Footer */}
      <Footer onOpenOnboarding={() => setOnboardingOpen(true)} />
      </div>

    </div>
  );
}
