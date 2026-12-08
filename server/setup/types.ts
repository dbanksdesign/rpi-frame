// Tailscale is optional and set up from the admin page, so WiFi alone makes the frame READY.
export type SetupPhase = 'NO_WIFI' | 'READY';

export interface NextPhaseInput {
  current: SetupPhase;
  wifiUp: boolean;
  internet: boolean;
  minutesWithoutWifi: number;
  hasPhotos: boolean;
}

export interface SetupProgress {
  step: 'starting' | 'retrying' | 'joining';
  seconds: number;
  network?: string;
}

export interface SetupState {
  phase: SetupPhase;
  showOfflineBanner: boolean;
  hotspot?: { ssid: string; password: string };
  /**
   * While NO_WIFI and the setup hotspot is down: what the frame is doing and
   * at most how many seconds until the hotspot is back (0 = any moment), so the
   * screen shows progress instead of instructions that cannot be followed.
   *   starting  first start (waiting for a saved WiFi / Ethernet, then starting)
   *   retrying  hotspot off for a while so NetworkManager can retry the saved WiFi
   *   joining   trying the WiFi just entered on the setup page (`network`)
   */
  progress?: SetupProgress;
  lastError?: string;
  addresses: { mdns: string; tailnet?: string; lan?: string; adminPort: 80 | 3000 };
}
