import React, { useEffect, useState } from 'react';
import {
  Bell,
  Diamond,
  MapPin,
  Mountain,
  Play,
  Settings,
  ShieldCheck,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { GraphicsQuality } from '../types/game';

interface SplashMenuProps {
  quality: GraphicsQuality;
  muted: boolean;
  onToggleMute: () => void;
  onSelectQuality: (q: GraphicsQuality) => void;
  onStart: () => void;
  hasSavedProgress: boolean;
}

const INTRO_ARTWORK = '/assets/aistudio/file_00000000cf4081f4ab86ac7f81a1d0c2_7c639715.png';

export const SplashMenu: React.FC<SplashMenuProps> = ({
  quality,
  muted,
  onToggleMute,
  onSelectQuality,
  onStart,
  hasSavedProgress,
}) => {
  const [infoPanel, setInfoPanel] = useState<'none' | 'settings' | 'notices'>('none');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (infoPanel !== 'none') {
        if (e.code === 'Escape') setInfoPanel('none');
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onStart, infoPanel]);

  const qualities: {
    id: GraphicsQuality;
    label: string;
    hint: string;
    Icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'low', label: 'Low', hint: '60 FPS Saver', Icon: Mountain },
    { id: 'medium', label: 'Balanced', hint: 'Crisp & Smooth', Icon: Diamond },
    { id: 'high', label: 'Ultra', hint: 'HD Shadows', Icon: Star },
  ];

  return (
    <div
      className="relative w-full h-[100dvh] bg-[#03091D] text-[#F5ECD8] flex flex-col justify-between overflow-y-auto overflow-x-hidden mv-scroll"
      style={{
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      {/* Cosmic Hero Illustration Backdrop (Top Portion Framed Seamlessly into Midnight Sapphire) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[40vh] min-h-[210px] max-h-[380px] overflow-hidden">
        <img
          src={INTRO_ARTWORK}
          alt="MindVerse Cosmic Materia Medica Artwork"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_13%] scale-[1.06] opacity-95"
        />
        {/* Seamless dark-navy gradient veil blending illustration cleanly into UI */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(3,9,29,0.58) 0%, rgba(3,9,29,0.12) 26%, rgba(3,9,29,0.38) 68%, rgba(3,9,29,0.96) 94%, #03091D 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 75% 65% at 50% 42%, rgba(246,201,83,0.1) 0%, rgba(3,9,29,0.55) 100%)',
          }}
        />
      </div>

      {/* Bottom Luminous Golden Mandala Horizon Glow */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-28 overflow-hidden flex items-end justify-center opacity-85">
        <div
          className="w-[460px] h-[140px] translate-y-12 rounded-full"
          style={{
            background:
              'radial-gradient(ellipse 50% 50% at 50% 50%, rgba(255,214,96,0.52) 0%, rgba(212,155,42,0.16) 48%, rgba(3,9,29,0) 76%)',
          }}
        />
        <svg
          viewBox="0 0 400 90"
          className="absolute bottom-0 w-[380px] sm:w-[500px] h-16 opacity-60"
          aria-hidden="true"
        >
          <ellipse cx="200" cy="72" rx="185" ry="26" fill="none" stroke="#E6B84D" strokeWidth="1" strokeDasharray="6 4" />
          <ellipse cx="200" cy="72" rx="142" ry="19" fill="none" stroke="#F6C953" strokeWidth="1.2" />
          <ellipse cx="200" cy="72" rx="92" ry="12" fill="none" stroke="#FFE79E" strokeWidth="1" />
        </svg>
      </div>

      {/* Top Header Bar: Golden Brain Crest + Title + Circular Settings & Bell Controls */}
      <header className="relative z-20 w-full max-w-xl mx-auto px-4 pt-3 sm:pt-5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#091536]/85 border border-[#E6B84D]/55 flex items-center justify-center shrink-0 shadow-[0_0_16px_rgba(230,184,77,0.28)]">
            <svg viewBox="0 0 36 36" className="w-5 h-5" aria-hidden="true">
              <path
                d="M17 7 C12 7, 9 10, 9 14 C7 16, 7 20, 9 22 C9 26, 12 29, 17 29 Z M19 7 C24 7, 27 10, 27 14 C29 16, 29 20, 27 22 C27 26, 24 29, 19 29 Z"
                fill="none"
                stroke="#F6C953"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <path
                d="M13 13 C15 13, 15 16, 13 17 M23 13 C21 13, 21 16, 23 17 M13 21 C15 21, 15 24, 13 25 M23 21 C21 21, 21 24, 23 25"
                fill="none"
                stroke="#FFE89E"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div className="text-[10px] sm:text-[11px] leading-tight tracking-[0.12em] uppercase font-bold text-[#F5D98E] truncate">
            <div>Homeopathic Materia Medica - 3D</div>
            <div className="text-[#E6B84D]/90">Open-World RPG</div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setInfoPanel((p) => (p === 'settings' ? 'none' : 'settings'))}
            aria-label="Audio and Display Settings"
            className="w-9 h-9 rounded-full bg-[#07112B]/85 border border-[#E6B84D]/55 hover:border-[#FFE89E] text-[#F6C953] flex items-center justify-center shadow-[0_0_16px_rgba(230,184,77,0.22)] transition-transform active:scale-95 cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setInfoPanel((p) => (p === 'notices' ? 'none' : 'notices'))}
            aria-label="Chapter 01 Updates"
            className="w-9 h-9 rounded-full bg-[#07112B]/85 border border-[#E6B84D]/55 hover:border-[#FFE89E] text-[#F6C953] flex items-center justify-center shadow-[0_0_16px_rgba(230,184,77,0.22)] transition-transform active:scale-95 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Centered RPG Title & Controls Stack */}
      <main className="relative z-10 w-full max-w-md mx-auto px-4 sm:px-5 pt-[11vh] sm:pt-[16vh] pb-5 flex flex-col items-center text-center my-auto mv-fade-up">
        {/* Glowing Golden-Ringed Sapphire Droplet Crest */}
        <div className="relative w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full bg-[#07112D] border-2 border-[#F6C953] flex items-center justify-center shadow-[0_0_32px_rgba(246,201,83,0.48),inset_0_0_14px_rgba(246,201,83,0.28)]">
          <div className="absolute inset-1 rounded-full border border-[#FFE89E]/45" />
          <svg viewBox="0 0 64 64" className="w-10 h-10 sm:w-11 sm:h-11" aria-label="MindVerse Droplet Crest">
            <path
              d="M32 10 C39 22, 47 30, 45 42 C43 50, 37 54, 32 55 C27 54, 21 50, 19 42 C17 30, 25 22, 32 10 Z"
              fill="url(#mvDropGrad)"
              stroke="#FFE79E"
              strokeWidth="2"
            />
            <circle cx="32" cy="37" r="4.5" fill="#FDE68A" />
            <defs>
              <linearGradient id="mvDropGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4F46E5" />
                <stop offset="55%" stopColor="#1D4ED8" />
                <stop offset="100%" stopColor="#1E1B4B" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Embossed Metallic Gold MINDVERSE Display Wordmark */}
        <h1
          className="mt-2.5 font-display text-[40px] sm:text-[54px] leading-none font-extrabold tracking-[0.08em] bg-gradient-to-b from-[#FFF7CE] via-[#F4C857] to-[#B77C1B] bg-clip-text text-transparent"
          style={{ filter: 'drop-shadow(0 4px 16px rgba(230,184,77,0.34))' }}
        >
          MINDVERSE
        </h1>

        {/* Ornamental Diamond Gold Divider */}
        <div className="mt-2 flex items-center justify-center gap-2.5 w-60">
          <div className="h-[1.5px] flex-1 bg-gradient-to-r from-transparent via-[#E6B84D]/80 to-[#FDE68A]" />
          <div className="w-2.5 h-2.5 rotate-45 bg-gradient-to-b from-[#FFF2B2] to-[#C88E24] shadow-[0_0_10px_rgba(246,201,83,0.8)]" />
          <div className="h-[1.5px] flex-1 bg-gradient-to-l from-transparent via-[#E6B84D]/80 to-[#FDE68A]" />
        </div>

        {/* Ornamental Bracketed Level 01 Plaque */}
        <div className="mt-3 px-5 py-1.5 rounded-full bg-[#06102B]/90 border border-[#E6B84D]/55 shadow-[0_0_24px_rgba(230,184,77,0.16)]">
          <span className="text-sm sm:text-base font-extrabold text-[#F6C953]">Level 01</span>
          <span className="mx-1.5 text-[#F6C953]/70">•</span>
          <span className="text-sm sm:text-base font-bold text-[#DCEAFF]">Ammonium Carbonicum</span>
        </div>

        <p className="mt-2.5 font-display text-xs sm:text-sm font-bold tracking-[0.07em] uppercase text-[#F2CA68]">
          Chapter 01 — The Mystery of Ammon Carb
        </p>

        <div className="mt-1.5 flex items-center justify-center gap-1.5 text-xs sm:text-sm text-[#E8EEF9] font-medium">
          <MapPin className="w-3.5 h-3.5 text-[#F6C953] fill-[#F6C953]/20" />
          <span>Zone 01 · Ancient Knowledge Village</span>
        </div>

        {/* Visual Preset Header + 3 Luminous RPG Preset Cards */}
        <div className="mt-6 w-full">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-[0.12em] uppercase px-1 mb-2.5">
            <span className="text-[#F5D98E] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rotate-45 bg-[#F6C953]" />
              <span>Visual Preset</span>
            </span>
            <span className="text-[#E6B84D]/90 normal-case tracking-normal font-semibold">
              Adaptive Mobile Engine
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {qualities.map(({ id, label, hint, Icon }) => {
              const active = quality === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectQuality(id)}
                  className={`min-h-[78px] px-2 py-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer active:scale-[0.97] ${
                    active
                      ? 'bg-gradient-to-b from-[#FFE68C] via-[#F2BE43] to-[#C8881C] border-[#FFF8D1] text-[#110C04] shadow-[0_0_26px_rgba(246,201,83,0.52),inset_0_1px_1px_rgba(255,255,255,0.7)]'
                      : 'bg-[#071230]/88 border-[#E6B84D]/35 text-[#EEF2FF] hover:border-[#F6C953]/70 hover:bg-[#0C1B44]/90'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${
                      active ? 'text-[#1B1204] fill-current' : 'text-[#F6C953]'
                    }`}
                  />
                  <div className="text-xs sm:text-sm font-extrabold leading-tight">{label}</div>
                  <div
                    className={`text-[10px] leading-tight ${
                      active ? 'text-[#221705]/85 font-semibold' : 'text-[#CBD5E1]/70'
                    }`}
                  >
                    {hint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Ornate Double-Beveled Molten Gold Primary Action Button */}
        <div className="mt-5 w-full relative flex items-center justify-center">
          <div className="pointer-events-none absolute -left-1.5 w-3.5 h-3.5 rotate-45 bg-gradient-to-b from-[#FFF3C4] to-[#C68A1E] border border-[#FFF8D1] shadow-[0_0_10px_rgba(246,201,83,0.8)] z-10" />
          <div className="pointer-events-none absolute -right-1.5 w-3.5 h-3.5 rotate-45 bg-gradient-to-b from-[#FFF3C4] to-[#C68A1E] border border-[#FFF8D1] shadow-[0_0_10px_rgba(246,201,83,0.8)] z-10" />

          <button
            type="button"
            onClick={onStart}
            className="w-full min-h-[58px] p-1 rounded-full bg-gradient-to-b from-[#FFF3B8] via-[#E5A931] to-[#9E6B14] shadow-[0_10px_36px_rgba(246,201,83,0.42)] hover:brightness-105 active:scale-[0.985] transition-all cursor-pointer"
          >
            <div className="w-full h-full min-h-[50px] px-6 py-2.5 rounded-full bg-gradient-to-b from-[#FFE07D] via-[#F2B737] to-[#D6921E] border border-[#FFF7CC]/75 text-[#140E03] font-extrabold text-sm sm:text-base tracking-[0.07em] uppercase flex items-center justify-center gap-2.5">
              <Play className="w-5 h-5 fill-current" />
              <span>{hasSavedProgress ? 'Continue Adventure' : 'Enter Ancient Village'}</span>
            </div>
          </button>
        </div>

        {/* Saved Progress Indicator */}
        {hasSavedProgress && (
          <div className="mt-3.5 px-4 py-1.5 rounded-full bg-[#061029]/85 border border-emerald-400/25 flex items-center justify-center gap-1.5 text-xs text-emerald-300 font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Saved progress ready — Aryaveer resumes in Zone 01</span>
          </div>
        )}

        {/* Bottom Ornamental Divider + Control Legend */}
        <div className="mt-3.5 flex items-center justify-center gap-2 w-40">
          <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#E6B84D]/55" />
          <div className="w-1.5 h-1.5 rotate-45 bg-[#F6C953]" />
          <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#E6B84D]/55" />
        </div>

        <p className="mt-2 text-[10px] sm:text-[11px] text-[#E6D4A7]/75 tracking-wide leading-relaxed">
          Joystick / WASD Move · Right Drag Look · Run · Jump · Interact · Esc Pause
        </p>
      </main>

      {/* Quick Popover Modal for Settings or Chapter Notices */}
      {infoPanel !== 'none' && (
        <div
          className="fixed inset-0 z-40 bg-[#020614]/75 flex items-center justify-center p-4"
          onClick={() => setInfoPanel('none')}
        >
          <div
            className="w-full max-w-sm bg-[#07112B] border border-[#E6B84D]/45 rounded-3xl p-5 shadow-[0_24px_60px_rgba(0,0,0,0.8)] mv-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-display text-base font-bold text-[#FFF3C4]">
                {infoPanel === 'settings' ? 'Engine Settings' : 'Chapter 01 Dispatch'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoPanel('none')}
                className="w-8 h-8 rounded-lg bg-white/[0.06] text-[#F5ECD8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {infoPanel === 'settings' ? (
              <div className="mt-4 space-y-3">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#0C193B] border border-[#E6B84D]/30 text-sm font-semibold text-[#F5ECD8] flex items-center justify-between cursor-pointer"
                >
                  <span>Game Audio &amp; Chimes</span>
                  <span className="flex items-center gap-1.5 text-[#F6C953]">
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    {muted ? 'Muted' : 'Active'}
                  </span>
                </button>
                <p className="text-xs text-[#CBD5E1]/75 leading-relaxed">
                  Balanced preset enables crisp antialiasing and high-detail stone &amp; wood textures tuned for smooth Android gameplay.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-2.5 text-xs text-[#E2E8F0]/85 leading-relaxed">
                <p className="font-bold text-[#F6C953]">Level 01: Ammonium Carbonicum (NH₄)₂CO₃</p>
                <p>
                  Complete all 5 Ancient Knowledge Village missions, pass 5-question Materia Medica MCQ trials, earn Gold Coins, and unlock all 5 illustrated study slides covering Topics 01–10.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
