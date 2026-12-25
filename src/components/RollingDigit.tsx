import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { DUR_DIGIT, EASE_OUT_EXPO } from '../motion/tokens';

interface RollingNumberProps {
  value: string;
  className?: string;
  /** Direction of vertical roll: 'down' for countdown, 'up' for incrementing */
  direction?: 'up' | 'down';
  /** Fixed width per digit slot to guarantee zero horizontal jitter */
  digitWidth?: string;
}

/**
 * Per-digit rolling display using compositor-only transform & opacity.
 * Only the digit(s) that actually change roll — unchanged digits stay still.
 */
export const RollingNumber: React.FC<RollingNumberProps> = React.memo(({
  value,
  className = '',
  direction = 'down',
  digitWidth = '0.62em',
}) => {
  const chars = value.split('');
  const enterY = direction === 'down' ? '-58%' : '58%';
  const exitY = direction === 'down' ? '58%' : '-58%';

  return (
    <span className={`inline-flex items-baseline tabular-nums ${className}`}>
      {chars.map((char, idx) => {
        // Key by position from right so tens/ones stay anchored if length changes
        const posKey = chars.length - idx;
        return (
          <span
            key={posKey}
            className="relative inline-block overflow-hidden text-center align-baseline"
            style={{
              width: /\d/.test(char) ? digitWidth : '0.35em',
              height: '1.04em',
              lineHeight: '1.04em',
            }}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={char}
                initial={{ y: enterY, opacity: 0 }}
                animate={{
                  y: '0%',
                  opacity: 1,
                  transition: {
                    duration: DUR_DIGIT,
                    ease: EASE_OUT_EXPO,
                  },
                }}
                exit={{
                  y: exitY,
                  opacity: 0,
                  transition: {
                    duration: DUR_DIGIT * 0.85,
                    ease: EASE_OUT_EXPO,
                  },
                }}
                className="inline-block w-full text-center"
              >
                {char}
              </motion.span>
            </AnimatePresence>
          </span>
        );
      })}
    </span>
  );
});
