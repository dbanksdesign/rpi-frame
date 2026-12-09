import { IconButton, useColorMode, type ColorMode } from '@var-ui/react';

const NEXT: Record<ColorMode, ColorMode> = { system: 'light', light: 'dark', dark: 'system' };
const LABEL: Record<ColorMode, string> = { system: 'System', light: 'Light', dark: 'Dark' };
const ICON = { system: 'colorModeSystem', light: 'colorModeLight', dark: 'colorModeDark' } as const;

/** Header button for this page's colour scheme (the frame isn't affected). Each press moves on one. */
export function ThemeButton() {
  const { colorMode, setColorMode, colorModeReady } = useColorMode();
  const next = NEXT[colorMode];
  return (
    <IconButton
      size="md"
      appearance="ghost"
      icon={ICON[colorMode]}
      aria-label={`Colour scheme: ${LABEL[colorMode]}. Switch to ${LABEL[next]}`}
      title={`Colour scheme: ${LABEL[colorMode]}`}
      disabled={!colorModeReady}
      onClick={() => setColorMode(next)}
    />
  );
}
