import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { REALITY_LINES, formatRealityLine } from '../constants/realityLines';
import { triggerHaptic } from '../native/androidBridge';
import { CountUpNumber } from './CountUpNumber';
import {
  DUR_MORPH,
  EASE_IN_OUT_CUBIC,
  EASE_OUT_EXPO,
  TAP_SCALE,
} from '../motion/tokens';

interface RealityCheckProps {
  taskTitle: string;
  plannedMinutes: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  holdSeconds: number;
  onContinue: () => void;
  onConfirmQuit: () => void;
}

/**
 * Splits a statement into balanced editorial lines so each line
 * can reveal independently with a masked upward slide.
 */
function splitStatementLines(text: string): string[] {
  const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
  if (sentences.length >= 2) return sentences;
  const words = text.split(' ');
  if (words.length <= 4) return [text];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
}

/**
 * Full-screen reality check takeover with heavy, deliberate motion:
 * dot-grid fade -> masked upward statement lines -> count-up session facts ->
 * rising CONTINUE button -> smooth rAF hold-to-quit fill & drain ->
 * slow fade-out before returning home/history.
 */
export const RealityCheck: React.FC<RealityCheckProps> = ({
  taskTitle,
  plannedMinutes,
  elapsedSeconds,
  remainingSeconds,
  holdSeconds,
  onContinue,
  onConfirmQuit,
}) => {
  const [lineIndex] = useState(() =>
    Math.floor(Math.random() * REALITY_LINES.length)
  );
  const [showHoldStep, setShowHoldStep] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [exitingForQuit, setExitingForQuit] = useState(false);

  const holdRafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const progressRef = useRef<number>(0);
  const isHoldingRef = useRef(false);
  const holdPulseRef = useRef(0);
  const quitTimeoutRef = useRef<number | null>(null);

  progressRef.current = holdProgress;

  const [snapshot] = useState(() => ({ elapsedSeconds, remainingSeconds }));
  const elapsedMinutes = Math.floor(snapshot.elapsedSeconds / 60);
  const remainingMinutes = Math.ceil(snapshot.remainingSeconds / 60);

  const statement = useMemo(
    () =>
      formatRealityLine(
        REALITY_LINES[lineIndex],
        plannedMinutes,
        elapsedMinutes,
        remainingMinutes
      ),
    [lineIndex, plannedMinutes, elapsedMinutes, remainingMinutes]
  );

  const statementLines = useMemo(
    () => splitStatementLines(statement),
    [statement]
  );

  const stopRaf = () => {
    if (holdRafRef.current !== null) {
      cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
  };

  // Smooth rAF drain back to 0 when released early
  const cancelHold = () => {
    if (!isHoldingRef.current && progressRef.current === 0) return;
    isHoldingRef.current = false;
    holdStartRef.current = null;
    stopRaf();

    const startVal = progressRef.current;
    if (startVal <= 0.001) {
      setHoldProgress(0);
      return;
    }

    const drainDuration = Math.max(220, startVal * 520);
    const drainStart = performance.now();

    const drain = (now: number) => {
      if (isHoldingRef.current) return;
      const t = Math.min(1, (now - drainStart) / drainDuration);
      const eased = 1 - Math.pow(1 - t, 3); // cubic ease-out drain
      const next = Math.max(0, startVal * (1 - eased));
      setHoldProgress(next);
      if (t < 1) {
        holdRafRef.current = requestAnimationFrame(drain);
      } else {
        setHoldProgress(0);
        holdRafRef.current = null;
      }
    };

    holdRafRef.current = requestAnimationFrame(drain);
  };

  const startHold = () => {
    if (isHoldingRef.current || exitingForQuit) return;
    stopRaf();
    isHoldingRef.current = true;
    holdPulseRef.current = 0;
    triggerHaptic(12);

    const durationMs = Math.max(1000, holdSeconds * 1000);
    setHoldProgress(0);
    holdStartRef.current = performance.now();

    const step = (now: number) => {
      if (!isHoldingRef.current || holdStartRef.current === null) return;
      const elapsed = now - holdStartRef.current;
      const pct = Math.min(1, elapsed / durationMs);
      setHoldProgress(pct);
      const pulseStep = Math.floor(pct * 4);
      if (pulseStep > holdPulseRef.current && pct < 1) { holdPulseRef.current = pulseStep; triggerHaptic(10); }

      if (pct >= 1) {
        isHoldingRef.current = false;
        triggerHaptic([26, 55, 26]);
        setExitingForQuit(true);
        quitTimeoutRef.current = window.setTimeout(() => { onConfirmQuit(); }, 480);
        return;
      }
      holdRafRef.current = requestAnimationFrame(step);
    };

    holdRafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    return () => { stopRaf(); if (quitTimeoutRef.current !== null) window.clearTimeout(quitTimeoutRef.current); };
  }, []);

  const holdRemainingSec = Math.max(0, holdSeconds * (1 - holdProgress)).toFixed(1);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: exitingForQuit ? 0 : 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: exitingForQuit ? 0.46 : 0.42, ease: EASE_IN_OUT_CUBIC }}
      className="fixed inset-0 z-50 flex justify-center bg-[var(--outer-canvas)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reality-check-heading"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{
          opacity: exitingForQuit ? 0 : 1,
          scale: exitingForQuit ? 0.98 : 1,
        }}
        exit={{ opacity: 0, scale: 0.985 }}
        transition={{ duration: exitingForQuit ? 0.48 : 0.56, ease: EASE_OUT_EXPO }}
        className="w-full max-w-[430px] min-h-[100dvh] dot-grid-panel flex flex-col justify-between px-6 pt-safe pb-safe border-x border-[var(--border)]"
      >
        {/* Top micro-header */}
        <motion.header
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="flex items-center justify-between pt-3 pb-4"
        >
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 bg-[var(--accent)] inline-block" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--fg)]">
              Reality check
            </span>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] truncate max-w-[180px]">
            {taskTitle}
          </span>
        </motion.header>

        {/* Center truth statement — masked upward reveal line by line */}
        <main className="my-auto py-8">
          <h1
            id="reality-check-heading"
            className="font-display font-bold text-[38px] sm:text-[42px] leading-[1.04] tracking-[-0.035em] text-[var(--fg)]"
          >
            {statementLines.map((line, idx) => (
              <span key={idx} className="block overflow-hidden">
                <motion.span
                  className="block"
                  initial={{ y: '105%', opacity: 0 }}
                  animate={{ y: '0%', opacity: 1 }}
                  transition={{
                    duration: DUR_MORPH,
                    delay: 0.14 + idx * 0.11,
                    ease: EASE_OUT_EXPO,
                  }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
          </h1>

          {/* Session fact grid — numbers count up smoothly */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.56, delay: 0.34, ease: EASE_OUT_EXPO }}
            className="mt-10 pt-5 pb-5 border-t border-b border-[var(--border-strong)] grid grid-cols-3 gap-4 bg-[var(--bg)]/80 px-4"
          >
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
                Planned
              </div>
              <div className="mt-1 font-display font-bold text-[36px] leading-none tracking-[-0.03em] text-[var(--fg)] tabular-nums">
                <CountUpNumber target={plannedMinutes} delayMs={360} durationMs={640} />
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
                min
              </div>
            </div>

            <div className="border-l border-[var(--border)] pl-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 bg-[var(--accent)] inline-block" aria-hidden="true" />
                <span>Elapsed</span>
              </div>
              <div className="mt-1 font-display font-bold text-[36px] leading-none tracking-[-0.03em] text-[var(--fg)] tabular-nums">
                <CountUpNumber target={elapsedMinutes} delayMs={420} durationMs={640} />
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
                min
              </div>
            </div>

            <div className="border-l border-[var(--border)] pl-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
                Left
              </div>
              <div className="mt-1 font-display font-bold text-[36px] leading-none tracking-[-0.03em] text-[var(--fg-secondary)] tabular-nums">
                <CountUpNumber target={remainingMinutes} delayMs={480} durationMs={640} />
              </div>
              <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-[var(--fg-muted)]">
                min
              </div>
            </div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.48, ease: EASE_OUT_EXPO }}
            className="mt-5 text-[13px] text-[var(--fg-secondary)] leading-relaxed"
          >
            If you stop now, this session is recorded as{' '}
            <strong className="font-semibold text-[var(--fg)]">QUIT</strong> with{' '}
            {elapsedMinutes} min elapsed.
          </motion.p>
        </main>

        {/* Bottom unequal choices — CONTINUE rises last */}
        <motion.footer
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.54, ease: EASE_OUT_EXPO }}
          className="pb-6 flex flex-col items-center gap-4"
        >
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            disabled={exitingForQuit}
            onClick={onContinue}
            className="w-full min-h-[58px] px-6 bg-[var(--btn-bg)] text-[var(--btn-fg)] rounded-[2px] text-[13px] font-bold uppercase tracking-[0.16em] hover:opacity-90 transition-opacity duration-200"
          >
            Continue, finish it
          </motion.button>

          <AnimatePresence mode="wait" initial={false}>
            {!showHoldStep ? (
              <motion.button
                key="quit-link"
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
                whileTap={TAP_SCALE}
                onClick={() => setShowHoldStep(true)}
                className="min-h-[44px] px-4 text-[13px] text-[var(--fg-secondary)] hover:text-[var(--accent)] underline underline-offset-4 decoration-[var(--border-strong)] transition-colors duration-200"
              >
                quit anyway
              </motion.button>
            ) : (
              <motion.div
                key="hold-step"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                className="w-full flex flex-col items-center gap-2"
              >
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    startHold();
                  }}
                  onPointerUp={cancelHold}
                  onPointerLeave={cancelHold}
                  onPointerCancel={cancelHold}
                  onKeyDown={(e) => {
                    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                      e.preventDefault();
                      startHold();
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      cancelHold();
                    }
                  }}
                  aria-label={`Press and hold for ${holdSeconds} seconds to quit session`}
                  className="relative w-full min-h-[52px] overflow-hidden border border-[var(--accent)] rounded-[2px] bg-[var(--bg)] text-[var(--fg)] select-none touch-none"
                >
                  {/* Pure transform scaleX filling bar with smooth rAF fill & drain */}
                  <span
                    className="absolute inset-0 bg-[var(--accent)] origin-left will-change-transform"
                    style={{ transform: `scaleX(${holdProgress})` }}
                    aria-hidden="true"
                  />
                  <span
                    className="relative z-10 text-[12px] font-bold uppercase tracking-[0.16em] tabular-nums"
                    style={{
                      color: holdProgress > 0.48 ? '#FAF9F6' : 'var(--fg)',
                      transition: 'color 180ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  >
                    {holdProgress > 0.02
                      ? `Hold to quit · ${holdRemainingSec}s`
                      : `Hold to quit (${holdSeconds}s)`}
                  </span>
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => {
                    cancelHold();
                    setShowHoldStep(false);
                  }}
                  className="min-h-[36px] px-3 text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-200"
                >
                  Cancel quit
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.footer>
      </motion.div>
    </motion.div>
  );
};
