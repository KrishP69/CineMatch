import React, { useState, useRef } from 'react';
import { Star, Plus, Check, Info, Tv, Clock, Calendar, Eye, Sparkles } from 'lucide-react';

export default function HeroSection({
  movie,
  sidePosters = [],
  onExplore,
  onWatchProviders,
  inWatchlist,
  onToggleWatchlist,
  isWatched,
  onToggleWatched,
}) {
  const stageRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 2, ry: -6, gx: 50, gy: 35, active: false });

  if (!movie) {
    return (
      <div className="w-full h-[500px] skeleton rounded-[32px] mx-auto my-6 max-w-7xl" />
    );
  }

  const formatImg = (path, size = 'original') => {
    if (!path) return 'https://image.tmdb.org/t/p/original/xJHokMbljvjADYdit5fK5VQsXEG.jpg';
    if (path.startsWith('http')) return path;
    const clean = path.startsWith('/') ? path : `/${path}`;
    return `https://image.tmdb.org/t/p/${size}${clean}`;
  };

  const backdropUrl = formatImg(movie.backdrop_path || movie.poster_path, 'original');
  const mainPosterUrl = formatImg(movie.poster_path || movie.backdrop_path, 'w500');
  const title = movie.title || movie.name || 'Featured Title';
  const rating = movie.vote_average != null ? Number(movie.vote_average).toFixed(1) : (movie.tmdb_rating != null ? Number(movie.tmdb_rating).toFixed(1) : '8.5');
  const year = movie.release_year || (movie.release_date ? movie.release_date.split('-')[0] : (movie.first_air_date ? movie.first_air_date.split('-')[0] : '2024'));
  const runtime = movie.runtime
    ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
    : (movie.number_of_seasons ? `${movie.number_of_seasons} Season${movie.number_of_seasons > 1 ? 's' : ''}` : null);

  const leftFlank = sidePosters[0] || null;
  const rightFlank = sidePosters[1] || null;

  const handlePointerMove = (e) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
    const ry = (px - 0.5) * 18;
    const rx = -(py - 0.5) * 12;
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 2, ry: -6, gx: 50, gy: 35, active: false });
  };

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full rounded-[30px] md:rounded-[36px] overflow-hidden bg-white/80 border border-white/95 shadow-[0_32px_80px_-24px_rgba(15,23,42,0.18),0_0_0_1px_rgba(15,23,42,0.05)] mb-12 group perspective-1600"
    >
      {/* Background Backdrop Softly Veiled in Sunlit Frosted White Glass */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <img
          src={backdropUrl}
          alt={title}
          className="w-full h-full object-cover object-center filter brightness-[1.08] saturate-[1.18] contrast-[0.98] scale-[1.04] transition-transform duration-700 ease-out"
          style={{
            transform: `scale(1.07) translate3d(${(tilt.ry * -0.55).toFixed(1)}px, ${(tilt.rx * 0.45).toFixed(1)}px, 0)`,
          }}
          onError={(e) => {
            e.currentTarget.src = 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1920&q=80';
          }}
        />
        {/* Airy Bright Gradient Veils so Text Pops Crisp & Poster Color Shines Through */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#ffffff]/96 via-[#fafaff]/90 to-[#ffffff]/38" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#f8f9fe]/92 via-transparent to-[#ffffff]/35" />
        {/* Pastel Volumetric Glows */}
        <div className="orb-drift-1 absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full bg-[#fb7185]/22 blur-[100px] pointer-events-none" />
        <div className="orb-drift-2 absolute -bottom-24 right-1/6 w-[440px] h-[440px] rounded-full bg-[#818cf8]/24 blur-[110px] pointer-events-none" />
      </div>

      {/* Content Grid: Left Editorial + Right Interactive 3D Poster Sculpture */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 px-6 sm:px-10 lg:px-12 py-12 md:py-16 lg:py-20 min-h-[480px] md:min-h-[560px]">

        {/* LEFT COLUMN */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          {/* Meta Badges */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.12em] uppercase text-white bg-gradient-to-r from-[#f43f5e] to-[#f97316] shadow-[0_8px_20px_-6px_rgba(244,63,94,0.6)]">
              <Sparkles className="w-3 h-3" />
              Spotlight Feature
            </span>

            <div className="flex items-center gap-1.5 bg-white/85 backdrop-blur-xl px-2.5 py-1 rounded-full border border-slate-200/90 text-xs font-bold text-[#0f172a] shadow-sm">
              <Star className="w-3.5 h-3.5 fill-[#f59e0b] text-[#f59e0b]" />
              <span>{rating}</span>
              <span className="text-[10px] text-[#64748b] font-semibold">TMDB</span>
            </div>

            <div className="flex items-center gap-1 text-xs font-semibold text-[#334155] bg-white/80 backdrop-blur-xl px-2.5 py-1 rounded-full border border-slate-200/80 shadow-sm">
              <Calendar className="w-3.5 h-3.5 text-[#64748b]" />
              <span>{year}</span>
            </div>

            {runtime && (
              <div className="flex items-center gap-1 text-xs font-semibold text-[#334155] bg-white/80 backdrop-blur-xl px-2.5 py-1 rounded-full border border-slate-200/80 shadow-sm">
                <Clock className="w-3.5 h-3.5 text-[#64748b]" />
                <span>{runtime}</span>
              </div>
            )}
          </div>

          {/* Display Title */}
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.7rem] font-bold text-[#0f172a] tracking-[-0.03em] leading-[1.03] mb-3">
            {title}
          </h1>

          {/* Tagline */}
          {movie.tagline && (
            <p className="text-sm sm:text-base font-semibold text-[#e11d48] italic mb-3.5 tracking-wide">
              “{movie.tagline}”
            </p>
          )}

          {/* Genres */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {(movie.genres || []).slice(0, 4).map((genre) => (
              <span
                key={genre}
                className="text-xs font-semibold bg-white/85 text-[#334155] px-3 py-1 rounded-full border border-slate-200/90 shadow-sm"
              >
                {genre}
              </span>
            ))}
          </div>

          {/* Overview */}
          <p className="text-sm sm:text-[15px] text-[#334155] line-clamp-3 mb-7 max-w-2xl leading-relaxed font-medium">
            {movie.overview}
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onExplore(movie)}
              className="btn-cinema-primary flex items-center gap-2 px-5 py-3 rounded-2xl text-white font-bold text-sm transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap"
            >
              <Info className="w-4 h-4" />
              Explore Movie
            </button>

            <button
              onClick={() => onToggleWatchlist(movie)}
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl border text-sm font-bold backdrop-blur-xl transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shadow-sm ${
                inWatchlist
                  ? 'bg-[#ecfdf5] border-[#10b981]/60 text-[#047857]'
                  : 'bg-white/90 hover:bg-white border-slate-200 text-[#0f172a]'
              }`}
            >
              {inWatchlist ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {inWatchlist ? 'In Watchlist' : 'Watchlist'}
            </button>

            <button
              onClick={() => onToggleWatched && onToggleWatched(movie.id)}
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl border text-sm font-bold backdrop-blur-xl transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shadow-sm ${
                isWatched
                  ? 'bg-[#eff6ff] border-[#3b82f6]/60 text-[#1d4ed8]'
                  : 'bg-white/90 hover:bg-white border-slate-200 text-[#0f172a]'
              }`}
            >
              <Eye className={`w-4 h-4 ${isWatched ? 'text-[#2563eb]' : 'text-[#64748b]'}`} />
              {isWatched ? 'Watched' : 'Mark Seen'}
            </button>

            <button
              onClick={() => onWatchProviders(movie)}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/90 hover:bg-[#fff5f6] border border-slate-200 hover:border-[#f43f5e]/50 text-[#0f172a] text-sm font-bold backdrop-blur-xl transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shadow-sm"
            >
              <Tv className="w-4 h-4 text-[#f43f5e]" />
              Where to Watch
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Real Interactive 3D Floating Poster Sculpture */}
        <div className="hidden lg:flex lg:col-span-5 items-center justify-center relative h-[430px] perspective-1200">
          {/* Colorful Diffused Backlight Aura */}
          <div
            className="absolute w-72 h-80 rounded-full blur-[68px] opacity-55 pointer-events-none transition-transform duration-300"
            style={{
              background: 'radial-gradient(circle, rgba(244,63,94,0.45) 0%, rgba(99,102,241,0.42) 55%, rgba(251,191,36,0.28) 100%)',
              transform: `translate3d(${(tilt.ry * -0.9).toFixed(1)}px, ${(tilt.rx * 0.7).toFixed(1)}px, 0)`,
            }}
          />

          {/* 3D Orbital Halo Ring */}
          <div
            className="pointer-events-none absolute w-[370px] h-[370px] rounded-full border-2 border-indigo-400/25 transition-transform duration-200 ease-out"
            style={{
              transform: `rotateX(68deg) rotateZ(${(tilt.ry * 1.4).toFixed(1)}deg) translateZ(-60px)`,
              boxShadow: 'inset 0 0 36px rgba(244,63,94,0.16), 0 0 46px rgba(99,102,241,0.18)',
            }}
          />

          {/* Interactive 3D Tilting Stage */}
          <div
            className="relative w-[330px] h-[390px] flex items-center justify-center preserve-3d ease-out"
            style={{
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: tilt.active ? 'transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Left Flanking Depth Poster */}
            {leftFlank && (
              <div
                onClick={() => onExplore(leftFlank)}
                title={leftFlank.title || leftFlank.name}
                className="absolute left-0 w-[165px] aspect-[2/3] rounded-2xl overflow-hidden border-2 border-white shadow-[0_24px_44px_-12px_rgba(15,23,42,0.34)] opacity-90 hover:opacity-100 cursor-pointer transition-opacity duration-300"
                style={{
                  transform: 'translateX(-34px) translateY(16px) translateZ(-55px) rotateY(22deg) rotateZ(-6deg)',
                }}
              >
                <img
                  src={formatImg(leftFlank.poster_path || leftFlank.backdrop_path, 'w500')}
                  alt={leftFlank.title || leftFlank.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Right Flanking Depth Poster */}
            {rightFlank && (
              <div
                onClick={() => onExplore(rightFlank)}
                title={rightFlank.title || rightFlank.name}
                className="absolute right-0 w-[165px] aspect-[2/3] rounded-2xl overflow-hidden border-2 border-white shadow-[0_24px_44px_-12px_rgba(15,23,42,0.34)] opacity-90 hover:opacity-100 cursor-pointer transition-opacity duration-300"
                style={{
                  transform: 'translateX(34px) translateY(20px) translateZ(-65px) rotateY(-22deg) rotateZ(6deg)',
                }}
              >
                <img
                  src={formatImg(rightFlank.poster_path || rightFlank.backdrop_path, 'w500')}
                  alt={rightFlank.title || rightFlank.name}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Centerpiece Main 3D Floating Poster */}
            <div
              onClick={() => onExplore(movie)}
              className="float-3d relative w-[240px] aspect-[2/3] rounded-[24px] overflow-hidden border-[3px] border-white shadow-[0_34px_65px_-18px_rgba(15,23,42,0.42),0_14px_38px_-14px_rgba(244,63,94,0.38)] cursor-pointer preserve-3d"
            >
              <img
                src={mainPosterUrl}
                alt={title}
                className="w-full h-full object-cover"
              />
              {/* Holographic Cursor Glare Sweep */}
              <div
                className="pointer-events-none absolute inset-0 transition-opacity duration-300"
                style={{
                  opacity: tilt.active ? 0.52 : 0.18,
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55), rgba(255,255,255,0.08) 38%, transparent 65%)`,
                }}
              />
            </div>

            {/* 3D Floating White Glass Rating Chip */}
            <div
              className="pointer-events-none absolute -top-2 right-1 px-3 py-1.5 rounded-2xl bg-white/92 backdrop-blur-xl border border-white shadow-[0_16px_32px_-8px_rgba(15,23,42,0.22)] flex items-center gap-1.5"
              style={{ transform: 'translateZ(68px)' }}
            >
              <Star className="w-3.5 h-3.5 fill-[#f59e0b] text-[#f59e0b]" />
              <span className="text-sm font-bold text-[#0f172a]">{rating}</span>
              <span className="text-[10px] text-[#64748b] font-semibold">/ 10</span>
            </div>

            {/* 3D Floating AI Badge */}
            <div
              className="pointer-events-none absolute bottom-4 -left-4 px-3.5 py-2 rounded-2xl bg-white/92 backdrop-blur-xl border border-white shadow-[0_18px_36px_-10px_rgba(15,23,42,0.25)] flex items-center gap-2"
              style={{ transform: 'translateZ(78px)' }}
            >
              <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#f43f5e] to-[#f97316] flex items-center justify-center shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="leading-tight">
                <span className="text-[10px] uppercase tracking-wider text-[#e11d48] font-bold block">
                  AI Ranked
                </span>
                <span className="text-[11px] font-bold text-[#0f172a]">
                  MovieLens 32M
                </span>
              </div>
            </div>
          </div>

          {/* Soft Grounded Studio Shadow */}
          <div
            className="pointer-events-none absolute bottom-0 w-56 h-7 rounded-full blur-xl opacity-55"
            style={{ background: 'radial-gradient(ellipse, rgba(244,63,94,0.32), rgba(99,102,241,0.28) 55%, transparent 100%)' }}
          />
        </div>

      </div>
    </section>
  );
}
