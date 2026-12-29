import React, { useState, useRef } from 'react';
import {
  Star, Plus, Check, ArrowUpRight, Tv, Clock, Calendar,
  Eye, Sparkles, Compass, Radio
} from 'lucide-react';

export default function HeroSection({
  movie,
  sidePosters = [],
  syncStatus = null,
  onExplore,
  onWatchProviders,
  inWatchlist,
  onToggleWatchlist,
  isWatched,
  onToggleWatched,
}) {
  const posterRef = useRef(null);
  const [tilt, setTilt] = useState({ rx: 2, ry: -8, gx: 45, gy: 30, active: false });

  if (!movie) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 my-6">
        <div className="lg:col-span-8 h-[460px] skeleton rounded-[28px]" />
        <div className="lg:col-span-4 h-[460px] skeleton rounded-[28px]" />
      </div>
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

  const handleMove = (e) => {
    const el = posterRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const py = (e.clientY - rect.top) / Math.max(rect.height, 1);
    setTilt({
      rx: Number((-(py - 0.5) * 14).toFixed(2)),
      ry: Number(((px - 0.5) * 16).toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 2, ry: -8, gx: 45, gy: 30, active: false });
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-3 mb-10">

      {/* MAIN BENTO PANEL (8 cols): Fresh Editorial Split + Interactive 3D Framed Poster */}
      <div
        ref={posterRef}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className="lg:col-span-8 relative rounded-[28px] overflow-hidden bg-white border border-white shadow-[0_24px_60px_-24px_rgba(11,18,32,0.18),0_0_0_1px_rgba(11,18,32,0.06)] min-h-[450px] flex items-center"
      >
        {/* Airy Backdrop Tint */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          <img
            src={backdropUrl}
            alt={title}
            className="w-full h-full object-cover object-center opacity-34 saturate-[1.2] contrast-[1.04] scale-105 transition-transform duration-700"
            style={{
              transform: `scale(1.07) translate3d(${(tilt.ry * -0.4).toFixed(1)}px, ${(tilt.rx * 0.35).toFixed(1)}px, 0)`,
            }}
            onError={(e) => {
              e.currentTarget.src = 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1920&q=80';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-white/95 via-[#f6f9ff]/84 to-[#ecfeff]/42" />
          <div className="orb-drift-1 absolute -top-24 -left-16 w-72 h-72 rounded-full bg-[#38bdf8]/22 blur-[85px] pointer-events-none" />
          <div className="orb-drift-2 absolute -bottom-24 right-1/4 w-80 h-80 rounded-full bg-[#2dd4bf]/20 blur-[95px] pointer-events-none" />
        </div>

        {/* Content Grid */}
        <div className="relative z-10 w-full grid grid-cols-1 md:grid-cols-12 items-center gap-7 p-6 sm:p-9">

          {/* Editorial Copy */}
          <div className="md:col-span-8 flex flex-col justify-center">
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-extrabold tracking-[0.14em] uppercase text-white bg-gradient-to-r from-[#2563eb] to-[#0d9488] shadow-[0_6px_18px_-6px_rgba(37,99,235,0.6)]">
                <Sparkles className="w-3 h-3" />
                Feature Pick
              </span>
              <span className="inline-flex items-center gap-1 bg-white px-2.5 py-1 rounded-full border border-slate-200/90 text-xs font-bold text-[#0b1220] shadow-xs">
                <Star className="w-3 h-3 fill-[#f59e0b] text-[#f59e0b]" />
                {rating}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569]">
                <Calendar className="w-3 h-3 text-[#64748b]" />
                {year}
              </span>
              {runtime && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569]">
                  <Clock className="w-3 h-3 text-[#64748b]" />
                  {runtime}
                </span>
              )}
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#0b1220] tracking-[-0.04em] leading-[1.02] mb-3">
              {title}
            </h1>

            {movie.tagline && (
              <div className="flex items-start gap-2.5 mb-4">
                <span className="w-0.5 self-stretch rounded-full bg-gradient-to-b from-[#2563eb] to-[#0d9488] shrink-0" />
                <p className="font-editorial italic text-xl sm:text-[22px] text-[#334155] leading-snug">
                  “{movie.tagline}”
                </p>
              </div>
            )}

            <div className="flex flex-wrap gap-1.5 mb-4">
              {(movie.genres || []).slice(0, 4).map((genre) => (
                <span
                  key={genre}
                  className="text-[11px] font-semibold text-[#1e3a8a] bg-[#eff6ff] border border-[#bfdbfe] px-2.5 py-0.5 rounded-full"
                >
                  {genre}
                </span>
              ))}
            </div>

            <p className="text-[13.5px] sm:text-sm text-[#475569] line-clamp-3 leading-relaxed mb-6 max-w-lg font-medium">
              {movie.overview}
            </p>

            {/* Clean Action Row (fits comfortably on ONE row at 1440px) */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <button
                onClick={() => onExplore(movie)}
                className="btn-ink flex items-center gap-1.5 px-4 py-2.5 rounded-full text-[13px] font-bold cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
              >
                <span>Open Feature</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#5eead4]" />
              </button>

              <button
                onClick={() => onWatchProviders(movie)}
                className="btn-cobalt flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-[13px] font-bold cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
              >
                <Tv className="w-3.5 h-3.5" />
                <span>Stream</span>
              </button>

              <button
                onClick={() => onToggleWatchlist(movie)}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-full border text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  inWatchlist
                    ? 'bg-[#ecfdf5] border-[#10b981]/60 text-[#047857]'
                    : 'bg-white/95 hover:bg-slate-50 border-slate-200 text-[#0b1220]'
                }`}
              >
                {inWatchlist ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{inWatchlist ? 'Saved' : 'Save'}</span>
              </button>

              <button
                onClick={() => onToggleWatched && onToggleWatched(movie.id)}
                className={`flex items-center gap-1.5 px-3 py-2.5 rounded-full border text-xs font-bold cursor-pointer transition-all whitespace-nowrap shrink-0 ${
                  isWatched
                    ? 'bg-[#eff6ff] border-[#2563eb]/50 text-[#1d4ed8]'
                    : 'bg-white/95 hover:bg-slate-50 border-slate-200 text-[#0b1220]'
                }`}
                title="Mark Watched"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isWatched ? 'Seen' : 'Seen?'}</span>
              </button>
            </div>
          </div>

          {/* 3D Floating Poster Frame */}
          <div className="hidden md:flex md:col-span-4 items-center justify-center relative perspective-1200 py-2">
            {/* Soft Cobalt-Teal Aura */}
            <div
              className="absolute w-52 h-72 rounded-full blur-[54px] opacity-50 pointer-events-none"
              style={{
                background: 'radial-gradient(circle, rgba(37,99,235,0.42), rgba(13,148,136,0.35), transparent 72%)',
              }}
            />
            <div
              className="relative preserve-3d ease-out"
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: tilt.active ? 'transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              {/* Back Glass Accent Slab (true 3D depth) */}
              <div
                className="absolute -inset-2.5 rounded-[24px] bg-gradient-to-br from-[#2563eb]/20 via-white/70 to-[#0d9488]/22 border border-white/90 shadow-lg"
                style={{ transform: 'translateZ(-24px) rotateZ(-3deg)' }}
              />
              {/* Main Poster */}
              <div
                onClick={() => onExplore(movie)}
                className="float-3d relative w-[205px] lg:w-[218px] aspect-[2/3] rounded-[20px] overflow-hidden border-[3px] border-white shadow-[0_30px_55px_-16px_rgba(11,18,32,0.4)] cursor-pointer"
              >
                <img
                  src={mainPosterUrl}
                  alt={title}
                  className="w-full h-full object-cover bg-slate-200"
                  onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%232563eb"/><stop offset="100%" stop-color="%230d9488"/></linearGradient></defs><rect width="300" height="450" fill="url(%23g)"/></svg>';
                  }}
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    opacity: tilt.active ? 0.45 : 0.16,
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.55), transparent 62%)`,
                  }}
                />
              </div>

              {/* Crisp Corner Badge */}
              <div
                className="pointer-events-none absolute -bottom-3 -right-3 px-3 py-1.5 rounded-2xl bg-[#0b1220] text-white shadow-[0_14px_28px_-8px_rgba(11,18,32,0.45)] flex items-center gap-1.5"
                style={{ transform: 'translateZ(50px)' }}
              >
                <Compass className="w-3.5 h-3.5 text-[#5eead4]" />
                <span className="text-[10px] font-bold tracking-wider uppercase">3D Stage</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT BENTO PANEL (4 cols): Brand-new "On the Radar" Live Mini-Deck */}
      <aside className="lg:col-span-4 rounded-[28px] glass-panel p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-xl bg-[#eff6ff] border border-[#bfdbfe] flex items-center justify-center">
                <Radio className="w-3.5 h-3.5 text-[#2563eb]" />
              </div>
              <div>
                <h2 className="font-display text-sm font-bold text-[#0b1220] leading-none">
                  On The Radar
                </h2>
                <span className="text-[10px] text-[#64748b] font-medium">
                  Fresh from TMDB daily feed
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0f766e] bg-[#ccfbf1] px-2 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0d9488] animate-pulse" />
              LIVE
            </span>
          </div>

          <div className="space-y-2.5">
            {sidePosters.slice(0, 3).map((item, idx) => {
              const itemTitle = item.title || item.name || 'Untitled';
              const itemRating = item.vote_average != null && Number(item.vote_average) > 0
                ? Number(item.vote_average).toFixed(1)
                : null;
              const itemDate = (() => {
                const raw = item.release_date || '';
                if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
                const d = new Date(`${raw}T00:00:00`);
                return Number.isNaN(d.getTime())
                  ? raw
                  : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
              })();
              return (
                <button
                  key={item.id}
                  onClick={() => onExplore(item)}
                  className="w-full text-left flex items-center gap-3 p-2.5 rounded-2xl bg-white/80 hover:bg-white border border-slate-200/70 hover:border-[#2563eb]/40 hover:shadow-[0_12px_24px_-12px_rgba(37,99,235,0.28)] hover:-translate-y-0.5 transition-all cursor-pointer group"
                >
                  <span className="font-display text-xs font-bold text-[#64748b] w-4 text-center shrink-0">
                    0{idx + 1}
                  </span>
                  <img
                    src={formatImg(item.poster_path || item.backdrop_path, 'w500')}
                    alt={itemTitle}
                    className="w-11 h-16 rounded-xl object-cover bg-slate-200 shrink-0 shadow-sm group-hover:scale-105 transition-transform"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="%23dbeafe"/><stop offset="100%" stop-color="%23ccfbf1"/></linearGradient></defs><rect width="110" height="160" fill="url(%23g)"/></svg>';
                    }}
                  />
                  <div className="min-w-0 flex-grow">
                    <div className="font-display text-[13px] font-bold text-[#0b1220] truncate group-hover:text-[#2563eb] transition-colors">
                      {itemTitle}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#64748b] font-medium">
                      {itemRating ? (
                        <span className="inline-flex items-center gap-0.5 text-[#0b1220] font-bold">
                          <Star className="w-3 h-3 fill-[#f59e0b] text-[#f59e0b]" />
                          {itemRating}
                        </span>
                      ) : (
                        <span className="text-[#0d9488] font-bold">Coming Soon</span>
                      )}
                      {itemDate && <span>• {itemDate}</span>}
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#94a3b8] group-hover:text-[#2563eb] shrink-0 transition-colors" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Telemetry Bar */}
        <div className="pt-3.5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-[#475569]">
          <span className="font-semibold">
            AI Engine: <strong className="text-[#0b1220]">MovieLens 32M</strong>
          </span>
          <span className="font-semibold text-[#0d9488]">
            {syncStatus?.last_synced_at
              ? `Synced ${new Date(syncStatus.last_synced_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
              : 'Daily 12 AM IST'}
          </span>
        </div>
      </aside>

    </section>
  );
}
