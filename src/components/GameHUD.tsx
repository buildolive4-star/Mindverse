import React, { useState } from 'react';
import {
  Backpack,
  BookOpen,
  CheckCircle2,
  Circle,
  Coins,
  Compass,
  ListChecks,
  Map as MapIcon,
  Navigation,
  Pause,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { ActiveModal, MissionTask, PlayerHudState } from '../types/game';

interface GameHUDProps {
  hud: PlayerHudState;
  tasks: MissionTask[];
  unlockedSlideIds: number[];
  pendingQuizTaskId: number | null;
  muted: boolean;
  toast: string | null;
  onToggleMute: () => void;
  onOpenModal: (modal: ActiveModal) => void;
  onOpenStudySlide: (slideId: number) => void;
  onResumePendingQuiz: (taskId: number) => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  tasks,
  unlockedSlideIds,
  pendingQuizTaskId,
  muted,
  toast,
  onToggleMute,
  onOpenModal,
  onOpenStudySlide,
  onResumePendingQuiz,
}) => {
  // Collapsed by default on mobile so 90%+ of the 3D world stays unobstructed
  const [missionOpen, setMissionOpen] = useState(false);

  const completedCount = tasks.filter((t) => t.completed).length;
  const hpPct = Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const activeTask = tasks.find((t) => !t.completed) ?? null;
  const pendingQuizTask = pendingQuizTaskId
    ? tasks.find((t) => t.id === pendingQuizTaskId && !t.completed) ?? null
    : null;

  // Convert camera-relative angle (radians) to CSS rotation degrees (0 = up/ahead)
  const arrowDeg = Math.round((hud.questTargetAngle * 180) / Math.PI);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between"
      style={{
        paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(10px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(10px, env(safe-area-inset-right, 0px))',
      }}
    >
      {/* Top Row: Compact Hero Crest | Live Quest Compass | Sleek Action Toolbar */}
      <div className="flex items-start justify-between gap-1.5 sm:gap-2">
        {/* Top-Left: Sleek Hero Status Crest (overlap-proof on 320px+ portrait & landscape phones) */}
        <div className="pointer-events-auto bg-[#070D1F]/88 border border-[#E6B84D]/35 rounded-2xl px-2.5 py-1.5 sm:px-3.5 sm:py-2.5 w-[114px] min-[390px]:w-[130px] sm:w-[190px] shrink-0 shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
          <div className="flex items-center justify-between gap-1">
            <span className="font-display text-[10px] min-[390px]:text-[11px] sm:text-sm font-bold text-[#FFF3C4] tracking-wide truncate">
              {hud.name}
            </span>
            <span className="font-mono text-[9px] sm:text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-[#E6B84D]/20 border border-[#E6B84D]/45 text-[#F3CA62] tabular-nums shrink-0">
              Lv.{hud.level}
            </span>
          </div>

          {/* Slim Integrated HP & XP Bars */}
          <div className="mt-1 sm:mt-1.5 space-y-1">
            <div className="flex items-center gap-1">
              <span className="text-[8px] sm:text-[9px] font-bold text-emerald-300/85 w-3.5">HP</span>
              <div className="h-1.5 flex-1 rounded-full bg-[#040814] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-150"
                  style={{ width: `${hpPct}%` }}
                />
              </div>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[8px] sm:text-[9px] font-bold text-[#E6B84D]/85 w-3.5">XP</span>
              <div className="h-1.5 flex-1 rounded-full bg-[#040814] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C88E24] to-[#F7D774] transition-all duration-150"
                  style={{ width: `${xpPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Gleaming Gold Coins Counter */}
          <div className="mt-1 sm:mt-1.5 pt-1 border-t border-white/[0.08] flex items-center justify-between">
            <span className="flex items-center gap-1 text-[9px] sm:text-[10px] text-[#F5ECD8]/65 font-medium">
              <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F6C953]" />
              <span>Gold</span>
            </span>
            <span className="font-mono text-[10px] sm:text-sm font-bold text-[#F6C953] tabular-nums">
              {hud.coins}
            </span>
          </div>
        </div>

        {/* Top-Center (Desktop/Tablet) Live Objective Compass */}
        <div className="pointer-events-auto hidden md:flex flex-col items-center gap-1.5 max-w-xs">
          {pendingQuizTask ? (
            <button
              type="button"
              onClick={() => onResumePendingQuiz(pendingQuizTask.id)}
              className="px-4 py-2 rounded-2xl bg-gradient-to-r from-[#D49B2A] via-[#F3CA62] to-[#D49B2A] text-[#070C1D] font-extrabold text-xs flex items-center gap-2 shadow-[0_8px_26px_rgba(230,184,77,0.4)] cursor-pointer hover:brightness-105"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>Take 5-MCQ Quiz → Unlock Slide 0{pendingQuizTask.unlocksSlideId}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMissionOpen((v) => !v)}
              className="px-3.5 py-2 rounded-2xl bg-[#070D1F]/86 border border-[#E6B84D]/30 hover:border-[#E6B84D]/60 flex items-center gap-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.42)] cursor-pointer transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-[#E6B84D]/15 border border-[#E6B84D]/45 flex items-center justify-center shrink-0">
                <Navigation
                  className="w-3.5 h-3.5 text-[#F6C953] transition-transform duration-100"
                  style={{ transform: `rotate(${arrowDeg}deg)` }}
                />
              </div>
              <div className="text-left min-w-0">
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#E6B84D]/80 font-semibold leading-none">
                  {activeTask ? `Mission 0${activeTask.id}` : 'Chapter 01 Complete'}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-[#FFF3C4] truncate">
                  <span className="truncate">{hud.questTargetName}</span>
                  <span className="font-mono text-[11px] text-[#93C5FD] tabular-nums shrink-0">
                    {hud.questTargetDist}m
                  </span>
                </div>
              </div>
            </button>
          )}
        </div>

        {/* Top-Right: Clean 4-Icon Mobile Toolbar (never collides with Hero Card) + Compass Pill Below */}
        <div className="flex flex-col items-end gap-1.5 min-w-0">
          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => setMissionOpen((v) => !v)}
              aria-label="Missions"
              title="Missions & Objectives"
              className={`hidden sm:flex relative min-w-[40px] min-h-[40px] px-2 rounded-xl border items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer shadow-md ${
                missionOpen || pendingQuizTask
                  ? 'bg-[#E6B84D] border-[#FFF2B2] text-[#070C1D]'
                  : 'bg-[#070D1F]/86 border-[#E6B84D]/30 text-[#F3CA62] hover:bg-[#101C3B]'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span className="font-mono text-[11px] tabular-nums">{completedCount}/5</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('knowledge')}
              aria-label="Knowledge Book"
              title="Knowledge Book (Slides & Notes)"
              className="relative w-9 h-9 sm:w-auto sm:min-w-[40px] sm:min-h-[40px] sm:px-2.5 rounded-xl bg-[#070D1F]/86 border border-[#E6B84D]/30 text-[#F3CA62] hover:bg-[#101C3B] flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer shadow-md"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden lg:inline">Book ({unlockedSlideIds.length}/5)</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('inventory')}
              aria-label="Bag"
              title="Bag"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#070D1F]/86 border border-[#E6B84D]/30 text-[#F3CA62] hover:bg-[#101C3B] flex items-center justify-center transition-colors cursor-pointer shadow-md"
            >
              <Backpack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('map')}
              aria-label="Village Map"
              title="Village Map"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#070D1F]/86 border border-[#E6B84D]/30 text-[#F3CA62] hover:bg-[#101C3B] flex items-center justify-center transition-colors cursor-pointer shadow-md"
            >
              <MapIcon className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
              title={muted ? 'Unmute' : 'Mute'}
              className="hidden sm:flex w-10 h-10 rounded-xl bg-[#070D1F]/86 border border-[#E6B84D]/30 text-[#F3CA62] hover:bg-[#101C3B] items-center justify-center transition-colors cursor-pointer shadow-md"
            >
              {muted ? <VolumeX className="w-4 h-4 text-[#F5ECD8]/55" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('pause')}
              aria-label="Pause Game"
              title="Pause"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#070D1F]/86 border border-[#E6B84D]/30 text-[#F3CA62] hover:bg-[#101C3B] flex items-center justify-center transition-colors cursor-pointer shadow-md"
            >
              <Pause className="w-4 h-4" />
            </button>
          </div>

          {/* Mobile Compact Missions (2/5) + Live Waypoint Compass Strip (always clear of left Hero Card) */}
          <div className="pointer-events-auto md:hidden">
            {pendingQuizTask ? (
              <button
                type="button"
                onClick={() => onResumePendingQuiz(pendingQuizTask.id)}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] text-[#070C1D] font-extrabold text-[11px] flex items-center gap-1.5 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Start Quiz → Slide 0{pendingQuizTask.unlocksSlideId}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMissionOpen((v) => !v)}
                className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 shadow-md cursor-pointer transition-colors ${
                  missionOpen
                    ? 'bg-[#E6B84D] border-[#FFF2B2] text-[#070C1D]'
                    : 'bg-[#070D1F]/86 border-[#E6B84D]/30 text-[#FFF3C4]'
                }`}
              >
                <Navigation
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-100 ${
                    missionOpen ? 'text-[#070C1D]' : 'text-[#F6C953]'
                  }`}
                  style={{ transform: `rotate(${arrowDeg}deg)` }}
                />
                <span className="text-[11px] font-bold max-w-[104px] truncate">
                  {hud.questTargetName}
                </span>
                <span
                  className={`font-mono text-[10px] font-bold tabular-nums ${
                    missionOpen ? 'text-[#070C1D]/80' : 'text-[#93C5FD]'
                  }`}
                >
                  {hud.questTargetDist}m
                </span>
                <span
                  className={`font-mono text-[10px] font-bold pl-1 border-l tabular-nums ${
                    missionOpen ? 'border-[#070C1D]/25 text-[#070C1D]' : 'border-white/15 text-[#F6C953]'
                  }`}
                >
                  {completedCount}/5
                </span>
              </button>
            )}
          </div>

          {/* Expandable Mission Checklist Drawer (only opens when tapped!) */}
          {missionOpen && (
            <div className="pointer-events-auto w-[250px] sm:w-[290px] bg-[#070D1F]/94 border border-[#E6B84D]/35 rounded-2xl overflow-hidden shadow-[0_16px_44px_rgba(0,0,0,0.6)] mv-fade-up">
              <div className="px-3.5 py-2.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Compass className="w-4 h-4 text-[#F3CA62] shrink-0" />
                  <span className="font-display text-xs font-bold text-[#FFF3C4] truncate">
                    Ammon Carb Trials ({completedCount}/5)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMissionOpen(false)}
                  aria-label="Close Mission List"
                  className="w-6 h-6 rounded-lg hover:bg-white/10 text-[#F5ECD8]/65 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-2.5 space-y-1.5 max-h-[46vh] overflow-y-auto mv-scroll">
                {tasks.map((t) => {
                  const isPendingQuiz = pendingQuizTaskId === t.id && !t.completed;
                  const canViewSlide = t.completed && unlockedSlideIds.includes(t.unlocksSlideId);
                  const isCurrent = activeTask?.id === t.id;

                  return (
                    <div
                      key={t.id}
                      className={`rounded-xl p-2 transition-colors ${
                        isCurrent
                          ? 'bg-[#E6B84D]/12 border border-[#E6B84D]/35'
                          : 'bg-white/[0.025] border border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!canViewSlide && !isPendingQuiz}
                        onClick={() => {
                          if (isPendingQuiz) onResumePendingQuiz(t.id);
                          else if (canViewSlide) onOpenStudySlide(t.unlocksSlideId);
                        }}
                        className={`w-full text-left flex items-start justify-between gap-2 text-[11px] leading-snug ${
                          canViewSlide || isPendingQuiz ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <span className="flex items-start gap-2 min-w-0">
                          {t.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                isCurrent ? 'text-[#F6C953]' : 'text-[#F5ECD8]/35'
                              }`}
                            />
                          )}
                          <span
                            className={`min-w-0 break-words ${
                              t.completed
                                ? 'line-through text-[#F5ECD8]/45'
                                : isCurrent
                                  ? 'text-[#FFF3C4] font-semibold'
                                  : 'text-[#F5ECD8]/75'
                            }`}
                          >
                            {t.title}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] font-bold text-[#F6C953] tabular-nums shrink-0 mt-0.5">
                          +{t.coins}
                        </span>
                      </button>

                      {canViewSlide && (
                        <button
                          type="button"
                          onClick={() => onOpenStudySlide(t.unlocksSlideId)}
                          className="mt-1.5 ml-5 text-[10px] font-semibold text-[#93C5FD] hover:underline cursor-pointer"
                        >
                          View Slide 0{t.unlocksSlideId} →
                        </button>
                      )}

                      {isPendingQuiz && (
                        <button
                          type="button"
                          onClick={() => onResumePendingQuiz(t.id)}
                          className="mt-2 w-full py-1.5 px-2.5 rounded-lg bg-[#E6B84D] hover:bg-[#f3cb65] text-[#070C1D] font-extrabold text-[11px] text-center cursor-pointer"
                        >
                          Take 5-MCQ Quiz → Unlock Slide 0{t.unlocksSlideId}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sleek Non-Blocking Floating Toast */}
      {toast && (
        <div className="self-center mb-24 sm:mb-16 px-4 py-2.5 rounded-2xl bg-[#070D1F]/94 border border-[#E6B84D]/55 text-[#FFF3C4] text-xs sm:text-sm font-semibold shadow-[0_12px_32px_rgba(0,0,0,0.55)] text-center max-w-[88vw] mv-fade-up">
          {toast}
        </div>
      )}
    </div>
  );
};
