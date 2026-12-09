import { createTypeStyles } from 'typestyles';

/** The app's TypeStyles instance. Class names come out as `frame-<name>`. */
export const { style, global, recipe } = createTypeStyles({ scopeId: 'frame' });

export { designTokens as t } from '@var-ui/core';

/** Breakpoints, matching Var UI's layout queries (40rem / 48rem / 64rem). */
export const media = {
  /** Phones and small tablets: bottom tab bar, one section at a time. */
  compact: '@media (width < 64rem)',
  /** Tablets: still tabbed, but with room for two columns of cards. */
  tablet: '@media (48rem <= width < 64rem)',
  /** Desktop: photos and settings side by side, no tab bar. */
  wide: '@media (width >= 64rem)',
  /** Touch screens or narrow windows: grow controls to 44px tap targets. */
  touch: '@media (width < 48rem), (pointer: coarse)',
  /** Anywhere the tab bar shows, or any touch screen: big, thumb-sized controls. */
  thumb: '@media (width < 64rem), (pointer: coarse)',
  reducedMotion: '@media (prefers-reduced-motion: reduce)',
} as const;

/** Height of the phone tab bar, excluding the safe-area inset under it. */
export const TAB_BAR_HEIGHT = '4rem';

/** Same breakpoint as `media.compact`, for `useMediaQuery`. */
export const COMPACT_QUERY = '(width < 64rem)';
