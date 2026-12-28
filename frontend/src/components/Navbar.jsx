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
    { id: 'discover', label: 'Discover', icon: Compass, color: 'text-[#fb7185]' },
    { id: 'series', label: 'Web Series', icon: Tv, color: 'text-[#818cf8]' },
    { id: 'foryou', label: 'For You', icon: Sparkles, color: 'text-[#fbbf24]', badge: 'AI' },
    { id: 'genres', label: 'Genres', icon: SlidersHorizontal, color: 'text-[#38bdf8]' },
    { id: 'watchlist', label: 'Watchlist', icon: Bookmark, color: 'text-[#c084fc]', count: watchlistCount },
  ];

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-3 pb-1 pointer-events-none">
      <nav className="max-w-7xl mx-auto cinema-nav-shell rounded-2xl pointer-events-auto transition-all">
        <div className="px-3 sm:px-5">
          <div className="flex items-center justify-between h-[64px] gap-2">

            {/* Logo */}
            <button
              onClick={() => setActiveTab('discover')}
              className="flex items-center gap-2.5 text-left group cursor-pointer focus:outline-none shrink-0"
            >
              <div className="relative w-9 h-9 rounded-xl bg-gradient-to-tr from-[#f43f5e] via-[#fb7185] to-[#f59e0b] flex items-center justify-center shadow-[0_8px_22px_-6px_rgba(244,63,94,0.7)] ring-1 ring-inset ring-white/30 group-hover:scale-105 group-hover:-rotate-6 transition-all duration-300 shrink-0">
                <Film className="w-4.5 h-4.5 text-white drop-shadow" />
              </div>
              <div className="whitespace-nowrap">
                <span className="font-display text-lg font-bold tracking-tight text-white flex items-center leading-none">
                  Cine<span className="text-transparent bg-clip-text bg-gradient-to-r from-[#fb7185] to-[#f59e0b]">Match</span>
                </span>
                <span className="text-[9px] uppercase tracking-[0.18em] text-[#9aa6be] font-semibold block mt-0.5">
                  Cinema AI · 3D
                </span>
              </div>
            </button>

            {/* Desktop Segmented Navigation Capsule */}
            <div className="hidden md:flex items-center gap-0.5 p-1 rounded-xl bg-white/[0.04] border border-white/[0.07] shrink-0">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`px-3 py-1.5 rounded-lg text-[13px] font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-gradient-to-b from-white/[0.14] to-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_14px_-6px_rgba(0,0,0,0.8)] border border-white/[0.12]'
                        : 'text-[#9aa6be] hover:text-white hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? item.color : 'opacity-75'}`} />
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="bg-gradient-to-r from-[#f43f5e] to-[#f59e0b] text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full uppercase leading-none">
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
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs text-[#9aa6be] hover:text-white transition-all cursor-pointer group whitespace-nowrap shrink-0"
                title="Search movies, actors, directors (Ctrl+K)"
              >
                <Search className="w-3.5 h-3.5 text-[#9aa6be] group-hover:text-[#fb7185] transition-colors shrink-0" />
                <span className="hidden lg:inline">Search...</span>
                <kbd className="hidden xl:inline-block text-[10px] bg-black/40 text-[#9aa6be] px-1.5 py-0.5 rounded border border-white/[0.1] whitespace-nowrap">
                  Ctrl K
                </kbd>
              </button>

              {/* Country Selector */}
              <div className="relative shrink-0" ref={countryMenuRef}>
                <button
                  onClick={() => setShowCountryMenu((prev) => !prev)}
                  className="flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-xs font-medium text-white transition-all cursor-pointer whitespace-nowrap"
                  title={`OTT Region: ${selectedCountry.name}`}
                >
                  <Globe className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                  <span className="font-semibold text-[#e2e8f0]">{selectedCountry.code}</span>
                </button>

                {showCountryMenu && (
                  <div className="absolute right-0 mt-2.5 w-48 rounded-2xl bg-[#0e0e19]/95 backdrop-blur-2xl border border-white/[0.14] shadow-[0_24px_60px_rgba(0,0,0,0.9)] py-2 z-50">
                    <div className="px-3.5 py-1.5 border-b border-white/[0.08] mb-1">
                      <p className="text-[10px] font-bold text-[#9aa6be] uppercase tracking-wider flex items-center gap-1.5">
                        <Globe className="w-3 h-3 text-[#fb7185]" />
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
                            ? 'bg-[#f43f5e]/15 text-[#fb7185] font-semibold'
                            : 'text-[#e2e8f0] hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span>{c.flag}</span>
                          <span>{c.name}</span>
                        </span>
                        {country === c.code && <span className="text-[10px] text-[#fb7185]">Active</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Profile / Login Trigger */}
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-tr from-white/[0.09] to-white/[0.04] border border-white/[0.14] hover:border-[#f43f5e]/60 text-white transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0"
                title={user?.isLoggedIn ? `Profile: ${user.name}` : 'Sign In & Personalize'}
              >
                <span className="text-base leading-none">{user?.avatar || '🍿'}</span>
                <span className="text-xs font-semibold text-white hidden sm:inline max-w-[88px] truncate">
                  {user?.isLoggedIn ? user.name : 'Sign In'}
                </span>
                {!user?.isLoggedIn && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#f43f5e] animate-pulse" />
                )}
              </button>
            </div>
          </div>

          {/* Mobile Navigation Bar */}
          <div className="flex md:hidden items-center justify-around py-2 border-t border-white/[0.07] gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`text-[11px] font-medium py-1 px-2 rounded-lg flex items-center gap-1 whitespace-nowrap ${
                    active ? `bg-white/[0.1] text-white font-semibold` : 'text-[#9aa6be]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? item.color : ''}`} />
                  <span>{item.id === 'series' ? 'Series' : item.label}</span>
                  {item.count > 0 && <span className="text-[#fb7185] font-bold">({item.count})</span>}
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </header>
  );
}
