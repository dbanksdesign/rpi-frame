import { describe, expect, it } from 'vite-plus/test';
import { describeChecked } from './checkedAt';

describe('describeChecked', () => {
  const now = new Date(2026, 11, 7, 16, 32, 58).getTime();

  it('says "just now" within the last minute', () => {
    expect(describeChecked(now - 5_000, now)).toBe('Checked just now');
  });

  it('gives the time, without seconds, earlier today', () => {
    const text = describeChecked(new Date(2026, 11, 7, 9, 5, 12).getTime(), now);
    expect(text).toMatch(/^Checked today at /);
    expect(text).not.toMatch(/:12/);
  });

  it('names the day for older checks', () => {
    expect(describeChecked(new Date(2026, 11, 6, 9, 5).getTime(), now)).not.toMatch(/today/);
  });
});
