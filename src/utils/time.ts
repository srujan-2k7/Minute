const WEEKDAYS = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function fromDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getWeekdayName(date: Date): string {
  return WEEKDAYS[date.getDay()];
}

export function formatLongDate(date: Date): string {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}`;
}

export function formatClockTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function splitMinutesSeconds(ms: number): {
  minutes: string;
  seconds: string;
  totalSeconds: number;
} {
  const clampedMs = Math.max(0, ms);
  const totalSeconds = Math.ceil(clampedMs / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return {
    minutes: String(mins).padStart(2, '0'),
    seconds: String(secs).padStart(2, '0'),
    totalSeconds,
  };
}

export function formatDurationMMSS(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatCompactMinutes(seconds: number): string {
  const mins = Math.floor(Math.max(0, seconds) / 60);
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${mins}m`;
}

/**
 * Returns the 7 days of the current week (Mon -> Sun) anchored on `refDate`.
 */
export function getCurrentWeekDates(refDate: Date = new Date()): Date[] {
  const day = refDate.getDay(); // 0 = Sun, 1 = Mon...
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(refDate);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(refDate.getDate() + diffToMonday);

  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

/**
 * Returns today + the next 4 upcoming weekday dates (5 bands total for Home).
 */
export function getUpcomingDayDates(refDate: Date = new Date(), count = 4): Date[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(refDate);
    d.setHours(12, 0, 0, 0);
    d.setDate(refDate.getDate() + i + 1);
    return d;
  });
}

/**
 * Returns the past `count` days starting from today going backwards (excluding today).
 */
export function getRecentPastDates(refDate: Date = new Date(), count = 4): Date[] {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(refDate);
    d.setHours(12, 0, 0, 0);
    d.setDate(refDate.getDate() - (i + 1));
    return d;
  });
}

export function addDays(date: Date, delta: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + delta);
  return d;
}

export function makeId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
