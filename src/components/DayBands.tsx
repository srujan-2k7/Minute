import React from 'react';
import { motion } from 'framer-motion';
import type { FocusSession } from '../types';
import {
  formatClockTime,
  formatCompactMinutes,
  formatShortDate,
  getWeekdayName,
  toDateKey,
} from '../utils/time';
import { TrashIcon } from './Icons';
import { triggerHaptic } from '../native/androidBridge';
import { EASE_OUT_EXPO } from '../motion/tokens';

interface DayBandItem {
  date: Date;
  dateKey: string;
  sessions: FocusSession[];
  isToday?: boolean;
}

interface DayBandsProps {
  days: DayBandItem[];
  expandedDateKey: string | null;
  onToggleDate: (dateKey: string) => void;
  onDeleteSession?: (id: string) => void;
  highlightSessionId?: string | null;
  showDateSubtitle?: boolean;
  hapticsEnabled?: boolean;
}

const BAND_VARS = [
  'var(--band-1)',
  'var(--band-2)',
  'var(--band-3)',
  'var(--band-4)',
  'var(--band-5)',
];

/**
 * Stacked stepped grey weekday bands with smooth CSS grid-row accordion
 * expand/collapse, inner opacity/drift morph, and rotating chevron indicator.
 */
export const DayBands: React.FC<DayBandsProps> = ({
  days,
  expandedDateKey,
  onToggleDate,
  onDeleteSession,
  highlightSessionId,
  showDateSubtitle = true,
  hapticsEnabled = true,
}) => {
  const todayKey = toDateKey(new Date());

  return (
    <div className="w-full flex flex-col">
      {days.map((day, idx) => {
        const bgVar = BAND_VARS[Math.min(idx, BAND_VARS.length - 1)];
        const isExpanded = expandedDateKey === day.dateKey;
        const totalSeconds = day.sessions.reduce(
          (sum, s) => sum + s.elapsedSeconds,
          0
        );
        const totalMinutes = Math.floor(totalSeconds / 60);
        const hasQuit = day.sessions.some((s) => s.status === 'quit');
        const isToday = day.isToday || day.dateKey === todayKey;

        return (
          <section
            key={day.dateKey}
            style={{ backgroundColor: bgVar }}
            className="w-full border-t border-[var(--border)]/60"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.99 }}
              onClick={() => { if (hapticsEnabled) triggerHaptic(8); onToggleDate(day.dateKey); }}
              aria-expanded={isExpanded}
              className="w-full min-h-[74px] px-6 py-4 flex items-center justify-between gap-4 text-left"
            >
              <div className="min-w-0">
                <div className="flex items-baseline gap-2.5">
                  <span
                    className={`font-display-wide text-[28px] sm:text-[31px] leading-none uppercase ${
                      isToday || totalMinutes > 0
                        ? 'text-[var(--fg)]'
                        : 'text-[var(--fg-secondary)]'
                    }`}
                  >
                    {getWeekdayName(day.date)}
                    {isToday && (
                      <span
                        className="inline-block w-[0.18em] h-[0.18em] ml-[0.07em] bg-[var(--accent)] align-baseline"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  {hasQuit && (
                    <span
                      className="w-1.5 h-1.5 bg-[var(--accent)] inline-block mb-1.5 shrink-0"
                      title="Includes quit session"
                    />
                  )}
                </div>
                {showDateSubtitle && (
                  <div className="mt-1.5 text-[11px] uppercase tracking-[0.14em] text-[var(--fg-muted)]">
                    {isToday ? 'Today · ' : ''}
                    {formatShortDate(day.date)}
                    {day.sessions.length > 0
                      ? ` · ${day.sessions.length} ${day.sessions.length === 1 ? 'session' : 'sessions'}`
                      : ' · no sessions'}
                  </div>
                )}
              </div>

              <div className="text-right shrink-0 flex items-center gap-3">
                <div className="flex items-baseline gap-1">
                  <span
                    className={`font-display font-bold text-[28px] leading-none tracking-[-0.03em] tabular-nums ${
                      totalMinutes > 0 ? 'text-[var(--fg)]' : 'text-[var(--fg-muted)]'
                    }`}
                  >
                    {totalMinutes}
                  </span>
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--fg-muted)]">
                    m
                  </span>
                </div>

                {/* Minimal geometric chevron rotating smoothly */}
                <motion.svg
                  viewBox="0 0 12 12"
                  fill="none"
                  className="w-3 h-3 text-[var(--fg-muted)]"
                  animate={{ rotate: isExpanded ? 180 : 0 }}
                  transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
                  aria-hidden="true"
                >
                  <path
                    d="M2.5 4.2L6 7.8L9.5 4.2"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="square"
                  />
                </motion.svg>
              </div>
            </motion.button>

            {/* Smooth CSS grid-template-rows accordion */}
            <div className="accordion-panel" data-open={isExpanded}>
              <div className="accordion-inner">
                <div className="px-6 pb-5 pt-1">
                  {day.sessions.length === 0 ? (
                    <p className="text-[13px] text-[var(--fg-muted)] border-t border-[var(--border)]/80 pt-3">
                      No recorded focus sessions for this day.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[var(--border)]/80 border-t border-[var(--border)]/80">
                      {day.sessions.map((session) => {
                        const isQuit = session.status === 'quit';
                        const isHighlighted = session.id === highlightSessionId;
                        return (
                          <li
                            key={session.id}
                            className={`py-3 flex items-start justify-between gap-3 ${
                              isHighlighted ? 'bg-[var(--bg)]/50 -mx-2 px-2' : ''
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-1.5 h-1.5 shrink-0 inline-block"
                                  style={{
                                    backgroundColor: isQuit
                                      ? 'var(--accent)'
                                      : 'var(--fg)',
                                  }}
                                  aria-hidden="true"
                                />
                                <span className="text-[14px] font-medium text-[var(--fg)] truncate">
                                  {session.taskTitle}
                                </span>
                              </div>
                              <div className="mt-1 pl-3.5 text-[11px] text-[var(--fg-muted)] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span>
                                  {formatClockTime(session.startedAt)}–
                                  {formatClockTime(session.endedAt)}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {formatCompactMinutes(session.elapsedSeconds)} /{' '}
                                  {session.plannedMinutes}m
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-semibold uppercase tracking-[0.12em] ${
                                    isQuit
                                      ? 'text-[var(--accent)]'
                                      : 'text-[var(--fg-secondary)]'
                                  }`}
                                >
                                  {isQuit ? 'Quit' : 'Completed'}
                                </span>
                              </div>
                            </div>

                            {onDeleteSession && (
                              <motion.button
                                type="button"
                                whileTap={{ scale: 0.9 }}
                                onClick={() => onDeleteSession(session.id)}
                                aria-label={`Delete session "${session.taskTitle}"`}
                                className="min-w-[36px] min-h-[36px] -mr-2 flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors duration-200"
                              >
                                <TrashIcon className="w-3.5 h-3.5" />
                              </motion.button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
};
