export type TimeUnit = 'seconds' | 'minutes' | 'hours';

const UNIT_MS: Record<TimeUnit, number> = { seconds: 1000, minutes: 60_000, hours: 3_600_000 };

export const DURATION_PRESETS = [
  { value: '10000', label: '10\u00a0s' },
  { value: '30000', label: '30\u00a0s' },
  { value: '60000', label: '1\u00a0min' },
  { value: '120000', label: '2\u00a0min' },
  { value: '300000', label: '5\u00a0min' },
  { value: '900000', label: '15\u00a0min' },
  { value: '3600000', label: '1\u00a0hr' },
] as const;

export function toMs(value: number, unit: TimeUnit) {
  return value * UNIT_MS[unit];
}

/** The largest whole unit that represents `ms` exactly (2 minutes, not 120 seconds). */
export function fromMs(ms: number): { value: number; unit: TimeUnit } {
  for (const unit of ['hours', 'minutes'] as const) {
    const value = ms / UNIT_MS[unit];
    if (value >= 1 && Number.isInteger(value)) return { value, unit };
  }
  return { value: Math.max(1, Math.round(ms / 1000)), unit: 'seconds' };
}

/** "2 minutes", "1 hour", "45 seconds". */
export function describeDuration(ms: number) {
  const { value, unit } = fromMs(ms);
  const singular = unit.slice(0, -1);
  return `${value} ${value === 1 ? singular : unit}`;
}

const SHORT_UNIT: Record<TimeUnit, string> = { seconds: 's', minutes: 'min', hours: 'hr' };

/** "2 min", "1 hr", "45 s" (non-breaking space), for tight spots. */
export function shortDuration(ms: number) {
  const { value, unit } = fromMs(ms);
  return `${value}\u00a0${SHORT_UNIT[unit]}`;
}

/** Shortest time per photo: anything quicker is a flicker, not a slideshow. */
export const MIN_DURATION_MS = 5000;

/** Inline validation for the custom duration field; null when valid. */
export function validateDuration(value: number, unit: TimeUnit): string | null {
  if (!Number.isFinite(value)) return 'Enter a number, like 30';
  if (value <= 0) return 'Enter a number above 0';
  if (!Number.isInteger(value)) return 'Use a whole number';
  if (toMs(value, unit) < MIN_DURATION_MS) return 'Choose at least 5 seconds';
  if (toMs(value, unit) > 24 * UNIT_MS.hours) return 'Choose 24 hours or less';
  return null;
}
