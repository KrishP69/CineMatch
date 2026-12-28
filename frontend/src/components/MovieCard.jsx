import React, { useState, useRef } from 'react';
import { Star, Plus, Check, Tv, Info, Film, Eye } from 'lucide-react';

const TODAY_ISO = new Date().toISOString().slice(0, 10);

export default function MovieCard({
  movie,
  onSelect,
  onWatchProviders,
  inWatchlist,
  onToggleWatchlist,
  isWatched,
  onToggleWatched,
  similarityScore,
  recommendationReason,
  fullWidth = false,
}) {
  const cardRef = useRef(null);
  const [imgError, setImgError] = useState(false);
  const [useBackdropFallback, setUseBackdropFallback] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });

  if (!movie) return null;

  const title = movie.title || movie.name || 'Untitled';
  const numericRating = movie.vote_average != null ? Number(movie.vote_average) : (movie.tmdb_rating != null ? Number(movie.tmdb_rating) : null);
  const rating = numericRating != null && numericRating > 0 ? numericRating.toFixed(1) : null;
  const year = movie.release_year || (movie.release_date ? movie.release_date.split('-')[0] : (movie.first_air_date ? movie.first_air_date.split('-')[0] : ''));
  const primaryGenre = Array.isArray(movie.genres) && movie.genres.length > 0 ? (typeof movie.genres[0] === 'object' ? movie.genres[0].name : movie.genres[0]) : '';
  const matchPct = similarityScore ? Math.round(similarityScore * 100) : null;
  const isTV = Boolean(movie.number_of_seasons || movie.first_air_date || (movie.name && !movie.title));
  const releaseDateStr = movie.release_date || movie.first_air_date || '';
  const isUpcoming = Boolean(movie.is_upcoming || (!isTV && releaseDateStr && releaseDateStr > TODAY_ISO));
  const formattedReleaseDate = (() => {
    if (!releaseDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDateStr)) return null;
    const d = new Date(`${releaseDateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return releaseDateStr;
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  })();
  const shortReleaseBadge = (() => {
    if (!releaseDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(releaseDateStr)) return 'SOON';
    const d = new Date(`${releaseDateStr}T00:00:00`);
    if (Number.isNaN(d.getTime())) return 'SOON';
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).toUpperCase();
  })();

  const formatImg = (path, size = 'w500') => {
    if (!path) return null;
    if (path.startsWith('http')) return path;
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `https://image.tmdb.org/t/p/${size}${clean}`;
  };

  const rawPoster = !useBackdropFallback ? (movie.poster_path || movie.backdrop_path) : (movie.backdrop_path || movie.poster_path);
  const currentPoster = formatImg(rawPoster, useBackdropFallback ? 'original' : 'w500');

  const handleImageError = () => {
    if (!useBackdropFallback && movie.backdrop_path && movie.backdrop_path !== movie.poster_path) {
      setUseBackdropFallback(true);
    } else {
      setImgError(true);
    }
  };

  const handlePointerMove = (e) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
    setTilt({
      rx: Number((-(py - 0.5) * 14).toFixed(2)),
      ry: Number(((px - 0.5) * 14).toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      hovering: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  };

  return (
    <div
      className={`perspective-1200 ${fullWidth ? 'w-full' : 'flex-shrink-0 w-[176px] sm:w-[202px] md:w-[222px]'}`}
    >
      <div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          transform: tilt.hovering
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-6px) scale3d(1.03, 1.03, 1.03)`
            : 'rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1, 1, 1)',
          transition: tilt.hovering
            ? 'transform 110ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 220ms ease, border-color 220ms ease'
            : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease, border-color 300ms ease',
        }}
        className={`group relative preserve-3d rounded-[20px] bg-[#11111c]/90 backdrop-blur-md border flex flex-col overflow-hidden cursor-pointer select-none h-full ${
          tilt.hovering
            ? 'border-[#f43f5e]/60 shadow-[0_26px_55px_-16px_rgba(0,0,0,0.92),0_0_28px_-8px_rgba(244,63,94,0.4)] z-20'
            : 'border-white/[0.08] shadow-[0_14px_34px_-16px_rgba(0,0,0,0.8)]'
        }`}
      >
        {/* Top Rim Specular Line */}
        <div className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent z-30 opacity-60 group-hover:opacity-100 transition-opacity" />

        {/* Poster Image Container */}
        <div
          className="relative w-full aspect-[2/3] overflow-hidden bg-[#141422]"
          onClick={() => onSelect(movie)}
        >
          {!imgError && currentPoster ? (
            <img
              src={currentPoster}
              alt={title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-108"
              onError={handleImageError}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#161626] via-[#1f1f34] to-[#11111c] text-center">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.06] border border-white/10 flex items-center justify-center mb-2.5">
                {isTV ? <Tv className="w-6 h-6 text-[#818cf8]" /> : <Film className="w-6 h-6 text-[#fb7185]" />}
              </div>
              <p className="text-xs font-semibold text-[#e2e8f0] line-clamp-3">{title}</p>
            </div>
          )}

          {/* Holographic 3D Specular Glare Sweep */}
          <div
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
            style={{
              opacity: tilt.hovering ? 0.5 : 0,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.34), rgba(244,63,94,0.08) 38%, transparent 66%)`,
              mixBlendMode: 'screen',
            }}
          />

          {/* Gradient Shadow Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#11111c] via-transparent to-black/35 opacity-85 group-hover:opacity-65 transition-opacity" />

          {/* Top Floating Badges (Z-elevated look) */}
          <div
            className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1 z-20 pointer-events-none"
            style={{ transform: tilt.hovering ? 'translateZ(20px)' : 'translateZ(0px)', transition: 'transform 220ms ease' }}
          >
            {rating ? (
              <div className="flex items-center gap-1 bg-black/75 backdrop-blur-xl px-2 py-0.5 rounded-lg text-[11px] font-bold text-white border border-white/15 shadow-lg">
                <Star className="w-3 h-3 fill-[#fbbf24] text-[#fbbf24]" />
                <span>{rating}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 bg-black/75 backdrop-blur-xl px-2 py-0.5 rounded-lg text-[10px] font-bold text-[#e2e8f0] border border-white/15 shadow-lg uppercase tracking-wider">
                <span>{isUpcoming ? 'Soon' : 'NR'}</span>
              </div>
            )}

            <div className="flex items-center gap-1">
              {isUpcoming && (
                <div className="bg-gradient-to-r from-[#f59e0b] to-[#fbbf24] text-[#09090f] text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-lg tracking-wider">
                  {shortReleaseBadge}
                </div>
              )}

              {isTV && (
                <div className="bg-[#6366f1]/90 backdrop-blur-md text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-lg tracking-wider flex items-center gap-1 border border-white/15">
                  <Tv className="w-2.5 h-2.5" />
                  SERIES
                </div>
              )}

              {isWatched && (
                <div className="bg-[#3b82f6]/90 backdrop-blur-md text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-lg tracking-wider flex items-center gap-1 border border-white/15">
                  <Eye className="w-2.5 h-2.5" />
                  SEEN
                </div>
              )}

              {matchPct !== null && (
                <div className="bg-gradient-to-r from-[#f43f5e] to-[#e11d48] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shadow-lg tracking-wider border border-white/20">
                  {matchPct}%
                </div>
              )}
            </div>
          </div>

          {/* Frosted Glass Hover Action Tray */}
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-end gap-1.5 bg-gradient-to-t from-black/92 via-black/62 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-220 p-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect(movie);
              }}
              className="w-full py-2 px-2.5 rounded-xl bg-white text-[#09090f] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#f1f5f9] transition-colors shadow-lg cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              View Details
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onWatchProviders(movie);
              }}
              className="btn-cinema-primary w-full py-2 px-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Tv className="w-3.5 h-3.5" />
              Where to Watch
            </button>

            <div className="grid grid-cols-2 gap-1.5 w-full">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleWatchlist(movie);
                }}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors backdrop-blur-md cursor-pointer ${
                  inWatchlist
                    ? 'bg-[#10b981]/25 border-[#10b981]/70 text-[#34d399]'
                    : 'bg-white/[0.1] border-white/20 text-white hover:bg-white/[0.18]'
                }`}
                title={inWatchlist ? 'In Watchlist' : 'Add to Watchlist'}
              >
                {inWatchlist ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{inWatchlist ? 'Saved' : 'Save'}</span>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (onToggleWatched) onToggleWatched(movie.id);
                }}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors backdrop-blur-md cursor-pointer ${
                  isWatched
                    ? 'bg-[#3b82f6]/28 border-[#3b82f6]/70 text-[#60a5fa]'
                    : 'bg-white/[0.1] border-white/20 text-white hover:bg-white/[0.18]'
                }`}
                title={isWatched ? 'Marked as Watched' : 'Mark as Already Watched'}
              >
                <Eye className="w-3 h-3" />
                <span>{isWatched ? 'Seen' : 'Seen?'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Card Info Footer */}
        <div className="p-3.5 flex flex-col flex-grow justify-between bg-[#11111c]/95 border-t border-white/[0.05]">
          <div>
            <h3
              onClick={() => onSelect(movie)}
              className="font-display text-[13.5px] font-semibold text-white tracking-tight line-clamp-1 group-hover:text-[#fb7185] transition-colors"
              title={title}
            >
              {title}
            </h3>

            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#9aa6be]">
              {isUpcoming && formattedReleaseDate ? (
                <span className="text-[#fbbf24] font-semibold">{formattedReleaseDate}</span>
              ) : (
                <>
                  {year && <span className="font-medium text-[#cbd5e1]/80">{year}</span>}
                  {year && primaryGenre && <span className="opacity-40">•</span>}
                  {primaryGenre && <span className="line-clamp-1">{primaryGenre}</span>}
                  {movie.number_of_seasons && <span className="shrink-0 opacity-75">• {movie.number_of_seasons}S</span>}
                </>
              )}
            </div>
          </div>

          {recommendationReason && (
            <div className="mt-2 text-[10px] text-[#7dd3fc] bg-[#38bdf8]/10 border border-[#38bdf8]/20 px-2 py-0.5 rounded-md line-clamp-1">
              {recommendationReason}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
