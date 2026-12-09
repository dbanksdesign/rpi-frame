import type { ReactNode } from 'react';
import { photosGlyph, screenGlyph, slidersGlyph } from '../../icons';

export type PagePath = 'photos' | 'display' | 'frame';

export interface AdminPage {
  path: PagePath;
  label: string;
  icon: ReactNode;
}

/** The admin pages, in nav order. The first is where `/manage` lands. */
export const PAGES: AdminPage[] = [
  { path: 'photos', label: 'Photos', icon: photosGlyph },
  { path: 'display', label: 'Display', icon: screenGlyph },
  { path: 'frame', label: 'Frame', icon: slidersGlyph },
];

/** Bookmarks from the one-page admin kept the phone tab in the hash: `/manage#frame`. */
export function legacyHashTarget(hash: string): PagePath | null {
  if (hash === '#slideshow') return 'display';
  if (hash === '#frame') return 'frame';
  return null;
}
