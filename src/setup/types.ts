// Mirrors server/setup/types.ts (kept separate on purpose; do not import server code).
export type SetupPhase = 'NO_WIFI' | 'READY';

export interface SetupState {
  phase: SetupPhase;
  showOfflineBanner: boolean;
  hotspot?: { ssid: string; password: string };
  /** NO_WIFI with the hotspot down: what the frame is doing, and at most how many seconds until the hotspot is back. */
  progress?: { step: 'starting' | 'retrying' | 'joining'; seconds: number; network?: string };
  lastError?: string;
  addresses: { mdns: string; tailnet?: string; lan?: string; adminPort: 80 | 3000 };
}
