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
      className="relative w-full rounded-[28px] md:rounded-[34px] overflow-hidden bg-[#0a0a12] border border-white/[0.1] shadow-[0_32px_90px_-28px_rgba(0,0,0,0.95)] mb-12 group perspective-1600"
    >
      {/* Subtle Top Edge Light Specular */}
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent z-30" />

      {/* Background Backdrop Image with Cinema Vignettes */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <img
          src={backdropUrl}
          alt={title}
          className="w-full h-full object-cover object-center filter brightness-[0.42] contrast-[1.08] saturate-[1.15] scale-[1.03] transition-transform duration-700 ease-out"
          style={{
            transform: `scale(1.06) translate3d(${(tilt.ry * -0.55).toFixed(1)}px, ${(tilt.rx * 0.45).toFixed(1)}px, 0)`,
          }}
          onError={(e) => {
            e.currentTarget.src = 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1920&q=80';
          }}
        />
        {/* Volumetric Aurora Glows */}
        <div className="orb-drift-1 absolute -top-24 left-1/4 w-[420px] h-[420px] rounded-full bg-[#f43f5e]/22 blur-[110px] pointer-events-none" />
        <div className="orb-drift-2 absolute -bottom-24 right-1/6 w-[440px] h-[440px] rounded-full bg-[#7c3aed]/24 blur-[120px] pointer-events-none" />
        {/* Cinematic Gradient Overlays */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05050a] via-[#07070f]/62 to-[#05050a]/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#05050a]/95 via-[#070710]/78 to-[#070710]/20" />
      </div>

      {/* Content Grid: Left Editorial + Right Interactive 3D Poster Stage */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 px-6 sm:px-10 lg:px-12 py-12 md:py-16 lg:py-20 min-h-[480px] md:min-h-[560px]">

        {/* LEFT COLUMN: Movie Editorial */}
        <div className="lg:col-span-7 flex flex-col justify-center">
          {/* Meta Badges Row */}
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold tracking-[0.12em] uppercase text-white bg-gradient-to-r from-[#f43f5e] to-[#e11d48] shadow-[0_6px_22px_-6px_rgba(244,63,94,0.85)] border border-white/20">
              <Sparkles className="w-3 h-3" />
              Spotlight Feature
            </span>

            <div className="flex items-center gap-1.5 bg-white/[0.07] backdrop-blur-xl px-2.5 py-1 rounded-full border border-white/[0.12] text-xs font-semibold text-white">
              <Star className="w-3.5 h-3.5 fill-[#fbbf24] text-[#fbbf24]" />
              <span>{rating}</span>
              <span className="text-[10px] text-[#9aa6be] font-medium">TMDB</span>
            </div>

            <div className="flex items-center gap-1 text-xs text-[#cbd5e1] bg-white/[0.06] backdrop-blur-xl px-2.5 py-1 rounded-full border border-white/[0.1]">
              <Calendar className="w-3.5 h-3.5 text-[#9aa6be]" />
              <span>{year}</span>
            </div>

            {runtime && (
              <div className="flex items-center gap-1 text-xs text-[#cbd5e1] bg-white/[0.06] backdrop-blur-xl px-2.5 py-1 rounded-full border border-white/[0.1]">
                <Clock className="w-3.5 h-3.5 text-[#9aa6be]" />
                <span>{runtime}</span>
              </div>
            )}
          </div>

          {/* Display Title */}
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.7rem] font-bold text-white tracking-[-0.03em] leading-[1.03] mb-3 drop-shadow-[0_12px_32px_rgba(0,0,0,0.65)]">
            {title}
          </h1>

          {/* Tagline */}
          {movie.tagline && (
            <p className="text-sm sm:text-base font-medium text-[#fb7185] italic mb-3.5 tracking-wide">
              “{movie.tagline}”
            </p>
          )}

          {/* Genres */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {(movie.genres || []).slice(0, 4).map((genre) => (
              <span
                key={genre}
                className="text-xs font-medium bg-white/[0.07] hover:bg-white/[0.12] text-[#e2e8f0] px-3 py-1 rounded-full border border-white/[0.11] backdrop-blur-md transition-colors"
              >
                {genre}
              </span>
            ))}
          </div>

          {/* Overview */}
          <p className="text-sm sm:text-[15px] text-[#cbd5e1]/90 line-clamp-3 mb-7 max-w-2xl leading-relaxed">
            {movie.overview}
          </p>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onExplore(movie)}
              className="btn-cinema-primary flex items-center gap-2 px-5 py-3 rounded-2xl text-white font-semibold text-sm transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap"
            >
              <Info className="w-4 h-4" />
              Explore Movie
            </button>

            <button
              onClick={() => onToggleWatchlist(movie)}
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl border text-sm font-semibold backdrop-blur-xl transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap ${
                inWatchlist
                  ? 'bg-[#10b981]/18 border-[#10b981]/55 text-[#34d399] shadow-[0_8px_24px_-10px_rgba(16,185,129,0.5)]'
                  : 'bg-white/[0.07] hover:bg-white/[0.13] border-white/[0.14] text-white'
              }`}
            >
              {inWatchlist ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {inWatchlist ? 'In Watchlist' : 'Watchlist'}
            </button>

            <button
              onClick={() => onToggleWatched && onToggleWatched(movie.id)}
              className={`flex items-center gap-2 px-4 py-3 rounded-2xl border text-sm font-semibold backdrop-blur-xl transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap ${
                isWatched
                  ? 'bg-[#3b82f6]/22 border-[#3b82f6]/60 text-[#60a5fa]'
                  : 'bg-white/[0.07] hover:bg-white/[0.13] border-white/[0.14] text-white'
              }`}
            >
              <Eye className={`w-4 h-4 ${isWatched ? 'text-[#60a5fa]' : 'text-[#9aa6be]'}`} />
              {isWatched ? 'Watched' : 'Mark Seen'}
            </button>

            <button
              onClick={() => onWatchProviders(movie)}
              className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.14] hover:border-[#f43f5e]/60 text-white text-sm font-semibold backdrop-blur-xl transition-all cursor-pointer hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap"
            >
              <Tv className="w-4 h-4 text-[#fb7185]" />
              Where to Watch
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Real Interactive 3D Floating Poster Sculpture */}
        <div className="hidden lg:flex lg:col-span-5 items-center justify-center relative h-[430px] perspective-1200">
          {/* Glowing Backlight Aura */}
          <div
            className="absolute w-64 h-80 rounded-full blur-[72px] opacity-55 pointer-events-none transition-transform duration-300"
            style={{
              background: 'radial-gradient(circle, rgba(244,63,94,0.65) 0%, rgba(124,58,237,0.45) 60%, transparent 100%)',
              transform: `translate3d(${(tilt.ry * -0.9).toFixed(1)}px, ${(tilt.rx * 0.7).toFixed(1)}px, 0)`,
            }}
          />

          {/* 3D Orbital Halo Ring behind posters */}
          <div
            className="pointer-events-none absolute w-[360px] h-[360px] rounded-full border border-white/[0.09] transition-transform duration-200 ease-out"
            style={{
              transform: `rotateX(68deg) rotateZ(${(tilt.ry * 1.4).toFixed(1)}deg) translateZ(-60px)`,
              boxShadow: 'inset 0 0 40px rgba(244,63,94,0.12), 0 0 50px rgba(124,58,237,0.14)',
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
                className="absolute left-0 w-[165px] aspect-[2/3] rounded-2xl overflow-hidden border border-white/15 shadow-[0_24px_50px_rgba(0,0,0,0.85)] opacity-75 hover:opacity-100 cursor-pointer transition-opacity duration-300"
                style={{
                  transform: 'translateX(-34px) translateY(16px) translateZ(-55px) rotateY(22deg) rotateZ(-6deg)',
                }}
              >
                <img
                  src={formatImg(leftFlank.poster_path || leftFlank.backdrop_path, 'w500')}
                  alt={leftFlank.title || leftFlank.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
              </div>
            )}

            {/* Right Flanking Depth Poster */}
            {rightFlank && (
              <div
                onClick={() => onExplore(rightFlank)}
                title={rightFlank.title || rightFlank.name}
                className="absolute right-0 w-[165px] aspect-[2/3] rounded-2xl overflow-hidden border border-white/15 shadow-[0_24px_50px_rgba(0,0,0,0.85)] opacity-75 hover:opacity-100 cursor-pointer transition-opacity duration-300"
                style={{
                  transform: 'translateX(34px) translateY(20px) translateZ(-65px) rotateY(-22deg) rotateZ(6deg)',
                }}
              >
                <img
                  src={formatImg(rightFlank.poster_path || rightFlank.backdrop_path, 'w500')}
                  alt={rightFlank.title || rightFlank.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />
              </div>
            )}

            {/* Centerpiece Main 3D Floating Poster */}
            <div
              onClick={() => onExplore(movie)}
              className="float-3d relative w-[238px] aspect-[2/3] rounded-[22px] overflow-hidden border border-white/25 shadow-[0_38px_80px_-14px_rgba(0,0,0,0.95),0_0_45px_-12px_rgba(244,63,94,0.45)] cursor-pointer preserve-3d"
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
                  opacity: tilt.active ? 0.55 : 0.22,
                  background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.42), rgba(255,255,255,0.06) 36%, transparent 65%)`,
                }}
              />
              {/* Glass Frame Inner Rim */}
              <div className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/20" />
            </div>

            {/* 3D Floating Glass Rating Chip (front Z plane) */}
            <div
              className="pointer-events-none absolute -top-2 right-1 px-3 py-1.5 rounded-xl bg-[#0e0e1a]/85 backdrop-blur-xl border border-white/20 shadow-[0_18px_36px_rgba(0,0,0,0.7)] flex items-center gap-1.5"
              style={{ transform: 'translateZ(68px)' }}
            >
              <Star className="w-3.5 h-3.5 fill-[#fbbf24] text-[#fbbf24]" />
              <span className="text-sm font-bold text-white">{rating}</span>
              <span className="text-[10px] text-[#9aa6be]">/ 10</span>
            </div>

            {/* 3D Floating AI Badge (bottom-left Z plane) */}
            <div
              className="pointer-events-none absolute bottom-4 -left-4 px-3 py-2 rounded-xl bg-[#0e0e1a]/85 backdrop-blur-xl border border-[#f43f5e]/40 shadow-[0_18px_38px_rgba(0,0,0,0.78)] flex items-center gap-2"
              style={{ transform: 'translateZ(78px)' }}
            >
              <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-[#f43f5e] to-[#f59e0b] flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="leading-tight">
                <span className="text-[10px] uppercase tracking-wider text-[#fb7185] font-bold block">
                  AI Ranked
                </span>
                <span className="text-[11px] font-semibold text-white">
                  MovieLens 32M
                </span>
              </div>
            </div>
          </div>

          {/* Reflective Floor Shadow */}
          <div
            className="pointer-events-none absolute bottom-0 w-56 h-7 rounded-full blur-xl opacity-70"
            style={{ background: 'radial-gradient(ellipse, rgba(244,63,94,0.35), rgba(0,0,0,0.9) 65%, transparent 100%)' }}
          />
        </div>

      </div>
    </section>
  );
}
