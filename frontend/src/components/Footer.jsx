import React from 'react';
import { Film, Sparkles, Tv, ShieldCheck, Database } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer({ onOpenOnboarding }) {
  return (
    <footer className="mt-24 relative border-t border-slate-200/80 bg-white/75 backdrop-blur-2xl text-[#475569] py-14 px-4 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#f43f5e]/40 to-transparent" />

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">

          {/* Brand Info */}
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#f43f5e] via-[#fb7185] to-[#f59e0b] flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(244,63,94,0.5)] ring-1 ring-inset ring-white/40">
                <Film className="w-4.5 h-4.5 text-white" />
              </div>
              <span className="font-display text-2xl font-bold tracking-tight text-[#0f172a]">
                Cine<span className="text-transparent bg-clip-text bg-gradient-to-r from-[#f43f5e] to-[#f97316]">Match</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] max-w-md leading-relaxed mb-5">
              AI-powered movie and web series discovery combining MovieLens 32M collaborative embeddings,
              sparse TF-IDF similarity, persistent episode tracking, and legal OTT availability.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#1e293b] font-semibold">
              <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-[#d97706]" />
                MovieLens 32M + TF-IDF
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
                <Database className="w-3.5 h-3.5 text-[#059669]" />
                PostgreSQL Persistent
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
                <Tv className="w-3.5 h-3.5 text-[#6366f1]" />
                Legal OTT Links
              </span>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-display text-xs font-bold text-[#0f172a] uppercase tracking-[0.14em] mb-4">
              Discovery
            </h4>
            <ul className="space-y-2.5 text-xs font-medium">
              <li>
                <button
                  onClick={onOpenOnboarding}
                  className="text-[#334155] hover:text-[#e11d48] transition-colors cursor-pointer text-left"
                >
                  Tune AI Taste Profile
                </button>
              </li>
              <li><span className="text-[#64748b]">Interactive 3D Discovery Stage</span></li>
              <li><span className="text-[#64748b]">Daily 12 AM IST Release Sync</span></li>
              <li><span className="text-[#64748b]">Regional OTT (IN / US / GB)</span></li>
            </ul>
          </div>

          {/* Architecture */}
          <div>
            <h4 className="font-display text-xs font-bold text-[#0f172a] uppercase tracking-[0.14em] mb-4">
              Stack
            </h4>
            <ul className="space-y-2 text-xs text-[#475569] font-medium">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f43f5e]" />
                Flask · NumPy · Scikit-Learn
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0284c7]" />
                React 19 · Vite · Tailwind 4
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                TMDB / JustWatch Metadata
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Credits */}
        <div className="pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748b]">
          <p>
            © {CURRENT_YEAR} CineMatch. Metadata and streaming availability indexed strictly from legitimate sources.
          </p>
          <p className="flex items-center gap-1.5 font-medium">
            Crafted with <span className="text-[#f43f5e]">♥</span> for Cinema & AI
          </p>
        </div>
      </div>
    </footer>
  );
}
