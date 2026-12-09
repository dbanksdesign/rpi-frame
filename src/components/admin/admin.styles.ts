import { atDarkMode } from '@var-ui/core';
import { keyframes } from 'typestyles';
import { media, style, t, TAB_BAR_HEIGHT } from '../../theme/typestyles';

const safeLeft = 'env(safe-area-inset-left, 0px)';
const safeRight = 'env(safe-area-inset-right, 0px)';
const safeTop = 'env(safe-area-inset-top, 0px)';
const safeBottom = 'env(safe-area-inset-bottom, 0px)';
const gutter = (side: string) => `max(${t.space.md}, ${side})`;

const maxWidth = '80rem';

export const fullWidth = style('full-width', { width: '100%' });

/** Content of a Select option (via `renderOption`): a 44px row on touch screens. */
export const optionRow = style('option-row', {
  display: 'flex',
  alignItems: 'center',
  [media.touch]: { minHeight: `calc(2.75rem - 2 * ${t.space.xs})` },
});

/**
 * Passed to ToastProvider's `className` (it lands on the toast region). Var UI 0.14 has no size
 * token for the toast's dismiss button (22px), so grow it to a 44px target on touch screens.
 */
export const toastRegion = style('toast-region', {
  [media.touch]: {
    '& button': {
      minWidth: '2.75rem',
      minHeight: '2.75rem',
      alignItems: 'center',
      justifyContent: 'center',
    },
  },
});

/**
 * Grows a Switch's label to a 44px-tall tap target. The label inherits colour, and Card bodies
 * are secondary text, so set it back to primary.
 */
export const switchTarget = style('switch-target', {
  minHeight: '2.75rem',
  alignItems: 'center',
  color: t.color.text.primary,
});

/** A settings row: label and hint on the left, the switch on the right; the whole row toggles. */
export const switchRow = style('switch-row', {
  width: '100%',
  flexDirection: 'row-reverse',
  justifyContent: 'space-between',
  gap: t.space.md,
  // Var UI's off track is a pale fill (~1.2:1 on a card) that reads as disabled; give it a 3:1 edge.
  '&:not([data-selected]):not([data-disabled]) .var-ui-switch__track': {
    backgroundColor: t.color.background.subtle,
    boxShadow: `inset 0 0 0 1.5px ${t.color.text.secondary}`,
  },
  '&:not([data-selected]):not([data-disabled]) .var-ui-switch__thumb': {
    backgroundColor: t.color.text.secondary,
  },
});

export const switchText = style('switch-text', {
  display: 'flex',
  flexDirection: 'column',
  minWidth: 0,
});

/**
 * Text-only action (Watch on this device, Check again): accent colour at body size, its label
 * lined up with the card's text edge, still a 44px target.
 */
export const textAction = style('text-action', {
  minHeight: '2.75rem',
  paddingInline: t.space.xs,
  color: t.color.tone.accent.foreground,
  fontSize: t.fontSize.md,
  fontWeight: t.fontWeight.medium,
  '&[data-start]': { marginInlineStart: `calc(-1 * ${t.space.xs})`, alignSelf: 'flex-start' },
  // Last thing in a card: let the card's own padding be the space below the label.
  '&:last-child': { marginBlockEnd: `calc((1.5rem - 2.75rem) / 2)` },
  '&[data-end]': { marginInlineEnd: `calc(-1 * ${t.space.xs})` },
});

// ── App header ────────────────────────────────────────────────────────────────

