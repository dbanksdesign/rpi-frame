import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { writeJsonAtomic } from '../utils/atomicJson';

/**
 * Screen rotation, in xrandr's terms. The panel (e.g. the 23" LTM230HL07) is
 * natively landscape; a frame hung portrait needs the picture turned.
 *   normal   landscape
 *   left     picture turned 90° counter-clockwise (panel hung turned clockwise)
 *   right    picture turned 90° clockwise
 *   inverted landscape, upside down
 */
export const ROTATIONS = ['normal', 'left', 'right', 'inverted'] as const;
export type Rotation = (typeof ROTATIONS)[number];

export function isRotation(value: unknown): value is Rotation {
  return typeof value === 'string' && (ROTATIONS as readonly string[]).includes(value);
}

/** Runs xrandr with the given args against the kiosk's X display; resolves stdout. */
export type Xrandr = (args: string[]) => Promise<string>;

export const xrandr: Xrandr = (args) =>
  new Promise((resolve, reject) => {
    execFile(
      'xrandr',
      args,
      // XAUTHORITY comes from the service unit (frame's LightDM cookie).
      { timeout: 10_000, env: { ...process.env, DISPLAY: process.env.DISPLAY || ':0' } },
      (err, stdout, stderr) => {
        if (err) reject(new Error(String(stderr).trim() || err.message));
        else resolve(String(stdout));
      },
    );
  });

/** The first connected output in `xrandr --query` output, e.g. "HDMI-1". */
export function connectedOutput(query: string): string | null {
  for (const line of query.split('\n')) {
    const m = line.match(/^(\S+) connected\b/);
    if (m) return m[1];
  }
  return null;
}

export interface RotationStore {
  get(): Rotation;
  set(rotation: Rotation): void;
}

/**
 * The setting lives in <data>/data/display.json so it survives reboots and the
 * read-only root. start.sh reads the same file to apply it when the kiosk
 * session starts.
 */
export function createRotationStore(file: string): RotationStore {
  return {
    get() {
      try {
        const value = JSON.parse(fs.readFileSync(file, 'utf-8'))?.rotation;
        return isRotation(value) ? value : 'normal';
      } catch {
        return 'normal';
      }
    },
    set(rotation) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      writeJsonAtomic(file, { rotation });
    },
  };
}

/** Rotates the first connected output now. Throws with a readable message. */
export async function applyRotation(rotation: Rotation, run: Xrandr = xrandr): Promise<string> {
  const output = connectedOutput(await run(['--query']));
  if (!output) throw new Error('no connected display found (xrandr --query)');
  await run(['--output', output, '--rotate', rotation]);
  return output;
}
