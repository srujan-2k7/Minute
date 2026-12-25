import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ActiveSession } from '../types';
import { splitMinutesSeconds } from '../utils/time';
import { BigTime } from '../components/BigTime';
import { MinuteDots } from '../components/MinuteDots';
import { FocusMusicPlayer } from '../components/FocusMusicPlayer';
import { setNativeAodMode } from '../native/androidBridge';
import {
  EASE_OUT_EXPO,
  SCREEN_VARIANTS,
  TAP_SCALE,
  TRANSITION_MORPH,
} from '../motion/tokens';

interface RunningScreenProps {
  session: ActiveSession;
  remainingMs: number;
  elapsedMs: number;
  hideSeconds: boolean;
  completing?: boolean;
  onTogglePause: () => void;
  onRequestEnd: () => void;
}

const PAUSED_LETTERS = ['P', 'A', 'U', 'S', 'E', 'D'];
const AOD_IDLE_MS = 10000;

function getPhaseLine(
  progress: number,
  remainingSeconds: number,
  paused: boolean,
  completing: boolean
): string {
  if (completing) return 'Complete.';
  if (paused) return 'Paused.';
  if (remainingSeconds <= 60) return 'Last minute. Finish strong.';
  if (progress < 0.25) return 'Settle in.';
  if (progress < 0.75) return 'Deep in it.';
  return 'Almost there.';
}

function useLandscape(): boolean {
  const [landscape, setLandscape] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(orientation: landscape)').matches
      : false
  );
  useEffect(() => {
    const mq = window.matchMedia('(orientation: landscape)');
    const onChange = () => setLandscape(mq.matches);
    onChange();
    mq.addEventListener?.('change', onChange);
    window.addEventListener('resize', onChange);
    window.addEventListener('orientationchange', onChange);
    return () => {
      mq.removeEventListener?.('change', onChange);
      window.removeEventListener('resize', onChange);
      window.removeEventListener('orientationchange', onChange);
    };
  }, []);
  return landscape;
}

