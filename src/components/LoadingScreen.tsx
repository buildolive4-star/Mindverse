import React from 'react';
import { AlertTriangle, Clock, Compass, ShieldAlert, Sparkles } from 'lucide-react';
import type { LoadingProgress } from '../types/game';

interface LoadingScreenProps {
  progress: LoadingProgress;
  onSafeModeSkip: () => void;
}

const INTRO_ARTWORK = '/assets/aistudio/file_00000000cf4081f4ab86ac7f81a1d0c2_7c639715.png';

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ progress, onSafeModeSkip }) => {
  const pct = Math.max(2, Math.min(100, progress.percent));

  return (
    <div className="relative w-full h-full bg-[#03091D] text-[#F5ECD8] flex flex-col items-center justify-between px-5 py-6 overflow-hidden">
      {/* Matching Cosmic Hero Illustration Header */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[40vh] min-h-[220px] max-h-[360px] overflow-hidden">
        <img
          src={INTRO_ARTWORK}
          alt="MindVerse Loading Backdrop"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_14%] scale-[1.06] opacity-90"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(3,9,29,0.5) 0%, rgba(3,9,29,0.18) 32%, rgba(3,9,29,0.88) 85%, #03091D 100%)',
          }}
        />
      </div>

      {/* Bottom Golden Mandala Horizon Glow */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-28 overflow-hidden flex items-end justify-center opacity-85">
        <div
          className="w-[460px] h-[140px] translate-y-12 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,214,96,0.5) 0%, rgba(212,155,42,0.14) 50%, rgba(3,9,29,0) 78%)',
          }}
        />
        <svg viewBox="0 0 400 90" className="absolute bottom-0 w-[380px] sm:w-[500px] h-16 opacity-55" aria-hidden="true">
          <ellipse cx="200" cy="72" rx="185" ry="26" fill="none" stroke="#E6B84D" strokeWidth="1" strokeDasharray="6 4" />
          <ellipse cx="200" cy="72" rx="135" ry="18" fill="none" stroke="#F6C953" strokeWidth="1.2" />
        </svg>
      </div>

      {/* Top Edition Tag */}
      <div className="relative z-10 flex items-center gap-1.5 text-[10px] sm:text-xs tracking-[0.2em] uppercase text-[#F5D98E]/90 font-bold">
        <Sparkles className="w-3.5 h-3.5 text-[#F6C953]" />
        <span>Summoning Zone 01 · Ancient Knowledge Village</span>
      </div>

      {/* Center Cosmic Loading Card */}
      <div className="relative z-10 w-full max-w-md flex flex-col items-center text-center my-auto pt-[14vh] sm:pt-[15vh] mv-scale-in">
        {/* Glowing Droplet Medallion */}
        <div className="relative w-14 h-14 rounded-full bg-[#07112D] border-2 border-[#F6C953] flex items-center justify-center shadow-[0_0_28px_rgba(246,201,83,0.45)]">
          <svg viewBox="0 0 64 64" className="w-8 h-8" aria-hidden="true">
            <path
              d="M32 10 C39 22, 47 30, 45 42 C43 50, 37 54, 32 55 C27 54, 21 50, 19 42 C17 30, 25 22, 32 10 Z"
              fill="#2563EB"
              stroke="#FFE79E"
              strokeWidth="2"
            />
            <circle cx="32" cy="37" r="4" fill="#FDE68A" />
          </svg>
        </div>

        <h1 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-[0.08em] bg-gradient-to-b from-[#FFF7CE] via-[#F4C857] to-[#B77C1B] bg-clip-text text-transparent">
          MINDVERSE
        </h1>

        <div className="mt-1.5 px-4 py-1 rounded-full bg-[#06102B]/90 border border-[#E6B84D]/45 text-xs font-bold text-[#DCEAFF]">
          <span className="text-[#F6C953]">Level 01</span> • Ammonium Carbonicum
        </div>

        {/* Sculpted Midnight Sapphire Progress Chamber */}
        <div className="mt-5 w-full bg-[#071230]/92 border border-[#E6B84D]/40 rounded-3xl p-5 shadow-[0_22px_60px_rgba(0,0,0,0.72)] text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.16em] text-[#E6B84D]/85 font-bold">
                Preparing 3D World
              </div>
              <div className="text-xs sm:text-sm font-bold text-[#FFF3C4] truncate mt-0.5">
                {progress.currentAsset || 'Ancient Knowledge Village'}
              </div>
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-extrabold text-[#F6C953] tabular-nums shrink-0">
              {progress.percent}%
            </div>
          </div>

          {/* Molten Gold Progress Bar */}
          <div className="mt-3.5 w-full h-3.5 rounded-full bg-[#030715] border border-[#E6B84D]/40 p-0.5 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B87D1C] via-[#F5C752] to-[#FFF2B2] transition-all duration-150 shadow-[0_0_16px_rgba(246,201,83,0.75)]"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Timing & Model Counters */}
          <div className="mt-3 flex items-center justify-between gap-2 text-[11px] font-mono text-[#CBD5E1]/75 tabular-nums">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#F6C953]" />
              {progress.elapsedSec.toFixed(1)}s
            </span>
            <span>
              {progress.estimatedRemainingSec !== null ? `~${progress.estimatedRemainingSec}s left` : 'Syncing...'}
            </span>
            <span className="text-[#F5D98E]">
              {progress.completedAssets}/{progress.totalAssets} Assets
            </span>
          </div>

          {/* Crisp 3-Line Cosmic Status Feed */}
          <div className="mt-3.5 bg-[#030818] border border-[#E6B84D]/20 rounded-2xl px-3 py-2.5 font-mono text-[10px] sm:text-[11px] leading-relaxed min-h-[68px]">
            {progress.logs.slice(-3).map((line, i) => {
              const isWarn = line.toLowerCase().includes('fallback') || line.toLowerCase().includes('error');
              return (
                <div
                  key={`${i}-${line.slice(0, 16)}`}
                  className={`truncate ${isWarn ? 'text-amber-300' : 'text-[#DCEAFF]/80'}`}
                >
                  <span className="text-[#F6C953] mr-1.5">◆</span>
                  {line}
                </div>
              );
            })}
          </div>

          {progress.hasError && (
            <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-amber-300">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Lightweight backup models active automatically.</span>
            </div>
          )}

          {/* Footer Gameplay Tip + Safe Mode Skip */}
          <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-[11px] text-[#E6D4A7]/75 leading-snug">
              <Compass className="w-4 h-4 text-[#F6C953] shrink-0" />
              <span>Follow the golden sky beacon to unlock Study Slides &amp; Gold.</span>
            </div>
            <button
              type="button"
              onClick={onSafeModeSkip}
              className="shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-full bg-[#0E1E4A] hover:bg-[#172B63] border border-[#E6B84D]/50 text-[#F6C953] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Skip</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Lore Hint */}
      <div className="relative z-10 text-[10px] sm:text-[11px] text-[#F5D98E]/65 tracking-wider uppercase text-center">
        Chapter 01 — The Mystery of Ammon Carb (NH₄)₂CO₃
      </div>
    </div>
  );
};
