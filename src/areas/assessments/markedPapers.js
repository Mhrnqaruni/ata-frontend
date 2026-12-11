// The Download marked papers dialog's rules and words (Phase 1.63, R1; design §3.2, §4 and §5.1; SOT-2 and SOT-7): the
// class list as the GET sends it, in the results table's own order, who isn't ready and why, the ticks, the limits and the words.
// Area: assessments

import { sortRows } from '../../utils/tableSort';

// The six statuses the class list sends (SOT-7), as the one-student status route has them.
const STATUSES = ['ready', 'needed', 'preparing', 'interrupted', 'failed', 'unavailable'];

// One file's limits (SOT-2 v3; D35 replaced D20's 100 pages): 80 drawn pages (blank backs don't count), so the slowest
// measured file still finishes inside the server's 300 s, and about 100 MB of the stored scripts. The bytes limit is the
// decimal 100 MB, so the dialog is never more generous than the server.
export const MAX_PAGES = 80;
export const MAX_BYTES = 100_000_000;
const MB = 1_000_000;

// A student who isn't ready is in one of these states, in the well's order: the well's words, then the row's (design §5.1).
const STATES = {
  preparing: ['being prepared', 'Preparing…'],
  needed: ['not prepared', 'Not prepared yet'],
  failed: ["couldn't be prepared", "Couldn't prepare"], // failed, or interrupted: a job silent for 3 minutes
  not_final: ['review not finished', 'Finish the review first'],
  no_pages: ['no kept pages', 'No kept pages'],
  no_marks: ['no marks yet', 'No marks yet'],
};
const ORDER = Object.keys(STATES);

// The dialog's fixed words (design §5.1).
export const WORDS = {
  open: 'Download marked papers',
  title: 'Download marked papers',
  checkingAll: "Checking who's ready…",
  cantCheck: "Couldn't check the papers.",
  tryAgain: 'Try again',
  checkAgain: 'Check again',
  checking: 'Checking…',
  noneReady: 'No marked papers are ready yet.',
  notReady: 'Not ready yet: ',
  paperLegend: 'Marked paper',
  fileLegend: 'File',
  doubleSided: 'For double-sided printing',
  doubleSidedHelp: "Adds a blank page where needed, so no student's paper starts on the back of another's.",
  students: 'Students',
  choose: 'Choose students',
  hide: 'Hide list',
  allReady: 'All ready students',
  notMatched: 'Not matched to the student list', // the results table's own group labels
  inAssessment: 'Students in this assessment',
  overFour: 'Without comments (over 4 pages)',
  cancel: 'Cancel',
  close: 'Close',
  making: 'Making the file…',
  busy: 'Another class download is being prepared. Try again in a minute.',
  fileFailed: "Couldn't make the file. Try again.",
  bookmarks: "The file's bookmarks list everyone in it.",
};

export const VERSIONS = [
  { value: 'comments', label: 'With comments', description: "Adds the AI's written comments to the marks." },
  { value: 'grade', label: 'Without comments', description: 'Just the marks and the grade.' },
];
export const FORMATS = [
  { value: 'pdf', label: 'One PDF to print', description: 'Each student starts on a new page.' },
  { value: 'zip', label: 'Separate files', description: 'A ZIP with one PDF for each student.' },
];

const figure = (n) => Number(n).toLocaleString('en-GB');
const plural = (n, one, many = `${one}s`) => `${figure(n)} ${n === 1 ? one : many}`;
const count = (value) => Math.max(0, Math.trunc(Number(value)) || 0);

/**
 * The class list as the GET sends it (SOT-7), made safe to read: { students: [{ entityId, name, status, reason, pages, bytes,
 * commentsAvailable, hasPaper }] }. `commentsAvailable` is false only when the server says so (a paper over 4 pages), and a
 * paper has kept pages unless it says otherwise (`hasPaper: false` or the reason 'no_script').
 */
export function readPapers(data) {
  const rows = Array.isArray(data?.students) ? data.students : [];
  return {
    students: rows
      .filter((row) => row && row.entityId != null)
      .map((row) => {
        const reason = typeof row.reason === 'string' ? row.reason : '';
        return {
          entityId: String(row.entityId),
          name: typeof row.name === 'string' ? row.name : '',
          status: STATUSES.includes(row.status) ? row.status : 'unavailable',
          reason,
          pages: count(row.pages),
          bytes: count(row.bytes),
          commentsAvailable: row.commentsAvailable !== false,
          hasPaper: row.hasPaper !== false && reason !== 'no_script',
        };
      }),
  };
}

