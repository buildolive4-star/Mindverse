import React, { useState } from 'react';
import {
  Award,
  Backpack,
  BookOpen,
  CheckCircle2,
  Coins,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { LANDMARKS, NPCS, STUDY_SLIDES } from '../data/gameData';
import type {
  ActiveModal,
  GraphicsQuality,
  InventoryItem,
  MissionTask,
  NpcDef,
  PlayerHudState,
} from '../types/game';

interface GameModalsProps {
  activeModal: ActiveModal;
  activeNpc: NpcDef | null;
  hud: PlayerHudState;
  tasks: MissionTask[];
  unlockedSlideIds: number[];
  masteryQuizPassed: boolean;
  inventory: InventoryItem[];
  quality: GraphicsQuality;
  muted: boolean;
  onClose: () => void;
  onDialogueFinished: (npcId: string) => void;
  onOpenStudySlide: (slideId: number) => void;
  onPracticeSlideQuiz: (slideId: number) => void;
  onChangeQuality: (q: GraphicsQuality) => void;
  onToggleMute: () => void;
  onResetProgress: () => void;
  onReturnToTitle: () => void;
  onFastTravel: (x: number, z: number, name: string) => void;
}

export const GameModals: React.FC<GameModalsProps> = ({
  activeModal,
  activeNpc,
  hud,
  tasks,
  unlockedSlideIds,
  masteryQuizPassed,
  inventory,
  quality,
  muted,
  onClose,
  onDialogueFinished,
  onOpenStudySlide,
  onPracticeSlideQuiz,
  onChangeQuality,
  onToggleMute,
  onResetProgress,
  onReturnToTitle,
  onFastTravel,
}) => {
  const [lineIdx, setLineIdx] = useState(0);
  const [bookTab, setBookTab] = useState<'slides' | 'topics'>('slides');

  if (activeModal === 'none' || activeModal === 'quiz' || activeModal === 'study_slide') return null;

  if (activeModal === 'dialogue' && activeNpc) {
    const safeIdx = Math.min(lineIdx, activeNpc.dialogues.length - 1);
    const isLast = safeIdx >= activeNpc.dialogues.length - 1;
    const handleNext = () => {
      if (isLast) {
        setLineIdx(0);
        onDialogueFinished(activeNpc.id);
      } else {
        setLineIdx(safeIdx + 1);
      }
    };

    return (
      <div className="fixed inset-0 z-40 flex items-end justify-center p-3 sm:p-6 bg-[#030612]/55">
        <div className="w-full max-w-2xl bg-[#091127]/96 border border-[#E6B84D]/35 rounded-3xl p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.72)] mv-fade-up">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-b from-[#1A2956] to-[#0D1734] border border-[#E6B84D]/40 flex items-center justify-center text-[#F3CA62] shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#FFF3C4] tracking-wide">
                  {activeNpc.name}
                </h3>
                <p className="text-xs text-[#93C5FD]/85 font-medium">{activeNpc.title}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setLineIdx(0);
                onClose();
              }}
              aria-label="Close Dialogue"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8]/75 hover:text-[#FFF3C4] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#F5ECD8]/92">
            {activeNpc.dialogues[safeIdx]}
          </p>

          <div className="mt-5 pt-3.5 border-t border-white/[0.07] flex items-center justify-between">
            <span className="font-mono text-xs text-[#F5ECD8]/50 tabular-nums">
              {safeIdx + 1} / {activeNpc.dialogues.length}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="min-h-[44px] px-6 py-2 rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] font-extrabold text-sm tracking-wide cursor-pointer shadow-md"
            >
              {isLast ? 'Finish' : 'Continue'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'knowledge') {
    const unlockedCount = unlockedSlideIds.length;
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 bg-[#030612]/80">
        <div className="w-full max-w-3xl max-h-[88dvh] flex flex-col bg-[#080F24] border border-[#E6B84D]/30 rounded-3xl overflow-hidden shadow-[0_28px_72px_rgba(0,0,0,0.78)] mv-scale-in">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#E6B84D]/14 border border-[#E6B84D]/35 flex items-center justify-center text-[#F3CA62] shrink-0">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#FFF3C4] truncate tracking-wide">
                  Ammonium Carbonicum — Knowledge Book
                </h3>
                <div className="text-[11px] text-[#93C5FD]/85 truncate">
                  Chapter 01: The Mystery of Ammon Carb · {unlockedCount}/5 Study Slides Unlocked
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Knowledge Book"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Segmented Control */}
          <div className="px-5 pt-3.5 pb-1 flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#050A18] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setBookTab('slides')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  bookTab === 'slides'
                    ? 'bg-gradient-to-b from-[#F3CA62] to-[#C88E24] text-[#070C1D]'
                    : 'text-[#F5ECD8]/70 hover:text-[#FFF3C4]'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Study Slides ({unlockedCount}/5)</span>
              </button>
              <button
                type="button"
                onClick={() => setBookTab('topics')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  bookTab === 'topics'
                    ? 'bg-gradient-to-b from-[#F3CA62] to-[#C88E24] text-[#070C1D]'
                    : 'text-[#F5ECD8]/70 hover:text-[#FFF3C4]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>All 10 Topics Notes</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#F6C953] tabular-nums">
              <Coins className="w-4 h-4" />
              <span>{hud.coins} Gold</span>
            </div>
          </div>

          <div className="p-5 overflow-y-auto mv-scroll space-y-4">
            {bookTab === 'slides' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {STUDY_SLIDES.map((slide) => {
                  const unlocked = unlockedSlideIds.includes(slide.id);
                  const missionDef = tasks.find((t) => t.id === slide.missionId);

                  return (
                    <div
                      key={slide.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col transition-all ${
                        unlocked
                          ? 'bg-[#0E1836] border-[#E6B84D]/35 hover:border-[#E6B84D]/65'
                          : 'bg-[#060C1E] border-white/[0.07] opacity-80'
                      }`}
                    >
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onOpenStudySlide(slide.id)}
                          className="relative aspect-[16/9] w-full bg-[#040814] overflow-hidden cursor-pointer group"
                        >
                          <img
                            src={slide.imagePath}
                            alt={slide.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                          />
                        </button>
                      ) : (
                        <div className="aspect-[16/9] w-full bg-[#050916] flex flex-col items-center justify-center gap-1.5 px-4 text-center border-b border-white/[0.06]">
                          <Lock className="w-6 h-6 text-[#E6B84D]/50" />
                          <div className="text-xs font-bold text-[#F5ECD8]/75">
                            Complete Mission 0{slide.missionId} to Unlock
                          </div>
                          {slide.missionId > 1 && (
                            <div className="text-[10px] text-[#93C5FD]/75">
                              Pass 5 MCQs on Slide 0{slide.missionId - 1}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <div className="text-[11px] text-[#93C5FD] font-semibold flex items-center justify-between gap-2">
                            <span>
                              {slide.shortLabel} · {slide.topicRange}
                            </span>
                            {unlocked ? (
                              <span className="text-emerald-300 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                              </span>
                            ) : (
                              <span className="font-mono text-[#F6C953] tabular-nums">
                                +{missionDef?.coins ?? 50}
                              </span>
                            )}
                          </div>
                          <h4 className="mt-1 font-display text-sm font-bold text-[#FFF3C4]">
                            {slide.title}
                          </h4>
                          <p className="mt-1 text-xs text-[#F5ECD8]/70 line-clamp-2 leading-relaxed">
                            {unlocked ? slide.keyTakeaway : missionDef?.description}
                          </p>
                        </div>

                        {unlocked && (
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onOpenStudySlide(slide.id)}
                              className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Slide</span>
                            </button>
                            {slide.id === 5 && (
                              <button
                                type="button"
                                onClick={() => onPracticeSlideQuiz(5)}
                                className="flex-1 min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/18 border border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/28 font-bold text-xs cursor-pointer"
                              >
                                {masteryQuizPassed ? 'Replay Mastery' : 'Mastery +100'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3.5">
                {STUDY_SLIDES.map((slide) => {
                  const unlocked = unlockedSlideIds.includes(slide.id);
                  return slide.topics.map((topic) => (
                    <div
                      key={topic.topicNumber}
                      className={`rounded-2xl border p-4 ${
                        unlocked
                          ? 'bg-[#0E1836] border-[#E6B84D]/28'
                          : 'bg-[#060C1E] border-white/[0.07] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
                        <div>
                          <div className="text-[11px] text-[#93C5FD] font-semibold">
                            {topic.topicNumber} · {slide.shortLabel}
                          </div>
                          <h4 className="font-display text-base font-bold text-[#FFF3C4]">
                            {topic.title}
                          </h4>
                        </div>
                        {unlocked ? (
                          <button
                            type="button"
                            onClick={() => onOpenStudySlide(slide.id)}
                            className="min-h-[34px] px-3 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-[#E6B84D]/35 text-[#F3CA62] text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            View Image
                          </button>
                        ) : (
                          <span className="text-xs text-[#F5ECD8]/50 flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5" /> Mission 0{slide.missionId}
                          </span>
                        )}
                      </div>

                      {unlocked ? (
                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {topic.sections.map((sec) => (
                            <div key={sec.heading} className="space-y-1">
                              <div className="text-xs font-bold text-[#F3CA62]">{sec.heading}</div>
                              {sec.body && (
                                <p className="text-xs sm:text-sm text-[#F5ECD8]/88 leading-relaxed">
                                  {sec.body}
                                </p>
                              )}
                              {sec.bullets && (
                                <ul className="space-y-1 text-xs sm:text-sm text-[#F5ECD8]/88">
                                  {sec.bullets.map((b) => (
                                    <li key={b} className="flex items-start gap-2">
                                      <span className="text-[#E6B84D] font-bold">·</span>
                                      <span>{b}</span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="mt-2.5 text-xs text-[#F5ECD8]/55">
                          Complete Mission 0{slide.missionId} in Ancient Knowledge Village to unlock this topic’s full notes and illustrated chart.
                        </p>
                      )}
                    </div>
                  ));
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'inventory') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-[#030612]/78">
        <div className="w-full max-w-lg max-h-[84vh] flex flex-col bg-[#080F24] border border-[#E6B84D]/30 rounded-3xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.75)] mv-scale-in">
          <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Backpack className="w-5 h-5 text-[#F3CA62]" />
              <h3 className="font-display text-lg font-bold text-[#FFF3C4] tracking-wide">
                Aryaveer’s Satchel
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Satchel"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto mv-scroll space-y-2.5">
            {inventory.map((item) => (
              <div
                key={item.id}
                className="bg-[#0E1836] border border-white/[0.08] rounded-2xl p-3.5 flex items-start justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-bold text-[#FFF3C4]">{item.name}</div>
                  <div className="text-[11px] text-[#93C5FD]/85 mt-0.5 font-medium">{item.category}</div>
                  <p className="text-xs text-[#F5ECD8]/75 mt-1 leading-relaxed">{item.description}</p>
                </div>
                <span className="font-mono text-xs font-bold text-[#F6C953] tabular-nums shrink-0">
                  {item.category === 'Currency' ? `${item.quantity} Gold` : `×${item.quantity}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'map') {
    const toPct = (coord: number) => Math.max(4, Math.min(96, ((coord + 136) / 272) * 100));
    const safeFastTravel = (lm: (typeof LANDMARKS)[number]) => {
      // Spawn cleanly on the paved approach right beside water/fountain/gate landmarks
      let tx = lm.x;
      let tz = lm.z;
      if (lm.id === 'square') tz = 8;
      else if (lm.id === 'pond') tz = -35;
      else if (lm.id === 'east_pond') tz = -72;
      else if (lm.id === 'temple') tz = -35;
      else if (lm.id === 'south_plaza') tz = 69;
      else if (lm.id === 'west_pavilion') tx = -78;
      else if (lm.id === 'north_gate') tz = -114;
      onFastTravel(tx, tz, lm.name);
    };

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-2.5 sm:p-5 bg-[#030612]/80">
        <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col bg-[#080F24] border border-[#E6B84D]/35 rounded-3xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.78)] mv-scale-in">
          <div className="px-4 sm:px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <MapPin className="w-5 h-5 text-[#F3CA62] shrink-0" />
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#FFF3C4] tracking-wide truncate">
                  Grand Village Map (280m × 280m)
                </h3>
                <p className="text-[10px] sm:text-[11px] text-[#93C5FD]/85 truncate">
                  Tap any landmark or Go button to Fast Travel instantly
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Map"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto mv-scroll flex flex-col sm:flex-row gap-4 sm:gap-5 items-center sm:items-start">
            {/* Interactive 280m x 280m World Map Canvas */}
            <div className="relative w-64 h-64 sm:w-72 sm:h-72 shrink-0 rounded-2xl bg-[#10251A] border border-[#E6B84D]/45 overflow-hidden shadow-inner">
              {/* Outer Ring Scenic Boulevard (±78m -> 21.3% to 78.7%) */}
              <div
                className="absolute border-[3px] border-[#C8A46E]/50 rounded-md pointer-events-none"
                style={{ left: '21.3%', right: '21.3%', top: '21.3%', bottom: '21.3%' }}
              />
              {/* Main N-S & E-W Grand Avenues */}
              <div className="absolute left-1/2 top-2 bottom-2 w-2 -translate-x-1/2 bg-[#C8A46E]/65 pointer-events-none" />
              <div className="absolute top-1/2 left-4 right-4 h-2 -translate-y-1/2 bg-[#C8A46E]/65 pointer-events-none" />
              {/* Central Mandapa Square */}
              <div className="absolute left-1/2 top-1/2 w-6 h-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#F3CA62] bg-[#C8A46E]/50 pointer-events-none" />

              {/* District Cardinal Watermarks */}
              <span className="absolute top-1.5 left-2 text-[8px] font-bold tracking-wider uppercase text-emerald-300/45 pointer-events-none">
                N · Sanctuary
              </span>
              <span className="absolute bottom-1.5 left-2 text-[8px] font-bold tracking-wider uppercase text-amber-200/45 pointer-events-none">
                S · Heritage
              </span>

              {LANDMARKS.map((lm) => (
                <button
                  key={lm.id}
                  type="button"
                  title={`Fast Travel: ${lm.name}`}
                  onClick={() => safeFastTravel(lm)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group"
                  style={{ left: `${toPct(lm.x)}%`, top: `${toPct(lm.z)}%` }}
                >
                  <div
                    className="w-3 h-3 rounded-full border border-white/90 shadow group-hover:scale-125 transition-transform"
                    style={{ backgroundColor: lm.color }}
                  />
                  <span className="mt-0.5 text-[7.5px] font-bold text-[#FFF3C4] bg-[#070C1D]/88 px-1 py-0.5 rounded whitespace-nowrap">
                    {lm.name.split(' ')[0]}
                  </span>
                </button>
              ))}

              {NPCS.map((n) => (
                <div
                  key={n.id}
                  title={n.name}
                  className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-amber-300 border border-[#070C1D] pointer-events-none"
                  style={{ left: `${toPct(n.position[0])}%`, top: `${toPct(n.position[2])}%` }}
                />
              ))}

              {/* Player Live Position */}
              <div
                className="absolute w-3.5 h-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400 border-2 border-white shadow-[0_0_12px_rgba(34,211,238,0.9)] pointer-events-none"
                style={{ left: `${toPct(hud.posX)}%`, top: `${toPct(hud.posZ)}%` }}
              />
            </div>

            {/* Fast Travel Landmark Directory */}
            <div className="flex-1 w-full space-y-1.5 text-xs">
              <div className="flex items-center justify-between mb-1">
                <span className="font-display text-sm text-[#F3CA62] font-bold">
                  Zone 01 Fast Travel
                </span>
                <span className="font-mono text-[10px] text-cyan-300 font-semibold tabular-nums">
                  ({hud.posX.toFixed(0)}, {hud.posZ.toFixed(0)})
                </span>
              </div>
              <div className="space-y-1.5 max-h-[38dvh] sm:max-h-[260px] overflow-y-auto mv-scroll pr-1">
                {LANDMARKS.map((lm) => (
                  <div
                    key={lm.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-[#0E1836] border border-white/[0.07]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: lm.color }}
                      />
                      <div className="min-w-0">
                        <div className="font-semibold text-[#FFF3C4] truncate">{lm.name}</div>
                        <div className="text-[10px] text-[#93C5FD]/80 truncate">{lm.subtitle}</div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => safeFastTravel(lm)}
                      className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#E6B84D]/18 hover:bg-[#E6B84D] text-[#F6C953] hover:text-[#070C1D] border border-[#E6B84D]/45 font-bold text-[11px] flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                    >
                      <Navigation className="w-3 h-3" />
                      <span>Go</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeModal === 'victory') {
    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#030612]/84">
        <div className="w-full max-w-md bg-[#091127] border border-[#E6B84D]/45 rounded-3xl p-6 sm:p-7 text-center shadow-[0_28px_72px_rgba(0,0,0,0.8)] mv-scale-in">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-gradient-to-b from-[#E6B84D]/25 to-[#E6B84D]/5 border border-[#E6B84D]/55 flex items-center justify-center text-[#F3CA62]">
            <Award className="w-9 h-9" />
          </div>
          <h3 className="mt-4 font-display text-2xl font-extrabold text-[#FFF3C4] tracking-wide">
            Chapter 01 Complete
          </h3>
          <p className="mt-1 text-sm text-[#93C5FD] font-semibold">
            Ammonium Carbonicum — All 5 Slides &amp; 10 Topics Unlocked
          </p>
          <p className="mt-3 text-xs sm:text-sm text-[#F5ECD8]/80 leading-relaxed">
            You completed all five trials of Ancient Knowledge Village, passed every Materia Medica MCQ challenge, and unlocked the complete study archive for{' '}
            <span className="font-mono font-bold text-[#F3CA62]">(NH₄)₂CO₃</span>.
          </p>
          <div className="mt-4 py-3 px-4 rounded-2xl bg-emerald-950/50 border border-emerald-400/35 text-emerald-200 text-xs sm:text-sm font-bold space-y-1 font-mono tabular-nums">
            <div>+100 Bonus Coins · +100 Bonus XP</div>
            <div className="text-[#F6C953] flex items-center justify-center gap-1.5">
              <Coins className="w-4 h-4" />
              <span>Total Balance: {hud.coins} Gold</span>
            </div>
          </div>
          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onPracticeSlideQuiz(5)}
              className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] font-extrabold text-sm cursor-pointer"
            >
              Final Mastery Quiz (Topics 09–10 · +100 Gold)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] font-extrabold text-sm cursor-pointer"
            >
              Continue Exploring Village
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Pause Modal
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-[#030612]/78">
      <div className="w-full max-w-md max-h-[88dvh] overflow-y-auto mv-scroll bg-[#091127] border border-[#E6B84D]/35 rounded-3xl p-5 sm:p-6 shadow-[0_24px_64px_rgba(0,0,0,0.75)] mv-scale-in">
        <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.08]">
          <h3 className="font-display text-lg font-bold text-[#FFF3C4] tracking-wide">Paused</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Resume"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#F5ECD8]/60 mb-2">
              Visual Preset
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#050A18] border border-white/[0.08]">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChangeQuality(q)}
                  className={`min-h-[40px] rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                    quality === q
                      ? 'bg-gradient-to-b from-[#F3CA62] to-[#C88E24] text-[#070C1D]'
                      : 'text-[#F5ECD8]/75 hover:text-[#FFF3C4]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-full min-h-[44px] px-4 rounded-xl bg-[#0E1836] border border-white/[0.08] hover:border-[#E6B84D]/35 text-[#F5ECD8] font-semibold text-sm flex items-center justify-between transition-colors cursor-pointer"
          >
            <span>Sound &amp; Ambience</span>
            <span className="flex items-center gap-1.5 text-[#F3CA62]">
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              {muted ? 'Muted' : 'Active'}
            </span>
          </button>

          <div className="flex items-center justify-between text-xs text-[#F5ECD8]/70 font-mono tabular-nums px-1">
            <span>Progress: {tasks.filter((t) => t.completed).length}/5 Trials</span>
            <span className="text-[#F6C953] font-bold">{hud.coins} Gold</span>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] font-extrabold text-sm cursor-pointer shadow-md"
            >
              Resume Adventure
            </button>
            <button
              type="button"
              onClick={onResetProgress}
              className="w-full min-h-[42px] rounded-xl bg-red-950/35 hover:bg-red-950/55 border border-red-400/30 text-red-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Chapter 01 Progress</span>
            </button>
            <button
              type="button"
              onClick={onReturnToTitle}
              className="w-full min-h-[42px] rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-[#F5ECD8]/85 font-semibold text-xs cursor-pointer"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