export const header = {
  root: style('header', {
    position: 'sticky',
    top: 0,
    zIndex: 40,
    paddingTop: safeTop,
    backgroundColor: `color-mix(in oklch, ${t.color.background.surface} 92%, transparent)`,
    backdropFilter: 'saturate(1.4) blur(12px)',
    borderBottom: `${t.borderWidth.default} solid ${t.color.border.subtle}`,
  }),
  inner: style('header-inner', {
    maxWidth,
    margin: '0 auto',
    minHeight: t.size.nav.bar,
    paddingLeft: gutter(safeLeft),
    paddingRight: gutter(safeRight),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space.sm,
  }),
  brand: style('header-brand', {
    display: 'flex',
    alignItems: 'center',
    gap: t.space.xs,
    minWidth: 0,
  }),
  mark: style('header-mark', {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '2rem',
    height: '2rem',
    borderRadius: t.radius.md,
    backgroundColor: t.color.tone.accent.background,
    color: t.color.tone.accent.foregroundOnBackground,
    fontSize: '1.125rem',
  }),
  title: style('header-title', {
    margin: 0,
    fontSize: t.fontSize.lg,
    fontWeight: t.fontWeight.semibold,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  }),
  actions: style('header-actions', {
    display: 'flex',
    alignItems: 'center',
    gap: t.space.xs,
    flexShrink: 0,
  }),
  /** Desktop page links; phones use the bottom tab bar instead. */
  nav: style('header-nav', {
    display: 'flex',
    alignSelf: 'stretch',
    gap: `${t.space.xxs}`,
    flex: '1 1 auto',
    marginInlineStart: `${t.space.lg}`,
    [media.compact]: { display: 'none' },
  }),
  link: style('header-link', {
    display: 'flex',
    alignItems: 'center',
    gap: t.space.xs,
    paddingInline: t.space.sm,
    position: 'relative',
    color: t.color.text.secondary,
    fontWeight: t.fontWeight.medium,
    textDecoration: 'none',
    borderRadius: t.radius.md,
    '&:hover': { color: t.color.text.primary },
    '&[aria-current="page"]': { color: t.color.text.primary },
    '&[aria-current="page"]::after': {
      content: '""',
      position: 'absolute',
      left: t.space.sm,
      right: t.space.sm,
      bottom: 0,
      height: '2px',
      borderRadius: '2px 2px 0 0',
      backgroundColor: t.color.tone.accent.foreground,
    },
    '&:focus-visible': {
      outline: `${t.borderWidth.thick} solid ${t.color.border.focus}`,
      outlineOffset: '-6px',
    },
  }),
};

// ── Page layout ───────────────────────────────────────────────────────────────

export const page = {
  root: style('page', {
    maxWidth,
    margin: '0 auto',
    paddingTop: t.space.lg,
    paddingLeft: gutter(safeLeft),
    paddingRight: gutter(safeRight),
    paddingBottom: `calc(${t.space.xxl} + ${safeBottom})`,
    [media.compact]: {
      // Room for the tab bar, the floating "Add photos" button and the home indicator.
      paddingBottom: `calc(${TAB_BAR_HEIGHT} + 6rem + ${safeBottom})`,
    },
    [media.wide]: { paddingTop: t.space.xl },
  }),
  /** One page's content: a column of cards under the page title. */
  panel: style('panel', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.md,
    minWidth: 0,
  }),
  /** Photos: the library, with collections beside it on desktop and below it on phones. */
  photos: style('photos-page', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.xl,
    [media.compact]: { maxWidth: '44rem', marginInline: 'auto' },
    [media.tablet]: { maxWidth: '58rem' },
    [media.wide]: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) 22rem',
      columnGap: t.space.xl,
      alignItems: 'start',
    },
  }),
  /** Settings-style pages: one centred column of cards. */
  narrow: style('narrow-page', { width: '100%', maxWidth: '40rem', marginInline: 'auto' }),
  /** Display: the preview beside its controls on desktop, stacked on phones. */
  display: style('display-page', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.md,
    [media.compact]: { maxWidth: '40rem', marginInline: 'auto' },
    [media.wide]: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) 24rem',
      gridTemplateRows: 'auto 1fr',
      columnGap: t.space.xl,
      rowGap: t.space.md,
      alignItems: 'start',
      '& > h2': { gridColumn: '1 / -1' },
    },
  }),
  /** Desktop drag-and-drop: the photos page lights up while files are dragged over it. */
  dropTarget: style('drop-target', {
    borderRadius: t.radius.lg,
    '&[data-dragging]': {
      outline: `2px dashed ${t.color.tone.accent.foreground}`,
      outlineOffset: `${t.space.xs}`,
      backgroundColor: `${t.color.tone.accent.subtleBackground}`,
    },
  }),
  sectionHeader: style('section-header', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space.sm,
    flexWrap: 'wrap',
    minHeight: t.size.control.md,
  }),
  sectionTitle: style('section-title', {
    display: 'flex',
    alignItems: 'baseline',
    gap: t.space.xs,
    margin: 0,
  }),
  // Var UI's styles live in cascade layers, so these unlayered rules win without !important.
  wideOnly: style('wide-only', { [media.compact]: { display: 'none' } }),
  compactOnly: style('compact-only', { [media.wide]: { display: 'none' } }),
  loading: style('page-loading', { display: 'grid', placeItems: 'center', minHeight: '50dvh' }),
  stack: style('stack', { display: 'flex', flexDirection: 'column', gap: t.space.md }),
};

