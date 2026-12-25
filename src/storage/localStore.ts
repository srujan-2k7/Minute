import type { AppSettings, FocusSession, PersistedState, Task } from '../types';
import { addDays, toDateKey } from '../utils/time';

const STORAGE_KEY = 'focus_timer_state_v1';
const STATE_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  defaultDurationMinutes: 25,
  realityCheckEnabled: true,
  holdToQuitSeconds: 3,
  soundOnFinish: true,
  vibrationOnFinish: true,
  keepScreenAwakeDefault: true,
  silenceNotificationsDefault: true,
  hideSeconds: false,
};

/**
 * Totally blank slate used by "Clear data" in Settings — clears tasks,
 * sessions, active timers, and resets settings to defaults.
 */
export function createEmptyState(): PersistedState {
  return {
    version: STATE_VERSION,
    tasks: [],
    sessions: [],
    selectedTaskId: null,
    activeSession: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

/**
 * Creates clean, editable seed data (3 tasks + 2 past sessions) so the app
 * feels alive on first open without fake telemetry or inflated numbers.
 */
export function createSeedState(): PersistedState {
  const now = new Date();
  const yesterday = addDays(now, -1);
  const twoDaysAgo = addDays(now, -2);

  const yesterdayStart = new Date(yesterday);
  yesterdayStart.setHours(9, 15, 0, 0);
  const yesterdayEnd = new Date(yesterdayStart.getTime() + 45 * 60 * 1000);

  const twoDaysAgoStart = new Date(twoDaysAgo);
  twoDaysAgoStart.setHours(15, 40, 0, 0);
  const twoDaysAgoEnd = new Date(twoDaysAgoStart.getTime() + 14 * 60 * 1000);

  const tasks: Task[] = [
    {
      id: 'seed_task_1',
      title: 'Draft architecture notes for module two',
      completed: false,
      createdAt: now.getTime() - 3600 * 1000 * 3,
    },
    {
      id: 'seed_task_2',
      title: 'Read 20 pages of technical specification',
      completed: false,
      createdAt: now.getTime() - 3600 * 1000 * 2,
    },
    {
      id: 'seed_task_3',
      title: 'Review pull request comments',
      completed: true,
      createdAt: now.getTime() - 3600 * 1000 * 4,
      completedAt: now.getTime() - 3600 * 1000,
    },
  ];

  const sessions: FocusSession[] = [] as FocusSession[]; const _seedSessionsUnused: FocusSession[] = [
    {
      id: 'seed_session_1',
      taskId: null,
      taskTitle: 'Write API integration spec',
      plannedMinutes: 45,
      elapsedSeconds: 45 * 60,
      startedAt: yesterdayStart.getTime(),
      endedAt: yesterdayEnd.getTime(),
      dateKey: toDateKey(yesterday),
      status: 'completed',
      dndEnabled: true,
    },
    {
      id: 'seed_session_2',
      taskId: null,
      taskTitle: 'Outline quarterly priorities',
      plannedMinutes: 30,
      elapsedSeconds: 14 * 60,
      startedAt: twoDaysAgoStart.getTime(),
      endedAt: twoDaysAgoEnd.getTime(),
      dateKey: toDateKey(twoDaysAgo),
      status: 'quit',
      dndEnabled: true,
    },
  ];

  return {
    version: STATE_VERSION,
    tasks,
    sessions,
    selectedTaskId: tasks[0].id,
    activeSession: null,
    settings: { ...DEFAULT_SETTINGS },
  };
}

function isNum(v: unknown): v is number { return typeof v === 'number' && Number.isFinite(v); }
export function sanitizeState(parsed: Partial<PersistedState>): PersistedState {
  const tasks = (Array.isArray(parsed.tasks) ? parsed.tasks : []).filter((t): t is Task => Boolean(t && typeof t === 'object' && typeof t.id === 'string' && typeof t.title === 'string')).map((t) => ({ id: t.id, title: t.title.slice(0, 200), completed: Boolean(t.completed), createdAt: isNum(t.createdAt) ? t.createdAt : Date.now(), completedAt: isNum(t.completedAt) ? t.completedAt : undefined }));
  const sessions = (Array.isArray(parsed.sessions) ? parsed.sessions : []).filter((x): x is FocusSession => Boolean(x && typeof x === 'object' && typeof x.id === 'string' && typeof x.taskTitle === 'string' && isNum(x.plannedMinutes) && isNum(x.elapsedSeconds) && isNum(x.startedAt) && isNum(x.endedAt))).map((x) => ({ ...x, plannedMinutes: Math.min(240, Math.max(1, Math.round(x.plannedMinutes))), elapsedSeconds: Math.max(0, Math.round(x.elapsedSeconds)), status: x.status === 'quit' ? 'quit' as const : 'completed' as const, dateKey: typeof x.dateKey === 'string' ? x.dateKey : toDateKey(new Date(x.startedAt)), taskId: typeof x.taskId === 'string' ? x.taskId : null, dndEnabled: Boolean(x.dndEnabled) }));
  const rawSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {} as Partial<AppSettings>;
  const bool = (v: unknown, dflt: boolean) => (typeof v === 'boolean' ? v : dflt);
  const settings: AppSettings = { ...DEFAULT_SETTINGS,
    realityCheckEnabled: bool(rawSettings.realityCheckEnabled, DEFAULT_SETTINGS.realityCheckEnabled),
    soundOnFinish: bool(rawSettings.soundOnFinish, DEFAULT_SETTINGS.soundOnFinish),
    vibrationOnFinish: bool(rawSettings.vibrationOnFinish, DEFAULT_SETTINGS.vibrationOnFinish),
    keepScreenAwakeDefault: bool(rawSettings.keepScreenAwakeDefault, DEFAULT_SETTINGS.keepScreenAwakeDefault),
    silenceNotificationsDefault: bool(rawSettings.silenceNotificationsDefault, DEFAULT_SETTINGS.silenceNotificationsDefault),
    hideSeconds: bool(rawSettings.hideSeconds, DEFAULT_SETTINGS.hideSeconds),
    theme: rawSettings.theme === 'dark' || rawSettings.theme === 'system' ? rawSettings.theme : 'light',
    defaultDurationMinutes: isNum(rawSettings.defaultDurationMinutes) ? Math.min(240, Math.max(1, Math.round(rawSettings.defaultDurationMinutes))) : DEFAULT_SETTINGS.defaultDurationMinutes,
    holdToQuitSeconds: isNum(rawSettings.holdToQuitSeconds) ? Math.min(10, Math.max(1, Math.round(rawSettings.holdToQuitSeconds))) : DEFAULT_SETTINGS.holdToQuitSeconds };
  const a = parsed.activeSession;
  const activeSession = a && typeof a === 'object' && typeof a.id === 'string' && typeof a.taskTitle === 'string' && isNum(a.endTime) && isNum(a.durationMs) && a.durationMs > 0 ? { ...a, plannedMinutes: Math.min(240, Math.max(1, Math.round(a.plannedMinutes || a.durationMs / 60000))), paused: Boolean(a.paused), pausedAt: isNum(a.pausedAt) ? a.pausedAt : null, pausedRemainingMs: isNum(a.pausedRemainingMs) ? Math.max(0, a.pausedRemainingMs) : null, totalPausedMs: isNum(a.totalPausedMs) ? Math.max(0, a.totalPausedMs) : 0, silenceNotifications: Boolean(a.silenceNotifications), realityCheckEnabled: a.realityCheckEnabled !== false, keepScreenAwake: Boolean(a.keepScreenAwake), taskId: typeof a.taskId === 'string' ? a.taskId : null, startedAt: isNum(a.startedAt) ? a.startedAt : Date.now() } : null;
  const selectedTaskId = typeof parsed.selectedTaskId === 'string' && tasks.some((t) => t.id === parsed.selectedTaskId) ? parsed.selectedTaskId : tasks.find((t) => !t.completed)?.id ?? tasks[0]?.id ?? null;
  return { version: STATE_VERSION, tasks, sessions, selectedTaskId, activeSession, settings };
}
export function loadPersistedState(): PersistedState {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSeedState();
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Persisted state is not an object');
    }
    return sanitizeState(parsed);
  } catch {
    // v1.0.5 startup recovery: corrupted state must never crash or blank
    // the app, and must not be silently replaced with seed data. Back the
    // raw value up for possible manual recovery, then start from a clean
    // empty state. Imported music (IndexedDB) is untouched.
    try {
      if (raw) window.localStorage.setItem(STORAGE_KEY + '_corrupt_backup', raw.slice(0, 200000));
      window.localStorage.removeItem(STORAGE_KEY);
    } catch { /* storage unavailable: still open with empty state */ }
    return createEmptyState();
  }
}

export function savePersistedState(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}
