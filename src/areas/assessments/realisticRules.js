// Realistic feedback's rules (Phase 1.49): the status as the app reads it, what it allows in the one Download menu, and the
// progress dialog's prepare-then-download loop (SOT-6 frontend). How far it is, in words: progress/feedbackRules.js.
// Area: assessments

import { failedWords, menuWords, stepWords, WORDS as PROGRESS } from './progress/feedbackRules.js';
import { isRunning } from './progress/waitRules.js';

// The six statuses the status route returns (SOT-6 API).
export const STATUSES = ['ready', 'needed', 'preparing', 'interrupted', 'failed', 'unavailable'];

// The Download menu's report items. The others are the marked paper's: 'comments', 'grade', and 'again' ("Redraw the
// red marks"), which redraws the commented paper's handwriting and then downloads it; and 'retry' ("Try again" after
// a failure), which prepares again and downloads nothing.
export const REPORTS = ['pdf', 'docx'];

// The download menu's and the progress dialog's words (SOT-6 frontend, SOT-2 and SOT-4).
export const WORDS = {
  download: 'Download',
  reportPdf: 'Report · PDF',
  reportWord: 'Report · Word',
  comments: 'Marked paper · with comments',
  aiNote: 'Comments on the marked paper are written by AI from your marking.',
  noneWritten: "No written comments on this paper: they're in the report.",
  again: 'Redraw the red marks',
  redrawAsk: "This redraws the marked paper's handwriting (about a minute). Continue?",
  redraw: 'Redraw',
  cancel: 'Cancel',
  grade: 'Marked paper · without comments', // design §5.1 (Phase 1.63): one pair, with and without comments
  checking: 'Checking…',
  noPages: 'No kept pages for this paper',
  notFinal: 'Finish the review first',
  noComments: "Personal comments couldn't be written.",
  noPaper: "Couldn't prepare the marked paper.",
  title: 'Preparing feedback',
  downloading: 'The feedback is ready. Downloading it now…',
  close: 'Close',
  reportDownloaded: 'Report downloaded.',
  paperDownloaded: 'Marked paper downloaded.',
  feedbackReady: 'Feedback ready to download.',
  // The message once a preparation started from the menu is ready, after its dialog was closed.
  ready: (name) => (name ? `Feedback for ${name} is ready` : 'Feedback is ready'),
  tryAgain: 'Try again',
  prepareAll: 'Prepare feedback for all students',
  seeAll: 'See all', // to the page with all students
};

// A status (this route's, or a press's answer) as a student of the one call (readProgress): null while nothing of it is
// known. 'marking' is that call's drawing. 'unavailable' is only a refusal's: the review isn't final, or no pages were kept.
export function entryOf({ status, stage, done, total, reason, hasPaper }) {
  if (status === 'needed') return null;
  const drawing = stage === 'marking';
  const step = { step: drawing ? 'drawing' : 'writing', done, total, wait: null };
  if (status === 'preparing') return { state: 'running', ...step };
  if (status === 'unavailable') return { state: status, hasPaper };
  if (status === 'ready') return { state: status };
  const interrupted = status === 'interrupted';
  return { state: 'failed', drawingOnly: drawing, interrupted, reason: interrupted ? PROGRESS.interrupted : reason };
}

// The progress dialog's words when it stops following. 'error' is a failure that carried no status: its own words are
// the reason. After 'plain' the report was downloaded all the same, without personal comments.
export function stopWords(phase, entry) {
  if (phase === 'error') return entry.reason || WORDS.noPaper;
  if (phase === 'changed') return PROGRESS.changed;
  if (phase === 'unavailable') return entry.hasPaper === false ? WORDS.noPages : WORDS.notFinal;
  return failedWords(entry);
}

// How often the progress dialog looks at the one call's answer, which itself is asked anew every 5 s (progress/useFeedback.js).
export const POLL_MS = 2000;

