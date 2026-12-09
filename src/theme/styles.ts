import { defaultThemeClassName } from '@var-ui/core/theme-constants';
import { global, media, t } from './typestyles';

const theme = `html.${defaultThemeClassName}`;

// Touch-first sizing. Var UI's controls are 32px (md) / 36px (lg) by default, which is too
// small for a thumb. On phones and touch screens raise the control tokens so every Button,
// Select, TextField, IconButton and menu row is at least 44px tall.
global.rule(theme, {
  [media.touch]: {
    '--var-ui-size-control-sm': '2.75rem',
    '--var-ui-size-control-md': '2.75rem',
    '--var-ui-size-control-lg': '3rem',
    '--var-ui-size-control-xl': '3.5rem',
  },
});

global.rule('html', {
  // Keep text at the size the phone asked for when it rotates.
  textSizeAdjust: '100%',
  WebkitTapHighlightColor: 'transparent',
});

// Var UI's document globals already paint body background, text colour and font.
global.rule('body', {
  margin: 0,
  minHeight: '100dvh',
  WebkitFontSmoothing: 'antialiased',
  MozOsxFontSmoothing: 'grayscale',
});

global.rule('*, *::before, *::after', { boxSizing: 'border-box' });

// Toasts: bottom-centre on desktop; on phones and tablets they drop in at the top, just under the
// sticky header, so they never cover the tab bar, the "Add photos" button or a sheet's controls.
global.rule(':root', {
  '--var-ui-toast-offsetblock': `calc(${t.space.md} + env(safe-area-inset-bottom, 0px))`,
  [media.compact]: {
    '--var-ui-toast-offsetblock': `calc(${t.size.nav.bar} + env(safe-area-inset-top, 0px))`,
  },
});

// Respect "reduce motion" for everything the app draws itself.
global.rule('*, *::before, *::after', {
  [media.reducedMotion]: {
    animationDuration: '0.01ms !important',
    animationIterationCount: '1 !important',
    transitionDuration: '0.01ms !important',
    scrollBehavior: 'auto !important',
  },
});

// iOS zooms the page when a focused field's text is under 16px; keep inputs at 16px on phones.
global.rule('input, textarea, select', {
  [media.touch]: { fontSize: '1rem' },
});

// Var UI 0.14's text fields only turn the helper text red; mark the field itself too.
global.rule('input[aria-invalid="true"], textarea[aria-invalid="true"]', {
  borderColor: t.color.tone.danger.foreground,
  boxShadow: `0 0 0 1px ${t.color.tone.danger.foreground}`,
});
