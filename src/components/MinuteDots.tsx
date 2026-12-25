import React from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT_EXPO } from '../motion/tokens';

interface MinuteDotsProps {
  plannedMinutes: number;
  /** Whole elapsed minutes only, so the grid re-renders once a minute, not per tick. */
  elapsedMinutes: number;
  paused?: boolean;
  completing?: boolean;
  landscape?: boolean;
  disableLayoutId?: boolean;
}

/**
 * Calm minute-dot collector. v1.0.6 perf: plain spans with CSS transitions
 * (no per-dot Framer nodes, no permanent will-change), memoized, and fed
 * whole minutes so a per-second timer tick never re-renders the grid.
 */
export const MinuteDots: React.FC<MinuteDotsProps> = React.memo(({
  plannedMinutes,
  elapsedMinutes,
  paused = false,
  completing = false,
  landscape = false,
  disableLayoutId = false,
}) => {
  const isFiveMinScale = plannedMinutes > 60;
  const unitMinutes = isFiveMinScale ? 5 : 1;
  const totalDots = Math.max(1, Math.ceil(plannedMinutes / unitMinutes));
  const completedDots = completing
    ? totalDots
    : Math.min(totalDots, Math.floor(elapsedMinutes / unitMinutes));
  const activeIndex = completing ? -1 : Math.min(totalDots - 1, completedDots);

  const columns = landscape
    ? Math.max(1, Math.min(8, Math.ceil(Math.sqrt(totalDots))))
    : totalDots <= 10
      ? totalDots
      : totalDots <= 25
        ? Math.min(totalDots, 10)
        : totalDots <= 45
          ? 12
          : 15;

  const dotSizeClass = landscape ? 'w-[9px] h-[9px]' : totalDots <= 20 ? 'w-[8px] h-[8px]' : 'w-[7px] h-[7px]';
  const gapClass = totalDots <= 20 ? 'gap-x-3.5 gap-y-3' : 'gap-x-3 gap-y-2.5';

  return (
    <div
      className="w-fit"
      style={{ opacity: completing ? 0.35 : 1, transition: 'opacity 560ms cubic-bezier(0.16, 1, 0.3, 1)' }}
      aria-label={`${completedDots} of ${totalDots} ${
        isFiveMinScale ? 'five-minute blocks' : 'minutes'
      } completed`}
    >
      <div
        className={`grid w-fit ${gapClass}`}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: totalDots }, (_, idx) => {
          const isCompleted = idx < completedDots;
          const isCurrent = idx === activeIndex && !completing;
          return (
            <div key={idx} className={`relative flex items-center justify-center ${dotSizeClass}`}>
              <span
                className="w-full h-full rounded-full block"
                style={{
                  backgroundColor: isCompleted ? 'var(--fg)' : 'var(--fg-faded)',
                  opacity: isCompleted ? (paused ? 0.55 : 1) : isCurrent ? 0 : paused ? 0.3 : 0.42,
                  transform: isCompleted ? 'scale(1)' : 'scale(0.92)',
                  transition:
                    'background-color 500ms cubic-bezier(0.16, 1, 0.3, 1), opacity 420ms cubic-bezier(0.16, 1, 0.3, 1), transform 500ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              />
              {isCurrent && (
                <motion.span
                  layoutId={disableLayoutId ? undefined : 'active-minute-dot'}
                  transition={{ duration: 0.64, ease: EASE_OUT_EXPO }}
                  className="absolute inset-0 flex items-center justify-center pointer-events-none"
                >
                  <span
                    className={`w-full h-full rounded-full bg-[var(--accent)] block ${
                      paused ? 'opacity-65' : 'animate-minute-breathe'
                    }`}
                  />
                </motion.span>
              )}
            </div>
          );
        })}
      </div>
      {isFiveMinScale && (
        <div className="mt-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
          1 dot = 5 min
        </div>
      )}
    </div>
  );
});
