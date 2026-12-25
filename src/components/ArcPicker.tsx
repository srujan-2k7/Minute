import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PRESET_DURATIONS } from '../types';
import { triggerHaptic } from '../native/androidBridge';
import { RollingNumber } from './RollingDigit';
import { EASE_OUT_EXPO, TRANSITION_MORPH } from '../motion/tokens';

interface ArcPickerProps {
  valueMinutes: number;
  onChange: (minutes: number) => void;
  hapticsEnabled?: boolean;
}

const DURATION_NOTES: Record<number, string> = {
  10: 'Short reset',
  15: 'Quick sprint',
  25: 'Standard block',
  30: 'Steady focus',
  45: 'Deep session',
  60: 'Full hour',
  90: 'Extended work',
};

const STEP_ANGLE_DEG = 24;
const ARC_CENTER_X = -112;
const ARC_CENTER_Y = 165;
const ARC_RADIUS = 196;
const LABEL_RADIUS = 238;
const PIXELS_PER_STEP = 56;

function easeOutExpo(t: number): number {
  return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

export const ArcPicker: React.FC<ArcPickerProps> = ({
  valueMinutes,
  onChange,
  hapticsEnabled = true,
}) => {
  const presets = PRESET_DURATIONS;
  const presetIndex = presets.indexOf(valueMinutes as (typeof presets)[number]);
  const isCustom = presetIndex === -1;

  const nearestIndex = useMemo(() => {
    if (!isCustom) return presetIndex;
    let best = 0;
    let minDiff = Math.abs(presets[0] - valueMinutes);
    presets.forEach((p, idx) => {
      const diff = Math.abs(p - valueMinutes);
      if (diff < minDiff) {
        minDiff = diff;
        best = idx;
      }
    });
    return best;
  }, [isCustom, presetIndex, presets, valueMinutes]);

  // Continuous floating index driving every arc point's angle, scale & opacity
  const [arcPos, setArcPos] = useState<number>(nearestIndex);
  const arcPosRef = useRef<number>(nearestIndex);
  arcPosRef.current = arcPos;

  const [isMoving, setIsMoving] = useState(false);
  const [tickPulse, setTickPulse] = useState(false);
  const [rollDir, setRollDir] = useState<'up' | 'down'>('up');
  const [customDraft, setCustomDraft] = useState(String(valueMinutes));
  const [showCustomInput, setShowCustomInput] = useState(isCustom);

  const prevValueRef = useRef(valueMinutes);
  const rafRef = useRef<number | null>(null);
  const dragRef = useRef<{
    active: boolean;
    startY: number;
    startPos: number;
    lastY: number;
    lastTime: number;
    velocity: number; // steps per ms
    lastDetent: number;
  }>({
    active: false,
    startY: 0,
    startPos: nearestIndex,
    lastY: 0,
    lastTime: 0,
    velocity: 0,
    lastDetent: nearestIndex,
  });
  const wheelSnapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (valueMinutes !== prevValueRef.current) {
      setRollDir(valueMinutes > prevValueRef.current ? 'up' : 'down');
      prevValueRef.current = valueMinutes;
    }
  }, [valueMinutes]);

  const cancelAnim = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const triggerDetentTick = useCallback(() => {
    setTickPulse(true);
    if (hapticsEnabled) triggerHaptic(13);
    window.setTimeout(() => setTickPulse(false), 180);
  }, [hapticsEnabled]);

  const animateSnapTo = useCallback(
    (targetIdx: number, durationMs = 460) => {
      cancelAnim();
      const clampedTarget = Math.max(0, Math.min(presets.length - 1, targetIdx));
      const startPos = arcPosRef.current;
      const delta = clampedTarget - startPos;

      const nextMinutes = presets[clampedTarget];
      if (nextMinutes !== valueMinutes || isCustom) {
        onChange(nextMinutes);
        setCustomDraft(String(nextMinutes));
        setShowCustomInput(false);
        triggerDetentTick();
      }

      if (Math.abs(delta) < 0.002) {
        setArcPos(clampedTarget);
        setIsMoving(false);
        return;
      }

      setIsMoving(true);
      const startTime = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startTime) / durationMs);
        const eased = easeOutExpo(t);
        setArcPos(startPos + delta * eased);

        if (t < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          setArcPos(clampedTarget);
          setIsMoving(false);
          rafRef.current = null;
        }
      };

      rafRef.current = requestAnimationFrame(step);
    },
    [cancelAnim, isCustom, onChange, presets, triggerDetentTick, valueMinutes]
  );

  // Sync smoothly if valueMinutes changes externally (e.g. preset strip click)
  useEffect(() => {
    if (!isCustom && !showCustomInput && !dragRef.current.active && rafRef.current === null && Math.abs(arcPosRef.current - nearestIndex) > 0.01) {
      animateSnapTo(nearestIndex, 420);
    }
  }, [nearestIndex, animateSnapTo, isCustom, showCustomInput]);

  useEffect(() => {
    return () => {
      cancelAnim();
      if (wheelSnapTimerRef.current !== null) {
        window.clearTimeout(wheelSnapTimerRef.current);
      }
    };
  }, [cancelAnim]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, input')) return;
    cancelAnim();
    const now = performance.now();
    dragRef.current = {
      active: true,
      startY: e.clientY,
      startPos: arcPosRef.current,
      lastY: e.clientY,
      lastTime: now,
      velocity: 0,
      lastDetent: Math.round(arcPosRef.current),
    };
    setIsMoving(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active) return;

    const now = performance.now();
    const dt = Math.max(1, now - drag.lastTime);
    const dy = e.clientY - drag.lastY;
    const instantVel = -dy / PIXELS_PER_STEP / dt;
    // Low-pass filter velocity for silky inertia release
    drag.velocity = drag.velocity * 0.55 + instantVel * 0.45;
    drag.lastY = e.clientY;
    drag.lastTime = now;

    const rawPos = drag.startPos - (e.clientY - drag.startY) / PIXELS_PER_STEP;
    // Gentle rubber edge resistance past bounds
    let clamped = rawPos;
    if (rawPos < 0) clamped = rawPos * 0.25;
    if (rawPos > presets.length - 1) {
      clamped = presets.length - 1 + (rawPos - (presets.length - 1)) * 0.25;
    }

    setArcPos(clamped);

    const detent = Math.max(0, Math.min(presets.length - 1, Math.round(clamped)));
    if (detent !== drag.lastDetent) {
      drag.lastDetent = detent;
      onChange(presets[detent]);
      setCustomDraft(String(presets[detent]));
      setShowCustomInput(false);
      triggerDetentTick();
    }
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag.active) return;
    drag.active = false;

    const stale = performance.now() - drag.lastTime > 90;
    const projected = arcPosRef.current + (stale ? 0 : drag.velocity * 220);
    const targetIdx = Math.max(
      0,
      Math.min(presets.length - 1, Math.round(projected))
    );
    animateSnapTo(targetIdx, 520);
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (Math.abs(e.deltaY) < 4) return;
    cancelAnim();
    setIsMoving(true);
    const nextPos = Math.max(
      0,
      Math.min(presets.length - 1, arcPosRef.current + e.deltaY * 0.0045)
    );
    setArcPos(nextPos);
    const nearest = Math.round(nextPos);
    if (presets[nearest] !== valueMinutes) {
      onChange(presets[nearest]);
      setCustomDraft(String(presets[nearest]));
      setShowCustomInput(false);
      triggerDetentTick();
    }

    if (wheelSnapTimerRef.current !== null) {
      window.clearTimeout(wheelSnapTimerRef.current);
    }
    wheelSnapTimerRef.current = window.setTimeout(() => {
      animateSnapTo(Math.round(arcPosRef.current), 380);
    }, 110);
  };

  const handleCustomCommit = (raw: string) => {
    const parsed = parseInt(raw, 10);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 240) {
      onChange(parsed);
      setCustomDraft(String(parsed));
    } else {
      setCustomDraft(String(valueMinutes));
    }
  };

  const activeIdxForLabel = Math.max(
    0,
    Math.min(presets.length - 1, Math.round(arcPos))
  );

  return (
    <div className="w-full select-none">
      {/* Curved WOVE-inspired arc picker driven by rAF float arcPos */}
      <div
        className="relative w-full h-[330px] overflow-hidden touch-none cursor-grab active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        role="radiogroup"
        aria-label="Session duration presets"
      >
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 390 330"
          preserveAspectRatio="xMinYMid meet"
          aria-hidden="true"
        >
          {/* Outer faint hairline arc */}
          <circle
            cx={ARC_CENTER_X}
            cy={ARC_CENTER_Y}
            r={ARC_RADIUS}
            fill="none"
            stroke="var(--border)"
            strokeWidth="1"
          />

          {/* Continuous dots along arc */}
          {presets.map((minutes, idx) => {
            const dist = idx - arcPos;
            const angleDeg = dist * STEP_ANGLE_DEG;
            if (Math.abs(angleDeg) > 84) return null;
            const angleRad = (angleDeg * Math.PI) / 180;
            const dx = ARC_CENTER_X + ARC_RADIUS * Math.cos(angleRad);
            const dy = ARC_CENTER_Y + ARC_RADIUS * Math.sin(angleRad);
            const proximity = Math.max(0, 1 - Math.abs(dist));
            const r = 1.9 + proximity * (tickPulse ? 2.6 : 1.5);
            return (
              <circle
                key={`dot_${minutes}`}
                cx={dx}
                cy={dy}
                r={r}
                fill={proximity > 0.5 && !isCustom ? 'var(--fg)' : 'var(--fg-faded)'}
                opacity={Math.max(0.2, 1 - Math.abs(dist) * 0.25)}
              />
            );
          })}

          {/* Single accent apex marker with subtle selection scale pulse */}
          <line
            x1={ARC_CENTER_X + ARC_RADIUS - (tickPulse ? 13 : 10)}
            y1={ARC_CENTER_Y}
            x2={ARC_CENTER_X + ARC_RADIUS + (tickPulse ? 13 : 10)}
            y2={ARC_CENTER_Y}
            stroke={isCustom ? 'var(--fg-muted)' : 'var(--accent)'}
            strokeWidth={tickPulse ? '1.8' : '1.25'}
            opacity={tickPulse ? 1 : 0.78}
            style={{
              transition: 'stroke-width 200ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </svg>

        {/* Continuous rotating & scaling preset labels (01..07) */}
        <div className="relative w-full h-full max-w-[390px]">
          {presets.map((minutes, idx) => {
            const dist = idx - arcPos;
            const angleDeg = dist * STEP_ANGLE_DEG;
            if (Math.abs(dist) > 3.6) return null;

            const absDist = Math.abs(dist);
            const proximity = Math.max(0, 1 - Math.min(1, absDist));
            const scale = 0.58 + proximity * 0.42;
            const opacity = isCustom
              ? Math.max(0.1, 0.38 - absDist * 0.1)
              : Math.max(0.08, 1 - absDist * 0.42);
            const isActive = idx === activeIdxForLabel && !isCustom;

            return (
              <button
                key={minutes}
                type="button"
                role="radio"
                aria-checked={isActive}
                aria-label={`${minutes} minutes`}
                onClick={() => animateSnapTo(idx, 480)}
                className={`absolute min-w-[56px] min-h-[48px] flex items-center justify-start font-display font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-[var(--fg)] ${
                  isMoving ? 'will-change-transform' : ''
                }`}
                style={{
                  left: `${ARC_CENTER_X + LABEL_RADIUS}px`,
                  top: `${ARC_CENTER_Y}px`,
                  transformOrigin: `${-LABEL_RADIUS}px 50%`,
                  transform: `translateY(-50%) rotate(${angleDeg}deg) scale(${scale})`,
                  opacity,
                  color: proximity > 0.55 && !isCustom ? 'var(--fg)' : 'var(--fg-secondary)',
                  fontSize: '44px',
                  letterSpacing: '-0.04em',
                }}
              >
                <span className="leading-none">
                  {String(idx + 1).padStart(2, '0')}
                </span>
              </button>
            );
          })}
        </div>

        {/* Shared-element hero duration readout with rolling digits */}
        <div className="absolute left-[192px] right-4 top-1/2 -translate-y-1/2 flex flex-col items-start pointer-events-none">
          <motion.div
            className="flex items-baseline gap-2"
            animate={{ scale: tickPulse ? 1.03 : 1 }}
            transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          >
            <motion.span
              layoutId="shared-duration-hero"
              transition={TRANSITION_MORPH}
              className="font-display font-bold text-[68px] leading-[0.88] tracking-[-0.045em] text-[var(--fg)] tabular-nums inline-flex"
            >
              <RollingNumber
                value={String(valueMinutes)}
                direction={rollDir}
                digitWidth="0.58em"
              />
            </motion.span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
              min
            </span>
          </motion.div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={isCustom ? 'custom' : valueMinutes}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="mt-2 text-[13px] font-medium text-[var(--fg-secondary)] leading-tight"
            >
              {isCustom ? 'Custom length' : DURATION_NOTES[valueMinutes] ?? 'Focus block'}
            </motion.span>
          </AnimatePresence>

          <span className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
            {isCustom ? 'manual' : `Preset 0${activeIdxForLabel + 1} · swipe or tap`}
          </span>
        </div>
      </div>

      {/* Inline quick preset strip & custom duration toggle */}
      <div className="px-6 pt-3 pb-2 border-t border-[var(--border)] flex items-center justify-between gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => {
            setCustomDraft(String(valueMinutes));
            setShowCustomInput((prev) => !prev);
          }}
          className="min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-secondary)] hover:text-[var(--fg)] transition-colors duration-200 whitespace-nowrap"
        >
          {showCustomInput ? 'Hide custom' : 'Custom minutes'}
        </motion.button>

        <div className="flex items-center gap-1 overflow-x-auto relative">
          {presets.map((m, idx) => {
            const active = m === valueMinutes;
            return (
              <motion.button
                key={`pill_${m}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => animateSnapTo(idx, 460)}
                className={`relative min-w-[34px] min-h-[36px] px-1.5 text-[11px] font-semibold tabular-nums transition-colors duration-200 whitespace-nowrap ${
                  active
                    ? 'text-[var(--fg)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
                aria-label={`Set ${m} minutes`}
              >
                {m}
                {active && (
                  <motion.span
                    layoutId="arc-preset-underline"
                    transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
                    className="absolute bottom-0 left-1 right-1 h-[1.5px] bg-[var(--accent)]"
                  />
                )}
              </motion.button>
            );
          })}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {showCustomInput && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
            className="px-6 pb-4 flex items-center justify-between gap-4"
          >
            <label
              htmlFor="custom-minutes-input"
              className="text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)] whitespace-nowrap"
            >
              Enter 1 – 240 min
            </label>
            <div className="flex items-center gap-2">
              <input
                id="custom-minutes-input"
                type="number"
                min={1}
                max={240}
                inputMode="numeric"
                value={customDraft}
                onChange={(e) => setCustomDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { handleCustomCommit(customDraft); (e.target as HTMLInputElement).blur(); } }}
                onBlur={() => handleCustomCommit(customDraft)}
                className="w-24 min-h-[44px] px-3 bg-transparent border border-[var(--border-strong)] rounded-[2px] text-right font-display font-bold text-lg tabular-nums text-[var(--fg)] transition-colors duration-200"
              />
              <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
                min
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
