// Mirrors server/setup/types.ts (kept separate on purpose; do not import server code).
export type SetupPhase = 'NO_WIFI' | 'READY'

export interface SetupState {
  phase: SetupPhase
  showOfflineBanner: boolean
  hotspot?: { ssid: string; password: string }
  /** NO_WIFI, hotspot not up yet: seconds until it starts (0 = starting now). */
  hotspotStartsInSec?: number
  lastError?: string
  addresses: { mdns: string; tailnet?: string; lan?: string; adminPort: 80 | 3000 }
}
