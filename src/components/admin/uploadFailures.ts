import { TOO_BIG, UNREADABLE, WRONG_TYPE, type UploadItem } from './useUploader';

export interface FailureGroup {
  /** "3 photos are over 10 MB". */
  summary: string;
  /** What to do about it. */
  advice: string;
  items: UploadItem[];
}

const count = (n: number) => (n === 1 ? '1 photo' : `${n} photos`);
const be = (n: number) => (n === 1 ? 'is' : 'are');

/** Failed uploads grouped by reason, each with one plain line and what to do next. */
export function groupFailures(failed: UploadItem[]): FailureGroup[] {
  const byReason = new Map<string, UploadItem[]>();
  for (const item of failed) {
    const reason =
      item.error === TOO_BIG || item.error === WRONG_TYPE || item.error === UNREADABLE
        ? item.error
        : 'other';
    byReason.set(reason, [...(byReason.get(reason) ?? []), item]);
  }
  const groups: FailureGroup[] = [];
  for (const [reason, items] of byReason) {
    const n = items.length;
    if (reason === TOO_BIG)
      groups.push({
        summary: `${count(n)} ${be(n)} over 10 MB`,
        advice: `${n === 1 ? 'It needs' : 'They need'} a smaller copy: resize on your phone, then add ${n === 1 ? 'it' : 'them'} again.`,
        items,
      });
    else if (reason === WRONG_TYPE)
      groups.push({
        summary: `${count(n)} ${be(n)} not a JPG, PNG, GIF or WebP`,
        advice: 'The frame can only show those kinds of photo.',
        items,
      });
    else if (reason === UNREADABLE)
      groups.push({
        summary: `${count(n)} couldn’t be read`,
        advice: 'The file may be damaged. Try saving it again.',
        items,
      });
    else
      groups.push({
        summary: `${count(n)} didn’t reach the frame`,
        advice: 'Check the frame is on and your phone is on the same WiFi.',
        items,
      });
  }
  return groups;
}

/** The alert's title: the one reason when there's one, else a count. */
export function failureTitle(groups: FailureGroup[], doneCount: number): string {
  const failed = groups.reduce((n, g) => n + g.items.length, 0);
  const lead = groups.length === 1 ? groups[0].summary : `${count(failed)} didn’t upload`;
  return doneCount > 0 ? `${count(doneCount)} added. ${lead}` : lead;
}
