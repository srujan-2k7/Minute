/**
 * Editable pool of reality-check statements shown when a user tries to quit early.
 * Tone rules: direct, calm, honest. Never abusive, never about self-worth —
 * strictly about the work and the commitment the user chose.
 *
 * Supported tokens:
 *   {planned}   — planned minutes
 *   {elapsed}   — elapsed whole minutes
 *   {remaining} — remaining whole minutes
 */
export const REALITY_LINES: readonly string[] = [
  'This work will not finish itself.',
  'If you cannot do it now, later will not save you.',
  'You set {planned} minutes. You are quitting at {elapsed}.',
  'The distraction can wait {remaining} minutes. The task already waited all day.',
  'Stopping early teaches your brain that the timer does not count.',
  'Nothing changed in the room since you pressed start.',
  'Five minutes of boredom is cheaper than starting over tonight.',
  'You chose {planned} minutes. Honor the number you picked.',
  'The uncomfortable part is where the work actually starts.',
  'Quitting at {elapsed} minutes leaves the hardest half untouched.',
  'Finish the block, then check whatever is pulling at your hand.',
  'Comfort right now trades directly for stress in {remaining} minutes.',
  'A partial promise is easier to break a second time.',
  'Silence the urge once. The next ten minutes get quieter.',
  'Stay seated. Stay with the single thing in front of you.',
];

export function formatRealityLine(
  template: string,
  plannedMinutes: number,
  elapsedMinutes: number,
  remainingMinutes: number
): string {
  return template
    .replaceAll('{planned}', String(plannedMinutes))
    .replaceAll('{elapsed}', String(elapsedMinutes))
    .replaceAll('{remaining}', String(remainingMinutes));
}
