import { describe, expect, it } from 'vite-plus/test';
import { joinRotation, splitRotation, type Rotation } from './rotation';

describe('rotation helpers', () => {
  it('round-trips all four rotations', () => {
    for (const r of ['normal', 'left', 'right', 'inverted'] as Rotation[]) {
      const { shape, flipped } = splitRotation(r);
      expect(joinRotation(shape, flipped)).toBe(r);
    }
  });

  it('keeps the flip when the shape changes', () => {
    expect(joinRotation('portrait', splitRotation('inverted').flipped)).toBe('right');
    expect(joinRotation('landscape', splitRotation('left').flipped)).toBe('normal');
  });

  it('treats unknown values as plain landscape', () => {
    expect(splitRotation('sideways')).toEqual({ shape: 'landscape', flipped: false });
  });
});
