import { describe, it, expect } from 'vite-plus/test';
import { slideFit } from './slideFit';

const LANDSCAPE = 1920 / 1080;
const PORTRAIT = 1080 / 1920;

describe('slideFit', () => {
  it('fills the screen when the photo has about the same shape', () => {
    expect(slideFit(3 / 2, LANDSCAPE)).toBe('cover');
    expect(slideFit(16 / 9, LANDSCAPE)).toBe('cover');
    expect(slideFit(4 / 3, LANDSCAPE)).toBe('cover'); // 25% cropped
    expect(slideFit(2 / 3, PORTRAIT)).toBe('cover');
    expect(slideFit(3 / 4, PORTRAIT)).toBe('cover');
  });

  it('shows the whole photo when the shapes are opposite', () => {
    expect(slideFit(2 / 3, LANDSCAPE)).toBe('contain');
    expect(slideFit(3 / 4, LANDSCAPE)).toBe('contain');
    expect(slideFit(3 / 2, PORTRAIT)).toBe('contain');
    expect(slideFit(16 / 9, PORTRAIT)).toBe('contain');
  });

  it('shows square photos whole on a 16:9 screen (cover would cut 44%)', () => {
    expect(slideFit(1, LANDSCAPE)).toBe('contain');
    expect(slideFit(1, PORTRAIT)).toBe('contain');
  });

  it('panoramas are shown whole even on a landscape screen', () => {
    expect(slideFit(3, LANDSCAPE)).toBe('contain');
  });

  it('falls back to cover while the size is unknown', () => {
    expect(slideFit(0, LANDSCAPE)).toBe('cover');
    expect(slideFit(NaN, LANDSCAPE)).toBe('cover');
    expect(slideFit(1.5, 0)).toBe('cover');
  });
});
