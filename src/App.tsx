import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { LoadingScreen } from './components/LoadingScreen';
import { MobileControls } from './components/MobileControls';
import { SplashMenu } from './components/SplashMenu';
import { McqQuizModal, StudySlideModal } from './components/StudyAndQuizModal';
import {
  buildInventoryFromSave,
  clearSaveData,
  computeLevelFromXp,
  getDefaultSave,
  GLB_ASSETS,
  INITIAL_MISSION_TASKS,
  loadSaveData,
  NPCS,
  persistSaveData,
  STUDY_SLIDES,
} from './data/gameData';
import { AssetLoader } from './engine/AssetLoader';
import { AudioManager } from './engine/AudioManager';
import { GameEngine } from './engine/GameEngine';
import type {
  ActiveModal,
  GameScreen,
  GraphicsQuality,
  InteractionTarget,
  LoadingProgress,
  NpcDef,
  PlayerHudState,
  SaveData,
} from './types/game';

class MindVerseErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full bg-[#080F24] text-[#F5E6C4] flex flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md bg-[#0D1736] border border-[#E6B84D]/60 rounded-2xl p-6 shadow-2xl">
            <h2 className="text-xl font-extrabold text-[#E6B84D]">MindVerse Recovery</h2>
            <p className="mt-2 text-sm text-[#F5E6C4]/85">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#E6B84D] text-[#080F24] font-extrabold text-sm cursor-pointer"
            >
              Reload Ancient Village
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <MindVerseErrorBoundary>
      <MindVerseApp />
    </MindVerseErrorBoundary>
  );
}

interface ActiveQuizContext {
  mode: 'mission' | 'final_mastery';
  taskId: number | null;
  quizSlideId: number;
  unlockSlideId: number | null;
  missionCoinReward: number;
  title: string;
}

interface SlideRewardBanner {
  missionTitle: string;
  coinsEarned: number;
  xpEarned: number;
  quizBonusCoins?: number;
  showVictoryOnClose?: boolean;
}

