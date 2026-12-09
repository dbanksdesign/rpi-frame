/**
 * One source for the colour-mode settings: `vite.config.ts` passes them to the `varUiColorMode`
 * plugin (the pre-paint script) and `App` passes them to `DesignSystemProvider`, so the storage
 * key and default can't drift apart. `system` follows the phone's light/dark setting.
 */
export const COLOR_MODE = {
  storageKey: 'frame.colorMode',
  defaultColorMode: 'system',
} as const;