export const connection = {
  // Pinned under the header (the top of the screen on phones) on a full-bleed strip of page
  // background, so photos scrolling underneath don't show around the banner card.
  banner: style('connection-banner', {
    position: 'sticky',
    top: `calc(${t.size.nav.bar} + ${safeTop})`,
    zIndex: 30,
    marginBottom: t.space.md,
    marginInline: `calc(-1 * ${gutter(safeLeft)})`,
    paddingInline: gutter(safeLeft),
    paddingBlock: t.space.xs,
    backgroundColor: t.color.background.app,
  }),
};

// ── Display preview ───────────────────────────────────────────────────────────

export const preview = {
  stack: style('preview-stack', { display: 'flex', flexDirection: 'column', gap: t.space.sm }),
  /** The frame's screen, at its real proportions. Always black, like the frame. */
  screen: style('preview-screen', {
    position: 'relative',
    overflow: 'hidden',
    width: '100%',
    aspectRatio: '16 / 9',
    borderRadius: t.radius.md,
    backgroundColor: '#000',
    border: `${t.borderWidth.default} solid ${t.color.border.default}`,
    display: 'grid',
    placeItems: 'center',
    '&[data-shape="portrait"]': {
      aspectRatio: '9 / 16',
      width: 'auto',
      height: 'min(70dvh, 40rem)',
      maxWidth: '100%',
      marginInline: 'auto',
    },
    '&[data-off] > [data-picture]': { filter: 'grayscale(1) brightness(0.35)' },
  }),
  picture: style('preview-picture', { position: 'absolute', inset: 0 }),
  photo: style('preview-photo', {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    '&[data-fit="contain"]': { objectFit: 'contain', zIndex: 1 },
  }),
  /** Same blurred fill the frame shows behind a photo that doesn't match its shape. */
  backdrop: style('preview-backdrop', {
    position: 'absolute',
    inset: 0,
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    filter: 'blur(24px) brightness(0.55)',
    transform: 'scale(1.1)',
  }),
  placeholder: style('preview-placeholder', {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: t.space.xs,
    padding: t.space.md,
    textAlign: 'center',
    color: 'rgb(255 255 255 / 0.7)',
    '& *': { color: 'inherit' },
  }),
  offLabel: style('preview-off', {
    position: 'absolute',
    zIndex: 2,
    paddingBlock: t.space.xxs,
    paddingInline: t.space.sm,
    borderRadius: t.radius.full,
    backgroundColor: 'rgb(0 0 0 / 0.7)',
    color: '#fff',
    '& *': { color: 'inherit' },
  }),
};

// ── Phone tab bar + floating upload button ────────────────────────────────────

export const tabBar = style('tab-bar', {
  position: 'fixed',
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 40,
  paddingLeft: safeLeft,
  paddingRight: safeRight,
  paddingBottom: safeBottom,
  backgroundColor: t.color.background.surface,
  borderTop: `${t.borderWidth.default} solid ${t.color.border.subtle}`,
  [media.wide]: { display: 'none' },
});

/** The tab row inside the bar; kept narrow on tablets so tabs don't drift apart. */
export const tabList = style('tab-list', {
  display: 'flex',
  maxWidth: '40rem',
  margin: '0 auto',
});

