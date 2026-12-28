import React from 'react';
import { Layers, Sparkles, Tv, ShieldCheck, Database } from 'lucide-react';

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer({ onOpenOnboarding }) {
  return (
    <footer className="mt-20 relative border-t border-slate-200/80 bg-white/80 backdrop-blur-2xl text-[#475569] py-14 px-4 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[#2563eb]/35 to-transparent" />

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2563eb] via-[#4f46e5] to-[#0d9488] flex items-center justify-center shadow-[0_8px_20px_-6px_rgba(37,99,235,0.55)] ring-1 ring-inset ring-white/40">
                <Layers className="w-4.5 h-4.5 text-white" />
              </div>
              <span className="font-display text-2xl font-bold tracking-[-0.03em] text-[#0b1220]">
                cine<span className="text-[#2563eb]">match</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#475569] max-w-md leading-relaxed mb-5">
              AI cinema studio combining MovieLens 32M collaborative embeddings, sparse TF-IDF
              similarity, persistent PostgreSQL episode tracking, and verified legal OTT links.
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#0b1220] font-semibold">
              <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#2563eb]" />
                MovieLens 32M + TF-IDF
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-xs">
                <Database className="w-3.5 h-3.5 text-[#0d9488]" />
                PostgreSQL Persistent
              </span>
              <span className="inline-flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-xs">
                <Tv className="w-3.5 h-3.5 text-[#4f46e5]" />
                Legal OTT Links
              </span>
            </div>
          </div>

          <div>
            <h4 className="font-display text-xs font-bold text-[#0b1220] uppercase tracking-[0.14em] mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-xs font-medium">
              <li>
                <button
                  onClick={onOpenOnboarding}
                  className="text-[#334155] hover:text-[#2563eb] transition-colors cursor-pointer text-left"
                >
                  Tune AI Taste Profile
                </button>
              </li>
              <li><span className="text-[#64748b]">Bento 3D Discovery Stage</span></li>
              <li><span className="text-[#64748b]">Daily 12 AM IST Release Sync</span></li>
              <li><span className="text-[#64748b]">Regional OTT (IN / US / GB)</span></li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-xs font-bold text-[#0b1220] uppercase tracking-[0.14em] mb-4">
              Stack
            </h4>
            <ul className="space-y-2 text-xs text-[#475569] font-medium">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#2563eb]" />
                Flask · NumPy · Scikit-Learn
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0d9488]" />
                React 19 · Vite · Tailwind 4
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0d9488]" />
                TMDB / JustWatch Metadata
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748b]">
          <p>
            © {CURRENT_YEAR} CineMatch. Metadata and streaming availability indexed strictly from legitimate sources.
          </p>
          <p className="font-medium">
            Built for Cinema &amp; Applied AI
          </p>
        </div>
      </div>
    </footer>
  );
}