function MindVerseApp() {
  const initialSave = useMemo(() => loadSaveData(), []);
  const [screen, setScreen] = useState<GameScreen>('splash');
  const [saveData, setSaveData] = useState<SaveData>(initialSave);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [activeNpc, setActiveNpc] = useState<NpcDef | null>(null);
  const [activeSlideId, setActiveSlideId] = useState<number | null>(null);
  const [slideReward, setSlideReward] = useState<SlideRewardBanner | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<ActiveQuizContext | null>(null);
  const [interactionTarget, setInteractionTarget] = useState<InteractionTarget | null>(null);
  const [muted, setMuted] = useState(false);
  const [sprintActive, setSprintActive] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showIntroOverlay, setShowIntroOverlay] = useState(false);

  const [loadingProgress, setLoadingProgress] = useState<LoadingProgress>({
    percent: 0,
    elapsedSec: 0,
    estimatedRemainingSec: null,
    logs: ['Ready to load Ancient Knowledge Village...'],
    currentAsset: '',
    completedAssets: 0,
    totalAssets: GLB_ASSETS.length,
    hasError: false,
  });

  const initialLvl = computeLevelFromXp(initialSave.xp);
  const [hud, setHud] = useState<PlayerHudState>({
    name: 'Aryaveer',
    level: initialLvl.level,
    hp: initialSave.hp,
    maxHp: 100,
    xp: initialLvl.currentXp,
    xpToNext: initialLvl.nextLevelXp,
    coins: initialSave.coins,
    posX: initialSave.playerPos[0],
    posZ: initialSave.playerPos[2],
    yaw: initialSave.playerYaw,
    questTargetName: 'Mandapa Square',
    questTargetDist: 38,
    questTargetAngle: 0,
  });

  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const assetLoaderRef = useRef<AssetLoader | null>(null);
  const audioRef = useRef<AudioManager>(new AudioManager());
  const toastTimerRef = useRef<number>(0);
  const saveRef = useRef<SaveData>(initialSave);

  useEffect(() => {
    saveRef.current = saveData;
    persistSaveData(saveData);
  }, [saveData]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4000);
  }, []);

  const tasks = useMemo(
    () =>
      INITIAL_MISSION_TASKS.map((t) => ({
        ...t,
        completed: saveData.completedTaskIds.includes(t.id),
      })),
    [saveData.completedTaskIds]
  );

  const inventory = useMemo(
    () =>
      buildInventoryFromSave(
        saveData.coins,
        saveData.unlockedSlideIds,
        saveData.scrollCollected,
        saveData.bellRung
      ),
    [saveData.coins, saveData.unlockedSlideIds, saveData.scrollCollected, saveData.bellRung]
  );

  // Completes a mission task, awards Coins + XP, unlocks its Study Slide, and displays the Study Slide
  const finalizeMissionTask = useCallback(
    (taskId: number, quizBonusCoins = 0) => {
      const taskDef = INITIAL_MISSION_TASKS.find((t) => t.id === taskId);
      if (!taskDef) return;

      let newlyCompleted = false;
      let triggeredVictory = false;

      setSaveData((prev) => {
        if (prev.completedTaskIds.includes(taskId)) return prev;
        newlyCompleted = true;

        const nextCompleted = [...prev.completedTaskIds, taskId];
        const nextSlides = prev.unlockedSlideIds.includes(taskDef.unlocksSlideId)
          ? prev.unlockedSlideIds
          : [...prev.unlockedSlideIds, taskDef.unlocksSlideId];

        const allFiveDone = nextCompleted.length >= 5;
        const bonusXp = allFiveDone && !prev.bonusAwarded ? 100 : 0;
        const bonusCoins = allFiveDone && !prev.bonusAwarded ? 100 : 0;
        if (allFiveDone && !prev.bonusAwarded) {
          triggeredVictory = true;
        }

        const totalXp = prev.xp + taskDef.xp + bonusXp;
        const totalCoins = prev.coins + taskDef.coins + quizBonusCoins + bonusCoins;
        const lvl = computeLevelFromXp(totalXp).level;

        const updated: SaveData = {
          ...prev,
          xp: totalXp,
          level: lvl,
          coins: totalCoins,
          completedTaskIds: nextCompleted,
          unlockedSlideIds: nextSlides,
          pendingQuizTaskId: prev.pendingQuizTaskId === taskId ? null : prev.pendingQuizTaskId,
          scrollCollected: prev.scrollCollected || taskId === 4,
          bellRung: prev.bellRung || taskId === 5,
          bonusAwarded: prev.bonusAwarded || allFiveDone,
        };
        engineRef.current?.syncSaveProgress(updated);
        return updated;
      });

      window.setTimeout(() => {
        if (!newlyCompleted) return;
        audioRef.current.playScrollUnlock();
        audioRef.current.playCoinChime();
        setActiveSlideId(taskDef.unlocksSlideId);
        setSlideReward({
          missionTitle: `Mission 0${taskDef.id}`,
          coinsEarned: taskDef.coins + (triggeredVictory ? 100 : 0),
          xpEarned: taskDef.xp + (triggeredVictory ? 100 : 0),
          quizBonusCoins,
          showVictoryOnClose: triggeredVictory,
        });
        setActiveModal('study_slide');
      }, 60);
    },
    []
  );

  // Opens the 5-MCQ Quiz for Missions 2–5 (quizzing the previous slide to unlock the next slide!)
  const openMissionQuiz = useCallback(
    (taskId: number) => {
      const currentSave = saveRef.current;
      if (currentSave.completedTaskIds.includes(taskId)) return;
      const taskDef = INITIAL_MISSION_TASKS.find((t) => t.id === taskId);
      if (!taskDef || !taskDef.quizSlideId) {
        finalizeMissionTask(taskId, 0);
        return;
      }

      setSaveData((prev) => ({ ...prev, pendingQuizTaskId: taskId }));
      setActiveQuiz({
        mode: 'mission',
        taskId,
        quizSlideId: taskDef.quizSlideId,
        unlockSlideId: taskDef.unlocksSlideId,
        missionCoinReward: taskDef.coins,
        title: `Mission 0${taskDef.id}`,
      });
      setActiveModal('quiz');
    },
    [finalizeMissionTask]
  );

  // Opens Bonus Final Mastery Quiz on Slide 05 (Topics 09–10)
  const openFinalMasteryQuiz = useCallback(() => {
    setActiveQuiz({
      mode: 'final_mastery',
      taskId: null,
      quizSlideId: 5,
      unlockSlideId: null,
      missionCoinReward: 100,
      title: 'Chapter 01 Final Mastery',
    });
    setActiveModal('quiz');
  }, []);

  const handleOpenStudySlide = useCallback((slideId: number) => {
    setSlideReward(null);
    setActiveSlideId(slideId);
    setActiveModal('study_slide');
  }, []);

  const handleDialogueFinished = useCallback(
    (npcId: string) => {
      setActiveModal('none');
      if (npcId === 'rishi_vedant') {
        const cur = saveRef.current;
        if (cur.completedTaskIds.includes(1) && !cur.completedTaskIds.includes(2)) {
          openMissionQuiz(2);
        } else if (cur.completedTaskIds.includes(2) && !cur.completedTaskIds.includes(3)) {
          openMissionQuiz(3);
        }
      }
    },
    [openMissionQuiz]
  );

  const handleStartGame = useCallback(async () => {
    audioRef.current.init();
    setScreen('loading');
    const loader = new AssetLoader();
    assetLoaderRef.current = loader;

    await loader.loadAll(saveRef.current.quality, (prog) => {
      setLoadingProgress(prog);
    });

    setShowIntroOverlay(true);
    setScreen('playing');
  }, []);

  const handleSafeModeSkip = useCallback(() => {
    assetLoaderRef.current?.cancelAndUseSafeMode();
  }, []);

  // Mount isolated 3D GameEngine once screen enters 'playing'
  useEffect(() => {
    if (screen !== 'playing' || !canvasContainerRef.current || !assetLoaderRef.current) return;

    let engine: GameEngine | null = null;
    try {
      engine = new GameEngine(
        canvasContainerRef.current,
        assetLoaderRef.current,
        audioRef.current,
        saveRef.current,
        {
          onHudUpdate: (nextHud) => setHud(nextHud),
          onInteractionTargetChange: (target) => setInteractionTarget(target),
          onTaskCompleted: (taskId) => finalizeMissionTask(taskId, 0),
          onMissionChallenge: (taskId) => openMissionQuiz(taskId),
          onNpcDialogue: (npcId) => {
            const found = NPCS.find((n) => n.id === npcId) ?? null;
            setActiveNpc(found);
            setActiveModal('dialogue');
          },
          onScrollCollected: () => {
            setSaveData((prev) => ({ ...prev, scrollCollected: true }));
          },
          onBellRung: () => {
            setSaveData((prev) => ({ ...prev, bellRung: true }));
          },
          onToast: (msg) => showToast(msg),
          onGateLockedFeedback: () => {
            const guard = NPCS.find((n) => n.id === 'village_guard') ?? null;
            setActiveNpc(guard);
            setActiveModal('dialogue');
          },
          onIntroComplete: () => {
            setShowIntroOverlay(false);
          },
        }
      );
      engineRef.current = engine;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL initialization failed';
      showToast(`3D Graphics fallback needed: ${msg}`);
      return;
    }

    const saveInterval = window.setInterval(() => {
      if (!engineRef.current) return;
      const pos = engineRef.current.getPlayerPositionTuple();
      const yaw = engineRef.current.getPlayerYaw();
      setSaveData((prev) => ({ ...prev, playerPos: pos, playerYaw: yaw }));
    }, 3000);

    return () => {
      window.clearInterval(saveInterval);
      if (engineRef.current) {
        const pos = engineRef.current.getPlayerPositionTuple();
        const yaw = engineRef.current.getPlayerYaw();
        persistSaveData({ ...saveRef.current, playerPos: pos, playerYaw: yaw });
        engineRef.current.dispose();
        engineRef.current = null;
      }
    };
  }, [screen, finalizeMissionTask, openMissionQuiz, showToast]);

  // Keep engine informed when any modal is open
  useEffect(() => {
    engineRef.current?.setModalOpen(activeModal !== 'none');
  }, [activeModal]);

  // Keyboard Escape / P for Pause
  useEffect(() => {
    if (screen !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        setActiveModal((m) => (m === 'none' ? 'pause' : 'none'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

  const handleToggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    audioRef.current.setMuted(next);
  }, [muted]);

  const handleToggleSprint = useCallback(() => {
    setSprintActive((prev) => {
      const next = !prev;
      engineRef.current?.setSprintToggle(next);
      return next;
    });
  }, []);

  const handleChangeQuality = useCallback((q: GraphicsQuality) => {
    setSaveData((prev) => ({ ...prev, quality: q }));
    engineRef.current?.setGraphicsQuality(q);
  }, []);

  const handleResetProgress = useCallback(() => {
    clearSaveData();
    const fresh = getDefaultSave(saveRef.current.quality);
    setSaveData(fresh);
    engineRef.current?.syncSaveProgress(fresh);
    setActiveQuiz(null);
    setActiveSlideId(null);
    setSlideReward(null);
    setActiveModal('none');
    showToast('Chapter 01 progress reset. Begin at Mandapa Square!');
  }, [showToast]);

  const handleReturnToTitle = useCallback(() => {
    setActiveModal('none');
    setScreen('splash');
  }, []);

  const handleCloseStudySlide = useCallback(() => {
    const shouldShowVictory = Boolean(slideReward?.showVictoryOnClose);
    setSlideReward(null);
    if (shouldShowVictory) {
      setActiveModal('victory');
    } else {
      setActiveModal('none');
    }
  }, [slideReward]);

  const handleQuizPass = useCallback(
    (_score: number, _total: number, quizCoins: number) => {
      if (!activeQuiz) return;
      if (activeQuiz.mode === 'mission' && activeQuiz.taskId !== null) {
        const passedTaskId = activeQuiz.taskId;
        setActiveQuiz(null);
        finalizeMissionTask(passedTaskId, quizCoins);
      } else {
        // Bonus Final Mastery Quiz (Topics 09–10)
        setActiveQuiz(null);
        audioRef.current.playCoinChime();
        setSaveData((prev) => {
          const bonus = prev.masteryQuizPassed ? quizCoins : 100 + quizCoins;
          const updated: SaveData = {
            ...prev,
            coins: prev.coins + bonus,
            xp: prev.xp + (prev.masteryQuizPassed ? 20 : 80),
            level: computeLevelFromXp(prev.xp + (prev.masteryQuizPassed ? 20 : 80)).level,
            masteryQuizPassed: true,
          };
          engineRef.current?.syncSaveProgress(updated);
          return updated;
        });
        setActiveModal('none');
        showToast(`Final Mastery Passed! Earned +${saveRef.current.masteryQuizPassed ? quizCoins : 100 + quizCoins} Gold Coins!`);
      }
    },
    [activeQuiz, finalizeMissionTask, showToast]
  );

  const hasSavedProgress =
    saveData.completedTaskIds.length > 0 || saveData.xp > 0 || saveData.coins > 0;

  const currentStudySlide = activeSlideId
    ? STUDY_SLIDES.find((s) => s.id === activeSlideId) ?? null
    : null;
  const currentQuizSlide = activeQuiz
    ? STUDY_SLIDES.find((s) => s.id === activeQuiz.quizSlideId) ?? null
    : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#080F24]">
      {screen === 'splash' && (
        <SplashMenu
          quality={saveData.quality}
          onSelectQuality={handleChangeQuality}
          onStart={handleStartGame}
          hasSavedProgress={hasSavedProgress}
          muted={muted}
          onToggleMute={handleToggleMute}
        />
      )}

      {screen === 'loading' && (
        <LoadingScreen progress={loadingProgress} onSafeModeSkip={handleSafeModeSkip} />
      )}

      {screen === 'playing' && (
        <>
          {/* Isolated WebGL Canvas Container */}
          <div ref={canvasContainerRef} className="w-full h-full touch-none" />

          {/* Cinematic 3D Village Arrival Intro Look (skippable on tap, zero backdrop-blur) */}
          {showIntroOverlay && (
            <button
              type="button"
              onClick={() => engineRef.current?.skipIntro()}
              aria-label="Skip chapter intro"
              className="fixed inset-0 z-30 flex flex-col justify-between text-center cursor-pointer select-none bg-transparent border-0 p-0"
            >
              {/* Top cinema letterbox band */}
              <div className="w-full h-[14vh] max-h-24 bg-gradient-to-b from-[#020614]/95 via-[#020614]/75 to-transparent flex items-center justify-center pt-3">
                <span className="font-display text-[10px] sm:text-xs font-semibold tracking-[0.3em] text-[#E6B84D]/85 uppercase">
                  MINDVERSE · MATERIA MEDICA CHRONICLES
                </span>
              </div>

              {/* Center Chapter Reveal Plaque */}
              <div className="px-6 flex flex-col items-center mv-fade-up">
                <div className="flex items-center gap-3 mb-2">
                  <span className="h-[1px] w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#F0C866]" />
                  <span className="w-2 h-2 rotate-45 bg-[#FFD97D] shadow-[0_0_12px_rgba(240,200,102,0.95)]" />
                  <span className="h-[1px] w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#F0C866]" />
                </div>

                <p className="font-mono text-[10px] sm:text-xs tracking-[0.26em] text-[#FCE29E] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                  LEVEL 01 · AMMONIUM CARBONICUM
                </p>
                <h1 className="font-display mt-1.5 text-xl sm:text-3xl font-extrabold tracking-[0.12em] uppercase bg-gradient-to-b from-[#FFF7D6] via-[#F2C96B] to-[#C88E2B] bg-clip-text text-transparent drop-shadow-[0_4px_14px_rgba(0,0,0,0.95)]">
                  The Mystery of Ammon Carb
                </h1>
                <p className="mt-1.5 text-xs sm:text-sm font-medium tracking-[0.14em] text-[#F5E6C4] drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                  Zone 01 — Ancient Knowledge Village
                </p>

                <div className="flex items-center gap-3 mt-2.5">
                  <span className="h-[1px] w-12 sm:w-20 bg-gradient-to-r from-transparent to-[#F0C866]/70" />
                  <span className="w-1.5 h-1.5 rotate-45 bg-[#F0C866]" />
                  <span className="h-[1px] w-12 sm:w-20 bg-gradient-to-l from-transparent to-[#F0C866]/70" />
                </div>
              </div>

              {/* Bottom cinema letterbox band + tap cue */}
              <div className="w-full h-[15vh] max-h-28 bg-gradient-to-t from-[#020614]/95 via-[#020614]/75 to-transparent flex flex-col items-center justify-end pb-5">
                <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#F5E6C4]/80 animate-pulse">
                  Tap anywhere to begin exploration
                </span>
              </div>
            </button>
          )}

          {/* Unobstructed Mobile-First HUD */}
          {!showIntroOverlay && (
            <GameHUD
              hud={hud}
              tasks={tasks}
              unlockedSlideIds={saveData.unlockedSlideIds}
              pendingQuizTaskId={saveData.pendingQuizTaskId}
              muted={muted}
              toast={toast}
              onToggleMute={handleToggleMute}
              onOpenModal={(m) => setActiveModal(m)}
              onOpenStudySlide={handleOpenStudySlide}
              onResumePendingQuiz={openMissionQuiz}
            />
          )}

          {/* Bottom-Left Virtual Joystick + Bottom-Right Jump/Interact + Right Look & Pinch Zoom */}
          {!showIntroOverlay && activeModal === 'none' && (
            <MobileControls
              interactionTarget={interactionTarget}
              sprintActive={sprintActive}
              onToggleSprint={handleToggleSprint}
              onJoystickMove={(x, y) => engineRef.current?.setJoystickVector(x, y)}
              onCameraDrag={(dx, dy) => engineRef.current?.addCameraOrbitDelta(dx, dy)}
              onCameraZoom={(delta) => engineRef.current?.zoomCamera(delta)}
              onJump={() => engineRef.current?.triggerJump()}
              onInteract={() => engineRef.current?.triggerInteract()}
            />
          )}

          {/* Modals: Dialogue, Knowledge Book, Bag, Map (+ Fast Travel), Pause, Victory */}
          <GameModals
            activeModal={activeModal}
            activeNpc={activeNpc}
            hud={hud}
            tasks={tasks}
            unlockedSlideIds={saveData.unlockedSlideIds}
            masteryQuizPassed={saveData.masteryQuizPassed}
            inventory={inventory}
            quality={saveData.quality}
            muted={muted}
            onClose={() => setActiveModal('none')}
            onDialogueFinished={handleDialogueFinished}
            onOpenStudySlide={handleOpenStudySlide}
            onPracticeSlideQuiz={() => openFinalMasteryQuiz()}
            onChangeQuality={handleChangeQuality}
            onToggleMute={handleToggleMute}
            onResetProgress={handleResetProgress}
            onReturnToTitle={handleReturnToTitle}
            onFastTravel={(x, z, name) => {
              engineRef.current?.teleportTo(x, z);
              setActiveModal('none');
              showToast(`Fast traveled to ${name}`);
            }}
          />

          {/* Study Slide Viewer Modal */}
          {activeModal === 'study_slide' && currentStudySlide && (
            <StudySlideModal
              slide={currentStudySlide}
              rewardInfo={slideReward}
              canTakeFinalMasteryQuiz={
                currentStudySlide.id === 5 && !saveData.masteryQuizPassed
              }
              onStartFinalMasteryQuiz={openFinalMasteryQuiz}
              onClose={handleCloseStudySlide}
            />
          )}

          {/* 5-Question MCQ Challenge Modal */}
          {activeModal === 'quiz' && activeQuiz && currentQuizSlide && (
            <McqQuizModal
              key={`${activeQuiz.mode}_${activeQuiz.quizSlideId}_${activeQuiz.taskId ?? 'm'}`}
              quizSlide={currentQuizSlide}
              unlockTargetTitle={activeQuiz.title}
              unlockTargetSlideLabel={
                activeQuiz.unlockSlideId ? `Slide 0${activeQuiz.unlockSlideId}` : 'Mastery Badge'
              }
              missionCoinReward={activeQuiz.missionCoinReward}
              isFinalMastery={activeQuiz.mode === 'final_mastery'}
              onCorrectAnswerSound={() => audioRef.current.playQuizCorrect()}
              onWrongAnswerSound={() => audioRef.current.playQuizWrong()}
              onPass={handleQuizPass}
              onClose={() => setActiveModal('none')}
            />
          )}
        </>
      )}
    </div>
  );
}
