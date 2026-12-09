import { describe, expect, it } from 'vite-plus/test';
import { describeDuration, fromMs, shortDuration, toMs, validateDuration } from './duration';

describe('duration helpers', () => {
  it('picks the largest whole unit', () => {
    expect(fromMs(7_200_000)).toEqual({ value: 2, unit: 'hours' });
    expect(fromMs(120_000)).toEqual({ value: 2, unit: 'minutes' });
    expect(fromMs(90_000)).toEqual({ value: 90, unit: 'seconds' });
  });

  it('round-trips through milliseconds', () => {
    expect(toMs(5, 'minutes')).toBe(300_000);
    expect(toMs(fromMs(45_000).value, fromMs(45_000).unit)).toBe(45_000);
  });

  it('describes durations in plain words', () => {
    expect(describeDuration(60_000)).toBe('1 minute');
    expect(describeDuration(3_600_000 * 3)).toBe('3 hours');
    expect(describeDuration(10_000)).toBe('10 seconds');
  });

  it('abbreviates durations for tight spots', () => {
    expect(shortDuration(120_000)).toBe('2\u00a0min');
    expect(shortDuration(3_600_000)).toBe('1\u00a0hr');
    expect(shortDuration(45_000)).toBe('45\u00a0s');
  });

  it('validates the custom field inline', () => {
    expect(validateDuration(0, 'seconds')).toBe('Enter a number above 0');
    expect(validateDuration(1.5, 'minutes')).toBe('Use a whole number');
    expect(validateDuration(25, 'hours')).toBe('Choose 24 hours or less');
    expect(validateDuration(Number.NaN, 'seconds')).toBe('Enter a number, like 30');
    expect(validateDuration(3, 'seconds')).toBe('Choose at least 5 seconds');
    expect(validateDuration(5, 'seconds')).toBeNull();
    expect(validateDuration(30, 'seconds')).toBeNull();
  });
});
