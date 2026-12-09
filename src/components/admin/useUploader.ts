import { useCallback, useRef, useState } from 'react';

export type UploadStatus = 'queued' | 'uploading' | 'done' | 'failed';

export interface UploadItem {
  key: string;
  file: File;
  status: UploadStatus;
  /** 0–1 for the file currently sending. */
  progress: number;
  error?: string;
  /** Network/server failures can be retried; a wrong file type can't. */
  retryable: boolean;
  /** Rejected before sending (wrong type, too big); not counted in "n of N" progress. */
  skipped: boolean;
  imageId?: string;
}

export const MAX_BYTES = 10 * 1024 * 1024; // matches the server's multer limit
export const TOO_BIG = 'Bigger than 10 MB';
export const WRONG_TYPE = 'Not a JPG, PNG, GIF or WebP photo';
export const UNREADABLE = "Couldn't read this photo";
const ALLOWED = /\.(jpe?g|png|gif|webp)$/i;

/** Reasons the server would reject a file, caught before sending it. */
export function precheck(file: File): string | null {
  const typeOk =
    ALLOWED.test(file.name) && (!file.type || /image\/(jpe?g|png|gif|webp)/i.test(file.type));
  if (!typeOk) return WRONG_TYPE;
  if (file.size > MAX_BYTES) return TOO_BIG;
  return null;
}

function sendFile(file: File, onProgress: (fraction: number) => void): Promise<{ id: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/images/upload');
    xhr.responseType = 'json';
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      const body = xhr.response as { id?: string; error?: string } | null;
      if (xhr.status >= 200 && xhr.status < 300 && body?.id) {
        resolve({ id: body.id });
        return;
      }
      const fail = (message: string, retryable: boolean) =>
        reject(Object.assign(new Error(message), { retryable }));
      if (xhr.status === 413) fail(TOO_BIG, false);
      else if (xhr.status === 400 && body?.error === 'Could not process image file')
        fail(UNREADABLE, false);
      else if (xhr.status >= 500 && !body) fail('The frame rejected this file', true);
      else fail(body?.error ?? 'Upload failed', true);
    };
    xhr.onerror = () =>
      reject(Object.assign(new Error('Connection lost while uploading'), { retryable: true }));
    xhr.ontimeout = xhr.onerror;
    const form = new FormData();
    form.append('image', file);
    xhr.send(form);
  });
}

/**
 * The upload list after picking `files`. Picked while a batch is still sending, they join the
 * queue behind it; picked after it finished, they start a fresh list.
 */
export function enqueue(
  existing: UploadItem[],
  files: File[],
  running: boolean,
  stamp: number,
): UploadItem[] {
  const keep = running ? existing : [];
  const added = files.map((file, i): UploadItem => {
    const problem = precheck(file);
    return {
      key: `${stamp}-${keep.length + i}-${file.name}`,
      file,
      status: problem ? 'failed' : 'queued',
      progress: 0,
      error: problem ?? undefined,
      retryable: !problem,
      skipped: Boolean(problem),
    };
  });
  return [...keep, ...added];
}

/** Files still to send or sending, in order: what the grid shows as placeholder tiles. */
export function pendingUploads(items: UploadItem[]): UploadItem[] {
  return items.filter((item) => item.status === 'queued' || item.status === 'uploading');
}

export interface UploadSummary {
  done: UploadItem[];
  failed: UploadItem[];
}

/**
 * Uploads files one after another, keeps going past failures, and reports per-file results.
 * `onFinished` runs once the queue drains.
 */
export function useUploader(onFinished: (summary: UploadSummary) => void) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const itemsRef = useRef<UploadItem[]>([]);
  const running = useRef(false);
  const finishedRef = useRef(onFinished);
  finishedRef.current = onFinished;

  const commit = (next: UploadItem[]) => {
    itemsRef.current = next;
    setItems(next);
  };
  const patch = (key: string, changes: Partial<UploadItem>) =>
    commit(itemsRef.current.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  const drain = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const next = itemsRef.current.find((item) => item.status === 'queued');
        if (!next) break;
        patch(next.key, { status: 'uploading', progress: 0, error: undefined });
        try {
          const { id } = await sendFile(next.file, (progress) => patch(next.key, { progress }));
          patch(next.key, { status: 'done', progress: 1, imageId: id });
        } catch (err) {
          const e = err as Error & { retryable?: boolean };
          patch(next.key, { status: 'failed', error: e.message, retryable: e.retryable ?? true });
        }
      }
    } finally {
      running.current = false;
    }
    const all = itemsRef.current;
    finishedRef.current({
      done: all.filter((item) => item.status === 'done'),
      failed: all.filter((item) => item.status === 'failed'),
    });
  }, []);

  const start = useCallback(
    (files: File[]) => {
      if (files.length === 0) return;
      commit(enqueue(itemsRef.current, files, running.current, Date.now()));
      void drain();
    },
    [drain],
  );

  const retryFailed = useCallback(() => {
    commit(
      itemsRef.current
        .filter((item) => item.status !== 'done')
        .map((item) =>
          item.status === 'failed' && item.retryable
            ? { ...item, status: 'queued', error: undefined }
            : item,
        ),
    );
    void drain();
  }, [drain]);

  const clear = useCallback(() => {
    if (!running.current) commit([]);
  }, []);

  const busy = items.some((item) => item.status === 'queued' || item.status === 'uploading');
  return { items, busy, start, retryFailed, clear };
}
