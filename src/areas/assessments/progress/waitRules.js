// The rules of the one line for every wait (Phase 1.73, design part 2): how far its bar is filled, and the words for the
// time that's left. The server says how it stands; the page only counts on between two of its answers (useWait.js).
// Area: assessments

export const LATE = 'Taking longer than usual';
export const RECONNECTING = 'Reconnecting…'; // this page can't reach the server

/** The time that's left, in words: rounded up, in fives above 20 minutes, in hours above two. Never seconds. */
export function leftWords(seconds) {
  if (seconds <= 65) return 'Less than a minute left'; // 5 s more, or a time that swings around 60 s changes its words
  const minutes = Math.ceil(seconds / 60);
  if (minutes > 120) return `About ${Math.round(minutes / 60)} hours left`;
  return `About ${minutes > 20 ? Math.ceil(minutes / 5) * 5 : minutes} minutes left`;
}

/** Whether something still runs, or waits for its turn, so that its line has a bar. */
export const isRunning = (wait) => ['waiting', 'running'].includes(wait?.state);

/**
 * A wait as it stands `passed` seconds after the server's answer.
 *
 * `wait` holds the server's values: `state` ('waiting' or 'running'; a page says 'done' or 'stopped' itself), `step`,
 * `since` (seconds since the teacher pressed), `expected` (seconds in all, its turn included; missing when nobody
 * knows), `late` (the present step has run longer than expected) and `seen` (seconds since the last sign of life; the
 * server alone judges a silence). Where the work can be counted, `done` and `total` come with them. That's truer than the
 * time, so the bar shows it, also when it's late. `before` is the share that the bar has shown already.
 *
 * Returns `runs`; `share`, to be given back as `before` next time; `part`, how far the bar is filled (0 to 1), or null
 * when it only moves, so that it never stands at 99%; and `left`, the words for the time ('' when nobody knows).
 * The bar never goes back: when more time is expected than before, it stands still and only the words change.
 */
export function waitNow(wait, passed = 0, before = 0) {
  if (!isRunning(wait)) return { runs: false, share: 0, part: null, left: '' };
  const since = wait.since + passed;
  const known = wait.expected > 0;
  const late = Boolean(wait.late) || (known && since >= wait.expected);
  const counted = wait.total > 0;
  const share = Math.max(before, counted ? wait.done / wait.total : known ? since / wait.expected : 0);
  return {
    runs: true,
    share,
    part: (counted || (known && !late)) && share < 1 ? share : null,
    left: late ? LATE : known ? leftWords(wait.expected - since) : '',
  };
}
