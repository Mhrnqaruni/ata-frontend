// What the pages say about feedback that's being written (Phase 1.73, design part 4): on a paper, over all students and in
// their rows, in the window and the menu. It all comes from the one call's answer (useFeedback.js); WaitLine.jsx draws it.
// Area: assessments

import { isRunning, waitNow } from './waitRules.js';

const STATES = ['waiting', 'running', 'ready', 'changed', 'failed'];
const DONE = { state: 'done' };
const STOPPED = { state: 'stopped' };

export const WORDS = {
  leave: 'You can leave this page. It keeps going.',
  close: 'You can close this. The bar stays on the page.',
  ready: "The feedback is ready. You'll find it under Download.",
  readyBefore: 'Feedback ready',
  changed: 'A mark changed after the feedback was written.',
  notDrawn: "The comments couldn't be put on the paper. The report is ready under Download.",
  interrupted: 'It was interrupted on our side.', // the server's own reason, said here for an older one
  tryAgain: 'Try again',
  writeAgain: 'Write it again',
};

// A student's small line in the table, under the status; `warns` puts the yellow sign before it.
const ROWS = {
  waiting: { text: 'Feedback waiting' },
  running: { text: 'Writing feedback' },
  ready: { text: 'Feedback ready' },
  failed: { text: 'Feedback failed', warns: true },
  changed: { text: 'Mark changed since', warns: true },
};

/**
 * The one call's answer, made safe to read: `wait`, the one for all (null when nothing waits or runs), and `students` by
 * their id, { state, step, done, total, drawingOnly, interrupted, reason, wait }. A student without feedback isn't in it.
 */
export function readProgress(data) {
  const students = {};
  for (const [id, row] of Object.entries(data?.students ?? {})) {
    if (!STATES.includes(row?.state)) continue;
    students[id] = {
      state: row.state,
      step: row.step === 'drawing' ? 'drawing' : 'writing',
      done: Number(row.done) || 0,
      total: Number(row.total) || 0,
      drawingOnly: Boolean(row.drawing_only),
      interrupted: Boolean(row.interrupted),
      reason: typeof row.reason === 'string' ? row.reason : '',
      wait: isRunning(row.wait) ? row.wait : null,
    };
  }
  return { wait: isRunning(data?.wait) ? data.wait : null, students };
}

/** What happens to a student's feedback now. The page being drawn is counted from 1. */
export function stepWords({ state, step, done, total }) {
  if (state === 'waiting') return 'The feedback is waiting its turn';
  if (step === 'drawing' && total > 0) return `Putting the comments on page ${Math.min(done + 1, total)} of ${total}`;
  return 'Writing the feedback';
}

/** What went wrong, why, and what is safe. */
export function failedWords({ drawingOnly, interrupted, reason }) {
  if (drawingOnly) return WORDS.notDrawn;
  const what = interrupted ? 'The feedback stopped.' : "The feedback couldn't be written.";
  return [what, reason, 'The marks are safe.'].filter(Boolean).join(' ');
}

/**
 * The line on a student's paper, or null when there's nothing to say: { wait, what, button, costs }. `ran`: it was seen
 * running since the page was opened, so "ready" is news; on a later visit the line under the title says it.
 */
export function paperLine(entry, ran) {
  if (isRunning(entry)) return { wait: entry.wait ?? { state: entry.state }, what: stepWords(entry) };
  if (entry?.state === 'failed') return { wait: STOPPED, what: failedWords(entry), button: WORDS.tryAgain };
  if (entry?.state === 'changed') return { wait: STOPPED, what: WORDS.changed, button: WORDS.writeAgain, costs: 1 };
  return entry?.state === 'ready' && ran ? { wait: DONE, what: WORDS.ready } : null;
}

const areReady = (n) => `${n === 1 ? 'is' : 'are'} ready.`;

// While feedback is written for one student or several. `all` is everybody with a small line in their row, so both count
// the same, and the number stays until the end.
function goingLine(wait, going, ready, all, nameOf) {
  const who = going.length === 1 ? nameOf(going[0]) : `${all} students`;
  const what =
    wait?.state === 'waiting' ? `The feedback for ${who} is waiting its turn` : `Writing the feedback for ${who}`;
  const tail = going.length > 1 && ready ? `. ${ready} ${areReady(ready)}` : '';
  return { wait: wait ?? { state: 'running' }, what: what + tail };
}

