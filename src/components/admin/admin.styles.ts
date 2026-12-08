import { media, style, t, TAB_BAR_HEIGHT } from '../../theme/typestyles'

const safeLeft = 'env(safe-area-inset-left, 0px)'
const safeRight = 'env(safe-area-inset-right, 0px)'
const safeTop = 'env(safe-area-inset-top, 0px)'
const safeBottom = 'env(safe-area-inset-bottom, 0px)'
const gutter = (side: string) => `max(${t.space.md}, ${side})`

const maxWidth = '80rem'

export const fullWidth = style('full-width', { width: '100%' })

/** Content of a Select option (via `renderOption`): a 44px row on touch screens. */
export const optionRow = style('option-row', {
  display: 'flex',
  alignItems: 'center',
  [media.touch]: { minHeight: `calc(2.75rem - 2 * ${t.space.xs})` },
})

/**
 * Passed to ToastProvider's `className` (it lands on the toast region). Var UI 0.14 has no size
 * token for the toast's dismiss button (22px), so grow it to a 44px target on touch screens.
 */
export const toastRegion = style('toast-region', {
  [media.touch]: {
    '& button': { minWidth: '2.75rem', minHeight: '2.75rem', alignItems: 'center', justifyContent: 'center' },
  },
})

/**
 * Grows a Switch's label to a 44px-tall tap target. The label inherits colour, and Card bodies
 * are secondary text, so set it back to primary.
 */
export const switchTarget = style('switch-target', {
  minHeight: '2.75rem',
  alignItems: 'center',
  color: t.color.text.primary,
})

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
}

// ── Page layout ───────────────────────────────────────────────────────────────

export const page = {
  root: style('page', {
    maxWidth,
    margin: '0 auto',
    paddingTop: t.space.md,
    paddingLeft: gutter(safeLeft),
    paddingRight: gutter(safeRight),
    paddingBottom: `calc(${t.space.xxl} + ${safeBottom})`,
    [media.compact]: {
      // Room for the tab bar, the floating "Add photos" button and the home indicator.
      paddingBottom: `calc(${TAB_BAR_HEIGHT} + 6rem + ${safeBottom})`,
    },
    [media.wide]: { paddingTop: t.space.xl },
  }),
  layout: style('layout', {
    // Phones and tablets show one column; keep it readable on a tablet instead of stretching.
    [media.compact]: { maxWidth: '44rem', margin: '0 auto' },
    [media.tablet]: { maxWidth: '58rem' },
    [media.wide]: {
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr) 23rem',
      gap: t.space.xl,
      alignItems: 'start',
    },
  }),
  aside: style('layout-aside', {
    [media.compact]: { display: 'contents' },
    [media.wide]: {
      display: 'flex',
      flexDirection: 'column',
      gap: t.space.xl,
    },
  }),
  panel: style('panel', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.md,
    minWidth: 0,
    scrollMarginTop: `calc(${t.size.nav.bar} + ${t.space.md})`,
    [media.compact]: {
      '&:not([data-current])': { display: 'none' },
    },
  }),
  /** Slideshow and Frame sections: on a tablet, cards sit in two columns under the heading. */
  settingsPanel: style('settings-panel', {
    [media.tablet]: {
      '&[data-current]': {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
        alignItems: 'start',
      },
      '& > h2, & > [aria-busy]': { gridColumn: '1 / -1' },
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
}

export const connection = {
  banner: style('connection-banner', {
    position: 'sticky',
    top: `calc(${t.size.nav.bar} + ${safeTop})`,
    zIndex: 30,
    marginBottom: t.space.md,
  }),
}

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
})

/** The tab row inside the bar; kept narrow on tablets so tabs don't drift apart. */
export const tabList = style('tab-list', {
  display: 'flex',
  maxWidth: '32rem',
  margin: '0 auto',
})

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
  '&[aria-selected="true"]': { color: t.color.tone.accent.foreground },
  '&[aria-selected="true"]::after': {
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
})

export const fab = style('fab', {
  position: 'fixed',
  zIndex: 39,
  right: gutter(safeRight),
  bottom: `calc(${TAB_BAR_HEIGHT} + ${t.space.md} + ${safeBottom})`,
  boxShadow: `${t.shadow.lg}`,
  [media.wide]: { display: 'none' },
})

// ── Photo grid ────────────────────────────────────────────────────────────────

