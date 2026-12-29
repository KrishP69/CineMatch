import React, { useState, useEffect } from 'react';
import { X, Tv, Globe, ExternalLink, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

const COUNTRIES = [
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
];

export default function WhereToWatchModal({ movie, onClose, country = 'IN', setCountry }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const isTV = Boolean(movie && (movie.number_of_seasons || movie.first_air_date || (movie.name && !movie.title)));
  const itemId = movie ? (isTV ? (movie.tmdb_id || movie.id) : (movie.id || movie.tmdb_id)) : null;
  const itemTitle = movie ? (movie.title || movie.name || 'Title') : '';

  const loadProviders = () => {
    if (!movie || !itemId) return;
    setLoading(true);
    setError(null);
    api.getWatchProviders(itemId, country, isTV ? 'tv' : 'movie')
      .then((res) => {
        if (res.success) setData(res.data);
        else setError(res.error || 'Could not load streaming options.');
      })
      .catch((err) => setError(err.message || 'Unable to reach streaming availability service.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!movie || !itemId) return;
    let isMounted = true;
    setLoading(true);
    setError(null);
    api.getWatchProviders(itemId, country, isTV ? 'tv' : 'movie')
      .then((res) => {
        if (!isMounted) return;
        if (res.success) setData(res.data);
        else setError(res.error || 'Could not load streaming options.');
      })
      .catch((err) => { if (isMounted) setError(err.message || 'Unable to reach streaming availability service.'); })
      .finally(() => { if (isMounted) setLoading(false); });
    return () => { isMounted = false; };
  }, [movie, itemId, country, isTV]);

  useEffect(() => {
    const onKeyDown = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!movie) return null;
  const selectedCountry = COUNTRIES.find(c => c.code === country) || COUNTRIES[0];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/35 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-lg bg-white/95 backdrop-blur-2xl border border-white rounded-[26px] shadow-[0_32px_80px_-20px_rgba(11,18,32,0.28)] overflow-hidden p-6">
        <div className="flex items-start justify-between pb-4 border-b border-slate-200/80 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#2563eb] to-[#0d9488] flex items-center justify-center shadow-md shadow-blue-500/20">
              <Tv className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-[#0b1220] line-clamp-1">
                Where to Watch {itemTitle}
              </h3>
              <p className="text-xs text-[#64748b] font-medium">Official legal viewing options</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-[#0b1220] text-[#475569] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between bg-slate-50 p-2.5 rounded-xl border border-slate-200 mb-5">
          <span className="text-xs text-[#334155] flex items-center gap-1.5 font-semibold">
            <Globe className="w-3.5 h-3.5 text-[#2563eb]" />
            Streaming Country:
          </span>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="bg-white text-xs font-bold text-[#0b1220] px-2.5 py-1 rounded-lg border border-slate-200 focus:outline-none focus:border-[#2563eb] cursor-pointer"
          >
            {COUNTRIES.map(c => (
              <option key={c.code} value={c.code}>{c.flag} {c.name}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-2 border-[#2563eb] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs text-[#64748b] font-medium">Checking streaming platforms...</p>
          </div>
        ) : error ? (
          <div className="py-8 px-4 text-center rounded-2xl bg-amber-50 border border-amber-200 space-y-3">
            <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
            <p className="text-xs text-amber-900 font-medium">{error}</p>
            <button onClick={loadProviders} className="btn-cobalt px-4 py-2 rounded-full text-white text-xs font-bold cursor-pointer">
              Try Again
            </button>
          </div>
        ) : data ? (
          <div className="space-y-4">
            {data.subscription?.length > 0 && (
              <div>
                <p className="text-[11px] font-bold text-[#0f766e] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0d9488]" />
                  Subscription Streaming
                </p>
                <div className="space-y-2">
                  {data.subscription.map((p, idx) => (
                    <a
                      key={idx}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-2xl bg-white hover:bg-[#eff6ff] border border-slate-200 hover:border-[#2563eb]/45 transition-all group shadow-xs"
                    >
                      <div className="flex items-center gap-3">
                        {p.logo && (
                          <img src={p.logo} alt={p.name} className="w-8 h-8 rounded-lg object-cover shadow-xs" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        )}
                        <div>
                          <p className="text-xs font-bold text-[#0b1220] group-hover:text-[#2563eb] transition-colors">{p.name}</p>
                          <span className="text-[10px] text-[#0d9488] font-semibold">Included in plan</span>
                        </div>
                      </div>
                      <span className="btn-ink flex items-center gap-1 text-xs font-bold text-white px-3 py-1.5 rounded-full">
                        Watch Now
                        <ExternalLink className="w-3 h-3 text-[#5eead4]" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            )}

            {(data.rent?.length > 0 || data.buy?.length > 0) && (
              <div>
                <p className="text-[11px] font-bold text-[#1d4ed8] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb]" />
                  Rent or Buy
                </p>
                <div className="space-y-2">
                  {[...(data.rent || []), ...(data.buy || [])].slice(0, 3).map((p, idx) => (
                    <a
                      key={idx}
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-white border border-slate-200 text-xs transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        {p.logo && (
                          <img src={p.logo} alt={p.name} className="w-6 h-6 rounded-md object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        )}
                        <span className="font-bold text-[#0b1220]">{p.name}</span>
                        <span className="text-[10px] text-[#64748b] font-medium">({p.type} {p.price})</span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#64748b]" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {!data.has_availability && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center">
                <AlertCircle className="w-6 h-6 text-[#2563eb] mx-auto mb-2" />
                <p className="text-xs text-[#334155] font-semibold mb-1">
                  Streaming availability not indexed for {selectedCountry.name}.
                </p>
                <p className="text-[11px] text-[#64748b] mb-4">Check verified legal platforms directly:</p>
                <div className="flex flex-wrap justify-center gap-2">
                  {(data.fallback_search_links || []).map((link, idx) => (
                    <a
                      key={idx}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-full bg-white hover:bg-[#eff6ff] text-xs font-bold text-[#0b1220] border border-slate-200 hover:border-[#2563eb]/40 flex items-center gap-1.5 shadow-xs"
                    >
                      <span>{link.name}</span>
                      <ExternalLink className="w-3 h-3 text-[#2563eb]" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : null}

        <p className="text-[10px] text-[#64748b] text-center mt-5 font-medium">
          Links open official streaming platforms directly. Safe &amp; legal.
        </p>
      </div>
    </div>
  );
}