// Who couldn't get it, at the end; `again`: the students the button is for.
function failedLine(again, ready, all, nameOf) {
  const what =
    all === 1
      ? `The feedback for ${nameOf(again[0])} couldn't be written.`
      : `${ready} of ${all} ${areReady(ready)} ${again.length} couldn't be written.`;
  const button = again.length === 1 ? WORDS.tryAgain : `Try these ${again.length} again`;
  return { wait: STOPPED, what, button, again };
}

/**
 * The line over all students, or null: { wait, what, button, again }. First what waits or runs, then who couldn't get it,
 * and at last that it's ready, if it was written while the page was open. A mark that changed since is said in that
 * student's row and on their paper, not here. `nameOf(id)` gives the name the page shows. `brief`: without "3 are ready.",
 * for the window that says so itself.
 */
export function classLine({ wait, students }, nameOf, ran, brief = false) {
  const ids = Object.keys(students);
  const those = (...states) => ids.filter((id) => states.includes(students[id].state));
  const going = those('waiting', 'running');
  const ready = those('ready');
  const failed = those('failed');
  if (going.length) {
    return goingLine(wait, going, brief ? 0 : ready.length, ids.length, nameOf);
  }
  if (failed.length) return failedLine(failed, ready.length, ids.length, nameOf);
  if (!ready.length || !ran) return null;
  const who = ready.length === 1 ? nameOf(ready[0]) : `${ready.length} students`;
  return { wait: DONE, what: `The feedback for ${who} is ready.` };
}

// The rows that have a paper, each as [id, its feedback]; `rows` are the results page's own. The rows and the feedback are
// two answers: when a paper goes to a student, or comes back, one of them has its old id a moment longer. Then the one paper
// without feedback and the one feedback without a paper belong together, and nothing on the page blinks.
function papersOf({ students }, rows) {
  const papers = rows.filter((row) => row.status !== 'ABSENT').map((row) => [row.entityId, students[row.entityId]]);
  const without = papers.filter(([, feedback]) => !feedback);
  const left = Object.keys(students).filter((id) => !papers.some(([paper]) => paper === id));
  if (without.length === 1 && left.length === 1) without[0][1] = students[left[0]];
  return papers;
}

// Whether everyone who handed in a paper has feedback.
const allReady = (papers) => papers.length > 0 && papers.every(([, feedback]) => feedback?.state === 'ready');

/** What stands under the assessment's title once everyone has feedback, or ''. */
export function allReadyWords(answer, rows) {
  const papers = papersOf(answer, rows);
  if (!allReady(papers)) return '';
  return papers.length === 1 ? WORDS.readyBefore : `Feedback ready for all ${papers.length} students`;
}

/** Each row's small line, by the student's id. When everyone has feedback, no row says so: the title's line does. */
export function rowLines(answer, rows) {
  const papers = papersOf(answer, rows);
  const everyone = allReady(papers);
  const lines = papers.map(([id, feedback]) => [id, ROWS[feedback?.state]]);
  return Object.fromEntries(lines.filter(([, line]) => line && !(everyone && line === ROWS.ready)));
}

/** The Download menu's line while it's written: "Writing the feedback · about 6 minutes left". */
export function menuWords(entry) {
  const { left } = waitNow(entry.wait);
  return [stepWords(entry), left && left[0].toLowerCase() + left.slice(1)].filter(Boolean).join(' · ');
}

/**
 * The wait for all, counted from the first press this page has seen. When the oldest of several ends, the server counts
 * from the next one's press: the time would fall back, and the bar with it. `at`: when the answer came (ms); `first`:
 * the press as this returned it before, null when nothing ran. Returns [wait, first].
 */
export function fromFirstPress(wait, at, first) {
  if (!wait || !(wait.expected > 0)) return [wait, first];
  const press = Math.min(at - wait.since * 1000, first ?? Infinity);
  const since = (at - press) / 1000;
  return [{ ...wait, since, expected: since + wait.expected - wait.since }, press];
}
