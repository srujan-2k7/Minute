/**
 * Centralized motion language for Minute.
 * Calm, heavy, Swiss precision — no bounce, no elastic, no overshoot.
 */

export const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
export const EASE_IN_OUT_CUBIC = [0.65, 0, 0.35, 1] as const;

export const DUR_MICRO = 0.22; // 180–250ms button press / hover / toggle
export const DUR_DIGIT = 0.36; // Smooth vertical digit roll
export const DUR_PAUSE = 0.4; // Pause / resume fade & letter stagger
export const DUR_THEME = 0.5; // Light/dark color morph
export const DUR_SCREEN = 0.52; // Screen crossfade & subtle drift
export const DUR_MORPH = 0.68; // Shared elements, completion & reality check

export const TRANSITION_MICRO = {
  duration: DUR_MICRO,
  ease: EASE_OUT_EXPO,
} as const;

export const TRANSITION_SCREEN = {
  duration: DUR_SCREEN,
  ease: EASE_OUT_EXPO,
} as const;

export const TRANSITION_MORPH = {
  duration: DUR_MORPH,
  ease: EASE_OUT_EXPO,
} as const;

export const TRANSITION_CONTINUOUS = {
  duration: DUR_PAUSE,
  ease: EASE_IN_OUT_CUBIC,
} as const;

export const SCREEN_VARIANTS = {
  initial: {
    opacity: 0,
    y: 12,
    scale: 0.985,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: DUR_SCREEN,
      ease: EASE_OUT_EXPO,
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.982,
    pointerEvents: 'none' as const,
    transition: {
      duration: 0.36,
      ease: EASE_IN_OUT_CUBIC,
    },
  },
} as const;

export const TAP_SCALE = {
  scale: 0.97,
  transition: { duration: 0.14, ease: EASE_OUT_EXPO },
} as const;
