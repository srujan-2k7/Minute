import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Task } from '../types';
import { PlusIcon, TrashIcon } from './Icons';
import { EASE_OUT_EXPO, TAP_SCALE } from '../motion/tokens';
import { triggerHaptic } from '../native/androidBridge';

interface TaskListProps {
  tasks: Task[];
  selectedTaskId: string | null;
  onSelectTask: (id: string) => void;
  onToggleTask: (id: string) => void;
  onAddTask: (title: string) => void;
  onDeleteTask: (id: string) => void;
  onRenameTask?: (id: string, title: string) => void;
  hapticsEnabled?: boolean;
}

/**
 * Editorial task list with tactile SVG checkmark draw,
 * horizontal strikethrough draw across text, smooth text color fade,
 * and calm slide-in/out task additions.
 */
export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  selectedTaskId,
  onSelectTask,
  onToggleTask,
  onAddTask,
  onDeleteTask,
  hapticsEnabled = true,
}) => {
  const [draft, setDraft] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    onAddTask(trimmed);
    setDraft('');
  };

  return (
    <div className="w-full">
      <ul className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
        <AnimatePresence initial={false}>
          {tasks.length === 0 && (
            <motion.li
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
              className="py-5 text-[14px] text-[var(--fg-muted)]"
            >
              No tasks listed yet. Add one below to focus on.
            </motion.li>
          )}

          {tasks.map((task) => {
            const isSelected = task.id === selectedTaskId;
            return (
              <motion.li
                key={task.id}
                layout="position"
                initial={{ opacity: 0, y: -8, scale: 0.985 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
                className="group flex items-center gap-1 min-h-[52px]"
              >
                {/* Square checkbox with animated SVG pathLength draw */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => { if (hapticsEnabled) triggerHaptic(task.completed ? 10 : [14, 40, 14]); onToggleTask(task.id); }}
                  aria-label={
                    task.completed
                      ? `Mark "${task.title}" incomplete`
                      : `Mark "${task.title}" complete`
                  }
                  aria-pressed={task.completed}
                  className="min-w-[44px] min-h-[44px] -ml-2.5 flex items-center justify-center shrink-0"
                >
                  <span
                    className="w-[18px] h-[18px] rounded-[2px] flex items-center justify-center border"
                    style={{
                      backgroundColor: task.completed ? 'var(--accent)' : 'transparent',
                      borderColor: task.completed ? 'var(--accent)' : 'var(--fg-muted)',
                      color: '#FAF9F6',
                      transition:
                        'background-color 240ms cubic-bezier(0.16, 1, 0.3, 1), border-color 240ms cubic-bezier(0.16, 1, 0.3, 1)',
                    }}
                  >
                    <svg
                      viewBox="0 0 16 16"
                      fill="none"
                      className="w-3 h-3"
                      aria-hidden="true"
                    >
                      <motion.path
                        d="M3.2 8.4L6.4 11.6L12.8 4.8"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="square"
                        strokeLinejoin="miter"
                        initial={false}
                        animate={{
                          pathLength: task.completed ? 1 : 0,
                          opacity: task.completed ? 1 : 0,
                        }}
                        transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                      />
                    </svg>
                  </span>
                </motion.button>

                {/* Task text with drawn horizontal strikethrough & settle */}
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={() => onSelectTask(task.id)}
                  animate={{ opacity: task.completed ? 0.65 : 1 }}
                  transition={{ duration: 0.32, ease: EASE_OUT_EXPO }}
                  className="flex-1 min-h-[44px] py-2.5 pr-2 text-left flex items-center justify-between gap-2 min-w-0"
                >
                  <span className="relative inline-block max-w-full">
                    <span
                      className={`text-[15px] leading-snug break-words ${
                        isSelected && !task.completed ? 'font-semibold' : ''
                      }`}
                      style={{
                        color: task.completed
                          ? 'var(--fg-muted)'
                          : isSelected
                            ? 'var(--fg)'
                            : 'var(--fg-secondary)',
                        transition: 'color 320ms cubic-bezier(0.16, 1, 0.3, 1)',
                      }}
                    >
                      {task.title}
                    </span>

                    {/* Drawn strikethrough bar */}
                    <motion.span
                      aria-hidden="true"
                      initial={false}
                      animate={{
                        scaleX: task.completed ? 1 : 0,
                        opacity: task.completed ? 0.85 : 0,
                      }}
                      transition={{ duration: 0.34, ease: EASE_OUT_EXPO }}
                      className="absolute left-0 right-0 top-[52%] h-[1.2px] bg-[var(--fg-muted)] origin-left pointer-events-none"
                    />
                  </span>

                  <AnimatePresence initial={false}>
                    {isSelected && !task.completed && (
                      <motion.span
                        initial={{ opacity: 0, x: 4 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 4 }}
                        transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                        className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)] whitespace-nowrap"
                        aria-label="Selected for focus"
                      >
                        Active
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>

                {/* Delete button */}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.9 }}
                  onClick={() => onDeleteTask(task.id)}
                  aria-label={`Delete "${task.title}"`}
                  className="min-w-[40px] min-h-[44px] -mr-2 flex items-center justify-center text-[var(--fg-faded)] hover:text-[var(--fg)] focus-visible:text-[var(--fg)] transition-colors duration-200 shrink-0"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </motion.button>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {/* Inline add task input */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-b border-[var(--border)] min-h-[52px]"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a new task..."
          aria-label="Add a new task"
          maxLength={120}
          className="flex-1 min-h-[48px] bg-transparent text-[15px] text-[var(--fg)] placeholder:text-[var(--fg-muted)] focus:outline-none"
        />
        <AnimatePresence initial={false}>
          {draft.trim().length > 0 && (
            <motion.button
              key="save-task"
              type="submit"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              whileTap={{ scale: 0.9 }}
              transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
              aria-label="Save task"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--fg)] hover:text-[var(--accent)] transition-colors duration-200"
            >
              <PlusIcon className="w-4 h-4" />
            </motion.button>
          )}
        </AnimatePresence>
      </form>
    </div>
  );
};
