import React, { useState, useEffect, useRef } from 'react';
import { Film, Search, Bookmark, Compass, Sparkles, SlidersHorizontal, Globe, Tv } from 'lucide-react';

const COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
];

export default function Navbar({
  activeTab,
  setActiveTab,
  onOpenSearch,
  watchlistCount,
  country,
  setCountry,
  user,
  onOpenAuth,
}) {
  const [showCountryMenu, setShowCountryMenu] = useState(false);
  const countryMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (countryMenuRef.current && !countryMenuRef.current.contains(e.target)) {
        setShowCountryMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedCountry = COUNTRIES.find(c => c.code === country) || COUNTRIES[0];

  const navItems = [
    { id: 'discover', label: 'Discover', icon: Compass, color: 'text-[#f43f5e]' },
    { id: 'series', label: 'Web Series', icon: Tv, color: 'text-[#6366f1]' },
    { id: 'foryou', label: 'For You', icon: Sparkles, color: 'text-[#d97706]', badge: 'AI' },
    { id: 'genres', label: 'Genres', icon: SlidersHorizontal, color: 'text-[#0284c7]' },
    { id: 'watchlist', label: 'Watchlist', icon: Bookmark, color: 'text-[#9333ea]', count: watchlistCount },
  ];

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-3 pb-1 pointer-events-none">
      <nav className="max-w-7xl mx-auto cinema-nav-shell rounded-2xl pointer-events-auto transition-all">
        <div className="px-3 sm:px-5">
          <div className="flex items-center justify-between h-[64px] gap-2">

            {/* Brand Logo */}
            <button
              onClick={() => setActiveTab('discover')}
              className="flex items-center gap-2.5 text-left group cursor-pointer focus:outline-none shrink-0"
            >
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-[#f43f5e] via-[#fb7185] to-[#f59e0b] flex items-center justify-center shadow-[0_10px_22px_-6px_rgba(244,63,94,0.55)] ring-1 ring-inset ring-white/50 group-hover:scale-105 group-hover:-rotate-6 transition-all duration-300 shrink-0">
                <Film className="w-4.5 h-4.5 text-white drop-shadow" />
              </div>
              <div className="whitespace-nowrap">
                <span className="font-display text-lg font-bold tracking-tight text-[#0f172a] flex items-center leading-none">
                  Cine<span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f43f5e] to-[#f97316]">Match</span>
                </span>
                <span className="text-[9px] uppercase tracking-[0.18em] text-[#64748b] font-bold block mt-0.5">
                  Cinema AI · 3D
                </span>
              </div>
            </button>

            {/* Desktop Segmented Navigation Capsule */}
            <div className="hidden md:flex items-center gap-0.5 p-1 rounded-xl bg-slate-900/[0.045] border border-slate-900/[0.06] shrink-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-[13px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#0f172a] shadow-[0_4px_14px_-4px_rgba(15,23,42,0.16),0_0_0_1px_rgba(15,23,42,0.05)]'
                        : 'text-[#475569] hover:text-[#0f172a] hover:bg-white/60 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? item.color : 'opacity-70'}`} />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="bg-gradient-to-r from-[#f43f5e] to-[#f97316] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase leading-none shadow-sm">
                        {item.badge}
                      </span>
                    )}
                    {item.count > 0 && (
                      <span className="bg-[#f43f5e] text-white text-[10px] font-bold px-1.5 py-0.2 rounded-full leading-tight">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Right Action Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onOpenSearch}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900/[0.045] hover:bg-white border border-slate-900/[0.08] text-xs text-[#475569] hover:text-[#0f172a] transition-all cursor-pointer group whitespace-nowrap shrink-0 shadow-sm"
                title="Search movies, actors, directors (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-[#64748b] group-hover:text-[#f43f5e] transition-colors shrink-0" />
                <span className="hidden lg:inline font-medium">Search...</span>
                <kbd className="hidden xl:inline-block text-[10px] bg-white text-[#64748b] px-1.5 py-0.5 rounded border border-slate-200 whitespace-nowrap font-semibold">
                  Ctrl K
                </kbd>
              </button>

              {/* Country Selector */}
              <div className="relative shrink-0" ref={countryMenuRef}>
                <button
                  onClick={() => setShowCountryMenu((prev) => !prev)}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-slate-900/[0.045] hover:bg-white border border-slate-900/[0.08] text-xs font-semibold text-[#0f172a] transition-all cursor-pointer whitespace-nowrap shadow-sm"
                  title={`OTT Region: ${selectedCountry.name}`}
                >
                  <Globe className="w-3.5 h-3.5 text-[#0284c7] shrink-0" />
                  <span>{selectedCountry.code}</span>
                </button>

                {showCountryMenu && (
                  <div className="absolute right-0 mt-2.5 w-48 rounded-2xl bg-white/95 backdrop-blur-2xl border border-slate-200/80 shadow-[0_24px_60px_-12px_rgba(15,23,42,0.22)] py-2 z-50">
                    <div className="px-3.5 py-1.5 border-b border-slate-100 mb-1">
                      <p className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider flex items-center gap-1.5">
                        <Globe className="w-3 h-3 text-[#f43f5e]" />
                        OTT Region
                      </p>
                    </div>
                    {COUNTRIES.map(c => (
                      <button
                        key={c.code}
                        onClick={() => {
                          setCountry(c.code);
                          setShowCountryMenu(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                          country === c.code
                            ? 'bg-[#f43f5e]/10 text-[#e11d48] font-bold'
                            : 'text-[#334155] hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{c.flag}</span>
                          <span>{c.name}</span>
                        </span>
                        {country === c.code && <span className="text-[10px] text-[#e11d48]">Active</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Profile / Login Trigger */}
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white hover:bg-[#fff5f6] border border-slate-200 hover:border-[#f43f5e]/50 text-[#0f172a] transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0"
                title={user?.isLoggedIn ? `Profile: ${user.name}` : 'Sign In & Personalize'}
              >
                <span className="text-base leading-none">{user?.avatar || '🍿'}</span>
                <span className="text-xs font-bold hidden sm:inline max-w-[88px] truncate">
                  {user?.isLoggedIn ? user.name : 'Sign In'}
                </span>
                {!user?.isLoggedIn && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f43f5e] animate-pulse" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Bar */}
          <div className="flex md:hidden items-center justify-around py-2 border-t border-slate-200/70 gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`text-[11px] font-semibold py-1 px-2 rounded-lg flex items-center gap-1 whitespace-nowrap ${
                    active ? 'bg-white shadow-sm text-[#0f172a]' : 'text-[#64748b]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? item.color : ''}`} />
                  <span>{item.id === 'series' ? 'Series' : item.label}</span>
                  {item.count > 0 && <span className="text-[#f43f5e] font-bold">({item.count})</span>}
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </header>
  );
}
