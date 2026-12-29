import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  SlidersHorizontal,
  Heart,
  Eye,
  RefreshCw,
  Zap,
  Bot,
  Cpu,
  Database,
  Layers,
  CheckCircle2,
  X,
  Play,
  RotateCw,
  AlertCircle,
} from 'lucide-react';
import MovieCard from '../components/MovieCard';
import ForYouAIAgent from '../components/ForYouAIAgent';
import { api } from '../services/api';

export default function ForYouPage({
  onSelectMovie,
  onWatchProviders,
  watchlistState,
  onOpenOnboarding,
}) {
  const {
    watchlist,
    toggleWatchlist,
    liked,
    watched,
    disliked,
    favoriteGenres,
    mood,
    era,
    toggleWatched,
    modelTelemetry,
  } = watchlistState;

  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [activeView, setActiveView] = useState('feed'); // 'feed' | 'ai_agent'
  const [engineMode, setEngineMode] = useState('neural'); // 'neural' | 'vector'
  const [gpuMeta, setGpuMeta] = useState(null);
  const [isNeuralModalOpen, setIsNeuralModalOpen] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [trainingLog, setTrainingLog] = useState(null);
  const [trainingError, setTrainingError] = useState(null);
  const [activeModelType, setActiveModelType] = useState(null);

  // Load hardware / model status
  const fetchModelStatus = async () => {
    try {
      const res = await api.getModelStatus();
      if (res.success && res.data) {
        setGpuMeta(res.data);
      }
    } catch (err) {
      console.warn('Could not fetch model telemetry:', err);
    }
  };

  const fetchPersonalized = async (mode = engineMode) => {
    setLoading(true);
    setError(null);
    try {
      if (mode === 'neural') {
        const res = await api.getNeuralRecommendations({
          liked_ids: liked,
          watched_ids: watched,
          exclude_ids: watched,
          top_n: 18,
        });
        if (res.success) {
          setRecommendations(res.recommendations || []);
          setActiveModelType(res.model_type || null);
        } else {
          setError(res.error || 'Could not load recommendations.');
        }
      } else {
        const res = await api.retrainModel({
          liked_movie_ids: liked,
          watched_movie_ids: watched,
          disliked_movie_ids: disliked,
          watchlist_movie_ids: watchlist.map((m) => m.id),
          favorite_genres: favoriteGenres,
          mood: mood,
          era: era,
          count: 18,
        });
        if (res.success) {
          setRecommendations(res.recommendations || []);
          setActiveModelType('continuous_tfidf');
        } else {
          setError(res.error || 'Could not load vector recommendations.');
        }
      }
    } catch (err) {
      console.error('Error fetching personalized recommendations:', err);
      setError(err.message || 'Unable to connect to recommendation engine.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchModelStatus();
  }, []);

  useEffect(() => {
    fetchPersonalized(engineMode);
  }, [liked, watched, favoriteGenres, mood, era, engineMode]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchPersonalized(engineMode);
  };

  const handleRunLocalTraining = async () => {
    setIsTraining(true);
    setTrainingLog(null);
    setTrainingError(null);
    try {
      const res = await api.trainNeuralModel();
      if (res.success) {
        setTrainingLog(res.meta);
        await fetchModelStatus();
        await fetchPersonalized('neural');
      } else {
        setTrainingError(res.error || 'Training failed.');
      }
    } catch (err) {
      console.error('Local training failed:', err);
      setTrainingError(err.message || 'Training is unavailable on this host.');
    } finally {
      setIsTraining(false);
    }
  };

  // Close Model Lab modal on Escape
  useEffect(() => {
    if (!isNeuralModalOpen) return;
    const onKey = (e) => { if (e.key === 'Escape') setIsNeuralModalOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isNeuralModalOpen]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 animate-in fade-in duration-300">

      {/* View Switcher: Feed vs AI Agent */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-1.5 bg-white/90 p-1.5 rounded-2xl border border-slate-200 shadow-xs">
          <button
            onClick={() => setActiveView('feed')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeView === 'feed'
                ? 'bg-[#0b1220] text-white shadow-sm keep-white'
                : 'text-[#475569] hover:text-[#0b1220]'
            }`}
          >
            <Sparkles className="w-4 h-4 text-[#5eead4]" />
            <span>Personalized For You</span>
          </button>

          <button
            onClick={() => setActiveView('ai_agent')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
              activeView === 'ai_agent'
                ? 'btn-cobalt text-white keep-white'
                : 'text-[#475569] hover:text-[#0b1220]'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>Ask AI Matcher</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full uppercase font-extrabold ${activeView === 'ai_agent' ? 'bg-white/25 text-white' : 'bg-[#dbeafe] text-[#1d4ed8]'}`}>
              Top 10
            </span>
          </button>
        </div>

        {/* Runtime Telemetry Pill */}
        <button
          onClick={() => setIsNeuralModalOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-slate-200 hover:border-[#2563eb]/50 text-xs text-[#334155] hover:text-[#0b1220] shadow-xs transition-all cursor-pointer"
        >
          <Cpu className="w-4 h-4 text-[#2563eb]" />
          <span>
            <strong className="text-[#0b1220]">
              {gpuMeta?.backend_mode === 'numpy_embeddings' ? 'MovieLens 32M' : gpuMeta?.model_loaded ? 'Neural NCF' : 'TF-IDF Hybrid'}
            </strong> Engine
          </span>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${gpuMeta?.model_loaded ? 'bg-[#ccfbf1] text-[#0f766e]' : 'bg-amber-100 text-amber-800'}`}>
            {gpuMeta?.model_loaded ? 'Live' : 'Fallback'}
          </span>
        </button>
      </div>

      {/* VIEW 1: For You AI Agent */}
      {activeView === 'ai_agent' && (
        <ForYouAIAgent
          onSelectMovie={onSelectMovie}
          onWatchProviders={onWatchProviders}
          watchlistState={watchlistState}
        />
      )}

      {/* VIEW 2: Personalized Feed */}
      {activeView === 'feed' && (
        <>
          {/* Bright Frosted Engine Banner */}
          <div className="relative rounded-[28px] p-6 sm:p-8 glass-panel mb-10 overflow-hidden">
            <div className="absolute -top-20 right-0 w-72 h-72 bg-[#38bdf8]/16 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute -bottom-20 left-10 w-64 h-64 bg-[#2dd4bf]/16 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <button
                    onClick={() => setEngineMode('neural')}
                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                      engineMode === 'neural'
                        ? 'bg-[#2563eb] border-[#2563eb] text-white shadow-sm keep-white'
                        : 'bg-white border-slate-200 text-[#475569] hover:text-[#0b1220]'
                    }`}
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>{gpuMeta?.backend_mode === 'numpy_embeddings' ? 'MovieLens 32M Collaborative' : gpuMeta?.model_loaded ? 'Deep Neural NCF' : 'Collaborative (Fallback)'}</span>
                  </button>

                  <button
                    onClick={() => setEngineMode('vector')}
                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer border ${
                      engineMode === 'vector'
                        ? 'bg-[#0d9488] border-[#0d9488] text-white shadow-sm keep-white'
                        : 'bg-white border-slate-200 text-[#475569] hover:text-[#0b1220]'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>TF-IDF Content Similarity</span>
                  </button>
                </div>

                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0b1220] tracking-[-0.03em]">
                  Personalized Next to Watch
                </h1>

                <p className="text-xs sm:text-sm text-[#475569] mt-1 max-w-xl leading-relaxed font-medium">
                  {engineMode === 'neural'
                    ? (gpuMeta?.backend_mode === 'numpy_embeddings'
                      ? 'Scoring real MovieLens 32M latent embeddings (128-dim float16, pure NumPy) matched to your liked and watched titles.'
                      : 'Running TF-IDF cosine similarity fallback on cloud CPU.')
                    : (modelTelemetry?.taste_summary ||
                      'Updated after every movie interaction via TF-IDF vectorization and cosine similarity.')}
                </p>

                <div className="flex flex-wrap items-center gap-2 mt-4">
                  <span className="text-xs text-[#334155] bg-white px-3 py-1.5 rounded-full border border-slate-200 flex items-center gap-1.5 font-semibold shadow-xs">
                    <Heart className="w-3.5 h-3.5 text-[#2563eb]" />
                    <strong>{liked.length}</strong> Liked
                  </span>

                  <span className="text-xs text-[#334155] bg-white px-3 py-1.5 rounded-full border border-slate-200 flex items-center gap-1.5 font-semibold shadow-xs">
                    <Eye className="w-3.5 h-3.5 text-[#0d9488]" />
                    <strong>{watched.length}</strong> Watched (Filtered)
                  </span>

                  <span className="text-xs text-[#0f766e] bg-[#ccfbf1] px-3 py-1.5 rounded-full flex items-center gap-1.5 font-bold">
                    <Database className="w-3.5 h-3.5" />
                    MovieLens 32M Benchmark
                  </span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  aria-label="Recalculate recommendations"
                  className="p-3 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-[#334155] transition-colors cursor-pointer disabled:opacity-50 shadow-xs"
                  title="Recalculate AI Vectors"
                >
                  <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-[#2563eb]' : ''}`} />
                </button>

                <button
                  onClick={() => setIsNeuralModalOpen(true)}
                  className="px-4 py-2.5 rounded-full bg-white hover:bg-[#eff6ff] border border-slate-200 hover:border-[#2563eb]/45 text-[#1d4ed8] text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-xs whitespace-nowrap"
                >
                  <Cpu className="w-4 h-4" />
                  <span>Engine Details</span>
                </button>

                <button
                  onClick={onOpenOnboarding}
                  className="btn-ink px-4 py-2.5 rounded-full text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap keep-white"
                >
                  <SlidersHorizontal className="w-4 h-4 text-[#5eead4]" />
                  <span>Retune Quiz</span>
                </button>
              </div>
            </div>
          </div>

          {/* Grid of Recommendations */}
          <div>
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <div
                  className={`w-1.5 h-5 rounded-full ${
                    engineMode === 'neural' ? 'bg-[#38bdf8]' : 'bg-[#fbbf24]'
                  }`}
                />
                <h2 className="text-xl font-bold text-white tracking-tight">
                  {engineMode === 'neural'
                    ? 'Neural NCF Recommended Matches'
                    : 'Vector Space Recommended Matches'}
                </h2>
                <span className="text-xs text-[#94a3b8] font-medium ml-2">
                  ({recommendations.length} titles scored)
                </span>
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => (
                  <div key={i} className="aspect-[2/3] skeleton rounded-2xl" />
                ))}
              </div>
            ) : error ? (
              <div className="py-16 text-center bg-[#14141e] rounded-3xl border border-[#ef4444]/30 p-8 space-y-3">
                <AlertCircle className="w-10 h-10 text-[#2563eb] mx-auto" />
                <h3 className="text-base font-bold text-white">Recommendations Unavailable</h3>
                <p className="text-xs text-[#94a3b8] max-w-sm mx-auto">{error}</p>
                <button
                  onClick={() => fetchPersonalized(engineMode)}
                  className="px-5 py-2.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold shadow-md cursor-pointer inline-flex items-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
              </div>
            ) : recommendations.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
                {recommendations.map((movie) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    fullWidth
                    onSelect={onSelectMovie}
                    onWatchProviders={onWatchProviders}
                    inWatchlist={watchlist.some((m) => m.id === movie.id)}
                    onToggleWatchlist={toggleWatchlist}
                    isWatched={watched.includes(movie.id)}
                    onToggleWatched={toggleWatched}
                    similarityScore={movie.similarity_score}
                    recommendationReason={movie.recommendation_reason}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center bg-[#14141e] rounded-3xl border border-[#242434] p-8">
                <Sparkles className="w-10 h-10 text-[#64748b] mx-auto mb-3" />
                <h3 className="text-base font-bold text-white mb-1">
                  No Recommendations Generated
                </h3>
                <p className="text-xs text-[#94a3b8] max-w-sm mx-auto mb-4">
                  Take the quick MCQ quiz or like a movie to initialize your taste profile.
                </p>
                <button
                  onClick={onOpenOnboarding}
                  className="px-5 py-2.5 rounded-xl bg-[#2563eb] text-white text-xs font-bold shadow-md cursor-pointer"
                >
                  Start Personalization Quiz
                </button>
              </div>
            )}
          </div>
        </>
      )}

      {/* BRIGHT AI RECOMMENDATION ENGINE MODAL */}
      {isNeuralModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-md animate-in fade-in duration-200"
          onClick={(e) => { if (e.target === e.currentTarget) setIsNeuralModalOpen(false); }}
        >
          <div className="relative w-full max-w-2xl bg-white/96 backdrop-blur-2xl rounded-[28px] border border-white shadow-[0_36px_90px_-24px_rgba(11,18,32,0.3)] overflow-hidden p-6 sm:p-8">
            <button
              onClick={() => setIsNeuralModalOpen(false)}
              aria-label="Close engine details modal"
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-[#0b1220] text-[#475569] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563eb] to-[#0d9488] flex items-center justify-center text-white shadow-lg shadow-blue-500/20">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-[#0b1220]">AI Recommendation Engine</h2>
                <p className="text-xs text-[#64748b] font-medium">
                  Hybrid collaborative &amp; content-based ranking powered by MovieLens 32M
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Runtime Mode</p>
                <p className="text-xs font-extrabold text-[#1d4ed8] mt-1 truncate" title={gpuMeta?.gpu_device || 'Cloud CPU'}>
                  {gpuMeta?.backend_mode === 'numpy_embeddings' ? 'NumPy float16 (CPU)' : (gpuMeta?.device || 'CPU')}
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Active Engine</p>
                <p className="text-xs font-extrabold text-[#0b1220] mt-1 truncate">
                  {activeModelType === 'numpy_embeddings' ? 'MovieLens 32M' : activeModelType === 'pytorch_neumf' ? 'PyTorch NeuMF' : 'TF-IDF Content'}
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Dataset</p>
                <p className="text-xs font-extrabold text-[#0f766e] mt-1">
                  31.92M Ratings
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Embedding Dim</p>
                <p className="text-xs font-extrabold text-[#0b1220] mt-1">
                  {gpuMeta?.meta?.embedding_dim || 128} (GMF + MLP)
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Val RMSE</p>
                <p className="text-xs font-extrabold text-[#b45309] mt-1">
                  {gpuMeta?.meta?.final_val_rmse || '0.8114'}
                </p>
              </div>

              <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80">
                <p className="text-[10px] text-[#64748b] uppercase font-bold">Status</p>
                <p className="text-xs font-extrabold text-[#0f766e] mt-1 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {gpuMeta?.model_loaded ? 'Loaded Live' : 'TF-IDF Fallback'}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-gradient-to-br from-[#eff6ff] to-[#f0fdfa] border border-[#bfdbfe] mb-5">
              <h4 className="font-display text-xs font-bold text-[#0b1220] mb-1 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#2563eb]" />
                Dual-Tower Collaborative Architecture (NeuMF)
              </h4>
              <p className="text-xs text-[#334155] leading-relaxed font-medium">
                Trained on MovieLens 32M (~31.92M ratings) fusing Generalized Matrix Factorization (GMF) and MLP towers. Deployed as compact 10.3 MB float16 NumPy embeddings for fast, low-memory cloud inference alongside sparse TF-IDF content similarity.
              </p>
            </div>

            {gpuMeta?.backend_mode === 'pytorch_neumf' && (
              <div className="space-y-3">
                <button
                  onClick={handleRunLocalTraining}
                  disabled={isTraining}
                  className="btn-cobalt w-full py-3 px-4 rounded-full text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 keep-white"
                >
                  {isTraining ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" />
                      <span>Training Neural Model...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-white" />
                      <span>Retrain Neural Model Locally</span>
                    </>
                  )}
                </button>
                {trainingLog && (
                  <div className="p-3 bg-[#ecfdf5] border border-[#a7f3d0] rounded-xl text-xs text-[#047857] text-center font-semibold">
                    Training complete! Val RMSE: {trainingLog.final_val_rmse} in {trainingLog.training_time_sec}s.
                  </div>
                )}
                {trainingError && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 text-center font-semibold">
                    {trainingError}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