// The progress dialog's phase for a student's entry: keep following ('preparing'), 'download', or a stop: 'failed',
// 'changed' (a mark, while it was written) or 'unavailable'. For the report a failure still downloads (SOT-2): 'plain'
// when the words weren't written, and the whole report when only the marked paper failed. An interruption stops both.
export function phaseOf(entry, report = false) {
  if (!entry || isRunning(entry)) return 'preparing';
  if (entry.state === 'ready') return 'download';
  if (entry.state === 'failed' && report && !entry.interrupted) return entry.drawingOnly ? 'download' : 'plain';
  return entry.state;
}

// Prepares the student's feedback, follows it until it's ready, then downloads the item. prepare() presses and look()
// reads how it stands, both as entries; download is the service's call (null when nothing downloads: Try again);
// report: whether the item is the report; wait(ms) pauses; onState(entry, phase) shows each step; stopped() is true once
// the dialog has closed, which ends the loop (the job itself keeps going). Returns the last phase: 'downloaded', 'ready'
// (with no download), 'plain' (the report without personal comments), 'failed', 'changed', 'unavailable', 'error' or 'closed'.
export async function runPreparation({ prepare, look, download, report = false, wait, onState, stopped }) {
  try {
    let entry = await prepare();
    for (;;) {
      if (stopped()) return 'closed';
      const phase = phaseOf(entry, report);
      onState(entry, phase);
      if (phase === 'download' || phase === 'plain') {
        if (!download) return 'ready';
        await download();
        return phase === 'plain' ? 'plain' : 'downloaded';
      }
      if (phase !== 'preparing') return phase;
      await wait(POLL_MS);
      if (stopped()) return 'closed';
      entry = await look();
    }
  } catch (error) {
    if (stopped()) return 'closed';
    // A refusal can carry the status that explains it; any other error says what went wrong in its own words.
    const refused = error?.realistic ? entryOf(error.realistic) : null;
    const phase = phaseOf(refused);
    if (phase === 'failed' || phase === 'unavailable') {
      onState(refused, phase);
      return phase;
    }
    onState({ state: 'failed', reason: error?.message || '' }, 'error');
    return 'error';
  }
}

// What a refused press says: why the feedback can't be written now, or the error's own words.
export function pressRefused(error) {
  const refused = error?.realistic ? entryOf(error.realistic) : null;
  return refused?.state === 'unavailable' ? stopWords('unavailable', refused) : error?.message || '';
}

// What the dialog says when it ends well: the report or the marked paper downloaded, or after Try again, that the
// feedback is ready to download from the menu.
export function doneWords(item) {
  if (item === 'retry') return WORDS.feedbackReady;
  return REPORTS.includes(item) ? WORDS.reportDownloaded : WORDS.paperDownloaded;
}

// "Make again" for a paper that isn't ready: the route refuses with that status (needed, interrupted or failed), and
// the paper is then prepared instead (SOT-6 API). makeAgain and prepare are the service's calls.
export async function makeAgainOrPrepare(makeAgain, prepare) {
  try {
    return await makeAgain();
  } catch (error) {
    if (['needed', 'interrupted', 'failed'].includes(error?.realistic?.status)) return prepare();
    throw error;
  }
}

// Feedback that's being written, as the menu reads a status: every item waits, and says how far it is.
export const writingStatus = (entry) => ({
  status: 'preparing',
  hasPaper: entry.total !== 0,
  line: menuWords(entry),
});

const open = (prepares, line = '') => ({ disabled: false, line, prepares });
const shut = (line) => ({ disabled: true, line, prepares: false });

