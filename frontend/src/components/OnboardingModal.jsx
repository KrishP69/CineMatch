import React, { useState } from 'react';
import { X, Sparkles, Check, ArrowRight } from 'lucide-react';

const POPULAR_GENRES = [
  'Science Fiction', 'Action', 'Drama', 'Adventure', 'Comedy',
  'Crime', 'Thriller', 'Animation', 'Romance', 'Mystery', 'Horror', 'Family'
];

const SEED_MOVIES = [
  { id: 157336, title: 'Interstellar', year: 2014, poster: 'https://image.tmdb.org/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg' },
  { id: 27205, title: 'Inception', year: 2010, poster: 'https://image.tmdb.org/t/p/w500/oYuLEt3zVCKq57qu2F8dT7NIa6f.jpg' },
  { id: 155, title: 'The Dark Knight', year: 2008, poster: 'https://image.tmdb.org/t/p/w500/qJ2tW6WMUDux911r6m7haRef0WH.jpg' },
  { id: 496243, title: 'Parasite', year: 2019, poster: 'https://image.tmdb.org/t/p/w500/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg' },
  { id: 872585, title: 'Oppenheimer', year: 2023, poster: 'https://image.tmdb.org/t/p/w500/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg' },
  { id: 579974, title: 'RRR', year: 2022, poster: 'https://upload.wikimedia.org/wikipedia/en/d/d7/RRR_Poster.jpg' },
  { id: 324857, title: 'Spider-Verse', year: 2018, poster: 'https://image.tmdb.org/t/p/w500/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg' },
  { id: 438631, title: 'Dune', year: 2021, poster: 'https://image.tmdb.org/t/p/w500/d5NXSklXo0qyIYkgV94XAgMIckC.jpg' },
  { id: 313369, title: 'La La Land', year: 2016, poster: 'https://upload.wikimedia.org/wikipedia/en/a/ab/La_La_Land_%28film%29.png' },
];

export default function OnboardingModal({ isOpen, onClose, initialGenres = [], initialLiked = [], onComplete }) {
  const [selectedGenres, setSelectedGenres] = useState(initialGenres.length > 0 ? initialGenres : ['Science Fiction', 'Action', 'Drama']);
  const [selectedMovies, setSelectedMovies] = useState(initialLiked.length > 0 ? initialLiked : [157336, 27205]);
  const [step, setStep] = useState(1);

  if (!isOpen) return null;

  const toggleGenre = (genre) => {
    setSelectedGenres(prev => prev.includes(genre) ? prev.filter(g => g !== genre) : [...prev, genre]);
  };
  const toggleMovie = (id) => {
    setSelectedMovies(prev => prev.includes(id) ? prev.filter(m => m !== id) : [...prev, id]);
  };
  const handleFinish = () => {
    onComplete(selectedGenres, selectedMovies);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-xl bg-white/95 backdrop-blur-2xl border border-white rounded-[28px] shadow-[0_36px_90px_-24px_rgba(11,18,32,0.3)] p-6 sm:p-8 overflow-hidden">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-[#0b1220] text-[#475569] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#0d9488] mx-auto flex items-center justify-center mb-3 shadow-lg shadow-blue-500/25">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0b1220] tracking-[-0.03em]">
            {step === 1 ? 'Tune Your AI Taste Profile' : 'Pick Movies You Loved'}
          </h2>
          <p className="text-xs sm:text-sm text-[#64748b] mt-1 max-w-sm mx-auto font-medium">
            {step === 1
              ? 'Select your favorite genres to personalize recommendations.'
              : 'Pick 2 or 3 favorites to seed your taste vector.'}
          </p>
        </div>

        <div className="flex items-center justify-center gap-2 mb-6">
          <div className={`h-1.5 rounded-full transition-all ${step === 1 ? 'w-8 bg-[#2563eb]' : 'w-4 bg-slate-200'}`} />
          <div className={`h-1.5 rounded-full transition-all ${step === 2 ? 'w-8 bg-[#0d9488]' : 'w-4 bg-slate-200'}`} />
        </div>

        {step === 1 && (
          <div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-6">
              {POPULAR_GENRES.map((genre) => {
                const isSelected = selectedGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    onClick={() => toggleGenre(genre)}
                    className={`p-3 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#eff6ff] border-[#2563eb] text-[#1d4ed8] shadow-xs'
                        : 'bg-slate-50 hover:bg-white border-slate-200 text-[#334155]'
                    }`}
                  >
                    <span>{genre}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#2563eb] stroke-[3]" />}
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setStep(2)}
              disabled={selectedGenres.length === 0}
              className="btn-cobalt w-full py-3.5 px-4 rounded-full disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>Continue to Favorite Movies</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="grid grid-cols-3 gap-3 mb-6 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
              {SEED_MOVIES.map((movie) => {
                const isSelected = selectedMovies.includes(movie.id);
                return (
                  <div
                    key={movie.id}
                    onClick={() => toggleMovie(movie.id)}
                    className={`relative rounded-2xl overflow-hidden aspect-[2/3] border cursor-pointer group transition-all ${
                      isSelected
                        ? 'ring-2 ring-[#2563eb] ring-offset-2 border-transparent scale-98'
                        : 'border-slate-200 hover:border-[#2563eb]/50'
                    }`}
                  >
                    <img src={movie.poster} alt={movie.title} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220]/85 via-transparent to-transparent flex flex-col justify-end p-2">
                      <p className="font-display text-[11px] font-bold text-white line-clamp-1">{movie.title}</p>
                      <p className="text-[9px] text-slate-200">{movie.year}</p>
                    </div>
                    {isSelected && (
                      <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#2563eb] text-white flex items-center justify-center shadow">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setStep(1)}
                className="py-3 px-5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#334155] transition-colors cursor-pointer"
              >
                Back
              </button>
              <button
                onClick={handleFinish}
                className="btn-cobalt flex-grow py-3.5 px-4 rounded-full text-white font-bold text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>Save Taste &amp; Generate Feed</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
