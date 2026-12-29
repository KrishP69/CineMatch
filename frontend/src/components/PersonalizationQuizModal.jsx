import React, { useState } from 'react';
import { X, Sparkles, ArrowRight, ArrowLeft, Check, Film } from 'lucide-react';
import { api } from '../services/api';

const POPULAR_ANCHORS = [
  { id: 157336, title: 'Interstellar', type: 'Movie', desc: 'Space exploration & time dilation', poster: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg' },
  { id: 579974, title: 'RRR', type: 'Movie', desc: 'Epic revolution, high emotion & action', poster: 'https://upload.wikimedia.org/wikipedia/en/d/d7/RRR_Poster.jpg' },
  { id: 27205, title: 'Inception', type: 'Movie', desc: 'Mind-bending dream architecture', poster: 'https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg' },
  { id: 155, title: 'The Dark Knight', type: 'Movie', desc: 'Gritty psychological crime duel', poster: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg' },
  { id: 496243, title: 'Parasite', type: 'Movie', desc: 'Sharp social satire & thriller', poster: 'https://image.tmdb.org/t/p/w500/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg' },
  { id: 872585, title: 'Oppenheimer', type: 'Movie', desc: 'Historical tension & moral drama', poster: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg' },
  { id: 20453, title: '3 Idiots', type: 'Movie', desc: 'Heartwarming friendship & comedy', poster: 'https://upload.wikimedia.org/wikipedia/en/d/df/3_idiots_poster.jpg' },
  { id: 313369, title: 'La La Land', type: 'Movie', desc: 'Vibrant romance & bittersweet passion', poster: 'https://upload.wikimedia.org/wikipedia/en/a/ab/La_La_Land_%28film%29.png' },
];

const GENRE_OPTIONS = [
  { name: 'Science Fiction', icon: '🚀' },
  { name: 'Action', icon: '💥' },
  { name: 'Drama', icon: '🎭' },
  { name: 'Crime', icon: '🕵️' },
  { name: 'Thriller', icon: '⚡' },
  { name: 'Comedy', icon: '😂' },
  { name: 'Romance', icon: '💫' },
  { name: 'Mystery', icon: '🔍' },
  { name: 'Animation', icon: '🎨' },
  { name: 'Adventure', icon: '🗺️' },
  { name: 'Horror', icon: '🕯️' },
  { name: 'History', icon: '📜' },
];

const MOOD_OPTIONS = [
  { id: 'Mind-Bending & Complex', label: 'Mind-Bending & Complex', icon: '🧠', desc: 'Plot twists, non-linear mysteries, deep cerebral puzzles' },
  { id: 'Comfort & Feel-Good', label: 'Comfort & Feel-Good', icon: '☕', desc: 'Warm, uplifting, stress-free laughs and great vibes' },
  { id: 'Dark, Gritty & Atmospheric', label: 'Dark, Gritty & Atmospheric', icon: '🌑', desc: 'Noir aesthetics, high stakes, tension and suspense' },
  { id: 'High-Octane Adrenaline', label: 'High-Octane Adrenaline', icon: '⚡', desc: 'Explosive spectacle, edge-of-your-seat momentum' },
  { id: 'Emotional & Profound', label: 'Emotional & Profound', icon: '💎', desc: 'Moving character journeys, thought-provoking themes' },
];

const ERA_PACING_OPTIONS = [
  { id: 'Modern Blockbusters', label: 'Modern Blockbusters (2015 – Present)', icon: '🌟', desc: 'State-of-the-art visuals, dynamic modern storytelling' },
  { id: 'Golden Era 2000s & 90s', label: 'Golden Era Classics (1990 – 2014)', icon: '🎞️', desc: 'Peak storytelling depth with beloved iconic classics' },
  { id: 'Fast-Paced Rollercoaster', label: 'Fast-Paced & Punchy', icon: '⚡', desc: 'Tight pacing, quick momentum, zero filler' },
  { id: 'Slow-Burn Masterpiece', label: 'Slow-Burn Cinematic Depth', icon: '🕯️', desc: 'Rich world-building, patient build-up and massive payoffs' },
];

export default function PersonalizationQuizModal({
  isOpen,
  onClose,
  initialGenres = [],
  watchedIds = [],
  onComplete,
  onSelectMovie,
}) {
  const [step, setStep] = useState(1);
  const [lastWatched, setLastWatched] = useState('Interstellar');
  const [customLastWatched, setCustomLastWatched] = useState('');
  const [selectedGenres, setSelectedGenres] = useState(
    initialGenres.length > 0 ? initialGenres : ['Science Fiction', 'Action', 'Drama']
  );
  const [selectedMood, setSelectedMood] = useState('Mind-Bending & Complex');
  const [selectedEra, setSelectedEra] = useState('Modern Blockbusters');

  const [loading, setLoading] = useState(false);
  const [quizResults, setQuizResults] = useState(null);

  if (!isOpen) return null;

  const toggleGenre = (genre) => {
    setSelectedGenres(prev =>
      prev.includes(genre)
        ? prev.length > 1 ? prev.filter(g => g !== genre) : prev
        : [...prev, genre]
    );
  };

  const handleNext = () => {
    if (step < 4) {
      setStep(step + 1);
    } else {
      handleGenerateRecommendations();
    }
  };

  const handleGenerateRecommendations = async () => {
    setLoading(true);
    setStep(5);
    const anchorValue = customLastWatched.trim() || lastWatched;

    try {
      const res = await api.submitOnboardingMCQ({
        last_watched: anchorValue,
        genres: selectedGenres,
        mood: selectedMood,
        era_pacing: selectedEra,
        already_watched_ids: watchedIds,
        count: 10,
      });

      if (res.success && res.data) {
        setQuizResults(res.data);
      }
    } catch (e) {
      console.error('MCQ quiz error:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleFinishAndSave = () => {
    const anchorObj = POPULAR_ANCHORS.find(a => a.title.toLowerCase() === lastWatched.toLowerCase());
    const likedIds = anchorObj ? [anchorObj.id] : [];
    onComplete(selectedGenres, likedIds, selectedMood, selectedEra);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/35 backdrop-blur-md animate-in fade-in duration-200"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative w-full max-w-3xl bg-white/95 backdrop-blur-2xl rounded-[30px] border border-white shadow-[0_40px_100px_-24px_rgba(11,18,32,0.32),0_0_0_1px_rgba(11,18,32,0.06)] overflow-hidden flex flex-col max-h-[90vh]">

        {/* Soft Daylight Mesh Auras */}
        <div className="absolute -top-28 -right-28 w-72 h-72 bg-[#38bdf8]/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-28 -left-28 w-72 h-72 bg-[#2dd4bf]/20 rounded-full blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="px-6 py-4.5 border-b border-slate-200/80 flex items-center justify-between relative z-10 bg-white/75">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#0d9488] flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(37,99,235,0.6)] ring-1 ring-inset ring-white/40">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0b1220] tracking-[-0.02em]">
                AI Taste Personalization
              </h2>
              <p className="text-[11px] text-[#64748b] font-medium">
                {step <= 4 ? `Step ${step} of 4 · Calibrating MovieLens & TF-IDF profile` : 'Your tailored watchlist picks'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-[#0b1220] text-[#475569] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cobalt → Teal Progress Bar */}
        {step <= 4 && (
          <div className="w-full bg-slate-100 h-1.5 relative z-10">
            <div
              className="bg-gradient-to-r from-[#2563eb] via-[#4f46e5] to-[#0d9488] h-full transition-all duration-300 rounded-r-full"
              style={{ width: `${(step / 4) * 100}%` }}
            />
          </div>
        )}

        {/* Scrollable Content */}
        <div className="px-6 py-4 overflow-y-auto custom-scrollbar flex-grow relative z-10">

          {/* STEP 1: Anchor Title */}
          {step === 1 && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-3.5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#1d4ed8] bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 rounded-full uppercase tracking-[0.12em]">
                  Question 1 / 4
                </span>
                <h3 className="font-display text-lg sm:text-xl font-bold text-[#0b1220] tracking-[-0.03em] mt-1.5">
                  Which movie or series did you love most recently?
                </h3>
                <p className="text-xs text-[#475569] mt-0.5 font-medium">
                  We anchor your recommendations around its director, themes, and storytelling tone.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3.5 perspective-1200">
                {POPULAR_ANCHORS.map((m) => {
                  const isSelected = !customLastWatched && lastWatched.toLowerCase() === m.title.toLowerCase();
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setLastWatched(m.title);
                        setCustomLastWatched('');
                      }}
                      className={`group relative rounded-2xl overflow-hidden text-left transition-all duration-200 cursor-pointer flex flex-col justify-between aspect-[4/5] p-2.5 bg-slate-800 ${
                        isSelected
                          ? 'ring-2 ring-[#2563eb] ring-offset-2 ring-offset-white shadow-[0_18px_36px_-12px_rgba(37,99,235,0.45)] -translate-y-1'
                          : 'border border-slate-200 shadow-sm hover:shadow-[0_16px_30px_-14px_rgba(11,18,32,0.28)] hover:-translate-y-1'
                      }`}
                    >
                      <img
                        src={m.poster}
                        alt={m.title}
                        onError={(e) => {
                          e.currentTarget.style.opacity = '0';
                        }}
                        className="absolute inset-0 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220]/90 via-[#0b1220]/30 to-[#0b1220]/10" />

                      <div className="relative z-10 flex items-center justify-end">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                          isSelected
                            ? 'bg-[#2563eb] text-white shadow-md scale-105'
                            : 'bg-white/25 backdrop-blur-md border border-white/40 text-transparent'
                        }`}>
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      </div>

                      <div className="relative z-10">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-[8.5px] font-bold uppercase tracking-wider text-white bg-white/20 backdrop-blur-md border border-white/25 px-1.5 py-0.5 rounded shrink-0">
                            {m.type}
                          </span>
                        </div>
                        <h4 className="font-display text-xs font-bold text-white line-clamp-1 drop-shadow">
                          {m.title}
                        </h4>
                        <p className="text-[10px] text-slate-200 line-clamp-2 leading-tight opacity-95">
                          {m.desc}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                <label htmlFor="quiz-custom-title" className="block text-xs font-bold text-[#334155] mb-1.5">
                  Or enter any custom movie or series title:
                </label>
                <input
                  id="quiz-custom-title"
                  name="custom_last_watched"
                  aria-label="Custom movie or series title"
                  type="text"
                  placeholder="e.g. Breaking Bad, Dune 2, Succession, Dark, Shutter Island..."
                  value={customLastWatched}
                  onChange={(e) => setCustomLastWatched(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm text-[#0b1220] placeholder-[#94a3b8] focus:outline-none focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15 transition-all"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Favorite Genres */}
          {step === 2 && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#0f766e] bg-[#ccfbf1] px-2.5 py-0.5 rounded-full uppercase tracking-[0.12em]">
                  Question 2 / 4
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0b1220] tracking-[-0.03em] mt-2">
                  Which genres define your taste?
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] mt-1 font-medium">
                  Select all that apply — these shape your baseline vector space.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {GENRE_OPTIONS.map((g) => {
                  const isSelected = selectedGenres.includes(g.name);
                  return (
                    <button
                      key={g.name}
                      type="button"
                      onClick={() => toggleGenre(g.name)}
                      className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isSelected
                          ? 'border-[#2563eb] bg-[#eff6ff] shadow-[0_10px_22px_-12px_rgba(37,99,235,0.4)] -translate-y-0.5'
                          : 'border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-lg shrink-0">{g.icon}</span>
                        <span className="text-xs font-bold text-[#0b1220] whitespace-nowrap">{g.name}</span>
                      </div>
                      <div className={`w-4.5 h-4.5 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#2563eb] text-white' : 'border border-slate-300'
                      }`}>
                        {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Mood */}
          {step === 3 && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#1d4ed8] bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 rounded-full uppercase tracking-[0.12em]">
                  Question 3 / 4
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0b1220] tracking-[-0.03em] mt-2">
                  What mood or vibe are you craving right now?
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] mt-1 font-medium">
                  Applies contextual weighting to tonight's recommendations.
                </p>
              </div>

              <div className="space-y-2.5">
                {MOOD_OPTIONS.map((m) => {
                  const isSelected = selectedMood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMood(m.id)}
                      className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-[#2563eb] bg-[#eff6ff] shadow-[0_12px_24px_-14px_rgba(37,99,235,0.4)]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-xl">
                          {m.icon}
                        </span>
                        <div>
                          <h4 className="font-display text-sm font-bold text-[#0b1220]">{m.label}</h4>
                          <p className="text-xs text-[#64748b] font-medium">{m.desc}</p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#2563eb] text-white' : 'border border-slate-300'
                      }`}>
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Era & Pacing */}
          {step === 4 && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-5">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold text-[#0f766e] bg-[#ccfbf1] px-2.5 py-0.5 rounded-full uppercase tracking-[0.12em]">
                  Question 4 / 4
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-bold text-[#0b1220] tracking-[-0.03em] mt-2">
                  Which era or pacing hits the spot?
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] mt-1 font-medium">
                  Calibrate the cinematic rhythm of your recommendations.
                </p>
              </div>

              <div className="space-y-2.5">
                {ERA_PACING_OPTIONS.map((opt) => {
                  const isSelected = selectedEra === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedEra(opt.id)}
                      className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                        isSelected
                          ? 'border-[#0d9488] bg-[#f0fdfa] shadow-[0_12px_24px_-14px_rgba(13,148,136,0.4)]'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <span className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-xl">
                          {opt.icon}
                        </span>
                        <div>
                          <h4 className="font-display text-sm font-bold text-[#0b1220]">{opt.label}</h4>
                          <p className="text-xs text-[#64748b] font-medium">{opt.desc}</p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-[#0d9488] text-white' : 'border border-slate-300'
                      }`}>
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: Results */}
          {step === 5 && (
            <div className="animate-in fade-in duration-300">
              {loading ? (
                <div className="py-20 text-center">
                  <div className="w-14 h-14 rounded-full border-4 border-slate-200 border-t-[#2563eb] animate-spin mx-auto mb-4" />
                  <h3 className="font-display text-lg font-bold text-[#0b1220]">Synthesizing Your AI Profile…</h3>
                  <p className="text-xs text-[#64748b] mt-1 max-w-sm mx-auto">
                    Scoring candidates with TF-IDF vectors &amp; cosine similarity.
                  </p>
                </div>
              ) : quizResults ? (
                <div>
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-[#eff6ff] to-[#f0fdfa] border border-[#bfdbfe] mb-6">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-[#1d4ed8] flex items-center gap-1.5 uppercase tracking-wide">
                        <Sparkles className="w-3.5 h-3.5" />
                        Profile Calibrated
                      </span>
                      <span className="text-[10px] bg-[#0d9488] text-white font-mono font-bold px-2 py-0.5 rounded-full">
                        {quizResults.model_telemetry?.model_version || 'Ready'}
                      </span>
                    </div>
                    <p className="text-xs text-[#334155] font-medium leading-relaxed">
                      {quizResults.model_telemetry?.taste_summary}
                    </p>
                  </div>

                  <div className="mb-6">
                    <h4 className="font-display text-base font-bold text-[#0b1220] mb-1 flex items-center gap-2">
                      <span className="w-1.5 h-5 bg-gradient-to-b from-[#2563eb] to-[#0d9488] rounded-full" />
                      Top Picks For Tonight
                    </h4>
                    <p className="text-xs text-[#64748b] mb-3 font-medium">
                      Matched to your anchor, genres, and mood.
                    </p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                      {quizResults.next_to_watch?.slice(0, 5).map((m) => (
                        <div
                          key={m.id}
                          onClick={() => { onClose(); onSelectMovie(m); }}
                          className="group bg-white rounded-2xl overflow-hidden border border-slate-200 hover:border-[#2563eb] shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex flex-col p-1.5"
                        >
                          <div className="relative aspect-[2/3] rounded-xl overflow-hidden mb-2 bg-slate-800">
                            <img
                              src={m.poster_path}
                              alt={m.title}
                              onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='450' viewBox='0 0 300 450'><rect width='300' height='450' fill='#1e293b'/><text x='150' y='215' fill='#94a3b8' font-family='sans-serif' font-size='18' text-anchor='middle'>Poster</text><text x='150' y='240' fill='#64748b' font-family='sans-serif' font-size='14' text-anchor='middle'>Unavailable</text></svg>`);
                              }}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                            {m.similarity_score && (
                              <div className="absolute top-1.5 right-1.5 bg-gradient-to-r from-[#2563eb] to-[#0d9488] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded shadow">
                                {Math.round(m.similarity_score * 100)}%
                              </div>
                            )}
                          </div>
                          <h5 className="font-display text-xs font-bold text-[#0b1220] line-clamp-1 group-hover:text-[#2563eb] transition-colors px-0.5">
                            {m.title}
                          </h5>
                          <p className="text-[10px] text-[#64748b] font-semibold px-0.5 pb-1">
                            ★ {Number(m.vote_average || 8).toFixed(1)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {quizResults.because_you_watched?.length > 0 && (
                    <div className="mb-2">
                      <h4 className="font-display text-sm font-bold text-[#0b1220] mb-2.5 flex items-center gap-2">
                        <Film className="w-4 h-4 text-[#0d9488]" />
                        Because You Liked {quizResults.anchor_movie?.title}
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                        {quizResults.because_you_watched.slice(0, 5).map((m) => (
                          <div
                            key={m.id}
                            onClick={() => { onClose(); onSelectMovie(m); }}
                            className="bg-white rounded-2xl overflow-hidden border border-slate-200 hover:border-[#0d9488] shadow-sm hover:-translate-y-0.5 transition-all cursor-pointer p-1.5 flex flex-col"
                          >
                            <div className="aspect-[2/3] rounded-xl overflow-hidden mb-2 bg-slate-800">
                              <img
                                src={m.poster_path}
                                alt={m.title}
                                onError={(e) => {
                                  e.currentTarget.onerror = null;
                                  e.currentTarget.src = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='300' height='450' viewBox='0 0 300 450'><rect width='300' height='450' fill='#1e293b'/><text x='150' y='215' fill='#94a3b8' font-family='sans-serif' font-size='18' text-anchor='middle'>Poster</text><text x='150' y='240' fill='#64748b' font-family='sans-serif' font-size='14' text-anchor='middle'>Unavailable</text></svg>`);
                                }}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <h5 className="font-display text-xs font-bold text-[#0b1220] line-clamp-1 px-0.5">{m.title}</h5>
                            <p className="text-[10px] text-[#64748b] font-semibold px-0.5 pb-1">★ {Number(m.vote_average || 8).toFixed(1)}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200/80 flex items-center justify-between gap-3 relative z-10 bg-slate-50/90">
          {step > 1 && step <= 4 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-4 py-2.5 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-[#334155] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          ) : (
            <button
              onClick={onClose}
              className="text-xs font-semibold text-[#64748b] hover:text-[#0b1220] cursor-pointer px-2 py-1 whitespace-nowrap shrink-0"
            >
              Skip for now
            </button>
          )}

          {step <= 4 ? (
            <button
              onClick={handleNext}
              className="btn-cobalt px-6 py-2.5 rounded-full text-white text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>{step === 4 ? 'Generate My Picks' : 'Next Step'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleFinishAndSave}
              className="btn-ink w-full py-3 rounded-full text-white text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 text-[#5eead4]" />
              Save Taste Profile &amp; Explore
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
