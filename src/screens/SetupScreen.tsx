import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArcPicker } from '../components/ArcPicker';
import { BackArrowIcon } from '../components/Icons';
import { DndPermissionSheet } from '../components/DndPermissionSheet';
import { SwissToggleRow } from '../components/SettingsList';
import { formatClockTime } from '../utils/time';
import {
  SCREEN_VARIANTS,
  TAP_SCALE,
  TRANSITION_MORPH,
} from '../motion/tokens';

interface SetupScreenProps {
  initialTaskTitle: string;
  initialTaskId?: string | null;
  initialDurationMinutes: number;
  defaultSilenceNotifications: boolean;
  defaultRealityCheck: boolean;
  defaultKeepScreenAwake: boolean;
  hapticsEnabled: boolean;
  onBack: () => void;
  onConfirmStart: (config: {
    taskTitle: string;
    taskId?: string | null;
    durationMinutes: number;
    silenceNotifications: boolean;
    realityCheckEnabled: boolean;
    keepScreenAwake: boolean;
  }) => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialTaskTitle,
  initialTaskId,
  initialDurationMinutes,
  defaultSilenceNotifications,
  defaultRealityCheck,
  defaultKeepScreenAwake,
  hapticsEnabled,
  onBack,
  onConfirmStart,
}) => {
  const [taskTitle, setTaskTitle] = useState(
    initialTaskTitle.trim() || 'Deep work session'
  );
  const [durationMinutes, setDurationMinutes] = useState(initialDurationMinutes);
  const [silenceNotifications, setSilenceNotifications] = useState(
    defaultSilenceNotifications
  );
  const [realityCheckEnabled, setRealityCheckEnabled] = useState(
    defaultRealityCheck
  );
  const [keepScreenAwake, setKeepScreenAwake] = useState(defaultKeepScreenAwake);
  const [showDndSheet, setShowDndSheet] = useState(false);

  const projectedEnd = Date.now() + durationMinutes * 60 * 1000;

  return (
    <motion.div
      variants={SCREEN_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex-1 flex flex-col justify-between min-h-[100dvh]"
    >
      <div>
        {/* Minimal top bar */}
        <header className="px-6 pt-safe pb-3 flex items-center justify-between gap-4 border-b border-[var(--border)]">
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={onBack}
            aria-label="Back to Today"
            className="min-w-[44px] min-h-[44px] -ml-3 flex items-center justify-center text-[var(--fg)] hover:opacity-70 transition-opacity duration-200"
          >
            <BackArrowIcon className="w-5 h-5" />
          </motion.button>

          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--fg-muted)]">
            Session setup
          </span>

          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)] tabular-nums min-w-[44px] text-right">
            {formatClockTime(projectedEnd)}
          </span>
        </header>

        {/* Editable task micro-label (shared element morph from Home -> Setup -> Running) */}
        <div className="px-6 pt-5 pb-3">
          <motion.label
            layoutId="shared-task-label"
            transition={TRANSITION_MORPH}
            htmlFor="setup-task-input"
            className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-muted)]"
          >
            Focus task · editable
          </motion.label>
          <input
            id="setup-task-input"
            type="text"
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            maxLength={120}
            placeholder="Name your session..."
            className="mt-1.5 w-full min-h-[44px] bg-transparent border-b border-[var(--border)] focus:border-[var(--fg)] text-[17px] font-semibold text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:outline-none transition-colors duration-200"
          />
        </div>

        {/* Signature left-edge curved arc duration picker */}
        <section className="py-1" aria-label="Choose session duration">
          <ArcPicker
            valueMinutes={durationMinutes}
            onChange={setDurationMinutes}
            hapticsEnabled={hapticsEnabled}
          />
        </section>

        {/* Option toggle rows with smooth sliding switches */}
        <section
          className="px-6 pt-1 pb-6 divide-y divide-[var(--border)] border-t border-[var(--border)]"
          aria-label="Session options"
        >
          <SwissToggleRow
            label="Silence notifications"
            description="Silences notifications, calls come through"
            checked={silenceNotifications}
            onToggle={() => setSilenceNotifications((v) => !v)}
          />
          <SwissToggleRow
            label="Allow calls"
            description="Everything silenced except calls."
            checked={true}
            locked={true}
          />
          <SwissToggleRow
            label="Reality check on quit"
            description="Stops early exit with a deliberate hold"
            checked={realityCheckEnabled}
            onToggle={() => setRealityCheckEnabled((v) => !v)}
          />
          <SwissToggleRow
            label="Keep screen awake"
            description="Keeps the timer visible while running"
            checked={keepScreenAwake}
            onToggle={() => setKeepScreenAwake((v) => !v)}
          />
        </section>
      </div>

      {/* Full-width bottom Start button (shared CTA morph) */}
      <div className="px-6 py-4 pb-safe border-t border-[var(--border)] bg-[var(--bg)]">
        <motion.button
          layoutId="shared-primary-cta"
          type="button"
          whileTap={TAP_SCALE}
          transition={TRANSITION_MORPH}
          onClick={() => setShowDndSheet(true)}
          className="w-full min-h-[56px] px-6 bg-[var(--btn-bg)] text-[var(--btn-fg)] rounded-[2px] text-[13px] font-bold uppercase tracking-[0.2em] hover:opacity-90 transition-opacity duration-200 tabular-nums"
        >
          Start · {durationMinutes} min
        </motion.button>
      </div>

      <AnimatePresence>
        {showDndSheet && (
          <DndPermissionSheet
            key="dnd-sheet"
            taskTitle={taskTitle.trim() || 'Deep work session'}
            durationMinutes={durationMinutes}
            silenceNotifications={silenceNotifications}
            onCancel={() => setShowDndSheet(false)}
            onConfirm={() => {
              setShowDndSheet(false);
              onConfirmStart({
                taskTitle: taskTitle.trim() || 'Deep work session',
                taskId: taskTitle.trim() === initialTaskTitle.trim() ? initialTaskId ?? null : null,
                durationMinutes,
                silenceNotifications,
                realityCheckEnabled,
                keepScreenAwake,
              });
            }}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
