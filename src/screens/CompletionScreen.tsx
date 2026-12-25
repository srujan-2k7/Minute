import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { CompletionSummary } from '../types';
import { formatClockTime, formatCompactMinutes } from '../utils/time';
import { CountUpNumber } from '../components/CountUpNumber';
import {
  DUR_MORPH,
  EASE_OUT_EXPO,
  SCREEN_VARIANTS,
  TAP_SCALE,
} from '../motion/tokens';

interface CompletionScreenProps {
  summary: CompletionSummary;
  linkedTaskExists: boolean;
  linkedTaskCompleted: boolean;
  onToggleLinkedTask: () => void;
  onStartAnother: () => void;
  onDoneForNow: () => void;
}

export const CompletionScreen: React.FC<CompletionScreenProps> = ({
  summary,
  linkedTaskExists,
  linkedTaskCompleted,
  onToggleLinkedTask,
  onStartAnother,
  onDoneForNow,
}) => {
  const { session } = summary;
  const [dndReleased, setDndReleased] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setDndReleased(true), 420);
    return () => window.clearTimeout(id);
  }, []);

  const focusedMinutes = Math.max(1, Math.round(session.elapsedSeconds / 60));

  return (
    <motion.div
      variants={SCREEN_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex-1 flex flex-col justify-between min-h-[100dvh] px-6 pt-safe pb-safe"
    >
      <header className="pt-3 flex items-center justify-between gap-4">
        <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--fg-muted)]">
          Complete
        </span>

        {/* DND pill morphs off calmly with color + label crossfade */}
        <div
          className="px-2.5 py-1 border rounded-[2px] text-[9px] font-semibold uppercase tracking-[0.14em] overflow-hidden min-w-[78px] text-center"
          style={{
            borderColor: dndReleased ? 'var(--border)' : 'var(--border-strong)',
            color: dndReleased ? 'var(--fg-muted)' : 'var(--fg)',
            transition:
              'border-color 500ms cubic-bezier(0.16, 1, 0.3, 1), color 500ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={session.dndEnabled ? (dndReleased ? 'off' : 'on') : 'done'}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="inline-block whitespace-nowrap"
            >
              {session.dndEnabled
                ? dndReleased
                  ? 'DND OFF'
                  : 'DND ON, calls only'
                : 'Done'}
            </motion.span>
          </AnimatePresence>
        </div>
      </header>

      <main className="my-auto py-8">
        <motion.h1
          initial={{ opacity: 0, scale: 0.94, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: DUR_MORPH, ease: EASE_OUT_EXPO }}
          className="font-display font-extrabold text-[64px] sm:text-[72px] leading-[0.88] tracking-[-0.045em] text-[var(--fg)] origin-left"
        >
          DONE
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 14 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: DUR_MORPH, delay: 0.12, ease: EASE_OUT_EXPO }}
          className="mt-8 flex items-baseline gap-2.5 origin-left"
        >
          <span className="font-display font-bold text-[84px] leading-[0.86] tracking-[-0.045em] text-[var(--fg)] tabular-nums">
            <CountUpNumber target={focusedMinutes} delayMs={180} durationMs={700} />
          </span>
          <span className="text-[12px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-muted)]">
            min focused
          </span>
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.24, ease: EASE_OUT_EXPO }}
          className="mt-6 text-[15px] text-[var(--fg-secondary)]"
        >
          {session.dndEnabled
            ? 'Session complete. Notifications back on.'
            : 'Session complete.'}
        </motion.p>

        {/* Factual summary rows staggered calmly */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.52, delay: 0.34, ease: EASE_OUT_EXPO }}
          className="mt-8 border-t border-b border-[var(--border)] divide-y divide-[var(--border)]"
        >
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] shrink-0">
              Task
            </span>
            <span className="text-[14px] font-medium text-[var(--fg)] truncate text-right">
              {session.taskTitle}
            </span>
          </div>
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
              Time
            </span>
            <span className="text-[14px] font-medium text-[var(--fg)] tabular-nums">
              {formatClockTime(session.startedAt)} —{' '}
              {formatClockTime(session.endedAt)}
            </span>
          </div>
          <div className="py-3.5 flex items-center justify-between gap-4">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
              Recorded
            </span>
            <span className="text-[14px] font-medium text-[var(--fg)] tabular-nums">
              {formatCompactMinutes(session.elapsedSeconds)} / {session.plannedMinutes}m
            </span>
          </div>
        </motion.div>

        {linkedTaskExists && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.44, delay: 0.44, ease: EASE_OUT_EXPO }}
            whileTap={TAP_SCALE}
            onClick={onToggleLinkedTask}
            aria-pressed={linkedTaskCompleted}
            className="mt-5 w-full min-h-[48px] flex items-center gap-3 text-left"
          >
            <span
              className="w-[18px] h-[18px] rounded-[2px] flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: linkedTaskCompleted ? 'var(--accent)' : 'transparent',
                borderColor: linkedTaskCompleted ? 'var(--accent)' : 'var(--fg-muted)',
                color: '#FAF9F6',
                transition: 'background-color 240ms cubic-bezier(0.16, 1, 0.3, 1), border-color 240ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <svg viewBox="0 0 16 16" fill="none" className="w-3 h-3" aria-hidden="true">
                <motion.path
                  d="M3.2 8.4L6.4 11.6L12.8 4.8"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="square"
                  initial={false}
                  animate={{
                    pathLength: linkedTaskCompleted ? 1 : 0,
                    opacity: linkedTaskCompleted ? 1 : 0,
                  }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                />
              </svg>
            </span>
            <span className="relative inline-block">
              <span
                className="text-[14px] font-medium"
                style={{
                  color: linkedTaskCompleted ? 'var(--fg-muted)' : 'var(--fg)',
                  transition: 'color 280ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                Mark linked task complete
              </span>
              <motion.span
                initial={false}
                animate={{
                  scaleX: linkedTaskCompleted ? 1 : 0,
                  opacity: linkedTaskCompleted ? 0.85 : 0,
                }}
                transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                className="absolute left-0 right-0 top-[52%] h-[1.2px] bg-[var(--fg-muted)] origin-left pointer-events-none"
                aria-hidden="true"
              />
            </span>
          </motion.button>
        )}
      </main>

      <motion.footer
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.52, delay: 0.48, ease: EASE_OUT_EXPO }}
        className="pb-6 flex flex-col gap-2.5"
      >
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={onStartAnother}
          className="w-full min-h-[54px] bg-[var(--btn-bg)] text-[var(--btn-fg)] rounded-[2px] text-[12px] font-bold uppercase tracking-[0.18em] hover:opacity-90 transition-opacity duration-200"
        >
          Start another
        </motion.button>
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={onDoneForNow}
          className="w-full min-h-[48px] border border-[var(--border)] text-[var(--fg)] rounded-[2px] text-[12px] font-semibold uppercase tracking-[0.16em] hover:border-[var(--fg)] transition-colors duration-200"
        >
          Done for now
        </motion.button>
      </motion.footer>
    </motion.div>
  );
};