export const grid = style('photo-grid', {
  listStyle: 'none',
  margin: 0,
  padding: 0,
  display: 'grid',
  gap: t.space.xs,
  gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  '@media (min-width: 23.75rem)': { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' },
  '@media (min-width: 40rem)': { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: t.space.sm },
  [media.tablet]: { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
  '@media (min-width: 80rem)': { gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' },
})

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
    // Offset past the 3px "On TV"/"New" ring, and drawn in the text colour (the theme's focus
    // green is too close to the "On TV" green), so focus stays visible on every tile.
    '&:focus-visible': {
      outline: `3px solid ${t.color.text.primary}`,
      outlineOffset: '5px',
    },
    '&[data-current]': {
      boxShadow: `0 0 0 3px ${t.color.tone.success.background}`,
    },
    '&[data-new]': {
      boxShadow: `0 0 0 3px ${t.color.tone.info.background}`,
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
  hiddenMark: style('tile-hidden', {
    position: 'absolute',
    inset: 0,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.space.xxs,
    color: t.color.text.primary,
    fontSize: t.fontSize.sm,
    fontWeight: t.fontWeight.semibold,
    pointerEvents: 'none',
  }),
  badgeIcon: style('tile-badge-icon', { display: 'inline-flex', alignItems: 'center', gap: t.space.xxs }),
  more: style('tile-more', {
    position: 'absolute',
    right: t.space.xxs,
    bottom: t.space.xxs,
    display: 'grid',
    placeItems: 'center',
    width: '1.75rem',
    height: '1.75rem',
    borderRadius: t.radius.full,
    backgroundColor: 'rgb(0 0 0 / 0.55)',
    color: '#fff',
    pointerEvents: 'none',
  }),
  skeleton: style('tile-skeleton', {
    display: 'block',
    width: '100%',
    aspectRatio: '1',
    borderRadius: t.radius.lg,
  }),
}

// ── Photo sheet ───────────────────────────────────────────────────────────────

export const sheet = {
  // Var UI's bottom drawer has a fixed height; size this one to its content instead.
  popup: style('sheet-popup', {
    '&[data-placement="bottom"]': { height: 'auto', maxHeight: '92dvh' },
  }),
  title: style('sheet-title', {
    minWidth: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  }),
  preview: style('sheet-preview', {
    display: 'block',
    width: '100%',
    height: 'min(30dvh, 16rem)',
    objectFit: 'contain',
    borderRadius: t.radius.lg,
    backgroundColor: t.color.background.subtle,
  }),
  previewHidden: style('sheet-preview-hidden', { opacity: 0.5, filter: 'grayscale(1)' }),
  meta: style('sheet-meta', { display: 'flex', flexDirection: 'column', gap: t.space.xxs, minWidth: 0 }),
  name: style('sheet-name', { overflowWrap: 'anywhere' }),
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
  // Collection membership: full-width toggle rows with a checkbox-like mark.
  collections: style('sheet-collections', {
    display: 'flex',
    flexDirection: 'column',
    gap: t.space.xs,
    width: '100%',
  }),
  collectionItem: style('sheet-collection-item', {
    justifyContent: 'flex-start',
    gap: t.space.sm,
    width: '100%',
    // The group joins its items edge to edge; give each row its own rounded box.
    borderRadius: t.radius.md,
  }),
  collectionCheck: style('sheet-collection-check', {
    display: 'grid',
    placeItems: 'center',
    flexShrink: 0,
    width: '1.25rem',
    height: '1.25rem',
    borderRadius: t.radius.sm,
    border: `${t.borderWidth.thick} solid ${t.color.border.strong}`,
    '&[data-checked]': {
      borderColor: t.color.tone.accent.background,
      backgroundColor: t.color.tone.accent.background,
      color: t.color.tone.accent.foregroundOnBackground,
    },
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
}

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
  actions: style('upload-actions', { display: 'flex', gap: t.space.xs, flexWrap: 'wrap', marginTop: t.space.sm }),
}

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
    paddingInline: t.space.xxs,
    whiteSpace: 'nowrap',
    borderRadius: t.radius.md,
  }),
  skeletonField: style('skeleton-field', { display: 'block', width: '100%', height: t.size.control.lg }),
  skeletonLine: style('skeleton-line', { display: 'block', width: '70%', height: '1rem' }),
  fieldRow: style('field-row', { display: 'flex', flexDirection: 'column', gap: t.space.xs }),
  collectionRow: style('collection-row', {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.space.sm,
    minHeight: '3rem',
    paddingBlock: t.space.xxs,
    borderBottom: `${t.borderWidth.default} solid ${t.color.border.subtle}`,
    '&:last-child': { borderBottom: 'none' },
  }),
  collectionList: style('collection-list', { listStyle: 'none', margin: 0, padding: 0, marginBottom: t.space.sm }),
  collectionName: style('collection-name', { minWidth: 0, display: 'flex', flexDirection: 'column' }),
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
}
