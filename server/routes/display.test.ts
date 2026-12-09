import { describe, it, expect, beforeEach, afterEach } from 'vite-plus/test';
import express from 'express';
import request from 'supertest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createDisplayRouter } from './display';
import { connectedOutput, createRotationStore } from '../display/rotation';

const QUERY = `Screen 0: minimum 320 x 200, current 1920 x 1080, maximum 7680 x 7680
HDMI-1 disconnected (normal left inverted right x axis y axis)
HDMI-2 connected primary 1920x1080+0+0 (normal left inverted right x axis y axis) 509mm x 286mm
   1920x1080     60.00*+
`;

describe('connectedOutput', () => {
  it('returns the first connected output, skipping disconnected ones', () => {
    expect(connectedOutput(QUERY)).toBe('HDMI-2');
  });
  it('returns null when nothing is connected', () => {
    expect(connectedOutput('HDMI-1 disconnected (normal left)\n')).toBeNull();
  });
});

describe('display rotation router', () => {
  let dir: string;
  let file: string;
  let calls: string[][];
  let failRotate: boolean;

  const xrandr = async (args: string[]) => {
    calls.push(args);
    if (args[0] === '--query') return QUERY;
    if (failRotate) throw new Error("Can't open display :0");
    return '';
  };
  const makeApp = () => {
    const app = express();
    app.use('/api', createDisplayRouter({ store: createRotationStore(file), xrandr }));
    return app;
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'display-route-'));
    file = path.join(dir, 'data', 'display.json');
    calls = [];
    failRotate = false;
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('defaults to normal when nothing is saved', async () => {
    const res = await request(makeApp()).get('/api/display/rotation');
    expect(res.body).toEqual({ rotation: 'normal' });
  });

  it('falls back to normal for a corrupt or unknown saved value', async () => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, '{"rotation":"sideways"}');
    expect((await request(makeApp()).get('/api/display/rotation')).body).toEqual({
      rotation: 'normal',
    });
    fs.writeFileSync(file, 'not json');
    expect((await request(makeApp()).get('/api/display/rotation')).body).toEqual({
      rotation: 'normal',
    });
  });

  it('saves the rotation and rotates the connected output', async () => {
    const app = makeApp();
    const res = await request(app).post('/api/display/rotation').send({ rotation: 'left' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ rotation: 'left', applied: true });
    expect(calls).toEqual([['--query'], ['--output', 'HDMI-2', '--rotate', 'left']]);
    expect(JSON.parse(fs.readFileSync(file, 'utf-8'))).toEqual({ rotation: 'left' });
    expect((await request(app).get('/api/display/rotation')).body).toEqual({ rotation: 'left' });
  });

  it('keeps the saved setting when X cannot be reached, and says so', async () => {
    failRotate = true;
    const res = await request(makeApp()).post('/api/display/rotation').send({ rotation: 'right' });
    expect(res.status).toBe(200);
    expect(res.body.applied).toBe(false);
    expect(res.body.details).toContain("Can't open display");
    expect(JSON.parse(fs.readFileSync(file, 'utf-8'))).toEqual({ rotation: 'right' });
  });

  it('rejects anything but the four xrandr rotations without touching the screen', async () => {
    for (const rotation of ['sideways', 90, '', null, 'left; reboot']) {
      const res = await request(makeApp()).post('/api/display/rotation').send({ rotation });
      expect(res.status).toBe(400);
    }
    expect(calls).toEqual([]);
    expect(fs.existsSync(file)).toBe(false);
  });
});