/** Why a student's paper can't go in the file, as a key of STATES, or null when it's ready. */
export function stateOf(paper) {
  if (!paper.hasPaper) return 'no_pages';
  if (paper.status === 'ready') return null;
  if (paper.status === 'preparing' || paper.status === 'needed') return paper.status;
  if (paper.status === 'failed' || paper.status === 'interrupted') return 'failed';
  return paper.reason === 'no_marks' ? 'no_marks' : 'not_final';
}

/**
 * The dialog's list in the results table's default order (SOT-2 Q1-11, design §3.2; plan check 11): the table's own sort,
 * `sortRows(rows, 'studentName', 'string')`, the students on the class's list first, then those who aren't. `rows` are the
 * results page's own rows, which say who isn't on the list and give the name the table shows. Each paper gets `studentName`
 * (also its `name`), `outsider` and `state`.
 */
export function classList(papers, rows = []) {
  const shown = new Map(rows.map((row) => [String(row.entityId), row]));
  const merged = papers.map((paper) => {
    const row = shown.get(paper.entityId);
    const studentName = row?.studentName || paper.name;
    return { ...paper, studentName, name: studentName, outsider: Boolean(row?.isOutsider), state: stateOf(paper) };
  });
  const sorted = sortRows(merged, 'studentName', 'string');
  return [...sorted.filter((paper) => !paper.outsider), ...sorted.filter((paper) => paper.outsider)];
}

/**
 * The ticked students' ids, in the list's order (the order the file prints in). `picked` is null while the teacher hasn't
 * changed the ticks, which means every ready student; otherwise it's the set they ticked, of which only ready ones count.
 */
export function tickedIds(list, picked) {
  return list
    .filter((paper) => !paper.state && (picked === null || picked.has(paper.entityId)))
    .map((paper) => paper.entityId);
}

