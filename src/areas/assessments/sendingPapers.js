// The question papers this tab is still sending (Phase 1.73, W2): the server knows a paper only when it has all of it, so
// until then this tab alone can say so. Closing the tab would stop them, so the browser asks first.
// Area: assessments

import { askFirst } from '../../services/leaving.js';

let papers = [];
const listeners = new Set();
const ask = (event) => askFirst(event); // its own, so it never takes the wizard's away
function keep(next) {
  papers = next;
  const { window } = globalThis; // none in the tests
  if (papers.length) window?.addEventListener('beforeunload', ask);
  else window?.removeEventListener('beforeunload', ask);
  listeners.forEach((listener) => listener());
}
// Signed out, or in the other space: they still arrive, but nobody else sees them here.
globalThis.window?.addEventListener('mst-session-reset', () => keep([]));

/** The papers on their way, for useSyncExternalStore: what sendPaper returns, the oldest first. */
export const papersOnTheWay = () => papers;
export function onPapers(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * How a request for a reading ended: `{ id, reading }`, accepted, with its first status; `{ id, unsure: true }`, no
 * answer, so it may be there: the page asks by its id and never sends it twice; or `{ id, refused }`, the server's
 * words (or `fallback`), with `successor` when the draft's paper was sent from somewhere else meanwhile: that reading.
 */
export function endOf(id, error, reading, fallback) {
  if (!error) return { id, reading };
  const { status, data } = error.response || {};
  if (!(status >= 400 && status < 500)) return { id, unsure: true };
  const refused = typeof data?.detail === 'string' ? data.detail : fallback;
  return data?.successor ? { id, refused, successor: data.successor } : { id, refused };
}

/**
 * Sends a question paper: `id`, its reading's; `draftId`, the draft it belongs to (none when naming that didn't work);
 * `name`; `files`, the names in it; `retry`, for a failed marking, which is never a draft; `run(signal)`, the request;
 * `refresh()`, which brings the drafts list up to date. It's on its way until the list knows how it ended, so its card
 * never says "No question paper yet" in between.
 * Returns it with `done`, a promise of its end: endOf's answer, or `{ stopped: true }` after stopPaper.
 */
export function sendPaper({ run, refresh, ...paper }) {
  const stop = new AbortController();
  const fallback = 'Documents were not accepted. Check the files and try again.';
  const sent = { ...paper, at: new Date().toISOString(), stop: () => stop.abort() };
  sent.done = run(stop.signal)
    .then(
      (reading) => endOf(paper.id, null, reading),
      (error) => (stop.signal.aborted ? { stopped: true } : endOf(paper.id, error, null, fallback))
    )
    .then(async (end) => {
      await refresh();
      return end;
    });
  keep([...papers, sent]);
  // A moment later, so whoever shows it has gone on first.
  sent.done.then(() => setTimeout(() => keep(papers.filter((one) => one !== sent)), 0));
  return sent;
}

/** Delete on a draft whose paper is on its way: nothing more is sent. Returns whether there was one. */
export function stopPaper(id) {
  const paper = papers.find((one) => one.id === id || one.draftId === id);
  paper?.stop();
  return Boolean(paper);
}
