import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Eye,
  FileText,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import type { StudySlide } from '../types/game';

interface StudySlideModalProps {
  slide: StudySlide;
  rewardInfo?: {
    missionTitle: string;
    coinsEarned: number;
    xpEarned: number;
    quizBonusCoins?: number;
  } | null;
  canTakeFinalMasteryQuiz?: boolean;
  onStartFinalMasteryQuiz?: () => void;
  onClose: () => void;
}

export const StudySlideModal: React.FC<StudySlideModalProps> = ({
  slide,
  rewardInfo,
  canTakeFinalMasteryQuiz,
  onStartFinalMasteryQuiz,
  onClose,
}) => {
  const [tab, setTab] = useState<'image' | 'notes'>('image');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#030612]/84">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-[#080F24] border border-[#E6B84D]/35 rounded-3xl overflow-hidden shadow-[0_28px_72px_rgba(0,0,0,0.8)] mv-scale-in">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs text-[#93C5FD] font-semibold tracking-wide truncate">
              Level 01: Ammonium Carbonicum · {slide.shortLabel} · {slide.topicRange}
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#FFF3C4] truncate tracking-wide">
              {slide.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Study Slide"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mission Unlock & Coin Reward Banner */}
        {rewardInfo && (
          <div className="px-5 py-2.5 bg-gradient-to-r from-[#13244B] via-[#172B54] to-[#13244B] border-b border-[#E6B84D]/25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs sm:text-sm font-bold text-[#FFF3C4] truncate">
                {rewardInfo.missionTitle} Complete — Study Slide Unlocked
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs sm:text-sm font-bold tabular-nums shrink-0">
              <span className="flex items-center gap-1 text-[#F6C953]">
                <Coins className="w-4 h-4" />+{rewardInfo.coinsEarned + (rewardInfo.quizBonusCoins ?? 0)} Gold
              </span>
              <span className="text-emerald-300">+{rewardInfo.xpEarned} XP</span>
            </div>
          </div>
        )}

        {/* Segmented Control */}
        <div className="px-5 pt-3.5 flex items-center justify-between gap-2 flex-wrap">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#050A18] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setTab('image')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'image'
                  ? 'bg-gradient-to-b from-[#F3CA62] to-[#C88E24] text-[#070C1D]'
                  : 'text-[#F5ECD8]/70 hover:text-[#FFF3C4]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Study Slide</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'notes'
                  ? 'bg-gradient-to-b from-[#F3CA62] to-[#C88E24] text-[#070C1D]'
                  : 'text-[#F5ECD8]/70 hover:text-[#FFF3C4]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Topic Notes ({slide.topics.length})</span>
            </button>
          </div>

          {tab === 'image' && !imgError && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-[#E6B84D]/35 text-[#F3CA62] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Full Screen</span>
            </button>
          )}
        </div>

        {/* Scrollable Content Body */}
        <div className="p-4 sm:p-5 overflow-y-auto mv-scroll flex-1">
          {tab === 'image' ? (
            <div className="space-y-3.5">
              <div className="relative w-full rounded-2xl overflow-hidden bg-[#040814] border border-white/[0.1]">
                {!imgError ? (
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="block w-full cursor-zoom-in focus:outline-none"
                    title="Tap to view full screen"
                  >
                    <img
                      src={slide.imagePath}
                      alt={`${slide.shortLabel}: ${slide.title}`}
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full max-h-[54vh] object-contain mx-auto bg-[#040814]"
                    />
                  </button>
                ) : (
                  <div className="p-8 text-center flex flex-col items-center justify-center gap-2 bg-[#0D1736]">
                    <BookOpen className="w-9 h-9 text-[#F3CA62]" />
                    <div className="font-display text-sm font-bold text-[#FFF3C4]">{slide.title}</div>
                    <p className="text-xs text-[#F5ECD8]/80 max-w-md">{slide.keyTakeaway}</p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-[#0D1736] border border-[#E6B84D]/22">
                <div className="text-[11px] uppercase tracking-[0.14em] font-bold text-[#F3CA62] mb-1">
                  Key Takeaway
                </div>
                <p className="text-xs sm:text-sm text-[#F5ECD8]/90 leading-relaxed">
                  {slide.keyTakeaway}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {slide.topics.map((topic) => (
                <div
                  key={topic.topicNumber}
                  className="rounded-2xl bg-[#0E1836] border border-white/[0.08] p-4 space-y-3"
                >
                  <div className="pb-2.5 border-b border-white/[0.07]">
                    <div className="text-[11px] text-[#93C5FD] font-semibold">
                      {topic.topicNumber}
                    </div>
                    <h4 className="font-display text-base font-bold text-[#FFF3C4]">
                      {topic.title}
                    </h4>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#060C1E] flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] sm:text-xs text-[#F5ECD8]/65">
            {slide.id < 5
              ? 'Study carefully — the next mission will quiz you on these topics.'
              : 'All 10 Topics of Chapter 01 unlocked. Review anytime in Knowledge Book.'}
          </div>
          <div className="flex items-center gap-2 ml-auto">
            {canTakeFinalMasteryQuiz && onStartFinalMasteryQuiz && (
              <button
                type="button"
                onClick={onStartFinalMasteryQuiz}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04120B] font-extrabold text-xs sm:text-sm flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>Mastery Quiz (+100)</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] font-extrabold text-xs sm:text-sm whitespace-nowrap cursor-pointer shadow-md"
            >
              {rewardInfo ? 'Collect & Continue' : 'Done Studying'}
            </button>
          </div>
        </div>
      </div>

      {/* Full-Screen Zoom Lightbox */}
      {zoomOpen && !imgError && (
        <div
          className="fixed inset-0 z-[60] bg-black/95 flex flex-col items-center justify-center p-2 sm:p-4"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Exit Full Screen"
            className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-xl bg-[#080F24] border border-[#E6B84D]/50 text-[#F3CA62] flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={slide.imagePath}
            alt={`${slide.shortLabel}: ${slide.title} (Full View)`}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[92vh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

interface McqQuizModalProps {
  quizSlide: StudySlide;
  unlockTargetTitle: string;
  unlockTargetSlideLabel: string;
  missionCoinReward: number;
  isFinalMastery?: boolean;
  onCorrectAnswerSound: () => void;
  onWrongAnswerSound: () => void;
  onPass: (score: number, total: number, quizCoins: number) => void;
  onClose: () => void;
}

const COINS_PER_CORRECT = 10;
const PASS_THRESHOLD = 4;

export const McqQuizModal: React.FC<McqQuizModalProps> = ({
  quizSlide,
  unlockTargetTitle,
  unlockTargetSlideLabel,
  missionCoinReward,
  isFinalMastery = false,
  onCorrectAnswerSound,
  onWrongAnswerSound,
  onPass,
  onClose,
}) => {
  const [qIndex, setQIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [peekingSlide, setPeekingSlide] = useState(false);

  const questions = quizSlide.mcqs;
  const currentQ = questions[qIndex];
  const answered = selectedIdx !== null;
  const isCorrect = answered && selectedIdx === currentQ.correctIndex;
  const passed = score >= PASS_THRESHOLD;
  const quizCoins = score * COINS_PER_CORRECT;

  const handleSelectOption = (idx: number) => {
    if (answered) return;
    setSelectedIdx(idx);
    if (idx === currentQ.correctIndex) {
      setScore((s) => s + 1);
      onCorrectAnswerSound();
    } else {
      onWrongAnswerSound();
    }
  };

  const handleNext = () => {
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedIdx(null);
    } else {
      setFinished(true);
    }
  };

  const handleRetry = () => {
    setQIndex(0);
    setSelectedIdx(null);
    setScore(0);
    setFinished(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#030612]/84">
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-[#080F24] border border-[#E6B84D]/35 rounded-3xl overflow-hidden shadow-[0_28px_72px_rgba(0,0,0,0.82)] mv-scale-in">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] sm:text-xs text-[#93C5FD] font-semibold truncate">
              {isFinalMastery
                ? 'Chapter 01 Final Mastery Challenge · Topics 09–10'
                : `${unlockTargetTitle} · Quiz on ${quizSlide.shortLabel} (${quizSlide.topicRange})`}
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[#FFF3C4] truncate tracking-wide">
              {isFinalMastery
                ? 'Ammonium Carbonicum Mastery Test'
                : `Solve 4/5 MCQs to Unlock ${unlockTargetSlideLabel}`}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPeekingSlide((v) => !v)}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-[#E6B84D]/35 text-[#F3CA62] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{peekingSlide ? 'Back to Quiz' : `Review ${quizSlide.shortLabel}`}</span>
              <span className="sm:hidden">{peekingSlide ? 'Quiz' : 'Slide'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Quiz"
              className="min-w-[38px] min-h-[38px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F5ECD8] flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Previous Slide Peek OR Active Quiz OR Results */}
        {peekingSlide ? (
          <div className="p-5 overflow-y-auto mv-scroll flex-1 space-y-3.5">
            <div className="text-xs text-[#F5ECD8]/80">
              Reviewing <span className="font-bold text-[#F3CA62]">{quizSlide.shortLabel}: {quizSlide.title}</span>
            </div>
            <img
              src={quizSlide.imagePath}
              alt={quizSlide.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-[56vh] object-contain rounded-2xl border border-white/[0.1] bg-[#040814]"
            />
            <button
              type="button"
              onClick={() => setPeekingSlide(false)}
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] text-[#070C1D] font-extrabold text-sm cursor-pointer"
            >
              Return to Question {qIndex + 1}
            </button>
          </div>
        ) : !finished ? (
          <>
            {/* Progress & Live Score Bar */}
            <div className="px-5 pt-3 pb-2.5 bg-[#060B1C] border-b border-white/[0.06]">
              <div className="flex items-center justify-between text-xs text-[#F5ECD8]/80 font-mono tabular-nums mb-2">
                <span>
                  Q{qIndex + 1} / {questions.length}
                </span>
                <span className="flex items-center gap-3.5">
                  <span className="text-emerald-300 font-bold">
                    Score {score}/{questions.length}
                  </span>
                  <span className="flex items-center gap-1 text-[#F6C953] font-bold">
                    <Coins className="w-3.5 h-3.5" />+{quizCoins}
                  </span>
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#C88E24] to-[#F6C953] transition-all duration-200"
                  style={{ width: `${((qIndex + (answered ? 1 : 0)) / questions.length) * 100}%` }}
                />
              </div>
            </div>

            {/* Question & Options */}
            <div className="p-5 overflow-y-auto mv-scroll flex-1 space-y-4">
              <p className="text-sm sm:text-base font-bold text-[#FFF3C4] leading-snug">
                {currentQ.question}
              </p>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isOptionCorrect = idx === currentQ.correctIndex;
                  const isOptionSelected = idx === selectedIdx;
                  let btnStyle =
                    'bg-[#0E1836] border-white/[0.1] text-[#F5ECD8] hover:border-[#E6B84D]/60 hover:bg-[#14234D]';
                  if (answered) {
                    if (isOptionCorrect) {
                      btnStyle = 'bg-emerald-950/70 border-emerald-400/80 text-emerald-100';
                    } else if (isOptionSelected && !isOptionCorrect) {
                      btnStyle = 'bg-red-950/70 border-red-400/80 text-red-100';
                    } else {
                      btnStyle = 'bg-[#091026] border-white/[0.05] text-[#F5ECD8]/45';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border text-left text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 transition-all ${btnStyle} ${
                        answered ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      <span className="flex items-start gap-2.5 min-w-0">
                        <span className="font-mono text-xs font-bold text-[#F3CA62] shrink-0 mt-0.5">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span className="break-words">{opt}</span>
                      </span>
                      {answered && isOptionCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      )}
                      {answered && isOptionSelected && !isOptionCorrect && (
                        <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Dual-Coded Explanation Feedback */}
              {answered && (
                <div
                  className={`p-3.5 rounded-2xl border text-xs sm:text-sm leading-relaxed mv-fade-up ${
                    isCorrect
                      ? 'bg-emerald-950/45 border-emerald-400/40 text-emerald-100'
                      : 'bg-red-950/45 border-red-400/40 text-red-100'
                  }`}
                >
                  <div className="font-extrabold flex items-center justify-between gap-2 mb-1">
                    <span className="flex items-center gap-1.5">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          <span>Correct!</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-red-400" />
                          <span>Review key point:</span>
                        </>
                      )}
                    </span>
                    {isCorrect && (
                      <span className="font-mono text-[#F6C953] tabular-nums">+{COINS_PER_CORRECT} Gold</span>
                    )}
                  </div>
                  <p className="text-[#F5ECD8]/88">{currentQ.explanation}</p>
                </div>
              )}
            </div>

            {/* Footer Next Action */}
            <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#060B1C] flex items-center justify-between gap-3">
              <span className="text-[11px] sm:text-xs text-[#F5ECD8]/55">
                Pass target: {PASS_THRESHOLD}/{questions.length} correct
              </span>
              <button
                type="button"
                disabled={!answered}
                onClick={handleNext}
                className={`min-h-[42px] px-6 py-2 rounded-xl font-extrabold text-xs sm:text-sm whitespace-nowrap transition-all ${
                  answered
                    ? 'bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] cursor-pointer shadow-md'
                    : 'bg-white/[0.07] text-[#F5ECD8]/30 cursor-not-allowed'
                }`}
              >
                {qIndex + 1 < questions.length ? 'Next Question' : 'View Results'}
              </button>
            </div>
          </>
        ) : (
          /* Quiz Summary Screen */
          <div className="p-6 text-center space-y-4 overflow-y-auto mv-scroll">
            <div
              className={`mx-auto w-16 h-16 rounded-2xl border flex items-center justify-center ${
                passed
                  ? 'bg-emerald-500/18 border-emerald-400/60 text-emerald-300'
                  : 'bg-amber-500/15 border-amber-400/50 text-amber-300'
              }`}
            >
              {passed ? <Award className="w-9 h-9" /> : <RotateCcw className="w-8 h-8" />}
            </div>

            <div>
              <h4 className="font-display text-xl sm:text-2xl font-bold text-[#FFF3C4] tracking-wide">
                {passed ? 'Challenge Passed!' : 'Almost There — Try Again'}
              </h4>
              <p className="mt-1 text-sm text-[#F5ECD8]/80 font-mono tabular-nums">
                Score <span className="font-bold text-white">{score} / {questions.length}</span>{' '}
                (Pass mark: {PASS_THRESHOLD}/{questions.length})
              </p>
            </div>

            {passed ? (
              <>
                <div className="p-4 rounded-2xl bg-[#0E1836] border border-[#E6B84D]/30 space-y-2 text-xs sm:text-sm font-mono tabular-nums">
                  <div className="flex items-center justify-between text-[#F5ECD8]/80">
                    <span>Quiz Accuracy ({score} × {COINS_PER_CORRECT})</span>
                    <span className="font-bold text-[#F6C953]">+{quizCoins} Gold</span>
                  </div>
                  <div className="flex items-center justify-between text-[#F5ECD8]/80">
                    <span>{isFinalMastery ? 'Final Mastery Reward' : 'Mission Reward'}</span>
                    <span className="font-bold text-[#F6C953]">+{missionCoinReward} Gold</span>
                  </div>
                  <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between font-extrabold text-sm sm:text-base">
                    <span className="text-[#FFF3C4]">Total Earned</span>
                    <span className="flex items-center gap-1 text-[#F6C953]">
                      <Coins className="w-4 h-4" />+{quizCoins + missionCoinReward} Gold
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPass(score, questions.length, quizCoins)}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-gradient-to-r from-[#D49B2A] via-[#F3CA62] to-[#D49B2A] hover:brightness-105 text-[#070C1D] font-extrabold text-sm sm:text-base cursor-pointer shadow-lg"
                >
                  {isFinalMastery
                    ? 'Claim Mastery Gold & Finish'
                    : `Unlock ${unlockTargetSlideLabel} & Collect Gold`}
                </button>
              </>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPeekingSlide(true)}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-[#E6B84D]/35 text-[#F3CA62] font-bold text-sm cursor-pointer"
                >
                  Review {quizSlide.shortLabel}
                </button>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#D49B2A] to-[#F3CA62] hover:brightness-105 text-[#070C1D] font-extrabold text-sm cursor-pointer"
                >
                  Retry 5 MCQs
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
