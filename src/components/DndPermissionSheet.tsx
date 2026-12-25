import React, { useEffect, useState } from 'react';
import { getDndPermissionState, requestDndPermission } from '../native/androidBridge';
import { motion } from 'framer-motion';
import { formatClockTime } from '../utils/time';
import { EASE_OUT_EXPO, TAP_SCALE } from '../motion/tokens';

interface DndPermissionSheetProps {
  taskTitle: string;
  durationMinutes: number;
  silenceNotifications: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const DndPermissionSheet: React.FC<DndPermissionSheetProps> = ({
  taskTitle,
  durationMinutes,
  silenceNotifications,
  onConfirm,
  onCancel,
}) => {
  const projectedEnd = Date.now() + durationMinutes * 60 * 1000;
  const [dndState, setDndState] = useState(getDndPermissionState());
  useEffect(() => {
    const refresh = () => setDndState(getDndPermissionState());
    const id = window.setInterval(refresh, 800);
    window.addEventListener('focus', refresh);
    return () => { window.clearInterval(id); window.removeEventListener('focus', refresh); };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dnd-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 28, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.985 }}
        transition={{ duration: 0.38, ease: EASE_OUT_EXPO }}
        className="w-full max-w-[430px] bg-[var(--bg)] border border-[var(--border-strong)] p-6 pb-safe"
      >
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            {silenceNotifications ? 'Do Not Disturb' : 'Session ready'}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] tabular-nums">
            {durationMinutes} min · ends {formatClockTime(projectedEnd)}
          </span>
        </div>

        <h2
          id="dnd-sheet-title"
          className="mt-4 font-display font-bold text-[28px] leading-[1.05] tracking-[-0.03em] text-[var(--fg)] [text-wrap:balance]"
        >
          {silenceNotifications
            ? 'Everything silenced except calls.'
            : 'Ready to begin focus.'}
        </h2>

        <p className="mt-3 text-[14px] leading-relaxed text-[var(--fg-secondary)]">
          {silenceNotifications
            ? dndState === 'granted' ? 'Minute will silence notifications for this session. Phone calls always come through.' : dndState === 'needed' ? 'Android needs Do Not Disturb access first. Grant it once, then come back and start. Calls always come through.' : 'In this browser preview Do Not Disturb is simulated. In the Android app it silences notifications, calls always come through.'
            : 'Notifications are left enabled for this block. Incoming calls always come through.'}
        </p>

        <div className="mt-5 py-3 border-t border-b border-[var(--border)] flex items-center justify-between gap-3">
          <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--fg-muted)] shrink-0">
            Task
          </span>
          <span className="text-[13px] font-medium text-[var(--fg)] truncate">
            {taskTitle}
          </span>
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={() => { if (silenceNotifications && dndState === 'needed') { requestDndPermission(); } else { onConfirm(); } }}
            className="w-full min-h-[54px] bg-[var(--btn-bg)] text-[var(--btn-fg)] rounded-[2px] text-[12px] font-bold uppercase tracking-[0.18em] hover:opacity-90 transition-opacity duration-200"
          >
            {silenceNotifications && dndState === 'needed' ? 'Grant DND access' : silenceNotifications ? 'Enable DND & start' : 'Start session'}
          </motion.button>
          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={onCancel}
            className="w-full min-h-[44px] text-[12px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-secondary)] hover:text-[var(--fg)] transition-colors duration-200"
          >
            Cancel
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
};
