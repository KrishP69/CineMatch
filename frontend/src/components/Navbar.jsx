import React, { useState, useEffect, useRef } from 'react';
import { Search, Bookmark, Compass, Sparkles, SlidersHorizontal, Globe, Tv, Layers } from 'lucide-react';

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
    { id: 'discover', label: 'Explore', icon: Compass },
    { id: 'series', label: 'Series', icon: Tv },
    { id: 'foryou', label: 'AI Picks', icon: Sparkles, badge: 'AI' },
    { id: 'genres', label: 'Lab', icon: SlidersHorizontal },
    { id: 'watchlist', label: 'Library', icon: Bookmark, count: watchlistCount },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/82 backdrop-blur-2xl border-b border-slate-200/80 shadow-[0_6px_28px_-18px_rgba(11,18,32,0.18)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-[68px] gap-4">

          {/* Brand Prism Mark */}
          <button
            onClick={() => setActiveTab('discover')}
            className="flex items-center gap-3 text-left group cursor-pointer focus:outline-none shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#0d9488] flex items-center justify-center shadow-[0_10px_22px_-8px_rgba(37,99,235,0.65)] ring-1 ring-inset ring-white/40 group-hover:rotate-6 transition-transform duration-300 shrink-0">
              <Layers className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="whitespace-nowrap leading-none">
              <span className="font-display text-[19px] font-bold tracking-[-0.03em] text-[#0b1220]">
                cine<span className="text-[#2563eb]">match</span>
              </span>
              <span className="block text-[9px] uppercase tracking-[0.22em] text-[#64748b] font-bold mt-0.5">
                AI Cinema Studio
              </span>
            </div>
          </button>

          {/* Center Minimal Navigation */}
          <nav className="hidden md:flex items-center gap-1 shrink-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`px-3.5 py-2 rounded-full text-[13px] font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0b1220] text-white shadow-[0_8px_20px_-8px_rgba(11,18,32,0.5)]'
                      : 'text-[#475569] hover:text-[#0b1220] hover:bg-slate-900/[0.05]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#5eead4]' : 'opacity-70'}`} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full leading-none uppercase ${
                      active ? 'bg-[#2563eb] text-white' : 'bg-[#dbeafe] text-[#1d4ed8]'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                  {item.count > 0 && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full leading-tight ${
                      active ? 'bg-[#0d9488] text-white' : 'bg-[#0b1220] text-white'
                    }`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onOpenSearch}
              className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-100/90 hover:bg-white border border-slate-200 hover:border-[#2563eb]/40 text-xs text-[#475569] hover:text-[#0b1220] transition-all cursor-pointer group whitespace-nowrap shrink-0"
              title="Search movies, cast, directors (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-[#64748b] group-hover:text-[#2563eb] transition-colors shrink-0" />
              <span className="hidden lg:inline font-medium">Search titles…</span>
              <kbd className="hidden xl:inline-block text-[10px] bg-white text-[#64748b] px-1.5 py-0.5 rounded border border-slate-200 font-semibold">
                ⌘K
              </kbd>
            </button>

            <div className="relative shrink-0" ref={countryMenuRef}>
              <button
                onClick={() => setShowCountryMenu((prev) => !prev)}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-slate-100/90 hover:bg-white border border-slate-200 text-xs font-semibold text-[#0b1220] transition-all cursor-pointer whitespace-nowrap"
                title={`OTT Region: ${selectedCountry.name}`}
              >
                <Globe className="w-3.5 h-3.5 text-[#2563eb] shrink-0" />
                <span>{selectedCountry.code}</span>
              </button>

              {showCountryMenu && (
                <div className="absolute right-0 mt-2.5 w-48 rounded-2xl bg-white/98 backdrop-blur-2xl border border-slate-200 shadow-[0_24px_56px_-14px_rgba(11,18,32,0.22)] py-2 z-50">
                  <div className="px-3.5 py-1.5 border-b border-slate-100 mb-1">
                    <p className="text-[10px] font-bold text-[#64748b] uppercase tracking-wider flex items-center gap-1.5">
                      <Globe className="w-3 h-3 text-[#2563eb]" />
                      Streaming Region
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
                          ? 'bg-[#eff6ff] text-[#1d4ed8] font-bold'
                          : 'text-[#334155] hover:bg-slate-50 font-medium'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span>{c.flag}</span>
                        <span>{c.name}</span>
                      </span>
                      {country === c.code && <span className="text-[10px] text-[#2563eb]">Active</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={onOpenAuth}
              className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full bg-white hover:bg-[#eff6ff] border border-slate-200 hover:border-[#2563eb]/45 text-[#0b1220] transition-all cursor-pointer shadow-sm whitespace-nowrap shrink-0"
              title={user?.isLoggedIn ? `Profile: ${user.name}` : 'Sign In'}
            >
              <span className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-sm leading-none">
                {user?.avatar || '🎬'}
              </span>
              <span className="text-xs font-bold hidden sm:inline max-w-[84px] truncate">
                {user?.isLoggedIn ? user.name : 'Sign In'}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip (fits all 5 tabs + badge cleanly on 390px) */}
        <div className="flex md:hidden items-center justify-between py-2 border-t border-slate-200/70 gap-0.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`text-[10.5px] font-semibold py-1.5 px-2 rounded-full flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#0b1220] text-white' : 'text-[#64748b]'
                }`}
              >
                <Icon className="w-3 h-3 shrink-0" />
                <span>{item.label}</span>
                {item.count > 0 && <span className="text-[10px] opacity-90">({item.count})</span>}
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
