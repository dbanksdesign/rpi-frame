import { describe, it, expect, vi } from 'vite-plus/test';
import express from 'express';
import request from 'supertest';
import { createRemoteAccessRouter } from './remoteAccess';
import type { TailscaleClient } from '../setup/tailscale';

function makeApp(tailscale: TailscaleClient) {
  const app = express();
  app.use('/api', createRemoteAccessRouter(tailscale));
  return app;
}

describe('remote access router', () => {
  it('reports the Tailscale status', async () => {
    const ts = {
      status: vi.fn(async () => ({
        loggedIn: true,
        hostname: 'slateframe',
        tailnetIp: '100.64.0.7',
      })),
      startLogin: vi.fn(),
    };
    const res = await request(makeApp(ts)).get('/api/remote-access');
    expect(res.body).toEqual({ loggedIn: true, hostname: 'slateframe', tailnetIp: '100.64.0.7' });
  });

  it('returns a sign-in link when not connected', async () => {
    const ts = {
      status: vi.fn(async () => ({ loggedIn: false })),
      startLogin: vi.fn(async () => 'https://login.tailscale.com/a/abc'),
    };
    const res = await request(makeApp(ts)).post('/api/remote-access/login');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ url: 'https://login.tailscale.com/a/abc' });
  });

  it('refuses to start a sign-in when already connected', async () => {
    const ts = { status: vi.fn(async () => ({ loggedIn: true })), startLogin: vi.fn() };
    const res = await request(makeApp(ts)).post('/api/remote-access/login');
    expect(res.status).toBe(409);
    expect(ts.startLogin).not.toHaveBeenCalled();
  });

  it('reports a failed sign-in without leaking the error', async () => {
    const ts = {
      status: vi.fn(async () => ({ loggedIn: false })),
      startLogin: vi.fn(async () => {
        throw new Error('internal detail');
      }),
    };
    const res = await request(makeApp(ts)).post('/api/remote-access/login');
    expect(res.status).toBe(502);
    expect(res.body.error).toContain('Could not get a Tailscale sign-in link');
    expect(JSON.stringify(res.body)).not.toContain('internal detail');
  });
});