export const RunningScreen: React.FC<RunningScreenProps> = ({
  session,
  remainingMs,
  elapsedMs,
  hideSeconds,
  completing = false,
  onTogglePause,
  onRequestEnd,
}) => {
  const { minutes, seconds, totalSeconds } = splitMinutesSeconds(remainingMs);
  const progress =
    session.durationMs > 0
      ? Math.max(0, Math.min(1, 1 - remainingMs / session.durationMs))
      : 1;
  const finalTenSeconds = totalSeconds <= 10 && totalSeconds > 0 && !completing;
  const phaseLine = getPhaseLine(progress, totalSeconds, session.paused, completing);
  const landscape = useLandscape();

  // Keep-screen AOD: normal screen for 10s, then pure black, timer + dots only.
  const aodEligible = session.keepScreenAwake && !session.paused && !completing;
  const [aod, setAod] = useState(false);
  const [interactionNonce, setInteractionNonce] = useState(0);
  const lastInteractionRef = useRef(0);

  useEffect(() => {
    if (!aodEligible) {
      setAod(false);
      return;
    }
    if (aod) return;
    const t = window.setTimeout(() => setAod(true), AOD_IDLE_MS);
    return () => window.clearTimeout(t);
  }, [aodEligible, aod, interactionNonce, session.id]);

  // v1.0.7 absolute-centre AOD: the clock digits themselves (not the whole
  // clock+dots+label group) morph to the exact viewport centre in both
  // orientations. Dots stay attached below (portrait) / beside (landscape)
  // and are compensated for, so they never pull the clock off-centre.
  // Native bars switch mid-morph so immersive hide never snaps the layout;
  // the resize listener then re-centres on the true full-screen centre.
  const groupRef = useRef<HTMLDivElement | null>(null);
  const clockRef = useRef<HTMLDivElement | null>(null);
  const [morph, setMorph] = useState({ x: 0, y: 0, scale: 1 });
  // Live rendered transform (updated by framer onUpdate), so measuring
  // mid-animation still yields exact natural positions.
  const liveMorphRef = useRef({ x: 0, y: 0, scale: 1 });

  const computeMorph = React.useCallback(() => {
    const group = groupRef.current;
    const clock = clockRef.current;
    if (!group || !clock) return;
    const gRect = group.getBoundingClientRect();
    const cRect = clock.getBoundingClientRect();
    const cur = liveMorphRef.current;
    // Scale is about the group centre, so rendered group centre = natural
    // group centre + current translate.
    const gCx = gRect.left + gRect.width / 2 - cur.x;
    const gCy = gRect.top + gRect.height / 2 - cur.y;
    // Rendered clock centre = G + T + s(C - G); solve for natural clock C.
    const cCx = gCx + (cRect.left + cRect.width / 2 - gCx - cur.x) / cur.scale;
    const cCy = gCy + (cRect.top + cRect.height / 2 - gCy - cur.y) / cur.scale;
    const scale = landscape ? 1.07 : 1.2;
    // Solve translate T so rendered clock centre = viewport centre exactly:
    // G + T + scale(C - G) = (innerWidth/2, innerHeight/2).
    setMorph({
      x: window.innerWidth / 2 - gCx - scale * (cCx - gCx),
      y: window.innerHeight / 2 - gCy - scale * (cCy - gCy),
      scale,
    });
  }, [landscape]);

  useLayoutEffect(() => {
    if (aod) computeMorph();
    else setMorph({ x: 0, y: 0, scale: 1 });
  }, [aod, computeMorph]);

  // Re-centre glide if viewport changes mid-AOD (rotate / bars hiding).
  useEffect(() => {
    if (!aod) return;
    const onResize = () => computeMorph();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [aod, computeMorph]);

  useEffect(() => {
    document.documentElement.classList.toggle('aod-active', aod);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', aod ? '#000000' : document.documentElement.classList.contains('dark') ? '#0B0B0A' : '#F4F1E8');
    const t = window.setTimeout(() => setNativeAodMode(aod), aod ? 620 : 420);
    return () => {
      window.clearTimeout(t);
      if (aod) {
        setNativeAodMode(false);
        document.documentElement.classList.remove('aod-active');
      }
    };
  }, [aod]);

  const noteInteraction = () => {
    const now = Date.now();
    if (now - lastInteractionRef.current < 400) return;
    lastInteractionRef.current = now;
    setInteractionNonce((n) => n + 1);
  };

  const chromeHidden = aod;
  const chromeStyle: React.CSSProperties = {
    opacity: chromeHidden ? 0 : 1,
    visibility: chromeHidden ? 'hidden' : 'visible',
    pointerEvents: chromeHidden ? 'none' : 'auto',
    transition: chromeHidden
      ? 'opacity 650ms cubic-bezier(0.16, 1, 0.3, 1), transform 800ms cubic-bezier(0.16, 1, 0.3, 1), visibility 0s linear 650ms'
      : 'opacity 550ms cubic-bezier(0.16, 1, 0.3, 1), transform 800ms cubic-bezier(0.16, 1, 0.3, 1), visibility 0s',
  };
  const headerChromeStyle: React.CSSProperties = {
    ...chromeStyle,
    transform: chromeHidden ? 'translateY(-10px)' : 'translateY(0px)',
  };
  const footerChromeStyle: React.CSSProperties = {
    ...chromeStyle,
    transform: chromeHidden ? 'translateY(10px)' : 'translateY(0px)',
  };

  const timerBlock = (
    <div
      className={landscape ? 'flex flex-col items-end justify-center' : 'flex flex-col items-start'}
    >
      <div className={`min-h-[20px] overflow-hidden ${landscape ? 'mb-1' : 'mb-2'}`} style={chromeStyle} aria-hidden={chromeHidden}>
        <AnimatePresence mode="wait" initial={false}>
          {session.paused ? (
            <motion.span
              key="paused-label"
              className="inline-flex text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]"
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, y: -4, transition: { duration: 0.2 } }}
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.03 } } }}
            >
              {PAUSED_LETTERS.map((ch, idx) => (
                <motion.span
                  key={idx}
                  variants={{
                    hidden: { opacity: 0, y: 6 },
                    visible: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT_EXPO } },
                  }}
                  className="inline-block"
                >
                  {ch}
                </motion.span>
              ))}
            </motion.span>
          ) : finalTenSeconds ? (
            <motion.span
              key="final-ten"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.26, ease: EASE_OUT_EXPO }}
              className="inline-block text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]"
            >
              Final seconds
            </motion.span>
          ) : (
            <motion.span
              key="block-label"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.26, ease: EASE_OUT_EXPO }}
              className="inline-block text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--fg-muted)]"
            >
              {session.plannedMinutes} min block
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div ref={clockRef}>
        <BigTime
          minutes={minutes}
          seconds={seconds}
          paused={session.paused}
          finalTenSeconds={finalTenSeconds}
          compact={!landscape}
          landscape={landscape}
          hideSeconds={hideSeconds}
        />
      </div>
    </div>
  );

  const dotsBlock = (
    <div
      className={landscape ? 'flex flex-col items-center justify-center' : 'w-full'}
    >
      <MinuteDots
        plannedMinutes={session.plannedMinutes}
        elapsedMinutes={Math.floor(elapsedMs / 60000)}
        paused={session.paused}
        completing={completing}
        landscape={landscape}
      />
      {!landscape && (
        <div className="mt-5 min-h-[22px] overflow-hidden" style={chromeStyle} aria-hidden={chromeHidden}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={phaseLine}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
              className="text-[14px] font-medium tracking-[-0.01em] text-[var(--fg-secondary)]"
            >
              {phaseLine}
            </motion.p>
          </AnimatePresence>
        </div>
      )}
    </div>
  );

  const audioBlock = (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{
        opacity: aod ? 0 : completing ? 0.3 : 1,
        x: aod && landscape ? -30 : 0,
        y: aod && !landscape ? 16 : 0,
        scale: aod ? 0.97 : 1,
      }}
      transition={{ duration: aod ? 0.7 : 0.55, ease: EASE_OUT_EXPO }}
      className={landscape ? 'flex flex-col justify-center min-w-0' : 'mb-4'}
      style={{
        pointerEvents: chromeHidden ? 'none' : 'auto',
        visibility: chromeHidden ? 'hidden' : 'visible',
        transition: chromeHidden ? 'visibility 0s linear 700ms' : 'visibility 0s',
      }}
      aria-hidden={chromeHidden}
    >
      <FocusMusicPlayer activeSessionRunning={!completing} variant={landscape ? 'mini' : 'full'} />
    </motion.div>
  );

  return (
    <motion.div
      variants={SCREEN_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      onPointerDownCapture={() => { if (!aod) noteInteraction(); }}
      className={`running-screen flex-1 flex flex-col justify-between min-h-[100dvh] px-6 pt-safe pb-safe relative ${aod ? 'running-aod' : ''}`}
      style={aod ? ({
        backgroundColor: '#000000',
        '--bg': '#000000',
        '--fg': '#E9E7E0',
        '--fg-secondary': '#8F8D86',
        '--fg-muted': '#5C5A54',
        '--fg-faded': '#2A2A28',
        '--border': '#000000',
        '--border-strong': '#3A3A38',
        transition: 'background-color 950ms cubic-bezier(0.16, 1, 0.3, 1)',
      } as React.CSSProperties) : { transition: 'background-color 950ms cubic-bezier(0.16, 1, 0.3, 1)' }}
    >
      <header className="pt-3 pb-1 shrink-0 relative z-10 flex items-center justify-between gap-4" style={headerChromeStyle} aria-hidden={chromeHidden}>
        <motion.span
          layoutId="shared-task-label"
          transition={TRANSITION_MORPH}
          className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-secondary)] truncate max-w-[54%]"
        >
          {session.taskTitle}
        </motion.span>
        {session.silenceNotifications ? (
          <motion.div
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45, delay: 0.14, ease: EASE_OUT_EXPO }}
            className="px-2.5 py-1 border border-[var(--border-strong)] rounded-[2px] text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--fg)] whitespace-nowrap shrink-0 flex items-center gap-1.5"
            aria-label="Do Not Disturb is active, calls only"
          >
            <span className="w-1.5 h-1.5 bg-[var(--accent)] inline-block" aria-hidden="true" />
            <span>DND ON, calls only</span>
          </motion.div>
        ) : (
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] whitespace-nowrap">
            Calls allowed
          </span>
        )}
      </header>

      {landscape ? (
        <main className="flex-1 min-h-0 flex items-center justify-between gap-6 py-2">
          <div className="min-w-0 shrink">{audioBlock}</div>
          <motion.div
            ref={groupRef}
            animate={{ x: morph.x, y: morph.y, scale: morph.scale, opacity: aod ? 0.84 : 1 }}
            onUpdate={(latest) => {
              liveMorphRef.current = {
                x: typeof latest.x === 'number' ? latest.x : 0,
                y: typeof latest.y === 'number' ? latest.y : 0,
                scale: typeof latest.scale === 'number' ? latest.scale : 1,
              };
            }}
            transition={{ duration: 0.95, ease: EASE_OUT_EXPO }}
            className="flex items-center gap-7 shrink-0 will-change-transform"
          >
            <div className="px-1">{dotsBlock}</div>
            <div>{timerBlock}</div>
          </motion.div>
        </main>
      ) : (
        <>
          <main className="my-auto py-5 flex flex-col items-start">
            <motion.div
              ref={groupRef}
              animate={{ x: morph.x, y: morph.y, scale: morph.scale, opacity: aod ? 0.84 : 1 }}
              onUpdate={(latest) => {
                liveMorphRef.current = {
                  x: typeof latest.x === 'number' ? latest.x : 0,
                  y: typeof latest.y === 'number' ? latest.y : 0,
                  scale: typeof latest.scale === 'number' ? latest.scale : 1,
                };
              }}
              transition={{ duration: 0.95, ease: EASE_OUT_EXPO }}
              className="w-fit max-w-full will-change-transform"
            >
              {timerBlock}
              <div className="w-fit mt-8">{dotsBlock}</div>
            </motion.div>
          </main>
          {audioBlock}
        </>
      )}

      <footer
        className={`flex items-center justify-between gap-4 ${landscape ? 'pb-2 pt-1' : 'pb-6 pt-4 border-t border-[var(--border)]'}`}
        style={footerChromeStyle}
        aria-hidden={chromeHidden}
      >
        <motion.button
          layoutId="shared-primary-cta"
          type="button"
          whileTap={TAP_SCALE}
          transition={TRANSITION_MORPH}
          onClick={onTogglePause}
          disabled={completing}
          className={`${landscape ? 'min-w-[120px] min-h-[42px]' : 'min-w-[144px] min-h-[50px]'} px-6 rounded-[2px] border text-[12px] font-semibold uppercase tracking-[0.16em] overflow-hidden disabled:opacity-50`}
          style={{
            backgroundColor: session.paused ? 'var(--btn-bg)' : 'transparent',
            color: session.paused ? 'var(--btn-fg)' : 'var(--fg)',
            borderColor: session.paused ? 'var(--btn-bg)' : 'var(--border-strong)',
            transition:
              'background-color 360ms cubic-bezier(0.65, 0, 0.35, 1), color 360ms cubic-bezier(0.65, 0, 0.35, 1), border-color 360ms cubic-bezier(0.65, 0, 0.35, 1)',
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={session.paused ? 'resume' : 'pause'}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
              className="inline-block"
            >
              {session.paused ? 'Resume' : 'Pause'}
            </motion.span>
          </AnimatePresence>
        </motion.button>
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={onRequestEnd}
          disabled={completing}
          className={`${landscape ? 'min-h-[42px]' : 'min-h-[50px]'} px-3 text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-secondary)] hover:text-[var(--accent)] transition-colors duration-200 whitespace-nowrap disabled:opacity-50`}
        >
          End session
        </motion.button>
      </footer>

      {aod && (
        <button
          type="button"
          aria-label="Show session controls"
          onClick={() => { setAod(false); noteInteraction(); }}
          className="fixed inset-0 z-40 bg-transparent"
        />
      )}
    </motion.div>
  );
};