/** One phone tab: icon stacked over its label, like a native tab bar. */
export const tab = style('tab', {
  flex: '1 1 0',
  minWidth: 0,
  minHeight: TAB_BAR_HEIGHT,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '0.125rem',
  padding: `${t.space.xxs} ${t.space.xxs}`,
  border: 'none',
  background: 'transparent',
  color: t.color.text.secondary,
  font: 'inherit',
  fontSize: t.fontSize.sm,
  fontWeight: t.fontWeight.medium,
  cursor: 'pointer',
  position: 'relative',
  textDecoration: 'none',
  '&[aria-current="page"]': { color: t.color.tone.accent.foreground },
  '&[aria-current="page"]::after': {
    content: '""',
    position: 'absolute',
    top: 0,
    left: '25%',
    right: '25%',
    height: '3px',
    borderRadius: '0 0 3px 3px',
    backgroundColor: t.color.tone.accent.foreground,
  },
  '&:focus-visible': {
    outline: `${t.borderWidth.thick} solid ${t.color.border.focus}`,
    outlineOffset: '-4px',
    borderRadius: t.radius.md,
  },
});

const fabIn = keyframes.create('frame-fab-in', {
  from: { opacity: 0, transform: 'scale(0.6)' },
  to: { opacity: 1, transform: 'scale(1)' },
});

export const fab = style('fab', {
  position: 'fixed',
  zIndex: 39,
  right: gutter(safeRight),
  bottom: `calc(${TAB_BAR_HEIGHT} + ${t.space.md} + ${safeBottom})`,
  width: '3.5rem',
  height: '3.5rem',
  boxShadow: `${t.shadow.lg}`,
  '& svg': { width: '1.5rem', height: '1.5rem' },
  animation: `${fabIn} ${t.duration.medium} ease-out`,
  [media.reducedMotion]: { animation: 'none' },
  [media.wide]: { display: 'none' },
});

// ── What's on the frame ────────────────────────────────────────────────────────

