import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from 'framer-motion';
import type {
  ActiveSession,
  AppSettings,
  CompletionSummary,
  FocusSession,
  NavTab,
  PersistedState,
  ScreenId,
} from './types';
import {
  DEFAULT_SETTINGS,
  createEmptyState,
  loadPersistedState,
  sanitizeState,
  savePersistedState,
} from './storage/localStore';
import {
  cancelSessionEndAlarm,
  playFinishTone,
  releaseWakeLock,
  requestWakeLock,
  scheduleSessionEndAlarm,
  requestNotificationPermission,
  setDoNotDisturb,
  setNativeDarkMode,
  syncForegroundTimerNotification,
  triggerHaptic,
} from './native/androidBridge';
import { makeId, splitMinutesSeconds, toDateKey } from './utils/time';
import { HomeScreen } from './screens/HomeScreen';
import { SetupScreen } from './screens/SetupScreen';
import { RunningScreen } from './screens/RunningScreen';
import { CompletionScreen } from './screens/CompletionScreen';
import { HistoryScreen } from './screens/HistoryScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { RealityCheck } from './components/RealityCheck';
import { BottomNav } from './components/BottomNav';
import { MinuteLogoMark } from './components/Icons';
import { EASE_OUT_EXPO } from './motion/tokens';

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export default function App() {
  const initialState = useMemo<PersistedState>(() => loadPersistedState(), []);

  const [tasks, setTasks] = useState(initialState.tasks);
  const [sessions, setSessions] = useState(initialState.sessions);
  const [selectedTaskId, setSelectedTaskId] = useState(initialState.selectedTaskId);
  const [settings, setSettings] = useState<AppSettings>(initialState.settings);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(
    initialState.activeSession
  );

  const [screen, setScreen] = useState<ScreenId>(() =>
    initialState.activeSession ? 'running' : 'home'
  );
  const [showRealityCheck, setShowRealityCheck] = useState(false);
  const [completionSummary, setCompletionSummary] =
    useState<CompletionSummary | null>(null);
  const [lastQuitSessionInfo, setLastQuitSessionInfo] = useState<{
    dateKey: string;
    sessionId: string;
  } | null>(null);

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [systemDark, setSystemDark] = useState(getSystemPrefersDark);
  const [announcement, setAnnouncement] = useState('');
  const [showSplash, setShowSplash] = useState(true);

  const completedSessionIdRef = useRef<string | null>(null);
  const completionHandoffRef = useRef<number | null>(null);
  const [completingSession, setCompletingSession] = useState(false);
  const [completingSnapshot, setCompletingSnapshot] = useState<ActiveSession | null>(null);
  const [nextSetupDuration, setNextSetupDuration] = useState<number | null>(null);
  const guardPushedRef = useRef(false);
  const prevDarkRef = useRef<boolean | null>(null);
  const themeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const t = window.setTimeout(
      () => setShowSplash(false),
      initialState.activeSession ? 650 : 1150
    );
    if (initialState.activeSession && !initialState.activeSession.paused) {
      // DND safeguard: never enable DND on load/reload. It is enabled only by
      // the explicit Start tap (handleStartSession). If a persisted session
      // already expired while the app was gone, make sure DND is restored.
      if (initialState.activeSession.endTime <= Date.now()) setDoNotDisturb(false);
      scheduleSessionEndAlarm(initialState.activeSession.endTime, initialState.activeSession.taskTitle);
      syncForegroundTimerNotification({ active: true, taskTitle: initialState.activeSession.taskTitle, endTimeMs: initialState.activeSession.endTime, paused: false });
    } else if (initialState.activeSession?.paused) {
      syncForegroundTimerNotification({ active: true, taskTitle: initialState.activeSession.taskTitle, paused: true });
    }
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' && systemDark);

  // Smooth 500ms theme color morph strictly when toggling light <-> dark
  useEffect(() => {
    const root = document.documentElement;
    if (prevDarkRef.current !== null && prevDarkRef.current !== isDark) {
      root.classList.add('theme-morphing');
      if (themeTimerRef.current !== null) {
        window.clearTimeout(themeTimerRef.current);
      }
      themeTimerRef.current = window.setTimeout(() => {
        root.classList.remove('theme-morphing');
        themeTimerRef.current = null;
      }, 540);
    }
    prevDarkRef.current = isDark;
    root.classList.toggle('dark', isDark);
    setNativeDarkMode(isDark);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#0B0B0A' : '#F4F1E8');
    }
  }, [isDark]);

  useEffect(() => {
    return () => {
      if (themeTimerRef.current !== null) {
        window.clearTimeout(themeTimerRef.current);
      }
      if (completionHandoffRef.current !== null) {
        window.clearTimeout(completionHandoffRef.current);
      }
    };
  }, []);

  useEffect(() => {
    savePersistedState({
      version: 1,
      tasks,
      sessions,
      selectedTaskId,
      activeSession,
      settings,
    });
  }, [tasks, sessions, selectedTaskId, activeSession, settings]);

  // Authoritative timestamp remaining / elapsed (unchanged by motion layer)
  const { remainingMs, elapsedMs } = useMemo(() => {
    if (!activeSession) return { remainingMs: 0, elapsedMs: 0 };
    if (activeSession.paused) {
      const rem = Math.max(
        0,
        activeSession.pausedRemainingMs ?? activeSession.durationMs
      );
      return {
        remainingMs: rem,
        elapsedMs: Math.max(0, activeSession.durationMs - rem),
      };
    }
    const rem = Math.max(0, activeSession.endTime - nowMs);
    return {
      remainingMs: rem,
      elapsedMs: Math.max(0, activeSession.durationMs - rem),
    };
  }, [activeSession, nowMs]);

  const finishActiveSession = useCallback(
    (
      sessionToFinish: ActiveSession,
      status: 'completed' | 'quit',
      endTimestamp: number
    ) => {
      if (completedSessionIdRef.current === sessionToFinish.id) return;
      completedSessionIdRef.current = sessionToFinish.id;

      setDoNotDisturb(false);
      cancelSessionEndAlarm();
      syncForegroundTimerNotification({
        active: false,
        taskTitle: sessionToFinish.taskTitle,
      });
      releaseWakeLock();

      const actualElapsedMs =
        status === 'completed'
          ? sessionToFinish.durationMs
          : sessionToFinish.paused
            ? Math.max(
                0,
                sessionToFinish.durationMs -
                  (sessionToFinish.pausedRemainingMs ?? sessionToFinish.durationMs)
              )
            : Math.max(
                0,
                Math.min(
                  sessionToFinish.durationMs,
                  sessionToFinish.durationMs -
                    Math.max(0, sessionToFinish.endTime - endTimestamp)
                )
              );

      const elapsedSeconds = Math.max(0, Math.round(actualElapsedMs / 1000));
      const newSession: FocusSession = {
        id: `session_${sessionToFinish.id}`,
        taskId: sessionToFinish.taskId,
        taskTitle: sessionToFinish.taskTitle,
        plannedMinutes: sessionToFinish.plannedMinutes,
        elapsedSeconds,
        startedAt: sessionToFinish.startedAt,
        endedAt: endTimestamp,
        dateKey: toDateKey(new Date(sessionToFinish.startedAt)),
        status,
        dndEnabled: sessionToFinish.silenceNotifications,
      };

      setSessions((prev) => prev.some((x) => x.id === newSession.id) ? prev : [newSession, ...prev]);
      if (status === 'completed') setCompletingSnapshot(sessionToFinish);
      setActiveSession(null);
      setShowRealityCheck(false);
      document.title = 'Minute';

      if (status === 'completed') {
        if (settings.soundOnFinish) playFinishTone();
        if (settings.vibrationOnFinish) triggerHaptic([28, 60, 28, 60, 45]);

        const linkedTask = sessionToFinish.taskId
          ? tasks.find((t) => t.id === sessionToFinish.taskId)
          : undefined;

        setCompletionSummary({
          session: newSession,
          linkedTaskId: linkedTask?.id ?? null,
          linkedTaskCompleted: Boolean(linkedTask?.completed),
        });
        setNextSetupDuration(sessionToFinish.plannedMinutes);
        setAnnouncement(
          `Focus session complete. ${sessionToFinish.plannedMinutes} minutes recorded. Notifications back on.`
        );

        // Let all minute dots fill solid & gently fade before morphing to DONE
        setCompletingSession(true);
        completionHandoffRef.current = window.setTimeout(() => {
          setCompletingSession(false);
          setCompletingSnapshot(null);
          setScreen('completed');
        }, 560);
      } else {
        setCompletingSession(false);
        setCompletingSnapshot(null);
        setLastQuitSessionInfo({
          dateKey: newSession.dateKey,
          sessionId: newSession.id,
        });
        setScreen('history');
        setAnnouncement('Session ended early and saved as quit.');
      }
    },
    [settings.soundOnFinish, settings.vibrationOnFinish, tasks]
  );

  // Authoritative timestamp tick loop (NO interval decrementing, NO auto-pause when hidden)
  useEffect(() => {
    if (!activeSession || activeSession.paused) {
      if (activeSession?.paused) {
        const { minutes, seconds } = splitMinutesSeconds(
          activeSession.pausedRemainingMs ?? activeSession.durationMs
        );
        document.title = `PAUSED ${minutes}:${seconds} · Minute`;
      }
      return;
    }

    // DND safeguard: this tick effect must never enable DND. Enabling happens
    // only in handleStartSession from the user's explicit Start tap.
    if (activeSession.keepScreenAwake) {
      requestWakeLock();
    }

    const syncClock = () => {
      const current = Date.now();
      setNowMs(current);
      const rem = activeSession.endTime - current;
      if (rem <= 0) {
        finishActiveSession(activeSession, 'completed', activeSession.endTime);
      } else {
        const { minutes, seconds } = splitMinutesSeconds(rem);
        document.title = `${minutes}:${seconds} · Minute`;
      }
    };

    // v1.0.6 perf: tick on the remaining-time second boundary (1 render/sec,
    // not 4) so digits roll cleanly and the rest of the tree stays still.
    let timeoutId = 0;
    const scheduleTick = () => {
      const rem = activeSession.endTime - Date.now();
      const delay = rem <= 0 ? 0 : Math.min(1000, Math.max(30, rem % 1000 || 1000));
      timeoutId = window.setTimeout(() => { syncClock(); scheduleTick(); }, delay);
    };
    syncClock();
    scheduleTick();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncClock();
        if (activeSession.keepScreenAwake) {
          requestWakeLock();
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [activeSession, finishActiveSession]);

  // Simulate Reality Check on browser back during active session
  useEffect(() => {
    if (screen !== 'running' || !activeSession) {
      guardPushedRef.current = false;
      return;
    }

    if (!guardPushedRef.current) {
      window.history.pushState({ focusGuard: true }, '');
      guardPushedRef.current = true;
    }

    const onPopState = () => {
      window.history.pushState({ focusGuard: true }, '');
      if (activeSession.realityCheckEnabled) {
        setShowRealityCheck(true);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [screen, activeSession]);

  const handleTogglePause = useCallback(() => {
    if (!activeSession) return;
    const now = Date.now();

    if (activeSession.paused) {
      const rem = Math.max(0, activeSession.pausedRemainingMs ?? activeSession.durationMs);
      if (rem <= 0) { finishActiveSession(activeSession, 'completed', Date.now()); return; }
      const nextEndTime = now + rem;
      const resumed: ActiveSession = {
        ...activeSession,
        paused: false,
        endTime: nextEndTime,
        totalPausedMs:
          activeSession.totalPausedMs +
          (activeSession.pausedAt ? now - activeSession.pausedAt : 0),
        pausedAt: null,
        pausedRemainingMs: null,
      };
      setActiveSession(resumed);
      setNowMs(now);
      scheduleSessionEndAlarm(nextEndTime, resumed.taskTitle);
      syncForegroundTimerNotification({
        active: true,
        taskTitle: resumed.taskTitle,
        endTimeMs: nextEndTime,
        paused: false,
      });
      if (resumed.keepScreenAwake) requestWakeLock();
      if (settings.vibrationOnFinish) triggerHaptic(12);
      setAnnouncement('Session resumed.');
    } else {
      const rem = Math.max(0, activeSession.endTime - now);
      const pausedState: ActiveSession = {
        ...activeSession,
        paused: true,
        pausedAt: now,
        pausedRemainingMs: rem,
      };
      setActiveSession(pausedState);
      cancelSessionEndAlarm();
      syncForegroundTimerNotification({
        active: true,
        taskTitle: pausedState.taskTitle,
        paused: true,
      });
      releaseWakeLock();
      if (settings.vibrationOnFinish) triggerHaptic(12);
      setAnnouncement('Session paused.');
    }
  }, [activeSession, settings.vibrationOnFinish]);

  const handleRequestEnd = useCallback(() => {
    if (!activeSession) return;
    if (activeSession.realityCheckEnabled) {
      setShowRealityCheck(true);
    } else {
      finishActiveSession(activeSession, 'quit', Date.now());
    }
  }, [activeSession, finishActiveSession]);

  useEffect(() => {
    if (screen !== 'running' || !activeSession) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (completingSession) return;
      const el = e.target as HTMLElement;
      const tag = el?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON' || el?.getAttribute?.('role') === 'slider') return;

      if (e.code === 'Space' && !showRealityCheck) {
        e.preventDefault();
        handleTogglePause();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (showRealityCheck) {
          setShowRealityCheck(false);
        } else {
          handleRequestEnd();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, activeSession, showRealityCheck, completingSession, handleTogglePause, handleRequestEnd]);

  const handleStartSession = (config: {
    taskTitle: string;
    taskId?: string | null;
    durationMinutes: number;
    silenceNotifications: boolean;
    realityCheckEnabled: boolean;
    keepScreenAwake: boolean;
  }) => {
    completedSessionIdRef.current = null;
    const now = Date.now();
    const durationMs = config.durationMinutes * 60 * 1000;
    const endTime = now + durationMs;

    const nextActive: ActiveSession = {
      id: makeId('active'),
      taskId: config.taskId ?? null,
      taskTitle: config.taskTitle,
      plannedMinutes: config.durationMinutes,
      durationMs,
      startedAt: now,
      endTime,
      paused: false,
      pausedAt: null,
      pausedRemainingMs: null,
      totalPausedMs: 0,
      silenceNotifications: config.silenceNotifications,
      realityCheckEnabled: config.realityCheckEnabled,
      keepScreenAwake: config.keepScreenAwake,
    };

    requestNotificationPermission();
    setDoNotDisturb(config.silenceNotifications);
    scheduleSessionEndAlarm(endTime, config.taskTitle);
    syncForegroundTimerNotification({
      active: true,
      taskTitle: config.taskTitle,
      endTimeMs: endTime,
      paused: false,
    });
    if (config.keepScreenAwake) {
      requestWakeLock();
    }
    if (settings.vibrationOnFinish) triggerHaptic([20, 50, 20]);

    setActiveSession(nextActive);
    setNowMs(now);
    setShowRealityCheck(false);
    setScreen('running');
    setAnnouncement(
      `Focus session started for ${config.durationMinutes} minutes. ${
        config.silenceNotifications ? 'Do Not Disturb on, calls only.' : ''
      }`
    );
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? Date.now() : undefined,
            }
          : t
      )
    );
  };

  const handleAddTask = (title: string) => {
    const newTask = {
      id: makeId('task'),
      title,
      completed: false,
      createdAt: Date.now(),
    };
    setTasks((prev) => [newTask, ...prev]);
    setSelectedTaskId(newTask.id);
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (selectedTaskId === id) {
        setSelectedTaskId(next.find((t) => !t.completed)?.id ?? next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleThemeQuick = () => {
    setSettings((prev) => ({
      ...prev,
      theme: isDark ? 'light' : 'dark',
    }));
  };

  const handleExportData = () => {
    const payload: PersistedState = {
      version: 1,
      tasks,
      sessions,
      selectedTaskId,
      activeSession: null,
      settings,
    };
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `minute-backup-${toDateKey(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportData = (jsonText: string): { ok: boolean; message: string } => {
    try {
      const parsed = JSON.parse(jsonText) as Partial<PersistedState>;
      if (!parsed || typeof parsed !== 'object' || (!Array.isArray(parsed.tasks) && !Array.isArray(parsed.sessions))) {
        return { ok: false, message: 'Invalid backup format.' };
      }
      const clean = sanitizeState(parsed);
      setDoNotDisturb(false); cancelSessionEndAlarm(); syncForegroundTimerNotification({ active: false, taskTitle: '' }); releaseWakeLock();
      setTasks(clean.tasks); setSessions(clean.sessions); setSelectedTaskId(clean.selectedTaskId);
      setSettings(clean.settings); setActiveSession(null); setLastQuitSessionInfo(null);
      return { ok: true, message: `Imported ${clean.tasks.length} tasks, ${clean.sessions.length} sessions.` };
    } catch { return { ok: false, message: 'Could not parse JSON file.' }; }
  };

  const handleClearAllData = () => {
    const empty = createEmptyState();
    setDoNotDisturb(false);
    cancelSessionEndAlarm();
    syncForegroundTimerNotification({ active: false, taskTitle: '' });
    releaseWakeLock();
    setTasks(empty.tasks);
    setSessions(empty.sessions);
    setSelectedTaskId(empty.selectedTaskId);
    setActiveSession(null);
    setSettings(empty.settings);
    setCompletionSummary(null);
    setLastQuitSessionInfo(null);
    try { localStorage.removeItem('focus_audio_liked_synth_v1'); localStorage.removeItem('focus_audio_last_track_v1'); localStorage.removeItem('minute_music_prefs_v1'); indexedDB.deleteDatabase('focus_offline_audio_v1'); } catch {}
  };

  const selectedTask = tasks.find((t) => t.id === selectedTaskId);

  const activeNavTab: NavTab =
    screen === 'history' ? 'history' : screen === 'settings' ? 'settings' : 'home';

  const showBottomNav =
    screen === 'home' || screen === 'history' || screen === 'settings';

  const linkedTaskForCompletion = completionSummary?.linkedTaskId
    ? tasks.find((t) => t.id === completionSummary.linkedTaskId)
    : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-full w-full flex justify-center bg-[var(--outer-canvas)] text-[var(--fg)]">
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {announcement}
        </div>

        {/* Mobile-first phone frame centered cleanly on desktop */}
        <div className="app-frame w-full max-w-[430px] h-full bg-[var(--bg)] flex flex-col overflow-hidden relative sm:border-x sm:border-[var(--border)]">
          <LayoutGroup>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden flex flex-col relative">
              <AnimatePresence mode="popLayout" initial={false}>
                {screen === 'home' && (
                  <HomeScreen
                    key="home"
                    tasks={tasks}
                    sessions={sessions}
                    selectedTaskId={selectedTaskId}
                    isDark={isDark}
                    hapticsEnabled={settings.vibrationOnFinish}
                    onToggleThemeQuick={handleToggleThemeQuick}
                    onSelectTask={(id) => setSelectedTaskId(id)}
                    onToggleTask={handleToggleTask}
                    onAddTask={handleAddTask}
                    onDeleteTask={handleDeleteTask}
                    onDeleteSession={handleDeleteSession}
                    onStartFocus={() => {
                      setNextSetupDuration(settings.defaultDurationMinutes);
                      setScreen('setup');
                    }}
                  />
                )}

                {screen === 'setup' && (
                  <SetupScreen
                    key="setup"
                    initialTaskTitle={selectedTask && !selectedTask.completed ? selectedTask.title : 'Deep work session'}
                    initialTaskId={selectedTask && !selectedTask.completed ? selectedTask.id : null}
                    initialDurationMinutes={
                      nextSetupDuration ?? settings.defaultDurationMinutes
                    }
                    defaultSilenceNotifications={settings.silenceNotificationsDefault}
                    defaultRealityCheck={settings.realityCheckEnabled}
                    defaultKeepScreenAwake={settings.keepScreenAwakeDefault}
                    hapticsEnabled={settings.vibrationOnFinish}
                    onBack={() => setScreen('home')}
                    onConfirmStart={handleStartSession}
                  />
                )}

                {screen === 'running' && (activeSession ?? completingSnapshot) && (
                  <RunningScreen
                    key="running"
                    session={(activeSession ?? completingSnapshot)!}
                    remainingMs={completingSnapshot && !activeSession ? 0 : remainingMs}
                    elapsedMs={completingSnapshot && !activeSession ? completingSnapshot.durationMs : elapsedMs}
                    hideSeconds={settings.hideSeconds}
                    completing={completingSession}
                    onTogglePause={handleTogglePause}
                    onRequestEnd={handleRequestEnd}
                  />
                )}

                {screen === 'completed' && completionSummary && (
                  <CompletionScreen
                    key="completed"
                    summary={completionSummary}
                    linkedTaskExists={Boolean(linkedTaskForCompletion)}
                    linkedTaskCompleted={Boolean(linkedTaskForCompletion?.completed)}
                    onToggleLinkedTask={() => {
                      if (linkedTaskForCompletion) {
                        handleToggleTask(linkedTaskForCompletion.id);
                      }
                    }}
                    onStartAnother={() => {
                      setNextSetupDuration(completionSummary.session.plannedMinutes);
                      setScreen('setup');
                    }}
                    onDoneForNow={() => {
                      setCompletionSummary(null);
                      setScreen('home');
                    }}
                  />
                )}

                {screen === 'history' && (
                  <HistoryScreen
                    key="history"
                    sessions={sessions}
                    initialExpandedDateKey={lastQuitSessionInfo?.dateKey ?? null}
                    highlightSessionId={lastQuitSessionInfo?.sessionId ?? null}
                    onDeleteSession={handleDeleteSession}
                    hapticsEnabled={settings.vibrationOnFinish}
                  />
                )}

                {screen === 'settings' && (
                  <SettingsScreen
                    key="settings"
                    settings={settings}
                    onUpdateSettings={handleUpdateSettings}
                    onExportData={handleExportData}
                    onImportData={handleImportData}
                    onClearAllData={handleClearAllData}
                  />
                )}
              </AnimatePresence>
            </div>

            {showBottomNav && (
              <BottomNav
                activeTab={activeNavTab}
                onSelectTab={(tab) => {
                  setLastQuitSessionInfo(null);
                  setScreen(tab);
                }}
              />
            )}
          </LayoutGroup>
        </div>

        <AnimatePresence>
          {showSplash && (
            <motion.div key="splash" initial={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.985 }} transition={{ duration: 0.45, ease: EASE_OUT_EXPO }} className="fixed inset-0 z-[60] bg-[var(--bg)] flex flex-col items-center justify-center" aria-label="Minute">
              <motion.div initial={{ opacity: 0, y: 14, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}>
                <MinuteLogoMark className="w-20 h-20 text-[var(--fg)]" />
              </motion.div>
              <div className="mt-5 flex text-[13px] font-bold uppercase tracking-[0.34em] text-[var(--fg)]" aria-hidden="true">
                {'MINUTE'.split('').map((ch, i) => (
                  <motion.span key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.25 + i * 0.05, ease: EASE_OUT_EXPO }}>{ch}</motion.span>
                ))}
              </div>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, delay: 0.62, ease: EASE_OUT_EXPO }} className="mt-3 text-[13px] text-[var(--fg-secondary)]">Collect your minutes.</motion.p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Full-screen Reality Check takeover with AnimatePresence exit */}
        <AnimatePresence>
          {showRealityCheck && activeSession && (
            <RealityCheck
              key="reality-check"
              taskTitle={activeSession.taskTitle}
              plannedMinutes={activeSession.plannedMinutes}
              elapsedSeconds={Math.floor(elapsedMs / 1000)}
              remainingSeconds={Math.ceil(remainingMs / 1000)}
              holdSeconds={settings.holdToQuitSeconds}
              onContinue={() => setShowRealityCheck(false)}
              onConfirmQuit={() =>
                finishActiveSession(activeSession, 'quit', Date.now())
              }
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
