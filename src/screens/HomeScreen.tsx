import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { FocusSession, Task } from '../types';
import {
  formatCompactMinutes,
  formatLongDate,
  getRecentPastDates,
  getWeekdayName,
  toDateKey,
} from '../utils/time';
import { MinuteLogoMark, MoonIcon, SunIcon } from '../components/Icons';
import { TaskList } from '../components/TaskList';
import { DayBands } from '../components/DayBands';
import {
  EASE_OUT_EXPO,
  SCREEN_VARIANTS,
  TAP_SCALE,
  TRANSITION_MORPH,
} from '../motion/tokens';

interface HomeScreenProps {
  tasks: Task[];
  sessions: FocusSession[];
  selectedTaskId: string | null;
  isDark: boolean;
  onToggleThemeQuick: () => void;
  onSelectTask: (id: string) => void;
  onToggleTask: (id: string) => void;
  onAddTask: (title: string) => void;
  onDeleteTask: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onStartFocus: () => void;
  hapticsEnabled?: boolean;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  tasks,
  sessions,
  selectedTaskId,
  isDark,
  onToggleThemeQuick,
  onSelectTask,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  onDeleteSession,
  onStartFocus,
  hapticsEnabled = true,
}) => {
  const [expandedDateKey, setExpandedDateKey] = useState<string | null>(null);
  const now = new Date();
  const todayKey = toDateKey(now);

  const todaySeconds = useMemo(
    () =>
      sessions
        .filter((s) => s.dateKey === todayKey)
        .reduce((sum, s) => sum + s.elapsedSeconds, 0),
    [sessions, todayKey]
  );

  const recentDays = useMemo(() => {
    const pastDates = getRecentPastDates(now, 4);
    return pastDates.map((date) => {
      const dateKey = toDateKey(date);
      return {
        date,
        dateKey,
        sessions: sessions
          .filter((s) => s.dateKey === dateKey)
          .sort((a, b) => b.startedAt - a.startedAt),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, todayKey]);

  const selectedTask = tasks.find((t) => t.id === selectedTaskId);

  return (
    <motion.div
      variants={SCREEN_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex-1 flex flex-col justify-between"
    >
      <div>
        {/* Top bar: geometric logo mark left, date + focused total + rotating Sun/Moon toggle */}
        <header className="px-6 pt-safe pb-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <MinuteLogoMark className="w-[22px] h-[22px] text-[var(--fg)]" />
            <span className="text-[12px] font-extrabold uppercase tracking-[0.26em] text-[var(--fg)] [font-stretch:112%]">
              Minute
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)] tabular-nums whitespace-nowrap">
              {formatCompactMinutes(todaySeconds)} today
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={onToggleThemeQuick}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center text-[var(--fg-secondary)] hover:text-[var(--fg)] transition-colors duration-200 overflow-hidden"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDark ? 'sun' : 'moon'}
                  initial={{ opacity: 0, rotate: -75, scale: 0.7 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 75, scale: 0.7 }}
                  transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                  className="inline-flex items-center justify-center"
                >
                  {isDark ? (
                    <SunIcon className="w-4 h-4" />
                  ) : (
                    <MoonIcon className="w-4 h-4" />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>
          </div>
        </header>

        {/* Giant weekday heading & date — normal word followed by small square orange period */}
        <section className="px-6 pt-4 pb-6">
          <h1 className="font-display-wide text-[46px] sm:text-[52px] leading-[0.92] uppercase text-[var(--fg)]">
            {getWeekdayName(now)}<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-2 text-[14px] text-[var(--fg-secondary)] tabular-nums">
            {formatLongDate(now)}
          </p>
        </section>

        {/* Task list */}
        <section className="px-6 pb-8" aria-label="Today's tasks">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-muted)]">
              Tasks · tap to focus
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)] tabular-nums">
              {tasks.filter((t) => t.completed).length}/{tasks.length}
            </span>
          </div>

          <TaskList
            tasks={tasks}
            selectedTaskId={selectedTaskId}
            onSelectTask={onSelectTask}
            onToggleTask={onToggleTask}
            onAddTask={onAddTask}
            onDeleteTask={onDeleteTask}
            hapticsEnabled={hapticsEnabled}
          />
        </section>

        {/* Stacked recent day bands */}
        <section aria-label="Recent days">
          <div className="px-6 pb-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-muted)]">
              Recent days
            </span>
          </div>
          <DayBands
            days={recentDays}
            expandedDateKey={expandedDateKey}
            onToggleDate={(key) =>
              setExpandedDateKey((prev) => (prev === key ? null : key))
            }
            onDeleteSession={onDeleteSession}
            hapticsEnabled={hapticsEnabled}
          />
        </section>
      </div>

      {/* Bottom primary action area with shared element task & CTA */}
      <div className="sticky bottom-0 z-20 px-6 pt-3 pb-3 bg-[var(--bg)] border-t border-[var(--border)]">
        <motion.button
          layoutId="shared-primary-cta"
          type="button"
          whileTap={TAP_SCALE}
          transition={TRANSITION_MORPH}
          onClick={onStartFocus}
          className="w-full min-h-[54px] px-6 bg-[var(--btn-bg)] text-[var(--btn-fg)] rounded-[2px] text-[13px] font-bold uppercase tracking-[0.2em] hover:opacity-90 transition-opacity duration-200"
        >
          Start focus
        </motion.button>
      </div>
    </motion.div>
  );
};