const nowThumb = style('now-thumb', {
  display: 'grid',
  placeItems: 'center',
  flexShrink: 0,
  width: '3rem',
  height: '3rem',
  borderRadius: t.radius.md,
  overflow: 'hidden',
  backgroundColor: t.color.background.subtle,
  color: t.color.text.secondary,
  '& > img': { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  '&[data-off] > img': { filter: 'grayscale(1) brightness(0.5)' },
});

export const nowPlaying = {
  thumb: nowThumb,
  text: style('now-text', {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    flex: '1 1 auto',
  }),
  /** Tappable row at the top of the phone's Photos page. */
  strip: style('now-strip', {
    display: 'flex',
    alignItems: 'center',
    gap: t.space.sm,
    width: '100%',
    padding: t.space.xs,
    paddingRight: t.space.sm,
    border: `${t.borderWidth.default} solid ${t.color.border.default}`,
    borderRadius: t.radius.lg,
    backgroundColor: t.color.background.surface,
    color: t.color.text.primary,
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    '&:not(button)': { cursor: 'default' },
    '& > svg, & > [data-icon]': { color: t.color.text.secondary, flexShrink: 0 },
    '&:focus-visible': {
      outline: `${t.borderWidth.thick} solid ${t.color.border.focus}`,
      outlineOffset: '2px',
    },
    [media.wide]: { display: 'none' },
  }),
  /** "Watch on this device": a quiet text button, lined up with the card's text. */
};

/**
 * Photo filter chips: one scrolling row on phones (no wrapping into a second line), 44px tall
 * wherever the tab bar shows or on touch screens. Var UI's chips are 28px, sized for a mouse.
 */
export const filterRow = style('filter-row', {
  display: 'flex',
  alignItems: 'center',
  gap: t.space.xs,
  overflowX: 'auto',
  scrollbarWidth: 'none',
  marginInline: `calc(-1 * ${t.space.md})`,
  paddingInline: t.space.md,
  scrollPaddingInline: `${t.space.md}`,
  // A soft fade on whichever edge has more chips past it, so a cut-off chip reads as "scroll".
  '&[data-more-end]': {
    maskImage: 'linear-gradient(to right, #000 calc(100% - 3rem), transparent)',
  },
  '&[data-more-start]': {
    maskImage: 'linear-gradient(to left, #000 calc(100% - 3rem), transparent)',
  },
  '&[data-more-start][data-more-end]': {
    maskImage:
      'linear-gradient(to right, transparent, #000 3rem, #000 calc(100% - 3rem), transparent)',
  },
  [media.wide]: { flexWrap: 'wrap', overflowX: 'visible', marginInline: 0, paddingInline: 0 },
});

export const filterChips = style('filter-chips', {
  display: 'flex',
  gap: t.space.xs,
  flexShrink: 0,
  // Var UI's neutral chip looks the same selected or not, so draw the selection here.
  '& > *': {
    flexShrink: 0,
    border: 'none',
    backgroundColor: 'transparent',
    boxShadow: `inset 0 0 0 ${t.borderWidth.default} ${t.color.border.default}`,
    color: t.color.text.primary,
  },
  '& > [data-selected]': {
    backgroundColor: t.color.tone.accent.background,
    boxShadow: 'none',
    color: t.color.tone.accent.foregroundOnBackground,
    fontWeight: t.fontWeight.semibold,
  },
  [media.thumb]: { '& > *': { minHeight: '2.75rem', paddingInline: t.space.md } },
  [media.wide]: { flexWrap: 'wrap' },
});

/** "+ New collection" at the end of the chip row: a dashed chip, so it reads as an action. */
export const newChip = style('new-chip', {
  flexShrink: 0,
  height: 'auto',
  minHeight: '1.75rem',
  paddingInline: t.space.sm,
  borderRadius: t.radius.full,
  border: `${t.borderWidth.default} dashed ${t.color.tone.accent.border}`,
  color: t.color.tone.accent.foreground,
  fontWeight: t.fontWeight.medium,
  whiteSpace: 'nowrap',
  [media.thumb]: { minHeight: '2.75rem', paddingInline: t.space.md },
  // Desktop already shows the Collections card's "New collection" right beside the grid.
  [media.wide]: { display: 'none' },
});

/** Empty states sit in a card (secondary text); their title should read as a title. */
export const emptyTitle = style('empty-title', {
  '& > h1, & > h2, & > h3': { color: t.color.text.primary },
});

// ── Photo grid ────────────────────────────────────────────────────────────────

export const grid = style('photo-grid', {
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'grid',
  gap: t.space.xs,
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  '@media (min-width: 23.75rem)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  '@media (min-width: 40rem)': {
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: t.space.sm,
  },
  [media.tablet]: { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
  // Beside the slideshow column there's less room: four across, five once the window is wide.
  [media.wide]: { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' },
  '@media (min-width: 80rem)': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
});

export const tile = {
  button: style('tile', {
    position: 'relative',
    display: 'block',
    width: '100%',
    aspectRatio: '1',
    padding: 0,
    border: 'none',
    borderRadius: t.radius.lg,
    overflow: 'hidden',
    cursor: 'pointer',
    backgroundColor: t.color.background.subtle,
    color: 'inherit',
    font: 'inherit',
    WebkitTouchCallout: 'none',
    transition: `transform ${t.duration.fast} ease, box-shadow ${t.duration.medium} ease`,
    '&:active': { transform: 'scale(0.97)' },
    // Offset past the 3px "Showing"/"New" ring, and drawn in the text colour (the theme's focus
    // green is too close to the "Showing" green), so focus stays visible on every tile.
    '&:focus-visible': {
      outline: `3px solid ${t.color.text.primary}`,
      outlineOffset: '7px',
    },
    // A page-coloured gap between photo and ring keeps the ring visible on any photo.
    '&[data-current]': {
      boxShadow: `0 0 0 2px ${t.color.background.app}, 0 0 0 5px ${t.color.tone.success.background}`,
      // Dark mode: the bright accent (as on the active tab), so the ring shows on a dark page.
      ...atDarkMode({
        boxShadow: `0 0 0 2px ${t.color.background.app}, 0 0 0 5px ${t.color.tone.accent.foreground}`,
      }),
    },
    '&[data-new]': {
      boxShadow: `0 0 0 2px ${t.color.background.app}, 0 0 0 5px ${t.color.tone.info.background}`,
    },
    '&[data-pending]': { opacity: 0.6, pointerEvents: 'none' },
  }),
  image: style('tile-image', {
    display: 'block',
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    transition: `opacity ${t.duration.slow} ease, filter ${t.duration.slow} ease`,
    '[data-hidden] > &': { opacity: 0.35, filter: 'grayscale(1)' },
  }),
  badges: style('tile-badges', {
    position: 'absolute',
    top: t.space.xxs,
    left: t.space.xxs,
    right: t.space.xxs,
    display: 'flex',
    flexWrap: 'wrap',
    gap: t.space.xxs,
    pointerEvents: 'none',
  }),
  badgeIcon: style('tile-badge-icon', {
    display: 'inline-flex',
    alignItems: 'center',
    gap: t.space.xxs,
  }),
  /** A file on its way up: same size as a photo, with a progress ring. */
  uploading: style('tile-uploading', {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space.xs,
    width: '100%',
    aspectRatio: '1',
    borderRadius: t.radius.lg,
    backgroundColor: t.color.background.subtle,
    position: 'relative',
    overflow: 'hidden',
    '& > img': {
      position: 'absolute',
      inset: 0,
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      opacity: 0.35,
    },
    '& > :not(img)': { position: 'relative' },
    '&[data-waiting]': { color: t.color.text.secondary },
  }),
  /** "Add photos" is always the grid's first tile. */
  add: style('tile-add', {
    width: '100%',
    height: 'auto',
    aspectRatio: '1',
    flexDirection: 'column',
    gap: t.space.xs,
    borderRadius: t.radius.lg,
    border: `2px dashed ${t.color.tone.accent.border}`,
    backgroundColor: t.color.tone.accent.subtleBackground,
    color: t.color.tone.accent.foreground,
    fontWeight: t.fontWeight.semibold,
    whiteSpace: 'normal',
  }),
  skeleton: style('tile-skeleton', {
    display: 'block',
    width: '100%',
    aspectRatio: '1',
    borderRadius: t.radius.lg,
  }),
};

// ── Photo sheet ───────────────────────────────────────────────────────────────

export const sheet = {
  // Var UI's bottom drawer has a fixed height; size this one to its content instead.
  popup: style('sheet-popup', {
    '&[data-placement="bottom"]': { height: 'auto', maxHeight: '92dvh' },
  }),
  heading: style('sheet-heading', {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    flex: '1 1 auto',
  }),
  title: style('sheet-title', {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  // The photo at its own shape, centred, with no letterbox bars around it.
  previewFrame: style('sheet-preview-frame', { display: 'flex', justifyContent: 'center' }),
  preview: style('sheet-preview', {
    display: 'block',
    maxWidth: '100%',
    maxHeight: 'min(32dvh, 18rem)',
    width: 'auto',
    height: 'auto',
    borderRadius: t.radius.lg,
  }),
  previewHidden: style('sheet-preview-hidden', { opacity: 0.5, filter: 'grayscale(1)' }),
  row: style('sheet-row', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space.md,
    minHeight: '2.75rem',
  }),
  body: style('sheet-body', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.lg,
    paddingBottom: `calc(${t.space.md} + ${safeBottom})`,
  }),
  // Collection membership: one checkbox row per collection.
  collections: style('sheet-collections', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.xs,
    width: '100%',
  }),
  /** One collection: a full-width 48px checkbox row, tinted while ticked. */
  collectionItem: style('sheet-collection-item', {
    width: '100%',
    minHeight: '3rem',
    paddingInline: t.space.md,
    gap: t.space.sm,
    alignItems: 'center',
    borderRadius: t.radius.md,
    border: `${t.borderWidth.default} solid ${t.color.border.default}`,
    color: t.color.text.primary,
    cursor: 'pointer',
    '&:has(input:checked)': {
      borderColor: t.color.tone.accent.border,
      backgroundColor: t.color.tone.accent.subtleBackground,
    },
  }),
  /** Delete sits apart at the bottom, quiet until it's needed. */
  footer: style('sheet-footer', {
    paddingTop: t.space.sm,
    borderTop: `${t.borderWidth.default} solid ${t.color.border.subtle}`,
  }),
  confirmPreview: style('confirm-preview', {
    display: 'block',
    width: '100%',
    maxHeight: '10rem',
    objectFit: 'contain',
    borderRadius: t.radius.md,
    backgroundColor: t.color.background.subtle,
    marginBottom: t.space.sm,
  }),
};

// ── Upload progress ───────────────────────────────────────────────────────────

export const upload = {
  list: style('upload-list', {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.xs,
  }),
  item: style('upload-item', {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
  }),
  itemName: style('upload-item-name', {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  actions: style('upload-actions', { display: 'flex', gap: t.space.xs, flexWrap: 'wrap' }),
  body: style('upload-body', { display: 'flex', flexDirection: 'column', gap: t.space.xs }),
  /** The failed file names, folded away under a 44px "Show files" toggle. */
  details: style('upload-details', {
    '& > summary': {
      display: 'flex',
      alignItems: 'center',
      gap: t.space.xxs,
      listStyle: 'none',
      minHeight: '2.75rem',
      cursor: 'pointer',
      fontSize: t.fontSize.sm,
      fontWeight: t.fontWeight.medium,
      color: t.color.text.primary,
    },
    '& > summary:focus-visible': {
      outline: `${t.borderWidth.thick} solid ${t.color.border.focus}`,
      outlineOffset: '2px',
      borderRadius: t.radius.sm,
    },
    '& > summary::-webkit-details-marker': { display: 'none' },
    '& > summary > svg, & > summary > [aria-hidden]': {
      transition: `transform ${t.duration.fast} ease`,
      [media.reducedMotion]: { transition: 'none' },
    },
    '&[open] > summary > svg, &[open] > summary > [aria-hidden]': { transform: 'rotate(90deg)' },
    '& > ul': { paddingBottom: t.space.xs },
  }),
};

/** Selected look for choice grids (frame shape, time per photo): solid accent, like the chips. */
const solidSelection = {
  '&[aria-pressed="true"], &[data-selected]': {
    backgroundColor: t.color.tone.accent.background,
    borderColor: t.color.tone.accent.background,
    color: t.color.tone.accent.foregroundOnBackground,
    fontWeight: t.fontWeight.semibold,
  },
};

// ── Screen orientation ────────────────────────────────────────────────────────

export const orientation = {
  group: style('orientation-group', {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: t.space.xs,
    width: '100%',
  }),
  item: style('orientation-item', {
    width: '100%',
    minWidth: 0,
    height: 'auto',
    minHeight: '4.5rem',
    marginInlineStart: 0,
    marginBlockStart: 0,
    flexDirection: 'column',
    gap: t.space.xxs,
    paddingBlock: t.space.sm,
    borderRadius: t.radius.md,
    fontSize: t.fontSize.sm,
    whiteSpace: 'nowrap',
    ...solidSelection,
  }),
  glyph: style('orientation-glyph', {
    width: '2rem',
    height: '2rem',
    flexShrink: 0,
    transition: `transform ${t.duration.medium} ease`,
    [media.reducedMotion]: { transition: 'none' },
  }),
};

// ── Settings ──────────────────────────────────────────────────────────────────

export const settings = {
  presets: style('duration-presets', {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
    gap: t.space.xs,
    width: '100%',
  }),
  preset: style('duration-preset', {
    width: '100%',
    minWidth: 0,
    // The outline group joins items with -1px margins; in a grid that shifts rows out of line.
    marginInlineStart: 0,
    marginBlockStart: 0,
    paddingInline: t.space.xxs,
    whiteSpace: 'nowrap',
    fontSize: t.fontSize.md,
    borderRadius: t.radius.md,
    ...solidSelection,
  }),
  skeletonField: style('skeleton-field', {
    display: 'block',
    width: '100%',
    height: t.size.control.lg,
  }),
  skeletonLine: style('skeleton-line', { display: 'block', width: '70%', height: '1rem' }),
  fieldRow: style('field-row', { display: 'flex', flexDirection: 'column', gap: t.space.xs }),
  /** Custom time: the number and its unit side by side, bottoms lined up. */
  amountRow: style('amount-row', {
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) minmax(7.5rem, 9rem)',
    // Room for the input's focus ring between the two.
    gap: t.space.sm,
    alignItems: 'end',
    // Let both controls shrink to their grid cells (the Select has a wide intrinsic width).
    '& > *': { minWidth: 0, width: '100%' },
  }),
  /** While the number is invalid, its focus ring is the danger colour too, not the accent. */
  amountField: style('amount-field', {
    // The input has a wide intrinsic size; keep it (and its focus ring) inside its own cell.
    '& input': { minWidth: 0, width: '100%', boxSizing: 'border-box' },
    '&[data-invalid] :focus-visible, &[data-invalid] :focus, &[data-invalid]:focus-within *:focus':
      {
        outlineColor: `${t.color.tone.danger.foreground}`,
      },
  }),
  /** One collection: the whole row opens its actions. */
  collectionRow: style('collection-row', {
    display: 'flex',
    alignItems: 'center',
    gap: t.space.sm,
    width: '100%',
    minHeight: '3.5rem',
    paddingBlock: t.space.xs,
    border: 'none',
    borderBottom: `${t.borderWidth.default} solid ${t.color.border.subtle}`,
    background: 'transparent',
    color: t.color.text.primary,
    font: 'inherit',
    textAlign: 'start',
    cursor: 'pointer',
    'li:last-child > &': { borderBottom: 'none' },
    '& > svg, & > [data-icon]': { color: t.color.text.secondary, flexShrink: 0 },
    '&:focus-visible': {
      outline: `${t.borderWidth.thick} solid ${t.color.border.focus}`,
      outlineOffset: '2px',
      borderRadius: t.radius.md,
    },
  }),
  collectionCover: style('collection-cover', {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '2.5rem',
    height: '2.5rem',
    borderRadius: t.radius.md,
    overflow: 'hidden',
    backgroundColor: t.color.background.subtle,
    color: t.color.text.secondary,
    '& > img': { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
  }),
  collectionList: style('collection-list', {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    marginBottom: t.space.sm,
  }),
  collectionName: style('collection-name', {
    minWidth: 0,
    flex: '1 1 auto',
    display: 'flex',
    flexDirection: 'column',
  }),
  /** Software update: status on the left, a quiet "Check again" on the right. */
  statusRow: style('status-row', {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: t.space.xs,
    // Centre the 44px button on the first line of the status.
    '& > a, & > button': { flexShrink: 0, marginBlockStart: `calc((1.5rem - 2.75rem) / 2)` },
  }),
  statusText: style('status-text', {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    flex: '1 1 auto',
  }),
  okIcon: style('ok-icon', {
    display: 'grid',
    placeItems: 'center',
    width: '1.25rem',
    height: '1.25rem',
    borderRadius: t.radius.full,
    backgroundColor: t.color.tone.success.background,
    color: t.color.tone.success.foregroundOnBackground,
  }),
  dialogBody: style('dialog-body', { display: 'flex', flexDirection: 'column', gap: t.space.md }),
  dialogActions: style('dialog-actions', {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: t.space.xs,
    flexWrap: 'wrap',
  }),
  releaseNotes: style('release-notes', {
    maxHeight: '12rem',
    overflow: 'auto',
    padding: t.space.sm,
    borderRadius: t.radius.md,
    backgroundColor: t.color.background.subtle,
  }),
  /** White plate behind a QR code so it scans in dark mode too. */
  qr: style('settings-qr', {
    padding: t.space.xs,
    background: '#fff',
    borderRadius: t.radius.md,
    lineHeight: 0,
    flexShrink: 0,
    alignSelf: 'flex-start',
  }),
  /** QR code beside its actions; stacks on narrow phones. */
  qrRow: style('settings-qr-row', {
    display: 'flex',
    flexWrap: 'wrap',
    gap: t.space.md,
    alignItems: 'flex-start',
  }),
  qrActions: style('settings-qr-actions', {
    flex: '1 1 12rem',
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.xs,
  }),
  mono: style('settings-mono', { fontFamily: `${t.fontFamily.mono}`, overflowWrap: 'anywhere' }),
};
