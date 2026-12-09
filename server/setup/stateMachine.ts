import type { NextPhaseInput, SetupPhase } from './types';

export const WIFI_LOSS_MINUTES = 30;

export function nextPhase(input: NextPhaseInput): {
  phase: SetupPhase;
  showOfflineBanner: boolean;
} {
  const { current, wifiUp, minutesWithoutWifi, hasPhotos } = input;

  // Online is enough: Tailscale (remote access) is optional, on the admin page.
  if (wifiUp) return { phase: 'READY', showOfflineBanner: false };

  if (current === 'READY' && hasPhotos && minutesWithoutWifi < WIFI_LOSS_MINUTES) {
    return { phase: 'READY', showOfflineBanner: true };
  }
  return { phase: 'NO_WIFI', showOfflineBanner: false };
}
