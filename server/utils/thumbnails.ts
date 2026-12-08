import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

/**
 * Grid thumbnails are square crops, THUMB_SIZE px a side: a 2-column tile on a 3x phone is about
 * 170 css px = 510 device px, so 600 stays sharp without shipping the 1920px original.
 */
export const THUMB_SIZE = 600;

/** Query-string version for the thumbnail URL, so browsers drop thumbnails cached under the old recipe. */
export const THUMB_URL_VERSION = 'sq600';

/** Part of the cache file name; bump it when the thumbnail recipe changes so old files regenerate. */
const THUMB_VARIANT = `sq${THUMB_SIZE}`;

const inFlight = new Map<string, Promise<string>>();

function thumbsDir(dataRoot: string): string {
  return path.join(dataRoot, 'thumbs');
}

/** Where the cached thumbnail for an upload lives (always WebP). */
export function thumbnailPath(dataRoot: string, filename: string): string {
  return path.join(thumbsDir(dataRoot), `${path.parse(filename).name}-${THUMB_VARIANT}.webp`);
}

function isPlainFilename(filename: string): boolean {
  return filename.length > 0 && path.basename(filename) === filename && !filename.startsWith('.');
}

/**
 * Returns the path of a small square-ish WebP thumbnail for `uploads/<filename>`, creating it
 * on first request and reusing it afterwards (regenerated if the original is newer).
 * Concurrent requests for the same file share one sharp job.
 */
export async function getThumbnail(dataRoot: string, filename: string): Promise<string> {
  if (!isPlainFilename(filename)) throw new Error('Invalid filename');
  const source = path.join(dataRoot, 'uploads', filename);
  const target = thumbnailPath(dataRoot, filename);

  // Claim the slot before any await, so overlapping first requests can't start two jobs.
  const pending = inFlight.get(target);
  if (pending) return pending;

  const job = (async () => {
    const sourceStat = await fs.promises.stat(source);
    const targetStat = await fs.promises.stat(target).catch(() => null);
    if (targetStat && targetStat.mtimeMs >= sourceStat.mtimeMs) return target;

    await fs.promises.mkdir(thumbsDir(dataRoot), { recursive: true });
    // Unique per job too, in case another process (a second server) writes the same thumbnail.
    const tmp = `${target}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await sharp(source)
        .rotate()
        // Centre crop to a square (the grid shows square tiles); never upscale small originals.
        .resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: 'cover', withoutEnlargement: true })
        .webp({ quality: 74 })
        .toFile(tmp);
      await fs.promises.rename(tmp, target);
      return target;
    } catch (err) {
      await fs.promises.rm(tmp, { force: true });
      throw err;
    }
  })();
  inFlight.set(target, job);
  try {
    return await job;
  } finally {
    inFlight.delete(target);
  }
}

/** Removes a cached thumbnail, if any (called when the photo is deleted). */
export function removeThumbnail(dataRoot: string, filename: string): void {
  if (!isPlainFilename(filename)) return;
  const prefix = path.parse(filename).name;
  // Current and older recipe variants (`<name>.webp`, `<name>-<variant>.webp`).
  let entries: string[] = [];
  try {
    entries = fs.readdirSync(thumbsDir(dataRoot));
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry === `${prefix}.webp` || (entry.startsWith(`${prefix}-`) && entry.endsWith('.webp'))) {
      fs.rmSync(path.join(thumbsDir(dataRoot), entry), { force: true });
    }
  }
}
