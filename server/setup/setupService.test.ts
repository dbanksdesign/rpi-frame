import { describe, it, expect, vi, beforeEach, afterEach, type MockInstance } from 'vite-plus/test';
import express from 'express';
import net from 'net';
import type { Server } from 'http';
import type { AddressInfo } from 'net';
import { createSetupService, type SetupService } from './setupService';
import { createPortalMiddleware } from './portal';
import type { WifiManager } from './nmcli';
import type { TailscaleClient } from './tailscale';

function setup(
  opts: {
    grace?: number;
    savedGrace?: number;
    noSavedGrace?: number;
    retryEveryMs?: number;
    retryWaitMs?: number;
  } = {},
) {
  let t = 1_000_000;
  const f = {
    wifiUp: false,
    tsLoggedIn: false,
    connectError: null as Error | null,
    internet: true,
    photos: false,
    saved: false,
  };
  const wifi = {
    scan: vi.fn(async () => []),
    connect: vi.fn(async () => {
      if (f.connectError) throw f.connectError;
    }),
    startHotspot: vi.fn(async () => {}),
    stopHotspot: vi.fn(async () => {}),
    isConnected: vi.fn(async () => f.wifiUp),
    hasSavedNetwork: vi.fn(async () => f.saved),
  } satisfies WifiManager;
  const tailscale = {
    status: vi.fn(async () =>
      f.tsLoggedIn ? { loggedIn: true, tailnetIp: '100.1.2.3' } : { loggedIn: false },
    ),
    startLogin: vi.fn(async () => 'https://login.tailscale.com/a/abc'),
  } satisfies TailscaleClient;
  const lanFixture = { ip: '192.168.1.20' as string | undefined };
  const adminPort = { value: 80 as 80 | 3000 };
  const hostFixture = { name: 'slateframe' };
  const service = createSetupService({
    wifi,
    tailscale,
    now: () => t,
    hasPhotos: () => f.photos,
    hasInternet: async () => f.internet,
    pollMs: 1000,
    startupGraceMs: opts.grace ?? 0,
    savedNetworkGraceMs: opts.savedGrace,
    noSavedNetworkGraceMs: opts.noSavedGrace,
    retryEveryMs: opts.retryEveryMs,
    retryWaitMs: opts.retryWaitMs,
    getLanAddress: () => lanFixture.ip,
    getAdminPort: () => adminPort.value,
    getHostname: () => hostFixture.name,
  });
  const tick = async (ms = 1000) => {
    t += ms;
    await vi.advanceTimersByTimeAsync(ms);
  };
  // Advance in 1 s steps so the clock and the timers stay in step.
  const advance = async (ms: number) => {
    for (let done = 0; done < ms; done += 1000) await tick(1000);
  };
  return { f, wifi, tailscale, lanFixture, adminPort, hostFixture, service, tick, advance };
}

