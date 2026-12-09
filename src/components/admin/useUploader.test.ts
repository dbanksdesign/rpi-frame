import { describe, expect, it } from 'vite-plus/test';
import { failureTitle, groupFailures } from './uploadFailures';
import { enqueue, pendingUploads, precheck, TOO_BIG } from './useUploader';

const file = (name: string, type: string, size = 1000) => {
  const f = new File(['x'], name, { type });
  Object.defineProperty(f, 'size', { value: size });
  return f;
};

describe('upload precheck', () => {
  it('accepts the photo types the frame supports', () => {
    expect(precheck(file('a.jpg', 'image/jpeg'))).toBeNull();
    expect(precheck(file('b.PNG', 'image/png'))).toBeNull();
    expect(precheck(file('c.webp', 'image/webp'))).toBeNull();
  });

  it('rejects other files with a reason', () => {
    expect(precheck(file('notes.txt', 'text/plain'))).toBe('Not a JPG, PNG, GIF or WebP photo');
    expect(precheck(file('clip.mov', 'video/quicktime'))).toBe('Not a JPG, PNG, GIF or WebP photo');
  });

  it('rejects files over 10 MB', () => {
    expect(precheck(file('big.jpg', 'image/jpeg', 11 * 1024 * 1024))).toBe('Bigger than 10 MB');
  });
});

describe('upload queue', () => {
  const jpg = (name: string) => file(name, 'image/jpeg');

  it('queues files picked while a batch is still sending behind it', () => {
    const first = enqueue([], [jpg('a.jpg'), jpg('b.jpg')], false, 1);
    const sending = first.map((item, i) =>
      i === 0 ? { ...item, status: 'uploading' as const } : item,
    );
    const next = enqueue(sending, [jpg('c.jpg')], true, 2);
    expect(next.map((i) => i.file.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(next[2].status).toBe('queued');
    expect(new Set(next.map((i) => i.key)).size).toBe(3);
    expect(pendingUploads(next).map((i) => i.file.name)).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
  });

  it('starts a fresh list once the last batch finished', () => {
    const finished = enqueue([], [jpg('a.jpg')], false, 1).map((item) => ({
      ...item,
      status: 'done' as const,
    }));
    expect(enqueue(finished, [jpg('b.jpg')], false, 2).map((i) => i.file.name)).toEqual(['b.jpg']);
  });

  it('marks files the frame would reject as failed straight away, not pending', () => {
    const items = enqueue([], [jpg('a.jpg'), file('notes.txt', 'text/plain')], false, 1);
    expect(pendingUploads(items).map((i) => i.file.name)).toEqual(['a.jpg']);
    expect(items[1]).toMatchObject({ status: 'failed', skipped: true, retryable: false });
  });
});

describe('upload failure summary', () => {
  const failed = (name: string, error: string, retryable = false) =>
    ({
      key: name,
      file: file(name, 'image/jpeg'),
      status: 'failed',
      progress: 0,
      error,
      retryable,
      skipped: false,
    }) as const;

  it('gives one line per reason', () => {
    const groups = groupFailures([
      failed('a.jpg', TOO_BIG),
      failed('b.jpg', TOO_BIG),
      failed('c.jpg', TOO_BIG),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].summary).toBe('3 photos are over 10 MB');
    expect(groups[0].advice).toMatch(/^They need a smaller copy/);
    expect(failureTitle(groups, 0)).toBe('3 photos are over 10 MB');
  });

  it('counts mixed reasons in the title and notes what did upload', () => {
    const groups = groupFailures([
      failed('a.jpg', TOO_BIG),
      failed('b.jpg', 'Connection lost while uploading', true),
    ]);
    expect(groups.map((g) => g.summary)).toEqual([
      '1 photo is over 10 MB',
      '1 photo didn’t reach the frame',
    ]);
    expect(failureTitle(groups, 2)).toBe('2 photos added. 2 photos didn’t upload');
  });
});
