import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import MovieCard from './MovieCard';

export default function MovieCarousel({
  title,
  subtitle,
  movies = [],
  onSelectMovie,
  onWatchProviders,
  watchlist = [],
  onToggleWatchlist,
  watched = [],
  onToggleWatched,
}) {
  const scrollRef = useRef(null);

  const scroll = (direction) => {
    if (scrollRef.current) {
      const scrollAmount = direction === 'left' ? -680 : 680;
      scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };

  if (!movies || movies.length === 0) return null;

  return (
    <section className="mb-10 relative group">
      {/* Section Header */}
      <div className="flex items-end justify-between mb-2 px-1">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#f43f5e] to-[#f97316] shadow-[0_4px_12px_rgba(244,63,94,0.45)]" />
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0f172a] tracking-tight">
              {title}
            </h2>
          </div>
          {subtitle && (
            <p className="text-xs sm:text-[13px] text-[#64748b] mt-1 ml-4 font-medium">
              {subtitle}
            </p>
          )}
        </div>

        {/* Clean Elevated Circular Scroll Controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => scroll('left')}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#f43f5e] border border-slate-200 hover:border-[#f43f5e] text-[#0f172a] hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-sm hover:shadow-md hover:scale-105 active:scale-95"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll('right')}
            className="w-9 h-9 rounded-full bg-white hover:bg-[#f43f5e] border border-slate-200 hover:border-[#f43f5e] text-[#0f172a] hover:text-white flex items-center justify-center transition-all cursor-pointer shadow-sm hover:shadow-md hover:scale-105 active:scale-95"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal 3D Scroll Track */}
      <div
        ref={scrollRef}
        className="carousel-mask flex items-stretch gap-4 sm:gap-5 overflow-x-auto no-scrollbar py-5 px-2 scroll-smooth"
      >
        {movies.map((movie) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            onSelect={onSelectMovie}
            onWatchProviders={onWatchProviders}
            inWatchlist={watchlist.some(m => m.id === movie.id)}
            onToggleWatchlist={onToggleWatchlist}
            isWatched={watched.includes(movie.id)}
            onToggleWatched={onToggleWatched}
            similarityScore={movie.similarity_score}
            recommendationReason={movie.recommendation_reason}
          />
        ))}
      </div>
    </section>
  );
}
