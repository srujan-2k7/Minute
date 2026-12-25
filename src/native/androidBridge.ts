/**
 * Minute Android bridge. In the APK, window.MinuteAndroid is injected by the
 * Java WebView shell and performs real DND, foreground-service timer,
 * exact-alarm, system-bar and haptic work. In a browser these degrade to
 * safe no-ops / Web APIs so the same UI runs as a preview.
 */
interface MinuteAndroidNative {
  setDarkMode(dark: boolean): void;
  vibrate(patternCsv: string): void;
  requestNotificationPermission(): void;
  dndPermissionState(): string;
  requestDndPermission(): void;
  setDoNotDisturb(enabled: boolean): boolean;
  scheduleSessionEnd(endTimeMs: number, taskTitle: string): void;
  cancelSessionEnd(): void;
  syncTimer(active: boolean, taskTitle: string, endTimeMs: number, paused: boolean): void;
  setKeepScreenAwake(enabled: boolean): void;
  setAodMode(enabled: boolean): void;
}
declare global { interface Window { MinuteAndroid?: MinuteAndroidNative; } }
function nativeBridge(): MinuteAndroidNative | null {
  try { return typeof window !== 'undefined' ? window.MinuteAndroid ?? null : null; } catch { return null; }
}
let dndActiveState = false;
let currentWakeLock: WakeLockSentinel | null = null;
export type DndPermissionState = 'granted' | 'needed' | 'web';
export function getDndPermissionState(): DndPermissionState {
  const bridge = nativeBridge(); if (!bridge) return 'web';
  try { return bridge.dndPermissionState() === 'granted' ? 'granted' : 'needed'; } catch { return 'needed'; }
}
export function requestDndPermission(): void { try { nativeBridge()?.requestDndPermission(); } catch {} }
export function requestNotificationPermission(): void { try { nativeBridge()?.requestNotificationPermission(); } catch {} }
export function setNativeDarkMode(dark: boolean): void { try { nativeBridge()?.setDarkMode(dark); } catch {} }
/** AOD: native shell blacks out status/nav bars + WebView and hides bars immersively. */
export function setNativeAodMode(enabled: boolean): void { try { nativeBridge()?.setAodMode(enabled); } catch {} }
export function setDoNotDisturb(enabled: boolean): { active: boolean; callsAllowed: true } {
  const bridge = nativeBridge();
  if (bridge) {
    try { dndActiveState = bridge.setDoNotDisturb(enabled); return { active: dndActiveState, callsAllowed: true }; }
    catch { dndActiveState = false; return { active: false, callsAllowed: true }; }
  }
  dndActiveState = enabled; return { active: dndActiveState, callsAllowed: true };
}
export function isDoNotDisturbActive(): boolean { return dndActiveState; }
export function scheduleSessionEndAlarm(endTimeMs: number, taskTitle: string): void { try { nativeBridge()?.scheduleSessionEnd(endTimeMs, taskTitle); } catch {} }
export function cancelSessionEndAlarm(): void { try { nativeBridge()?.cancelSessionEnd(); } catch {} }
export function syncForegroundTimerNotification(state: { active: boolean; taskTitle: string; endTimeMs?: number; paused?: boolean }): void {
  try { nativeBridge()?.syncTimer(state.active, state.taskTitle, state.endTimeMs ?? 0, Boolean(state.paused)); } catch {}
}
export async function requestWakeLock(): Promise<boolean> {
  const bridge = nativeBridge();
  if (bridge) { try { bridge.setKeepScreenAwake(true); return true; } catch { return false; } }
  try {
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      currentWakeLock = await navigator.wakeLock.request('screen');
      currentWakeLock.addEventListener('release', () => { currentWakeLock = null; });
      return true;
    }
  } catch {}
  return false;
}
export async function releaseWakeLock(): Promise<void> {
  try { nativeBridge()?.setKeepScreenAwake(false); } catch {}
  try { if (currentWakeLock) { await currentWakeLock.release(); currentWakeLock = null; } } catch { currentWakeLock = null; }
}
export function playFinishTone(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx(); const now = ctx.currentTime;
    [587.33, 440.0].forEach((freq, i) => {
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now + i * 0.28);
      gain.gain.setValueAtTime(0.0001, now + i * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.11, now + i * 0.28 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.28 + 1.15);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(now + i * 0.28); osc.stop(now + i * 0.28 + 1.2);
    });
    window.setTimeout(() => { ctx.close().catch(() => {}); }, 1800);
  } catch {}
}
export function triggerHaptic(pattern: number | number[] = 10): void {
  const bridge = nativeBridge();
  if (bridge) { try { bridge.vibrate(Array.isArray(pattern) ? pattern.join(',') : String(pattern)); return; } catch {} }
  try { if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(pattern); } catch {}
}