describe('setupService', () => {
  let errSpy: MockInstance<typeof console.error>;
  beforeEach(() => {
    vi.useFakeTimers();
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    errSpy.mockRestore();
  });

  it('starts hotspot with random password in NO_WIFI and the portal goes live', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    expect(s.service.getState().phase).toBe('NO_WIFI');
    expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
    const [ssid, pw] = s.wifi.startHotspot.mock.calls[0] as unknown as [string, string];
    expect(ssid).toBe('SlateFrame-Setup');
    expect(pw).toMatch(/^[A-HJ-KM-NP-Za-km-z2-9]{10}$/);
    expect(s.service.getState().hotspot).toEqual({ ssid, password: pw });
    expect(s.service.isHotspotUp()).toBe(true);
    await s.tick(5000);
    expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
    expect(s.service.getState().hotspot?.password).toBe(pw);
    s.service.stop();
  });

  it('does not start hotspot during startup grace', async () => {
    const s = setup({ grace: 60000, noSavedGrace: 60000 });
    s.service.start();
    await s.tick(30000);
    expect(s.service.getState().phase).toBe('NO_WIFI');
    expect(s.service.getState().hotspot).toBeUndefined();
    expect(s.wifi.startHotspot).not.toHaveBeenCalled();
    await s.tick(31000);
    expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
    s.service.stop();
  });

  it('never starts the hotspot while online (e.g. Ethernet: isConnected() is true)', async () => {
    const s = setup();
    s.f.wifiUp = true;
    s.service.start();
    await s.tick(120_000);
    expect(s.wifi.startHotspot).not.toHaveBeenCalled();
    expect(s.service.getState().hotspot).toBeUndefined();
    expect(s.service.getState().phase).not.toBe('NO_WIFI');
    s.service.stop();
  });

  it('stops hotspot and portal when leaving NO_WIFI', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    s.f.wifiUp = true;
    await s.tick();
    expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1);
    expect(s.service.isHotspotUp()).toBe(false);
    expect(s.service.getState().hotspot).toBeUndefined();
    expect(s.service.getState().phase).toBe('READY');
    s.service.stop();
  });

  it('no saved WiFi (new or handed-off frame): hotspot after a short wait, with a countdown', async () => {
    const s = setup({ grace: 60_000 }); // default noSavedGrace: 15 s
    s.service.start();
    await s.tick();
    const first = s.service.getState();
    expect(first.hotspot).toBeUndefined();
    expect(first.progress?.step).toBe('starting');
    expect(first.progress!.seconds).toBeGreaterThan(10);
    expect(first.progress!.seconds).toBeLessThanOrEqual(15);
    await s.advance(10_000);
    expect(s.service.getState().progress!.seconds).toBeLessThanOrEqual(5);
    expect(s.wifi.startHotspot).not.toHaveBeenCalled();
    await s.advance(6_000);
    expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
    expect(s.service.getState().hotspot).toBeDefined();
    expect(s.service.getState().progress).toBeUndefined();
    s.service.stop();
  });

  it('the setup page lists the networks seen before the hotspot started, not the hotspot', async () => {
    const s = setup();
    s.wifi.scan.mockResolvedValueOnce([
      { ssid: 'Home', signal: 80, secured: true },
      { ssid: 'SlateFrame-Setup', signal: 99, secured: true },
      { ssid: 'Cafe', signal: 40, secured: false },
    ] as never);
    s.service.start();
    await s.tick();
    expect(s.service.isHotspotUp()).toBe(true);
    // With the hotspot up a live scan only sees the hotspot: it must not be used.
    s.wifi.scan.mockResolvedValue([
      { ssid: 'SlateFrame-Setup', signal: 99, secured: true },
    ] as never);
    const scansBefore = s.wifi.scan.mock.calls.length;
    expect(await s.service.scanNetworks()).toEqual([
      { ssid: 'Home', signal: 80, secured: true },
      { ssid: 'Cafe', signal: 40, secured: false },
    ]);
    expect(s.wifi.scan.mock.calls.length).toBe(scansBefore);
    s.service.stop();
  });

  it('a rescan that sees nothing keeps the earlier list (Bugbot #4)', async () => {
    const s = setup();
    s.wifi.scan.mockResolvedValueOnce([{ ssid: 'Home', signal: 80, secured: true }] as never);
    s.service.start();
    await s.tick();
    // A failed join restarts the hotspot; the radio has not seen anything yet.
    s.wifi.scan.mockResolvedValue([
      { ssid: 'SlateFrame-Setup', signal: 99, secured: true },
    ] as never);
    s.f.connectError = new Error('Could not connect — check the password');
    await s.service.submitWifi('Home', 'wrong', false);
    expect(s.service.isHotspotUp()).toBe(true);
    expect(await s.service.scanNetworks()).toEqual([{ ssid: 'Home', signal: 80, secured: true }]);
    s.service.stop();
  });

  it('while joining the entered WiFi the screen says so, until the frame is seen online', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    let finish!: () => void;
    s.wifi.connect.mockImplementationOnce(() => new Promise<void>((r) => (finish = r)));
    const job = s.service.submitWifi('Home WiFi', 'pw', false);
    await vi.advanceTimersByTimeAsync(0);
    const during = s.service.getState();
    expect(during.hotspot).toBeUndefined();
    expect(during.progress).toMatchObject({ step: 'joining', network: 'Home WiFi' });
    expect(during.progress!.seconds).toBeGreaterThan(50);
    finish();
    await job;
    expect(s.service.getState().progress?.step).toBe('joining'); // not "starting" while the poll catches up
    s.f.wifiUp = true;
    await s.tick();
    expect(s.service.getState().phase).toBe('READY');
    expect(s.service.getState().progress).toBeUndefined();
    s.service.stop();
  });

  it('a new join attempt clears the previous error', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    s.f.connectError = new Error('Could not connect — check the password');
    await s.service.submitWifi('Home', 'wrong', false);
    expect(s.service.getState().lastError).toBeDefined();
    let finish!: () => void;
    s.wifi.connect.mockImplementationOnce(() => new Promise<void>((r) => (finish = r)));
    s.f.connectError = null;
    const job = s.service.submitWifi('Home', 'right', false);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.service.getState().lastError).toBeUndefined();
    finish();
    await job;
    s.service.stop();
  });

  it('scans live while the hotspot is down', async () => {
    const s = setup({ grace: 60_000, noSavedGrace: 60_000 });
    s.service.start();
    await s.tick();
    s.wifi.scan.mockResolvedValueOnce([{ ssid: 'Home', signal: 80, secured: true }] as never);
    expect(await s.service.scanNetworks()).toEqual([{ ssid: 'Home', signal: 80, secured: true }]);
    s.service.stop();
  });

  it('uses a new password for a new hotspot session', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    const first = s.service.getState().hotspot!.password;
    s.f.wifiUp = true;
    await s.tick();
    s.f.wifiUp = false;
    await s.tick();
    const second = s.service.getState().hotspot?.password;
    expect(second).toBeDefined();
    expect(second).not.toBe(first);
    s.service.stop();
  });

  it('submitWifi failure sets lastError and restarts hotspot with same password', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    const pw = s.service.getState().hotspot!.password;
    s.f.connectError = new Error('Could not join that WiFi network');
    await s.service.submitWifi('Home', 'secret-pass', false);
    expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1);
    expect(s.wifi.connect).toHaveBeenCalledWith('Home', 'secret-pass', false);
    expect(s.wifi.startHotspot).toHaveBeenCalledTimes(2);
    expect(s.wifi.startHotspot).toHaveBeenLastCalledWith('SlateFrame-Setup', pw);
    const state = s.service.getState();
    expect(state.lastError).toBe('Could not join that WiFi network');
    expect(state.hotspot?.password).toBe(pw);
    expect(JSON.stringify(state)).not.toContain('secret-pass');
    s.service.stop();
  });

  it('submitWifi success clears lastError', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    s.f.connectError = new Error('bad');
    await s.service.submitWifi('Home', 'x', false);
    expect(s.service.getState().lastError).toBe('bad');
    s.f.connectError = null;
    await s.service.submitWifi('Home', 'x', false);
    expect(s.service.getState().lastError).toBeUndefined();
    s.service.stop();
  });

  it('online is READY without Tailscale; setup never starts a Tailscale login', async () => {
    const s = setup();
    s.f.wifiUp = true;
    s.service.start();
    await s.tick();
    await s.tick(5000);
    expect(s.service.getState().phase).toBe('READY');
    expect(s.tailscale.startLogin).not.toHaveBeenCalled();
    expect(s.service.getState().addresses).toEqual({
      mdns: 'slateframe.local',
      lan: '192.168.1.20',
      adminPort: 80,
    });
    s.f.tsLoggedIn = true; // connected later from the admin page
    await s.tick();
    expect(s.service.getState().addresses).toEqual({
      mdns: 'slateframe.local',
      tailnet: '100.1.2.3',
      lan: '192.168.1.20',
      adminPort: 80,
    });
    s.service.stop();
  });

  it('survives adapter failures', async () => {
    const s = setup();
    s.wifi.isConnected.mockRejectedValue(new Error('no nmcli'));
    s.service.start();
    await s.tick();
    await s.tick();
    expect(s.service.getState().phase).toBe('NO_WIFI');
    s.service.stop();
  });

  it('does not drop a submit that arrives mid-poll; submits run in order after the poll', async () => {
    const s = setup();
    let release!: (v: boolean) => void;
    s.wifi.isConnected.mockImplementationOnce(() => new Promise<boolean>((r) => (release = r)));
    s.service.start(); // first poll is held on isConnected
    const p1 = s.service.submitWifi('First', 'pw1', false);
    const p2 = s.service.submitWifi('Second', 'pw2', false);
    await Promise.resolve();
    expect(s.wifi.connect).not.toHaveBeenCalled();
    release(false);
    await vi.advanceTimersByTimeAsync(0);
    await p1;
    await p2;
    expect(s.wifi.connect).toHaveBeenNthCalledWith(1, 'First', 'pw1', false);
    expect(s.wifi.connect).toHaveBeenNthCalledWith(2, 'Second', 'pw2', false);
    s.service.stop();
  });

  it('polls skip while a submit is pending', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    let release!: () => void;
    s.wifi.connect.mockImplementationOnce(() => new Promise<void>((r) => (release = r)));
    const p = s.service.submitWifi('Home', 'pw', false);
    await vi.advanceTimersByTimeAsync(0);
    const calls = s.wifi.isConnected.mock.calls.length;
    await s.tick(5000);
    expect(s.wifi.isConnected.mock.calls.length).toBe(calls);
    release();
    await p;
    s.service.stop();
  });

  it('logs one line with adapter name and message per failure', async () => {
    const lineFor = (name: string) =>
      errSpy.mock.calls.map((c) => String(c[0])).filter((l) => l.includes(name));

    const a = setup();
    a.wifi.isConnected.mockRejectedValueOnce(new Error('isc boom'));
    a.service.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(errSpy.mock.calls.every((c) => c.length === 1)).toBe(true);
    expect(lineFor('wifi.isConnected')).toHaveLength(1);
    expect(lineFor('wifi.isConnected')[0]).toContain('isc boom');
    a.service.stop();

    errSpy.mockClear();
    const b = setup();
    b.wifi.startHotspot.mockRejectedValueOnce(new Error('hs boom'));
    b.service.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lineFor('wifi.startHotspot')).toHaveLength(1);
    expect(lineFor('wifi.startHotspot')[0]).toContain('hs boom');
    b.service.stop();

    errSpy.mockClear();
    const c = setup();
    c.f.wifiUp = true;
    c.tailscale.status.mockRejectedValueOnce(new Error('st boom'));
    c.service.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lineFor('tailscale.status')).toHaveLength(1);
    expect(lineFor('tailscale.status')[0]).toContain('st boom');
    c.service.stop();

    errSpy.mockClear();
    const e = setup();
    e.wifi.scan.mockRejectedValueOnce(new Error('scan boom'));
    expect(await e.service.scanNetworks()).toEqual([]);
    expect(lineFor('wifi.scan')).toHaveLength(1);
    expect(lineFor('wifi.scan')[0]).toContain('scan boom');

    errSpy.mockClear();
    const g = setup();
    g.f.wifiUp = true;
    const hi = vi.fn(async () => {
      throw new Error('net boom');
    });
    const svc = createSetupService({
      wifi: g.wifi,
      tailscale: g.tailscale,
      now: () => 0,
      hasPhotos: () => false,
      hasInternet: hi,
      pollMs: 1000,
      startupGraceMs: 0,
    });
    svc.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(lineFor('hasInternet')).toHaveLength(1);
    expect(lineFor('hasInternet')[0]).toContain('net boom');
    svc.stop();
  });

  it('never logs the typed password', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    s.f.connectError = new Error('Could not join that WiFi network');
    await s.service.submitWifi('Home', 'hunter2-typed', false);
    for (const c of errSpy.mock.calls) expect(String(c[0])).not.toContain('hunter2-typed');
    s.service.stop();
  });

  it('stop clears timers and closes portal', async () => {
    const s = setup();
    s.service.start();
    await s.tick();
    expect(s.service.isHotspotUp()).toBe(true);
    s.service.stop();
    expect(s.service.isHotspotUp()).toBe(false);
    const calls = s.wifi.isConnected.mock.calls.length;
    await s.tick(10000);
    expect(s.wifi.isConnected.mock.calls.length).toBe(calls);
  });

  describe('after a power cut (saved WiFi profile, router still down)', () => {
    it('boots into READY + banner when photos exist; NO_WIFI and hotspot only after 30 min', async () => {
      const s = setup({ grace: 60_000 });
      s.f.saved = true;
      s.f.photos = true;
      s.service.start();
      await s.tick();
      expect(s.service.getState()).toMatchObject({ phase: 'READY', showOfflineBanner: true });
      await s.advance(28 * 60_000);
      expect(s.service.getState().phase).toBe('READY');
      expect(s.wifi.startHotspot).not.toHaveBeenCalled();
      await s.advance(3 * 60_000);
      expect(s.service.getState().phase).toBe('NO_WIFI');
      expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
      expect(s.wifi.hasSavedNetwork).toHaveBeenCalled();
      s.service.stop();
    });

    it('boots with photos and the router back: READY, banner gone (Tailscale not needed)', async () => {
      const s = setup();
      s.f.saved = true;
      s.f.photos = true;
      s.service.start();
      await s.tick();
      expect(s.service.getState().phase).toBe('READY');
      s.f.wifiUp = true;
      await s.tick();
      expect(s.service.getState()).toMatchObject({ phase: 'READY', showOfflineBanner: false });
      s.service.stop();
    });

    it('with a saved network but no photos the hotspot waits 5 minutes, not 60 s', async () => {
      const s = setup({ grace: 60_000 });
      s.f.saved = true;
      s.service.start();
      await s.advance(4 * 60_000 + 50_000);
      expect(s.service.getState().phase).toBe('NO_WIFI');
      expect(s.wifi.startHotspot).not.toHaveBeenCalled();
      await s.advance(15_000);
      expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
      s.service.stop();
    });

    it('if NetworkManager cannot say whether WiFi is saved, the short wait is not assumed (Bugbot #4)', async () => {
      const s = setup({ grace: 60_000, savedGrace: 5 * 60_000 });
      s.f.saved = true;
      s.wifi.hasSavedNetwork.mockRejectedValueOnce(new Error('nmcli not ready'));
      s.service.start();
      await s.advance(20_000);
      // Not the 15 s no-saved-WiFi wait; once nmcli answers, the saved-WiFi wait applies.
      expect(s.wifi.startHotspot).not.toHaveBeenCalled();
      await s.advance(60_000);
      expect(s.wifi.startHotspot).not.toHaveBeenCalled();
      expect(s.wifi.hasSavedNetwork.mock.calls.length).toBeGreaterThanOrEqual(2);
      s.service.stop();
    });

    it('without a saved network: hotspot after the startup grace, no retries', async () => {
      const s = setup({ grace: 60_000, noSavedGrace: 60_000 });
      s.f.photos = true;
      s.service.start();
      await s.advance(59_000);
      expect(s.wifi.startHotspot).not.toHaveBeenCalled();
      expect(s.service.getState().phase).toBe('NO_WIFI');
      await s.advance(2_000);
      expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
      await s.advance(12 * 60_000);
      expect(s.wifi.stopHotspot).not.toHaveBeenCalled();
      expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
      s.service.stop();
    });
  });

  describe('hotspot retry while a saved network exists', () => {
    it('drops the hotspot every 5 minutes; when the saved WiFi joins, the phase leaves NO_WIFI', async () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const s = setup({ savedGrace: 0 });
      s.f.saved = true;
      s.service.start();
      await s.tick();
      expect(s.service.isHotspotUp()).toBe(true);
      await s.advance(4 * 60_000);
      expect(s.wifi.stopHotspot).not.toHaveBeenCalled();
      await s.advance(61_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1);
      expect(s.service.isHotspotUp()).toBe(false);
      expect(s.service.getState().hotspot).toBeUndefined();
      // Bugbot #4: the screen explains the retry and when the setup network returns.
      const during = s.service.getState().progress!;
      expect(during.step).toBe('retrying');
      expect(during.seconds).toBeGreaterThan(30);
      expect(during.seconds).toBeLessThanOrEqual(45);
      expect(
        logSpy.mock.calls.filter((c) => String(c[0]).includes('[setup] retrying the saved WiFi')),
      ).toHaveLength(1);
      s.f.wifiUp = true; // the router is back: NetworkManager autoconnects
      await s.tick();
      // Bugbot #4 (low): never a "starting the setup network" flash after a retry that worked.
      expect(s.service.getState().progress?.step).not.toBe('starting');
      await s.advance(3_000);
      expect(s.service.getState().phase).toBe('READY');
      expect(s.service.getState().progress).toBeUndefined();
      expect(s.wifi.startHotspot).toHaveBeenCalledTimes(1);
      expect(s.service.isHotspotUp()).toBe(false);
      logSpy.mockRestore();
      s.service.stop();
    });

    it('a failed retry restores the hotspot after ~45 s with the SAME password', async () => {
      const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
      const s = setup({ savedGrace: 0 });
      s.f.saved = true;
      s.service.start();
      await s.tick();
      const pw = s.service.getState().hotspot!.password;
      await s.advance(5 * 60_000 + 1_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1);
      expect(s.service.isHotspotUp()).toBe(false);
      await s.advance(40_000);
      expect(s.service.isHotspotUp()).toBe(false);
      await s.advance(8_000);
      expect(s.service.isHotspotUp()).toBe(true);
      expect(s.wifi.startHotspot).toHaveBeenCalledTimes(2);
      expect(s.wifi.startHotspot).toHaveBeenLastCalledWith('SlateFrame-Setup', pw);
      expect(s.service.getState().hotspot?.password).toBe(pw);
      expect(s.service.getState().phase).toBe('NO_WIFI');
      // and it tries again 5 minutes later
      await s.advance(5 * 60_000 + 1_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(2);
      logSpy.mockRestore();
      s.service.stop();
    });

    it('never retries while a portal submit is pending', async () => {
      const s = setup({ savedGrace: 0 });
      s.f.saved = true;
      s.service.start();
      await s.tick();
      let release!: () => void;
      s.wifi.connect.mockImplementationOnce(
        () => new Promise<void>((_r, rej) => (release = () => rej(new Error('bad')))),
      );
      const p = s.service.submitWifi('Home', 'pw', false);
      await vi.advanceTimersByTimeAsync(0);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1); // the submit's own stop
      await s.advance(6 * 60_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1);
      release();
      await p;
      expect(s.service.isHotspotUp()).toBe(true);
      s.service.stop();
    });

    it('no retry without a saved network', async () => {
      const s = setup();
      s.service.start();
      await s.tick();
      await s.advance(11 * 60_000);
      expect(s.wifi.stopHotspot).not.toHaveBeenCalled();
      expect(s.service.isHotspotUp()).toBe(true);
      s.service.stop();
    });
  });

  describe('hotspot retry vs. someone using the setup page', () => {
    // Real HTTP through the portal middleware; only the service's timers are faked.
    let server: Server | null = null;
    let logSpy: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
      vi.useRealTimers();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
      logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    });
    afterEach(() => {
      server?.close();
      server?.closeAllConnections();
      server = null;
      logSpy.mockRestore();
    });

    async function portal(service: SetupService) {
      const app = express();
      app.use(createPortalMiddleware(service));
      const srv = app.listen(0, '127.0.0.1');
      server = srv;
      await new Promise((r) => srv.once('listening', r));
      return `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    }
    const json = { 'content-type': 'application/json' };
    /**
     * GET with an explicit Host header (fetch cannot set one). null sends an HTTP/1.0
     * request with no Host header at all (Node answers 400 to HTTP/1.1 without one).
     */
    function getWithHost(
      base: string,
      path: string,
      host: string | null,
    ): Promise<{ status: number; body: string }> {
      const u = new URL(base);
      return new Promise((resolve, reject) => {
        const sock = net.connect(Number(u.port), u.hostname, () => {
          sock.write(
            host === null
              ? `GET ${path} HTTP/1.0\r\n\r\n`
              : `GET ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`,
          );
        });
        let raw = '';
        sock.setEncoding('utf8');
        sock.on('data', (c) => (raw += c));
        sock.on('error', reject);
        sock.on('end', () => {
          const status = Number(/^HTTP\/1\.[01] (\d{3})/.exec(raw)?.[1] ?? 0);
          resolve({ status, body: raw.slice(raw.indexOf('\r\n\r\n') + 4) });
        });
      });
    }
    const requests: Record<string, (base: string) => Promise<{ status: number }>> = {
      'GET / (Host 10.42.0.1)': (b) => getWithHost(b, '/', '10.42.0.1'),
      'GET / (Host 10.42.0.1:80)': (b) => getWithHost(b, '/', '10.42.0.1:80'),
      'GET /networks': (b) => fetch(b + '/networks'),
      'POST /wifi (invalid)': (b) =>
        fetch(b + '/wifi', { method: 'POST', headers: json, body: JSON.stringify({ ssid: '' }) }),
      'POST /wifi (malformed)': (b) =>
        fetch(b + '/wifi', { method: 'POST', headers: json, body: '{"ssid":' }),
    };

    for (const [name, send] of Object.entries(requests)) {
      it(`${name} postpones the retry until the activity is older than the interval`, async () => {
        const s = setup({ savedGrace: 0 });
        s.f.saved = true;
        const base = await portal(s.service);
        s.service.start();
        await s.tick(); // hotspot up
        expect(s.service.isHotspotUp()).toBe(true);
        await s.advance(4 * 60_000 + 30_000);
        expect((await send(base)).status).toBeLessThan(500);
        // the 5-minute mark of the hotspot passes: no retry while the page is in use
        await s.advance(60_000);
        expect(s.wifi.stopHotspot).not.toHaveBeenCalled();
        expect(s.service.isHotspotUp()).toBe(true);
        await s.advance(3 * 60_000 + 50_000); // activity 4:50 old
        expect(s.wifi.stopHotspot).not.toHaveBeenCalled();
        await s.advance(15_000); // now older than 5 min
        expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1);
        expect(s.service.isHotspotUp()).toBe(false);
        s.service.stop();
      });
    }

    it('GET / under any other Host (or none) does NOT postpone the retry', async () => {
      const s = setup({ savedGrace: 0 });
      s.f.saved = true;
      const base = await portal(s.service);
      s.service.start();
      await s.tick();
      for (let i = 0; i < 9; i++) {
        await s.advance(30_000);
        for (const host of ['example.com', 'captive.apple.com', null]) {
          expect((await getWithHost(base, '/', host)).status).toBe(200);
        }
        expect((await fetch(base + '/')).status).toBe(200);
      }
      expect(s.wifi.stopHotspot).not.toHaveBeenCalled(); // 4:31: the page was served all along
      await s.advance(31_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1); // the retry, on time
      s.service.stop();
    });

    it('captive-portal probes and unknown paths do NOT postpone the retry', async () => {
      const s = setup({ savedGrace: 0 });
      s.f.saved = true;
      const base = await portal(s.service);
      s.service.start();
      await s.tick();
      const probes = [
        '/generate_204',
        '/gen_204',
        '/hotspot-detect.html',
        '/library/test/success.html',
        '/connecttest.txt',
        '/ncsi.txt',
        '/whatever',
      ];
      for (let i = 0; i < 9; i++) {
        await s.advance(30_000);
        for (const p of probes)
          expect((await fetch(base + p, { redirect: 'manual' })).status).toBe(302);
      }
      expect(s.wifi.stopHotspot).not.toHaveBeenCalled(); // 4:31: probes went through the live portal
      await s.advance(31_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(1); // the retry, on time
      s.service.stop();
    });

    it("activity from an earlier hotspot session does not postpone the next session's first retry", async () => {
      const s = setup({ savedGrace: 0 });
      s.f.saved = true;
      const base = await portal(s.service);
      s.service.start();
      await s.tick();
      const firstPw = s.service.getState().hotspot!.password;
      await s.advance(4 * 60_000 + 50_000);
      await getWithHost(base, '/', '10.42.0.1');
      s.f.wifiUp = true; // the session ends
      await s.advance(2_000);
      expect(s.service.isHotspotUp()).toBe(false);
      s.f.wifiUp = false; // and a new one starts straight away
      await s.advance(2_000);
      expect(s.service.isHotspotUp()).toBe(true);
      expect(s.service.getState().hotspot!.password).not.toBe(firstPw);
      const stops = s.wifi.stopHotspot.mock.calls.length;
      await s.advance(4 * 60_000 + 55_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(stops);
      await s.advance(8_000);
      expect(s.wifi.stopHotspot).toHaveBeenCalledTimes(stops + 1); // the retry, on time
      s.service.stop();
    });
  });

  it('the mDNS name comes from the hostname (<name>.local)', () => {
    const s = setup();
    s.hostFixture.name = 'kitchen-frame';
    expect(s.service.getState().addresses.mdns).toBe('kitchen-frame.local');
    s.hostFixture.name = 'Kitchen-Frame.lan';
    expect(s.service.getState().addresses.mdns).toBe('kitchen-frame.local');
    s.hostFixture.name = 'slateframe.local';
    expect(s.service.getState().addresses.mdns).toBe('slateframe.local');
    s.hostFixture.name = '';
    expect(s.service.getState().addresses.mdns).toBe('slateframe.local');
  });

  it('hasPolled() is false until the first poll has completed', async () => {
    const s = setup();
    let release!: (v: boolean) => void;
    s.wifi.isConnected.mockImplementationOnce(() => new Promise<boolean>((r) => (release = r)));
    expect(s.service.hasPolled()).toBe(false);
    s.service.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(s.service.hasPolled()).toBe(false);
    release(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(s.service.hasPolled()).toBe(true);
    s.service.stop();
  });

  it('reports the current LAN address and admin port, recomputed on every getState', () => {
    const s = setup();
    expect(s.service.getState().addresses).toEqual({
      mdns: 'slateframe.local',
      lan: '192.168.1.20',
      adminPort: 80,
    });
    s.lanFixture.ip = '192.168.1.99';
    s.adminPort.value = 3000;
    expect(s.service.getState().addresses).toMatchObject({ lan: '192.168.1.99', adminPort: 3000 });
    s.lanFixture.ip = undefined;
    expect(s.service.getState().addresses.lan).toBeUndefined();
  });
});
