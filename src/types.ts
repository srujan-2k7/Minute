/**
 * Core data models for Minute.
 * Note: 'alarm' is reserved in NavTab for the future Android Alarm tab
 * so navigation and storage can extend cleanly without refactoring.
 */

export type ThemeMode = 'light' | 'dark' | 'system';

export type ScreenId =
  | 'home'
  | 'setup'
  | 'running'
  | 'reality'
  | 'completed'
  | 'history'
  | 'settings';

export type NavTab = 'home' | 'history' | 'settings' /* | 'alarm' */;

export type SessionStatus = 'completed' | 'quit';

export const PRESET_DURATIONS = [10, 15, 25, 30, 45, 60, 90] as const;

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  createdAt: number;
  completedAt?: number;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  taskTitle: string;
  plannedMinutes: number;
  elapsedSeconds: number;
  startedAt: number;
  endedAt: number;
  dateKey: string; // YYYY-MM-DD in local time
  status: SessionStatus;
  dndEnabled: boolean;
}

export interface ActiveSession {
  id: string;
  taskId: string | null;
  taskTitle: string;
  plannedMinutes: number;
  durationMs: number;
  startedAt: number; // Original session start timestamp (ms)
  endTime: number; // Authoritative end timestamp when unpaused (ms)
  paused: boolean;
  pausedAt: number | null;
  pausedRemainingMs: number | null;
  totalPausedMs: number;
  silenceNotifications: boolean;
  realityCheckEnabled: boolean;
  keepScreenAwake: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  defaultDurationMinutes: number;
  realityCheckEnabled: boolean;
  holdToQuitSeconds: number;
  soundOnFinish: boolean;
  vibrationOnFinish: boolean;
  keepScreenAwakeDefault: boolean;
  silenceNotificationsDefault: boolean;
  hideSeconds: boolean;
}

export interface CompletionSummary {
  session: FocusSession;
  linkedTaskId: string | null;
  linkedTaskCompleted: boolean;
}

export interface PersistedState {
  version: number;
  tasks: Task[];
  sessions: FocusSession[];
  selectedTaskId: string | null;
  activeSession: ActiveSession | null;
  settings: AppSettings;
}

export type SynthPreset = 'rain' | 'drone' | 'brown';

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  source: 'synth' | 'local';
  preset?: SynthPreset;
  durationSeconds: number;
  liked?: boolean;
  addedAt: number;
}

