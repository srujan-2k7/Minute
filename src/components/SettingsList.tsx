import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { PRESET_DURATIONS, type AppSettings, type ThemeMode } from '../types';
import { LockIcon } from './Icons';
import { EASE_OUT_EXPO, TAP_SCALE } from '../motion/tokens';

interface SettingsListProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
  onExportData: () => void;
  onImportData: (jsonText: string) => { ok: boolean; message: string };
  onClearAllData: () => void;
}

interface ToggleRowProps {
  label: string;
  description?: string;
  checked: boolean;
  locked?: boolean;
  onToggle?: () => void;
}

export const SwissToggleRow: React.FC<ToggleRowProps> = ({
  label,
  description,
  checked,
  locked = false,
  onToggle,
}) => (
  <div className="py-4 flex items-center justify-between gap-4 min-h-[60px]">
    <div className="min-w-0">
      <div className="flex items-center gap-2 text-[15px] font-medium text-[var(--fg)]">
        <span>{label}</span>
        {locked && <LockIcon className="w-3.5 h-3.5 text-[var(--fg-muted)]" />}
      </div>
      {description && (
        <p className="mt-0.5 text-[12px] text-[var(--fg-muted)] leading-snug">
          {description}
        </p>
      )}
    </div>

    <motion.button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={locked}
      whileTap={locked ? undefined : TAP_SCALE}
      onClick={locked ? undefined : onToggle}
      className={`relative w-[56px] h-[30px] p-[3px] border rounded-[2px] flex items-center shrink-0 ${
        locked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
      }`}
      style={{
        backgroundColor: locked
          ? 'transparent'
          : checked
            ? 'var(--btn-bg)'
            : 'transparent',
        borderColor: locked
          ? 'var(--border)'
          : checked
            ? 'var(--btn-bg)'
            : 'var(--border-strong)',
        transition:
          'background-color 280ms cubic-bezier(0.16, 1, 0.3, 1), border-color 280ms cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      <motion.span
        animate={{ x: checked ? 26 : 0 }}
        transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
        className="w-[22px] h-[22px] rounded-[1px] block"
        style={{
          backgroundColor: locked
            ? 'var(--fg-muted)'
            : checked
              ? 'var(--btn-fg)'
              : 'var(--fg)',
          transition: 'background-color 280ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      />
    </motion.button>
  </div>
);

export const SettingsList: React.FC<SettingsListProps> = ({
  settings,
  onUpdate,
  onExportData,
  onImportData,
  onClearAllData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);
  const [dataFeedback, setDataFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showFeedback = (kind: 'ok' | 'err', text: string) => {
    setDataFeedback({ kind, text });
    window.setTimeout(() => setDataFeedback(null), 2800);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportData(content);
      showFeedback(result.ok ? 'ok' : 'err', result.message);
    };
    reader.onerror = () => {
      showFeedback('err', 'Could not read file.');
    };
    reader.readAsText(file);
  };

  const themes: { value: ThemeMode; label: string }[] = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'System' },
  ];

  const holdOptions = [2, 3, 5];

  return (
    <div className="w-full divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
      {/* Hidden JSON backup picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        onChange={handleImportFile}
        className="hidden"
        aria-hidden="true"
      />

      {/* Theme selector */}
      <div className="py-5">
        <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] mb-3">
          Appearance
        </div>
        <div
          className="relative grid grid-cols-3 border border-[var(--border-strong)] rounded-[2px] overflow-hidden"
          role="radiogroup"
          aria-label="Theme"
        >
          {themes.map((t, i) => {
            const active = settings.theme === t.value;
            return (
              <motion.button
                key={t.value}
                type="button"
                role="radio"
                aria-checked={active}
                whileTap={TAP_SCALE}
                onClick={() => onUpdate({ theme: t.value })}
                className={`relative min-h-[44px] text-[12px] font-semibold uppercase tracking-[0.14em] transition-colors duration-200 ${
                  i > 0 ? 'border-l border-[var(--border-strong)]' : ''
                } ${active ? 'text-[var(--btn-fg)]' : 'text-[var(--fg-secondary)] hover:text-[var(--fg)]'}`}
              >
                {active && (
                  <motion.span
                    layoutId="settings-theme-indicator"
                    transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 bg-[var(--btn-bg)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{t.label}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Default duration */}
      <div className="py-5">
        <div className="flex items-baseline justify-between mb-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
            Default duration
          </span>
          <span className="font-display font-bold text-[18px] tabular-nums text-[var(--fg)]">
            {settings.defaultDurationMinutes} min
          </span>
        </div>
        <div className="grid grid-cols-7 gap-1">
          {PRESET_DURATIONS.map((mins) => {
            const active = settings.defaultDurationMinutes === mins;
            return (
              <motion.button
                key={mins}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onUpdate({ defaultDurationMinutes: mins })}
                className={`relative min-h-[42px] text-[12px] font-semibold tabular-nums rounded-[2px] border transition-colors duration-200 ${
                  active
                    ? 'text-[var(--btn-fg)] border-[var(--btn-bg)]'
                    : 'bg-transparent text-[var(--fg-secondary)] border-[var(--border)] hover:border-[var(--fg)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="settings-duration-indicator"
                    transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 bg-[var(--btn-bg)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{mins}</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Hide seconds toggle */}
      <SwissToggleRow
        label="Hide seconds"
        description="Show only minutes during focus for a calmer view."
        checked={settings.hideSeconds}
        onToggle={() => onUpdate({ hideSeconds: !settings.hideSeconds })}
      />

      {/* Reality check toggle */}
      <SwissToggleRow
        label="Reality check on quit"
        description="Require a deliberate pause before ending a session early."
        checked={settings.realityCheckEnabled}
        onToggle={() =>
          onUpdate({ realityCheckEnabled: !settings.realityCheckEnabled })
        }
      />

      {/* Hold-to-quit seconds */}
      <div className="py-4 flex items-center justify-between gap-4 min-h-[60px]">
        <div>
          <div className="text-[15px] font-medium text-[var(--fg)]">
            Hold to quit
          </div>
          <p className="mt-0.5 text-[12px] text-[var(--fg-muted)]">
            Seconds required to confirm quitting early.
          </p>
        </div>
        <div className="flex items-center border border-[var(--border)] rounded-[2px] overflow-hidden shrink-0">
          {holdOptions.map((sec, idx) => {
            const active = settings.holdToQuitSeconds === sec;
            return (
              <motion.button
                key={sec}
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => onUpdate({ holdToQuitSeconds: sec })}
                className={`relative min-w-[40px] min-h-[40px] text-[12px] font-semibold tabular-nums transition-colors duration-200 ${
                  idx > 0 ? 'border-l border-[var(--border)]' : ''
                } ${active ? 'text-[var(--btn-fg)]' : 'text-[var(--fg-secondary)] hover:text-[var(--fg)]'}`}
              >
                {active && (
                  <motion.span
                    layoutId="settings-hold-indicator"
                    transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                    className="absolute inset-0 bg-[var(--btn-bg)]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{sec}s</span>
              </motion.button>
            );
          })}
        </div>
      </div>

      <SwissToggleRow
        label="Sound on finish"
        description="Quiet two-note tone when the session ends."
        checked={settings.soundOnFinish}
        onToggle={() => onUpdate({ soundOnFinish: !settings.soundOnFinish })}
      />

      <SwissToggleRow
        label="Vibration on finish"
        description="Tactile pulse on supported mobile devices."
        checked={settings.vibrationOnFinish}
        onToggle={() =>
          onUpdate({ vibrationOnFinish: !settings.vibrationOnFinish })
        }
      />

      <SwissToggleRow
        label="Allow calls"
        description="Everything silenced except calls."
        checked={true}
        locked={true}
      />

      {/* Export / Import / Clear all data */}
      <div className="py-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
            Data
          </span>
          <AnimatePresence mode="wait" initial={false}>
            {dataFeedback && (
              <motion.span
                key={dataFeedback.text}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                className="text-[11px] font-medium"
                style={{
                  color:
                    dataFeedback.kind === 'err'
                      ? 'var(--accent)'
                      : 'var(--fg-secondary)',
                }}
              >
                {dataFeedback.text}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {!confirmClear ? (
            <motion.div
              key="data-buttons"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
              className="grid grid-cols-3 border border-[var(--border)] rounded-[2px] overflow-hidden"
            >
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => {
                  onExportData();
                  showFeedback('ok', 'Backup exported.');
                }}
                className="min-h-[44px] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg)] hover:bg-[var(--surface)] transition-colors duration-200"
              >
                Export
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] border-l border-[var(--border)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--fg)] hover:bg-[var(--surface)] transition-colors duration-200"
              >
                Import
              </motion.button>
              <motion.button
                type="button"
                whileTap={TAP_SCALE}
                onClick={() => setConfirmClear(true)}
                className="min-h-[44px] border-l border-[var(--border)] text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--accent)] hover:bg-[var(--surface)] transition-colors duration-200"
              >
                Clear
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="data-clear-confirm"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
              className="flex items-center justify-between gap-3 py-1"
            >
              <span className="text-[13px] text-[var(--fg)] leading-snug">
                Delete all tasks, history, and settings?
              </span>
              <div className="flex items-center gap-3 shrink-0">
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] px-2 text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-200"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => {
                    onClearAllData();
                    setConfirmClear(false);
                    showFeedback('ok', 'All data cleared.');
                  }}
                  className="min-h-[40px] px-3 border border-[var(--accent)] text-[var(--accent)] text-[11px] font-semibold uppercase tracking-[0.14em] rounded-[2px] hover:bg-[var(--accent)] hover:text-[#F4F1E8] transition-colors duration-200"
                >
                  Clear all
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
