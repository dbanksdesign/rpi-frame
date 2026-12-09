import { describe, it, expect, afterEach } from 'vite-plus/test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { getThumbnail, removeThumbnail, thumbnailPath, THUMB_SIZE } from './thumbnails';

describe('thumbnails', () => {
  const dirs: string[] = [];
  const dataRoot = async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'thumbs-'));
    dirs.push(d);
    fs.mkdirSync(path.join(d, 'uploads'));
    await sharp({ create: { width: 1600, height: 1200, channels: 3, background: '#336699' } })
      .jpeg()
      .toFile(path.join(d, 'uploads', 'photo.jpg'));
    return d;
  };

  afterEach(() => {
    dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true }));
  });

  it('creates a square WebP crop of THUMB_SIZE', async () => {
    const root = await dataRoot();
    const file = await getThumbnail(root, 'photo.jpg');
    expect(file).toBe(thumbnailPath(root, 'photo.jpg'));
    const meta = await sharp(file).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(THUMB_SIZE);
    expect(meta.height).toBe(THUMB_SIZE);
  });

  it('shares one job between overlapping first requests', async () => {
    const root = await dataRoot();
    const [a, b, c] = await Promise.all([1, 2, 3].map(() => getThumbnail(root, 'photo.jpg')));
    expect(new Set([a, b, c]).size).toBe(1);
    expect((await sharp(a).metadata()).width).toBe(THUMB_SIZE);
    // No temp files left behind.
    expect(fs.readdirSync(path.join(root, 'thumbs'))).toEqual([path.basename(a)]);
  });

  it('versions the cache file name so a recipe change regenerates old thumbnails', () => {
    expect(path.basename(thumbnailPath('/data', 'abc.jpg'))).toBe(`abc-sq${THUMB_SIZE}.webp`);
  });

  it('does not upscale small originals', async () => {
    const root = await dataRoot();
    await sharp({ create: { width: 300, height: 200, channels: 3, background: '#993366' } })
      .png()
      .toFile(path.join(root, 'uploads', 'small.png'));
    const meta = await sharp(await getThumbnail(root, 'small.png')).metadata();
    expect(Math.max(meta.width ?? 0, meta.height ?? 0)).toBeLessThanOrEqual(300);
  });

  it('reuses the cached thumbnail on later requests', async () => {
    const root = await dataRoot();
    const first = await getThumbnail(root, 'photo.jpg');
    const before = fs.statSync(first).mtimeMs;
    const [a, b] = await Promise.all([
      getThumbnail(root, 'photo.jpg'),
      getThumbnail(root, 'photo.jpg'),
    ]);
    expect(a).toBe(first);
    expect(b).toBe(first);
    expect(fs.statSync(first).mtimeMs).toBe(before);
  });

  it('rejects path traversal and missing files', async () => {
    const root = await dataRoot();
    await expect(getThumbnail(root, '../secret.jpg')).rejects.toThrow('Invalid filename');
    await expect(getThumbnail(root, 'missing.jpg')).rejects.toThrow();
  });

  it('removes a cached thumbnail', async () => {
    const root = await dataRoot();
    const file = await getThumbnail(root, 'photo.jpg');
    removeThumbnail(root, 'photo.jpg');
    expect(fs.existsSync(file)).toBe(false);
  });
});
