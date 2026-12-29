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
  const isTheatricalOnly = Boolean(movie.in_theatres_only);
  const showSeasonsCount = isTV && (Number(movie.number_of_seasons) > 1 || (Number(movie.number_of_seasons) === 1 && Number(movie.number_of_episodes) > 0));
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
    <div className={`perspective-1200 ${fullWidth ? 'w-full' : 'flex-shrink-0 w-[178px] sm:w-[202px] md:w-[222px]'}`}>
      <div
        ref={cardRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          transform: tilt.hovering
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(-7px) scale3d(1.03, 1.03, 1.03)`
            : 'rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1, 1, 1)',
          transition: tilt.hovering
            ? 'transform 110ms cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 220ms ease, border-color 220ms ease'
            : 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease, border-color 300ms ease',
        }}
        className={`group/card relative preserve-3d rounded-[20px] bg-white border flex flex-col overflow-hidden cursor-pointer select-none h-full ${
          tilt.hovering
            ? 'border-[#2563eb]/45 shadow-[0_28px_50px_-16px_rgba(11,18,32,0.22),0_12px_28px_-12px_rgba(37,99,235,0.3)] z-20'
            : 'border-slate-200/80 shadow-[0_12px_28px_-14px_rgba(11,18,32,0.12)]'
        }`}
      >
        {/* Poster Container */}
        <div
          className="relative w-full aspect-[2/3] overflow-hidden bg-slate-100"
          onClick={() => onSelect(movie)}
        >
          {!imgError && currentPoster ? (
            <img
              src={currentPoster}
              alt={title}
              loading="lazy"
              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover/card:scale-108"
              onError={handleImageError}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-sky-50 via-indigo-50 to-teal-50 text-center">
              <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 shadow-sm flex items-center justify-center mb-2.5">
                {isTV ? <Tv className="w-6 h-6 text-[#4f46e5]" /> : <Film className="w-6 h-6 text-[#2563eb]" />}
              </div>
              <p className="text-xs font-bold text-[#0b1220] line-clamp-3">{title}</p>
            </div>
          )}

          {/* 3D Cursor Specular Glare */}
          <div
            className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
            style={{
              opacity: tilt.hovering ? 0.48 : 0,
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.58), rgba(56,189,248,0.12) 40%, transparent 66%)`,
              mixBlendMode: 'screen',
            }}
          />

          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/22 to-transparent pointer-events-none" />

          {/* Floating Badges */}
          <div
            className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1 z-20 pointer-events-none"
            style={{ transform: tilt.hovering ? 'translateZ(20px)' : 'translateZ(0px)', transition: 'transform 220ms ease' }}
          >
            {rating ? (
              <div className="flex items-center gap-1 bg-white/94 backdrop-blur-xl px-2 py-0.5 rounded-lg text-[11px] font-bold text-[#0b1220] border border-white shadow-md">
                <Star className="w-3 h-3 fill-[#f59e0b] text-[#f59e0b]" />
                <span>{rating}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 bg-white/94 backdrop-blur-xl px-2 py-0.5 rounded-lg text-[10px] font-bold text-[#0f766e] border border-white shadow-md uppercase tracking-wider">
                <span>{isUpcoming ? 'Soon' : 'NR'}</span>
              </div>
            )}

            <div className="flex items-center gap-1">
              {isUpcoming && (
                <div className="bg-[#0d9488] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-md tracking-wider keep-white">
                  {movie.is_date_tba ? 'TBA' : shortReleaseBadge}
                </div>
              )}

              {!isUpcoming && isTheatricalOnly && (
                <div className="bg-[#0b1220]/90 text-[#5eead4] text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-md tracking-wider uppercase keep-white">
                  Theatres
                </div>
              )}

              {isTV && (
                <div className="bg-[#4f46e5] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-md tracking-wider flex items-center gap-1 keep-white">
                  <Tv className="w-2.5 h-2.5" />
                  SERIES
                </div>
              )}

              {isWatched && (
                <div className="bg-[#0b1220] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-md shadow-md tracking-wider flex items-center gap-1 keep-white">
                  <Eye className="w-2.5 h-2.5" />
                  SEEN
                </div>
              )}

              {matchPct !== null && matchPct >= 25 && (
                <div className="bg-gradient-to-r from-[#2563eb] to-[#0d9488] text-white text-[10px] font-extrabold px-1.5 py-0.5 rounded-md shadow-md tracking-wider keep-white">
                  {matchPct}%
                </div>
              )}
            </div>
          </div>

          {/* Hover Quick Action Tray (strictly scoped to THIS card via group-hover/card!) */}
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-end gap-1.5 bg-gradient-to-t from-[#0b1220]/88 via-[#0b1220]/45 to-transparent opacity-0 pointer-events-none group-hover/card:opacity-100 group-hover/card:pointer-events-auto transition-opacity duration-200 p-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSelect(movie);
              }}
              className="w-full py-2 px-2.5 rounded-xl bg-white text-[#0b1220] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-slate-100 transition-colors shadow-lg cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              View Details
            </button>

            {!isUpcoming && !isTheatricalOnly && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onWatchProviders(movie);
                }}
                className="btn-cobalt w-full py-2 px-2.5 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer keep-white"
              >
                <Tv className="w-3.5 h-3.5" />
                Stream Now
              </button>
            )}

            <div className="grid grid-cols-2 gap-1.5 w-full">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleWatchlist(movie);
                }}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors backdrop-blur-md cursor-pointer ${
                  inWatchlist
                    ? 'bg-[#0d9488] border-[#0d9488] text-white keep-white'
                    : 'bg-white/92 border-white text-[#0b1220] hover:bg-white'
                }`}
                title={inWatchlist ? 'In Library' : 'Add to Library'}
              >
                {inWatchlist ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                <span>{inWatchlist ? 'Saved' : 'Save'}</span>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (onToggleWatched) onToggleWatched(movie.id);
                }}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-colors backdrop-blur-md cursor-pointer ${
                  isWatched
                    ? 'bg-[#2563eb] border-[#2563eb] text-white keep-white'
                    : 'bg-white/92 border-white text-[#0b1220] hover:bg-white'
                }`}
                title={isWatched ? 'Marked as Watched' : 'Mark as Watched'}
              >
                <Eye className="w-3 h-3" />
                <span>{isWatched ? 'Seen' : 'Seen?'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Crisp Footer */}
        <div className="p-3.5 flex flex-col flex-grow justify-between bg-white">
          <div>
            <h3
              onClick={() => onSelect(movie)}
              className="font-display text-[13.5px] font-bold text-[#0b1220] tracking-tight line-clamp-1 group-hover/card:text-[#2563eb] transition-colors"
              title={title}
            >
              {title}
            </h3>

            <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#64748b] font-medium">
              {isUpcoming && (movie.is_date_tba ? (
                <span className="text-[#0f766e] font-bold">TBA {year || '2027'}</span>
              ) : formattedReleaseDate ? (
                <span className="text-[#0f766e] font-bold">{formattedReleaseDate}</span>
              ) : (
                <span className="text-[#0f766e] font-bold">Coming Soon</span>
              ))}
              {!isUpcoming && (
                <>
                  {year && <span className="font-semibold text-[#334155]">{year}</span>}
                  {year && primaryGenre && <span className="opacity-40">•</span>}
                  {primaryGenre && <span className="line-clamp-1">{primaryGenre}</span>}
                  {showSeasonsCount && <span className="shrink-0 opacity-80">• {movie.number_of_seasons}S</span>}
                </>
              )}
            </div>
          </div>

          {recommendationReason && (
            <div className="mt-2 text-[10px] font-semibold text-[#1d4ed8] bg-[#eff6ff] border border-[#bfdbfe] px-2 py-0.5 rounded-md line-clamp-1">
              {recommendationReason}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
