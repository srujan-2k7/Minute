import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { FocusSession } from '../types';
import { getCurrentWeekDates, toDateKey } from '../utils/time';
import { DayBands } from '../components/DayBands';
import { CountUpNumber } from '../components/CountUpNumber';
import { EASE_OUT_EXPO, SCREEN_VARIANTS } from '../motion/tokens';

interface HistoryScreenProps {
  sessions: FocusSession[];
  initialExpandedDateKey?: string | null;
  highlightSessionId?: string | null;
  onDeleteSession: (id: string) => void;
  hapticsEnabled?: boolean;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  sessions,
  initialExpandedDateKey,
  highlightSessionId,
  onDeleteSession,
  hapticsEnabled = true,
}) => {
  const now = new Date();
  const todayKey = toDateKey(now);
  const weekDates = useMemo(() => getCurrentWeekDates(now), [todayKey]);
  const weekKeys = useMemo(() => new Set(weekDates.map(toDateKey)), [weekDates]);

  const [expandedDateKey, setExpandedDateKey] = useState<string | null>(
    initialExpandedDateKey ?? todayKey
  );

  const stats = useMemo(() => {
    const todaySeconds = sessions
      .filter((s) => s.dateKey === todayKey)
      .reduce((sum, s) => sum + s.elapsedSeconds, 0);

    const weekSessions = sessions.filter((s) => weekKeys.has(s.dateKey));
    const weekSeconds = weekSessions.reduce((sum, s) => sum + s.elapsedSeconds, 0);

    const completedCount = sessions.filter((s) => s.status === 'completed').length;
    const quitCount = sessions.filter((s) => s.status === 'quit').length;
    const totalCount = completedCount + quitCount;
    const completionRate =
      totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

    return {
      todayMinutes: Math.floor(todaySeconds / 60),
      weekMinutes: Math.floor(weekSeconds / 60),
      completedCount,
      quitCount,
      totalCount,
      completionRate,
    };
  }, [sessions, todayKey, weekKeys]);

  const weekBands = useMemo(
    () =>
      weekDates.map((date) => {
        const dateKey = toDateKey(date);
        return {
          date,
          dateKey,
          isToday: dateKey === todayKey,
          sessions: sessions
            .filter((s) => s.dateKey === dateKey)
            .sort((a, b) => b.startedAt - a.startedAt),
        };
      }),
    [weekDates, sessions, todayKey]
  );

  const maxDayMinutes = useMemo(() => {
    const vals = weekBands.map((d) =>
      Math.floor(d.sessions.reduce((s, x) => s + x.elapsedSeconds, 0) / 60)
    );
    return Math.max(30, ...vals);
  }, [weekBands]);

  const shortLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  return (
    <motion.div
      variants={SCREEN_VARIANTS}
      initial="initial"
      animate="animate"
      exit="exit"
      className="flex-1 flex flex-col pb-6"
    >
      <header className="px-6 pt-safe pb-4">
        <div className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[var(--fg-muted)] [font-stretch:112%]">
          Record
        </div>
        <h1 className="mt-1 font-display-wide text-[44px] leading-[0.92] uppercase text-[var(--fg)]">
          History
        </h1>
      </header>

      <section className="px-6 py-4 border-t border-[var(--border)] grid grid-cols-2 gap-6">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
            Today
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-display font-bold text-[58px] leading-[0.9] tracking-[-0.045em] text-[var(--fg)] tabular-nums">
              <CountUpNumber target={stats.todayMinutes} durationMs={560} />
            </span>
            <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
              min
            </span>
          </div>
        </div>

        <div className="border-l border-[var(--border)] pl-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--fg-muted)]">
            This week
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-display font-bold text-[58px] leading-[0.9] tracking-[-0.045em] text-[var(--fg)] tabular-nums">
              <CountUpNumber target={stats.weekMinutes} durationMs={640} delayMs={60} />
            </span>
            <span className="text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
              min
            </span>
          </div>
        </div>
      </section>

      <section className="px-6 py-4 border-t border-[var(--border)] grid grid-cols-3 gap-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)]">
            Completed
          </div>
          <div className="mt-1 font-display font-bold text-[30px] leading-none text-[var(--fg)] tabular-nums">
            {stats.completedCount}
          </div>
        </div>
        <div className="border-l border-[var(--border)] pl-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)] flex items-center gap-1.5">
            {stats.quitCount > 0 && (
              <span className="w-1.5 h-1.5 bg-[var(--accent)] inline-block" aria-hidden="true" />
            )}
            <span>Quit</span>
          </div>
          <div className="mt-1 font-display font-bold text-[30px] leading-none tabular-nums text-[var(--fg)]">
            {stats.quitCount}
          </div>
        </div>
        <div className="border-l border-[var(--border)] pl-4">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)]">
            Rate
          </div>
          <div className="mt-1 font-display font-bold text-[30px] leading-none text-[var(--fg)] tabular-nums">
            {stats.completionRate}%
          </div>
        </div>
      </section>

      {/* Hairline week distribution bars using scaleY transform (60fps, no height animation) */}
      <section className="px-6 py-5 border-t border-[var(--border)]">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-muted)]">
            Week distribution
          </span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--fg-muted)] tabular-nums">
            max {maxDayMinutes}m
          </span>
        </div>

        <div className="grid grid-cols-7 gap-3 items-end h-[88px]">
          {weekBands.map((band, i) => {
            const mins = Math.floor(
              band.sessions.reduce((sum, s) => sum + s.elapsedSeconds, 0) / 60
            );
            const hasQuit = band.sessions.some((s) => s.status === 'quit');
            const scaleYVal = mins > 0 ? Math.max(0.08, mins / maxDayMinutes) : 0.025;
            const isSelected = expandedDateKey === band.dateKey;

            return (
              <motion.button
                key={band.dateKey}
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() =>
                  setExpandedDateKey((prev) =>
                    prev === band.dateKey ? null : band.dateKey
                  )
                }
                aria-label={`${band.dateKey}: ${mins} minutes focused`}
                className="flex flex-col items-center h-full justify-end gap-2 group"
              >
                <div className="w-full flex-1 flex items-end justify-center relative">
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: scaleYVal }}
                    transition={{
                      duration: 0.54,
                      delay: 0.08 + i * 0.04,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="w-[3px] h-full origin-bottom"
                    style={{
                      backgroundColor:
                        mins === 0
                          ? 'var(--border)'
                          : band.isToday || isSelected
                            ? 'var(--fg)'
                            : 'var(--fg-secondary)',
                      transition: 'background-color 240ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  />
                  {hasQuit && (
                    <span
                      className="w-1.5 h-1.5 bg-[var(--accent)] absolute -top-1.5"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors duration-200 ${
                    band.isToday
                      ? 'text-[var(--accent)]'
                      : isSelected
                        ? 'text-[var(--fg)]'
                        : 'text-[var(--fg-muted)]'
                  }`}
                >
                  {shortLabels[i]}
                </span>
              </motion.button>
            );
          })}
        </div>
      </section>

      <section aria-label="Sessions by day">
        <div className="px-6 pb-2 pt-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--fg-muted)]">
            This week · tap day to inspect
          </span>
        </div>
        <DayBands
          days={weekBands}
          expandedDateKey={expandedDateKey}
          onToggleDate={(key) =>
            setExpandedDateKey((prev) => (prev === key ? null : key))
          }
          onDeleteSession={onDeleteSession}
          hapticsEnabled={hapticsEnabled}
          highlightSessionId={highlightSessionId}
        />
      </section>
    </motion.div>
  );
};
