import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { RollingNumber } from './RollingDigit';
import {
  DUR_PAUSE,
  EASE_IN_OUT_CUBIC,
  EASE_OUT_EXPO,
  TRANSITION_MORPH,
} from '../motion/tokens';

interface BigTimeProps {
  minutes: string;
  seconds: string;
  paused?: boolean;
  finalTenSeconds?: boolean;
  compact?: boolean;
  hideSeconds?: boolean;
  landscape?: boolean;
  aod?: boolean;
  disableLayoutId?: boolean;
}

/**
 * Giant stacked Harbor-style time readout with smooth per-digit vertical rolls.
 * When `hideSeconds` is enabled, the seconds row glides and fades away cleanly
 * leaving only the calm oversized minutes readout.
 */
export const BigTime: React.FC<BigTimeProps> = React.memo(({
  minutes,
  seconds,
  paused = false,
  finalTenSeconds = false,
  compact = false,
  hideSeconds = false,
  landscape = false,
  aod = false,
  disableLayoutId = false,
}) => {
  const sizeClass = aod
    ? landscape
      ? hideSeconds
        ? 'text-[52dvh]'
        : 'text-[38dvh]'
      : hideSeconds
        ? 'text-[150px]'
        : 'text-[118px]'
    : landscape
    ? hideSeconds
      ? 'text-[40dvh]'
      : 'text-[29dvh]'
    : hideSeconds
      ? 'text-[128px] sm:text-[144px]'
      : compact
        ? 'text-[92px] sm:text-[104px]'
        : 'text-[126px] sm:text-[138px]';

  return (
    <motion.div
      animate={{ opacity: paused ? 0.44 : 1 }}
      transition={{ duration: DUR_PAUSE, ease: EASE_IN_OUT_CUBIC }}
      className="flex flex-col items-start leading-[0.86] font-display font-semibold tabular-nums tracking-[-0.045em] select-none"
      aria-hidden="true"
    >
      <motion.span
        layoutId={disableLayoutId ? undefined : "shared-duration-hero"}
        transition={TRANSITION_MORPH}
        className={`${sizeClass} inline-flex`}
        style={{
          color: paused ? 'var(--fg-muted)' : 'var(--fg)',
          transition: 'color 700ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <RollingNumber value={minutes} direction="down" digitWidth="0.60em" />
      </motion.span>

      <AnimatePresence initial={false}>
        {!hideSeconds && (
          <motion.span
            key="seconds-row"
            initial={{ opacity: 0, y: -6 }}
            animate={{
              opacity: paused ? 0.72 : finalTenSeconds ? 1 : 0.6,
              y: 0,
            }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
            className={`${sizeClass} inline-flex ${
              finalTenSeconds && !paused ? 'animate-final-ten' : ''
            }`}
            style={{
              color:
                finalTenSeconds && !paused
                  ? 'var(--accent)'
                  : paused
                    ? 'var(--fg-muted)'
                    : 'var(--fg-secondary)',
              transition: 'color 400ms cubic-bezier(0.65, 0, 0.35, 1)',
            }}
          >
            <RollingNumber value={seconds} direction="down" digitWidth="0.60em" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
});