// What each Download menu item shows for a status (null while it loads): whether it's disabled, its second line, and
// whether a click prepares first (the progress dialog), then downloads. `retry` (Try again) and `again` (Redraw the
// red marks) are null when hidden. Redraw shows for every ready paper with kept pages, with an AI layer or not, so a
// paper whose pages all fell back to code-written marks can be drawn again (the Manager, 21 Nov). The report is never
// blocked (SOT-2): before the review is final it's the "Not final yet" version, and after a failure the plain one.
// The marked paper needs kept pages. A ready one says so when code wrote all its pages (the picture model was busy, or
// the paper is long), as such a page has marks and no written comments (QA, 22 Dec).
export function menuItems(state) {
  if (!state) {
    return { pdf: shut(WORDS.checking), docx: shut(''), retry: null, comments: shut(''), again: null, grade: shut('') };
  }
  const paper = (shown) => (state.hasPaper ? shown : shut(WORDS.noPages));
  const items = (report, comments, grade, again = null) => ({
    pdf: report,
    docx: report,
    retry: null,
    comments: paper(comments),
    again: state.hasPaper ? again : null,
    grade: paper(grade),
  });
  if (state.status === 'preparing') {
    const busy = shut(state.line ?? stepWords(entryOf(state)));
    return items(busy, busy, busy);
  }
  if (state.status === 'unavailable') return items(open(false), shut(WORDS.notFinal), shut(WORDS.notFinal));
  if (state.status === 'ready') {
    const line = state.handwriting === false ? WORDS.noneWritten : WORDS.aiNote;
    return items(open(false), open(false, line), open(false), open(true));
  }
  if (state.status !== 'failed') return items(open(true), open(true, WORDS.aiNote), open(true));
  // Failed: the report downloads as it is, and Try again prepares again for every student, with kept pages or not
  // (the marked paper's items prepare again too). Only a failure while marking left the words written, so the report
  // is whole and only the marked paper says it failed.
  if (state.stage === 'marking') {
    const line = `${WORDS.noPaper} ${WORDS.tryAgain}.`;
    return { ...items(open(false), open(true, line), open(true, line)), retry: open(true) };
  }
  const plain = open(false, `${WORDS.noComments} ${WORDS.tryAgain}.`);
  return { ...items(plain, open(true, WORDS.aiNote), open(true)), retry: open(true) };
}

// What a refused download says: the item's own reason when the refusal carries the student's status and that status
// disables the item (it changed since the menu was read); otherwise the error's own words.
export function refusalWords(error, key) {
  const shown = error?.realistic ? menuItems(error.realistic)[key] : null;
  return shown?.disabled && shown.line ? shown.line : error?.message || '';
}

// The status route's answer, made safe to read (SOT-6 API): the stage and pages while preparing (or where a job
// stopped), the reason ('not_final', or a failure's words for users), whether the student has kept pages (a refusal's
// older reason 'no_script' also means none), and whether a ready paper's red marks include AI handwriting (null when
// the route doesn't say).
export function readStatus(data) {
  const reason = typeof data?.reason === 'string' ? data.reason : '';
  return {
    status: STATUSES.includes(data?.status) ? data.status : 'unavailable',
    stage: data?.stage === 'writing' || data?.stage === 'marking' ? data.stage : null,
    done: Number(data?.done) || 0,
    total: Number(data?.total) || 0,
    reason,
    hasPaper: data?.hasPaper !== false && reason !== 'no_script',
    handwriting: typeof data?.handwriting === 'boolean' ? data.handwriting : null,
  };
}

// The prepare-all route's counts, made safe to read (SOT-6 API): every student with marks, those this call queued,
// those already preparing or ready, and those skipped because their review isn't final.
export function readCounts(data) {
  const count = (value) => Math.max(0, Math.trunc(Number(value)) || 0);
  return {
    students: count(data?.students),
    queued: count(data?.queued),
    preparing: count(data?.preparing),
    ready: count(data?.ready),
    notFinal: count(data?.notFinal),
  };
}

// What "Prepare feedback for all students" says when it's done: how many are queued (with those already preparing),
// how many are ready, and how many wait for their review to be finished.
export function preparedWords({ queued, preparing, ready, notFinal }) {
  const coming = queued + preparing;
  const lines = [
    coming ? `Feedback queued for ${coming} student${coming === 1 ? '' : 's'}.` : 'Nothing new to prepare.',
  ];
  if (ready) lines.push(`${ready} ${ready === 1 ? 'is' : 'are'} ready.`);
  if (notFinal) lines.push(`${notFinal} ${notFinal === 1 ? 'needs its' : 'need their'} review finished first.`);
  return lines.join(' ');
}
