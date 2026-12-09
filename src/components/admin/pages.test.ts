import { describe, expect, it } from 'vite-plus/test';
import { legacyHashTarget, PAGES } from './pages';

describe('legacyHashTarget', () => {
  it('sends the old Slideshow tab to the Display page', () => {
    expect(legacyHashTarget('#slideshow')).toBe('display');
  });
  it('sends the old Frame tab to the Frame page', () => {
    expect(legacyHashTarget('#frame')).toBe('frame');
  });
  it('leaves everything else on Photos', () => {
    expect(legacyHashTarget('')).toBeNull();
    expect(legacyHashTarget('#photos')).toBeNull();
    expect(legacyHashTarget('#nope')).toBeNull();
  });
});

describe('PAGES', () => {
  it('lists Photos first, so it is the default', () => {
    expect(PAGES.map((p) => p.path)).toEqual(['photos', 'display', 'frame']);
  });
});
