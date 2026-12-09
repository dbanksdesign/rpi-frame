const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

/** "Checked just now", "Checked today at 4:32 PM", "Checked 6 Dec at 4:32 PM". */
export function describeChecked(at: number, now: number = Date.now()): string {
  if (now - at < 60_000) return 'Checked just now';
  const then = new Date(at);
  const sameDay = then.toDateString() === new Date(now).toDateString();
  return `Checked ${sameDay ? 'today' : dayFormat.format(then)} at ${timeFormat.format(then)}`;
}
