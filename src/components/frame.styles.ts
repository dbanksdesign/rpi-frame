import { keyframes } from 'typestyles';
import { style, t } from '../theme/typestyles';

// Styles for what the frame's own screen shows: slideshow, setup screens, error fallback, display blanket.
// These keep their original look on purpose (fixed px sizes for a 1080p screen viewed from a
// sofa, fixed dark colours that don't follow the phone's colour mode).

const tvText = '#f1f3f5';
const tvDimmed = '#909296';

const spin = keyframes.create('frame-setup-spin', { to: { transform: 'rotate(360deg)' } });

export const slideshow = {
  container: style('slideshow', {
    position: 'fixed',
    top: 0,
    left: 0,
    width: '100vw',
    height: '100vh',
    backgroundColor: '#000',
    overflow: 'hidden',
    cursor: 'none',
    '& *': { cursor: 'none !important' },
  }),
  image: style('slideshow-image', {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
    opacity: 0,
    transition: 'opacity 1s ease-in-out',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    '&[data-active]': { opacity: 1, zIndex: 1 },
    '& img': {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      userSelect: 'none',
    },
    // A photo whose shape does not match the screen (slideFit.ts): shown whole, over a
    // dimmed, blurred copy of itself that fills the rest of the screen.
    '& img[data-fit="contain"]': { position: 'relative', zIndex: 1, objectFit: 'contain' },
    '& img[data-backdrop]': {
      position: 'absolute',
      inset: 0,
      filter: 'blur(40px) brightness(0.55)',
      transform: 'scale(1.15)',
    },
  }),
  message: style('slideshow-message', {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: '#999',
    fontSize: '1.5rem',
    textAlign: 'center',
    padding: '2rem',
    '@media (max-width: 768px)': { fontSize: '1.2rem' },
  }),
  hint: style('slideshow-hint', {
    fontSize: '1rem',
    marginTop: '1rem',
    color: '#666',
  }),
};

export const displayBlanket = style('display-blanket', {
  position: 'fixed',
  inset: 0,
  backgroundColor: '#000',
  zIndex: 9999,
  cursor: 'none',
});

export const offlineBanner = style('offline-banner', {
  position: 'fixed',
  bottom: '8px',
  right: '8px',
  padding: '4px 10px',
  fontSize: '14px',
  color: tvText,
  background: 'rgba(0, 0, 0, 0.55)',
  borderRadius: '6px',
  pointerEvents: 'none',
  zIndex: 1000,
});

/**
 * "Back to manage" control over the slideshow. It only appears after a tap or mouse move, so
 * the frame (no pointer) never shows it.
 */
export const slideshowExit = style('slideshow-exit', {
  position: 'fixed',
  top: `max(${t.space.md}, env(safe-area-inset-top, 0px))`,
  left: `max(${t.space.md}, env(safe-area-inset-left, 0px))`,
  // Above the screen-off blanket (9999), so a phone can still leave a blacked-out slideshow.
  zIndex: 10000,
  transition: `opacity ${t.duration.slow} ease`,
  // Stays tappable while faded so the first tap on it works.
  '&[data-hidden]': { opacity: 0 },
});

export const setup = {
  root: style('setup', {
    minHeight: '100vh',
    background: '#101113',
    color: tvText,
    padding: '64px 80px',
    boxSizing: 'border-box',
    lineHeight: 1.55,
    display: 'flex',
    flexDirection: 'column',
    gap: '40px',
  }),
  title: style('setup-title', {
    margin: 0,
    fontSize: '56px',
    fontWeight: 700,
    lineHeight: 1.3,
    color: 'inherit',
  }),
  row: style('setup-row', {
    display: 'flex',
    gap: '48px',
    alignItems: 'center',
    flexWrap: 'wrap',
  }),
  column: style('setup-column', {
    flex: 1,
    minWidth: '360px',
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  }),
  centered: style('setup-centered', {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    alignItems: 'center',
  }),
  credentials: style('setup-credentials', {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    paddingLeft: '20px',
  }),
  text: style('setup-text', { margin: 0, color: 'inherit' }),
  size24: style('setup-24', { fontSize: '24px' }),
  size26: style('setup-26', { fontSize: '26px' }),
  size28: style('setup-28', { fontSize: '28px' }),
  size32: style('setup-32', { fontSize: '32px' }),
  size36: style('setup-36', { fontSize: '36px' }),
  size40: style('setup-40', { fontSize: '40px' }),
  size44: style('setup-44', { fontSize: '44px' }),
  bold: style('setup-bold', { fontWeight: 700 }),
  mono: style('setup-mono', { fontFamily: `${t.fontFamily.mono}` }),
  indent: style('setup-indent', { paddingLeft: '20px' }),
  breakAll: style('setup-break-all', { wordBreak: 'break-all' }),
  dimmed: style('setup-dimmed', { color: tvDimmed }),
  center: style('setup-center', { textAlign: 'center' }),
  measure: style('setup-measure', { maxWidth: '1100px' }),
  progress: style('setup-progress', {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: '36px',
    marginTop: '40px',
  }),
  spinner: style('setup-spinner', {
    width: '120px',
    height: '120px',
    boxSizing: 'border-box',
    borderRadius: '50%',
    border: '10px solid rgba(255, 255, 255, 0.15)',
    borderTopColor: '#4dabf7',
    animation: `${spin} 0.9s linear infinite`,
    '@media (prefers-reduced-motion: reduce)': { animationDuration: '3s' },
  }),
  // Sized for reading across a room, like the rest of the setup screens.
  error: style('setup-error', {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    padding: '20px 28px',
    borderRadius: '12px',
    background: '#a51d1d',
    color: '#fff',
  }),
  errorTitle: style('setup-error-title', { margin: 0, fontSize: '26px', fontWeight: 700 }),
  errorText: style('setup-error-text', { margin: 0, fontSize: '30px' }),
  qr: style('setup-qr', {
    padding: '16px',
    background: '#fff',
    borderRadius: '12px',
    lineHeight: 0,
  }),
};

export const errorFallback = {
  root: style('error-fallback', {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '16px',
    background: '#000',
    lineHeight: 1.55,
  }),
  title: style('error-fallback-title', {
    margin: 0,
    fontSize: '20px',
    fontWeight: 500,
    color: '#fff',
  }),
  message: style('error-fallback-message', {
    margin: 0,
    fontSize: '14px',
    color: tvDimmed,
    maxWidth: '400px',
    textAlign: 'center',
  }),
  hint: style('error-fallback-hint', { margin: 0, fontSize: '12px', color: tvDimmed }),
};
