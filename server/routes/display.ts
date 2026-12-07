import express from 'express';
import path from 'path';
import { getDataRoot } from '../utils/paths';
import {
  applyRotation,
  createRotationStore,
  isRotation,
  ROTATIONS,
  type RotationStore,
  type Xrandr,
} from '../display/rotation';

export interface DisplayRouterOptions {
  store?: RotationStore;
  xrandr?: Xrandr;
}

export function createDisplayRouter(opts: DisplayRouterOptions = {}): express.Router {
  const router = express.Router();
  const store = opts.store ?? createRotationStore(path.join(getDataRoot(), 'data', 'display.json'));
  const json = express.json({ limit: '1kb' });

  router.get('/display/rotation', (_req, res) => {
    res.json({ rotation: store.get() });
  });

  // Saves the setting first (so it applies at the next boot even if X is not
  // reachable right now), then rotates the screen immediately.
  router.post('/display/rotation', json, async (req, res) => {
    const rotation = (req.body as { rotation?: unknown } | undefined)?.rotation;
    if (!isRotation(rotation)) {
      res.status(400).json({ error: `rotation must be one of: ${ROTATIONS.join(', ')}` });
      return;
    }
    try {
      store.set(rotation);
    } catch (err) {
      console.error('Failed to save the display rotation:', err);
      res.status(500).json({ error: 'Failed to save the rotation setting' });
      return;
    }
    try {
      const output = await applyRotation(rotation, opts.xrandr);
      console.log(`✓ Display ${output} rotation: ${rotation}`);
      res.json({ rotation, applied: true });
    } catch (err) {
      const details = err instanceof Error ? err.message : String(err);
      console.error('Failed to rotate the display:', details);
      res.json({ rotation, applied: false, details });
    }
  });

  return router;
}
