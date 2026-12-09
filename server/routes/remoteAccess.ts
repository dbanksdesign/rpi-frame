import express from 'express';
import type { TailscaleClient } from '../setup/tailscale';

/**
 * Remote access (Tailscale) for the admin page. Optional: the frame works
 * without it; it lets the person who built the frame reach it from elsewhere.
 *   GET  /remote-access        -> { loggedIn, hostname?, tailnetIp? }
 *   POST /remote-access/login  -> { url } to sign in (409 if already connected)
 */
export function createRemoteAccessRouter(tailscale: TailscaleClient): express.Router {
  const router = express.Router();

  router.get('/remote-access', async (_req, res) => {
    res.json(await tailscale.status());
  });

  router.post('/remote-access/login', async (_req, res) => {
    if ((await tailscale.status()).loggedIn) {
      res.status(409).json({ error: 'This frame is already connected to Tailscale' });
      return;
    }
    try {
      res.json({ url: await tailscale.startLogin() });
    } catch (err) {
      console.error(
        '[remote-access] tailscale login failed:',
        err instanceof Error ? err.message : err,
      );
      res.status(502).json({
        error:
          'Could not get a Tailscale sign-in link. Check that the frame is online, then try again.',
      });
    }
  });

  return router;
}
