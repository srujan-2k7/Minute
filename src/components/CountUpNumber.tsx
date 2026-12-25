import React, { useEffect, useRef, useState } from 'react';

interface CountUpNumberProps {
  target: number;
  durationMs?: number;
  delayMs?: number;
  className?: string;
}

function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

/**
 * Smooth requestAnimationFrame-driven numeric count-up with easeOutExpo.
 * Honors prefers-reduced-motion by settling immediately.
 */
export const CountUpNumber: React.FC<CountUpNumberProps> = ({
  target,
  durationMs = 680,
  delayMs = 0,
  className = '',
}) => {
  const [display, setDisplay] = useState(0);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || target === 0) {
      setDisplay(target);
      return;
    }

    const startAnim = () => {
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / durationMs);
        const eased = easeOutExpo(t);
        setDisplay(Math.round(target * eased));
        if (t < 1) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          setDisplay(target);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    };

    if (delayMs > 0) {
      timerRef.current = window.setTimeout(startAnim, delayMs);
    } else {
      startAnim();
    }

    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [target, durationMs, delayMs]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
};