/** The ticks after one student's box is pressed. */
export function toggled(list, picked, id) {
  const next = new Set(tickedIds(list, picked));
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** The ticks after "All ready students" is pressed: none when all are ticked, otherwise all again. */
export function toggledAll(list, picked) {
  const ready = list.filter((paper) => !paper.state).length;
  return tickedIds(list, picked).length === ready ? new Set() : null;
}

/**
 * What the ticks add up to: the ids in order, the class total, how many are ready, the drawn pages and the stored bytes,
 * and which limit they pass ('pages' first, then 'bytes'), or null.
 */
export function summary(list, picked) {
  const ids = tickedIds(list, picked);
  const ticked = new Set(ids);
  const chosen = list.filter((paper) => ticked.has(paper.entityId));
  const pages = chosen.reduce((sum, paper) => sum + paper.pages, 0);
  const bytes = chosen.reduce((sum, paper) => sum + paper.bytes, 0);
  const over = pages > MAX_PAGES ? 'pages' : bytes > MAX_BYTES ? 'bytes' : null;
  return { ids, total: list.length, ready: list.filter((paper) => !paper.state).length, pages, bytes, over };
}

/** "Ben Sample", "Eli Mock and Fay Demo", "A, B and C", then "A, B, C and 2 more" (up to `limit` names). */
export function nameList(names, limit = 3) {
  if (names.length > limit) return `${names.slice(0, limit).join(', ')} and ${names.length - limit} more`;
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

// The students in each state, in the well's order: [[state, [names]]].
function byState(papers) {
  return ORDER.map((state) => [
    state,
    papers.filter((paper) => paper.state === state).map((paper) => paper.name),
  ]).filter(([, names]) => names.length);
}

/** The well's first line: "11 of 14 marked papers are ready", or "No marked papers are ready yet." */
export function readyLine(ready, total) {
  if (!ready) return WORDS.noneReady;
  return `${figure(ready)} of ${figure(total)} marked papers ${ready === 1 ? 'is' : 'are'} ready`;
}

/** "Not ready yet: Ben Sample (being prepared), Eli Mock and Fay Demo (not prepared)", or null when every paper is ready. */
export function notReadyLine(list) {
  const groups = byState(list.filter((paper) => paper.state));
  if (!groups.length) return null;
  return WORDS.notReady + groups.map(([state, names]) => `${nameList(names)} (${STATES[state][0]})`).join(', ');
}

/** The students "Prepare feedback" is for: not prepared, or couldn't be prepared (failed or interrupted; D7). */
export const toPrepare = (list) => list.filter((paper) => paper.state === 'needed' || paper.state === 'failed');

export const prepareLabel = (k) => `Prepare feedback for ${plural(k, 'student')}`;

/** "Uses 30 credits", or null when the space doesn't count credits (the cost is null). */
export const usesLine = (cost) => (cost == null ? null : `Uses ${plural(cost, 'credit')}`);

/** The well's second line once Prepare has queued `k` students; above 3 it adds the time for the rounds of 3 (design §3.2). */
export function queuedLine(k) {
  const lead = `Feedback queued for ${plural(k, 'student')}. They're prepared 3 at a time, 2–4 minutes each, longer for papers of 2 or more pages. You can close this; they keep going.`;
  if (k <= 3) return lead;
  const rounds = Math.ceil(k / 3);
  return `${lead} ${figure(k)} can take ${rounds * 2}–${rounds * 4} minutes.`;
}

/** About 3 s a page (D35): "under a minute", then "about 2 minutes" and up, rounded up. */
export function timeWords(pages) {
  const seconds = pages * 3;
  return seconds < 60 ? 'under a minute' : `about ${Math.max(2, Math.ceil(seconds / 60))} minutes`;
}

/** The Students line after "Students": folded with the pages and the time, open with the ticks and the pages. */
export function studentsLine({ ids, ready, pages }, open) {
  if (open) return `${figure(ids.length)} ticked · ${plural(pages, 'page')}`;
  const who = ids.length === ready ? WORDS.allReady : `${figure(ids.length)} of ${figure(ready)} ready students`;
  return `${who} · ${plural(pages, 'page')}, ${timeWords(pages)}`;
}

/** The line under the list when the ticks pass a limit, or null. */
export function limitLine({ pages, bytes }, over) {
  if (over === 'pages') return `That's ${figure(pages)} pages. Choose up to ${MAX_PAGES} pages at a time.`;
  if (over === 'bytes') return `That's about ${figure(Math.ceil(bytes / MB))} MB. Choose up to 100 MB at a time.`;
  return null;
}

/** A row's words on the right: its state, or "Without comments (over 4 pages)" while With comments is chosen. */
export function rowWords(paper, version) {
  if (paper.state) return STATES[paper.state][1];
  return version === 'comments' && !paper.commentsAvailable ? WORDS.overFour : '';
}

/** The Download button's words: what comes out, gap included; "Download papers" while it can't download. */
export function downloadLabel({ ids, total }, disabled) {
  if (disabled || !ids.length) return 'Download papers';
  if (ids.length < total) return `Download ${figure(ids.length)} of ${figure(total)} papers`;
  return total === 1 ? 'Download 1 paper' : `Download ${figure(total)} papers`;
}

/** The POST's body (SOT-7): the ids in the list's order; double-sided only means something for one PDF. */
export function requestBody({ ids, version, format, doubleSided }) {
  return { students: ids, version, format, doubleSided: format === 'pdf' && Boolean(doubleSided) };
}

/** The message once the file is saved and everyone asked for was still ready. */
export const doneWords = (n) => `Downloaded ${plural(n, 'marked paper')}.`;

/**
 * After the download the list is read again (SOT-2 Q1-10, Q2-20): the words for the students asked for who are no longer
 * ready, or null when there are none. "May not": the change can come after the build reached them. A ZIP has no bookmarks.
 */
export function droppedWords(ids, fresh, format) {
  const asked = new Set(ids);
  const groups = byState(fresh.filter((paper) => asked.has(paper.entityId) && paper.state));
  if (!groups.length) return null;
  const lines = groups.map(([state, names]) => `${nameList(names)} may not be in the file (${STATES[state][0]}).`);
  return ['Downloaded.', ...lines, ...(format === 'pdf' ? [WORDS.bookmarks] : [])].join(' ');
}

/**
 * What the dialog does with a refused file (SOT-7's codes): 'limit' reads the list again and shows the limit line (422
 * too_many_pages or too_large), 'stale' reads it again (409 none_ready), and every refusal has its line above the buttons.
 */
export function refusal(code, said = '') {
  if (code === 'too_many_pages') return { action: 'limit', over: 'pages', line: null };
  if (code === 'too_large') return { action: 'limit', over: 'bytes', line: null };
  if (code === 'none_ready') return { action: 'stale', over: null, line: WORDS.noneReady };
  if (code === 'busy') return { action: null, over: null, line: WORDS.busy };
  return { action: null, over: null, line: `${WORDS.fileFailed} ${said}`.trim() };
}
