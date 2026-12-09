import { toast, type ToastShowInput } from '@var-ui/react';

/**
 * What a toast is about. A new toast on a topic replaces the previous one, so tapping three
 * presets leaves one "Each photo now shows for…" toast instead of a stack of stale ones.
 */
export type ToastTopic =
  | 'duration'
  | 'playing'
  | 'photo'
  | 'collection'
  | 'upload'
  | 'connection'
  | 'update';

const current = new Map<ToastTopic, string>();

/** Confirmations of a setting the screen already shows; errors stay up longer. */
const SETTING_MS = 2500;

export function notify(topic: ToastTopic, content: ToastShowInput): string {
  dismissTopic(topic);
  const durationMs = content.durationMs ?? (content.tone === 'danger' ? 6000 : SETTING_MS);
  const id = toast.show({ ...content, durationMs });
  if (id) current.set(topic, id);
  return id;
}

export function dismissTopic(topic: ToastTopic): void {
  const previous = current.get(topic);
  if (previous) toast.dismiss(previous);
  current.delete(topic);
}

export const NOT_CONNECTED: ToastShowInput = {
  tone: 'danger',
  title: 'Not connected to the frame',
  description: 'Wait for it to reconnect, then try again.',
};
