// The Download marked papers dialog's rules (Phase 1.63, R1; design §3.2 and §5.1; SOT-2, SOT-7): the class list read safely,
// the results table's own order, the ticks, the limits, every word, and the two calls, with made-up answers and the API stubbed.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { sortRows } from '../src/utils/tableSort.js';

// The API client notes each call and answers with globalThis.apiReply(method, url, body), which a test sets.
const STAND_INS = {
  api: `const call = async (method, url, body, config) => {
    globalThis.apiCalls = [...(globalThis.apiCalls ?? []), { method, url, body, config }];
    return globalThis.apiReply(method, url, body);
  };
  export default {
    get: (url, config) => call('get', url, undefined, config),
    post: (url, body, config) => call('post', url, body, config),
  };
  export const apiError = (error, fallback) => {
    const detail = error?.response?.data?.detail;
    return Object.assign(new Error(typeof detail === 'string' && detail ? detail : fallback), { status: error?.response?.status });
  };`,
  queryCache: `export const sessionGeneration = () => 1; export const invalidateTeacher = async () => {};
  const note = (what) => async ({ queryKey }) => globalThis.cacheCalls?.push([what, queryKey.at(-1)]);
  export const queryClient = { cancelQueries: note('drop'), invalidateQueries: note('ask') };`,
  reviewService: 'export default {};',
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/assessments/markedPapers.js';
export { default as realisticService } from './src/areas/assessments/realisticService.js';
export { WORDS as MENU } from './src/areas/assessments/realisticRules.js';
export { feedbackCost } from './src/components/assessments/costLine.js';
export { readPlanMe } from './src/services/plansService.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /(^|\/)(api|queryCache|reviewService)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: STAND_INS[args.path] }));
      },
    },
  ],
});
const r = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

// A made-up class as the GET sends it (SOT-7), in no particular order, and the results page's own rows for it.
const PAPERS = r.readPapers({
  students: [
    { entityId: 's3', name: 'cara Example', status: 'ready', pages: 2, bytes: 3_000_000, commentsAvailable: true },
    { entityId: 's2', name: 'Ben Sample', status: 'preparing', reason: null, stage: 'marking' },
    { entityId: 'o1', name: 'Gus Unmatched', status: 'ready', pages: 1, bytes: 1_000_000 },
    { entityId: 's1', name: 'Amira Test', status: 'ready', pages: 2, bytes: 2_000_000 },
    { entityId: 's5', name: 'Fay Demo', status: 'needed' },
    { entityId: 's4', name: 'Eli Mock', status: 'interrupted' },
    { entityId: 's6', name: 'Ivo Dummy', status: 'ready', pages: 5, bytes: 9_000_000, commentsAvailable: false },
    { entityId: 's7', name: 'Hana Stand-in', status: 'unavailable', reason: 'no_marks' },
  ],
}).students;
const ROWS = [
  { entityId: 's1', studentName: 'Amira Test' },
  { entityId: 's2', studentName: 'Ben Sample' },
  { entityId: 's3', studentName: 'cara Example' },
  { entityId: 's4', studentName: 'Eli Mock' },
  { entityId: 's5', studentName: 'Fay Demo' },
  { entityId: 's6', studentName: 'Ivo Dummy' },
  { entityId: 's7', studentName: 'Hana Stand-in' },
  { entityId: 'o1', studentName: 'Gus Unmatched', isOutsider: true },
];
const LIST = r.classList(PAPERS, ROWS);

test('the class list is read safely: statuses, pages, bytes, comments and kept pages', () => {
  const [row] = r.readPapers({
    students: [{ entityId: 7, name: 'Zed', status: 'odd', pages: '3', bytes: -4 }],
  }).students;
  assert.deepEqual(row, {
    entityId: '7',
    name: 'Zed',
    status: 'unavailable',
    reason: '',
    pages: 3,
    bytes: 0,
    commentsAvailable: true,
    hasPaper: true,
  });
  assert.deepEqual(r.readPapers(null).students, []);
  assert.deepEqual(r.readPapers({ students: [null, { name: 'no id' }] }).students, []);
  assert.equal(
    r.readPapers({ students: [{ entityId: 'a', commentsAvailable: false }] }).students[0].commentsAvailable,
    false
  );
  assert.equal(r.readPapers({ students: [{ entityId: 'a', reason: 'no_script' }] }).students[0].hasPaper, false);
});

test("each student's state: ready, being prepared, not prepared, couldn't be prepared, review, kept pages, marks", () => {
  const state = (row) => r.stateOf(r.readPapers({ students: [{ entityId: 'a', ...row }] }).students[0]);
  assert.equal(state({ status: 'ready' }), null);
  assert.equal(state({ status: 'preparing' }), 'preparing');
  assert.equal(state({ status: 'needed' }), 'needed');
  assert.equal(state({ status: 'failed', reason: 'The AI was busy.' }), 'failed');
  assert.equal(state({ status: 'interrupted' }), 'failed'); // a job silent for 3 minutes reads as failed (design v1.2)
  assert.equal(state({ status: 'unavailable', reason: 'not_final' }), 'not_final');
  assert.equal(state({ status: 'unavailable', reason: 'no_marks' }), 'no_marks');
  assert.equal(state({ status: 'unavailable', reason: 'no_script' }), 'no_pages');
  assert.equal(state({ status: 'ready', hasPaper: false }), 'no_pages');
});

test("the list follows the results table's own default order: by name, the class's list first, then the outsiders", () => {
  assert.deepEqual(
    LIST.map((paper) => paper.entityId),
    ['s1', 's2', 's3', 's4', 's5', 's7', 's6', 'o1']
  );
  // The same order as ResultsTable: sortRows(rows, 'studentName', 'string'), then rostered before outsiders (plan check 11).
  const table = sortRows(ROWS, 'studentName', 'string');
  const expected = [...table.filter((row) => !row.isOutsider), ...table.filter((row) => row.isOutsider)];
  assert.deepEqual(
    LIST.map((paper) => paper.entityId),
    expected.map((row) => row.entityId)
  );
  assert.equal(LIST.at(-1).outsider, true);
  // The name the table shows wins; a student the page doesn't have keeps the GET's name and counts as on the list.
  const [late] = r.classList(
    r.readPapers({ students: [{ entityId: 'n9', name: 'New Kid', status: 'ready' }] }).students
  );
  assert.equal(late.name, 'New Kid');
  assert.equal(late.outsider, false);
});

test('every ready student is ticked by default, in order; the ticks change one at a time or all at once', () => {
  assert.deepEqual(r.tickedIds(LIST, null), ['s1', 's3', 's6', 'o1']);
  const less = r.toggled(LIST, null, 's3');
  assert.deepEqual(r.tickedIds(LIST, less), ['s1', 's6', 'o1']);
  assert.deepEqual(r.tickedIds(LIST, r.toggled(LIST, less, 's3')), ['s1', 's3', 's6', 'o1']);
  assert.deepEqual(r.tickedIds(LIST, r.toggledAll(LIST, null)), []); // all ticked: All ready students unticks all
  assert.equal(r.toggledAll(LIST, less), null); // some ticked: it ticks all again
  // A pick that is no longer ready doesn't count (the list was read again).
  assert.deepEqual(r.tickedIds(LIST, new Set(['s2', 's1'])), ['s1']);
});

test('the ticks add up to drawn pages and bytes, and pass a limit at 81 pages (D35) or over 100 MB, pages first', () => {
  const sum = r.summary(LIST, null);
  assert.deepEqual(
    { ids: sum.ids.length, total: sum.total, ready: sum.ready, pages: sum.pages, bytes: sum.bytes, over: sum.over },
    { ids: 4, total: 8, ready: 4, pages: 10, bytes: 15_000_000, over: null }
  );
  const many = (n, pages, bytes) =>
    r.classList(
      r.readPapers({
        students: Array.from({ length: n }, (_, i) => ({ entityId: `x${i}`, status: 'ready', pages, bytes })),
      }).students
    );
  assert.equal(r.summary(many(40, 2, 1), null).over, null); // exactly 80 pages is allowed
  assert.equal(r.summary(many(41, 2, 1), null).over, 'pages');
  assert.equal(r.summary(many(50, 2, 1), null).over, 'pages'); // D20's old 100 is over D35's 80
  assert.equal(r.summary(many(10, 1, 10_000_001), null).over, 'bytes');
  assert.equal(r.summary(many(81, 1, 2_000_000), null).over, 'pages'); // both: the pages line shows
});

test("the well's words name who isn't ready, by state, up to 3 names each (design §3.2 and §5.1)", () => {
  assert.equal(r.readyLine(11, 14), '11 of 14 marked papers are ready');
  assert.equal(r.readyLine(1, 3), '1 of 3 marked papers is ready');
  assert.equal(r.readyLine(0, 3), 'No marked papers are ready yet.');
  const design = r.classList(
    r.readPapers({
      students: [
        { entityId: 'b', name: 'Ben Sample', status: 'preparing' },
        { entityId: 'e', name: 'Eli Mock', status: 'needed' },
        { entityId: 'f', name: 'Fay Demo', status: 'needed' },
        { entityId: 'a', name: 'Amira Test', status: 'ready' },
      ],
    }).students
  );
  assert.equal(
    r.notReadyLine(design),
    'Not ready yet: Ben Sample (being prepared), Eli Mock and Fay Demo (not prepared)'
  );
  assert.equal(
    r.notReadyLine(LIST),
    "Not ready yet: Ben Sample (being prepared), Fay Demo (not prepared), Eli Mock (couldn't be prepared), Hana Stand-in (no marks yet)"
  );
  assert.equal(r.notReadyLine(design.filter((paper) => !paper.state)), null); // every paper ready: no line
  assert.equal(r.nameList(['A', 'B', 'C', 'D', 'E']), 'A, B, C and 2 more');
  assert.equal(r.nameList(['A', 'B', 'C']), 'A, B and C');
});

test('Prepare feedback counts not prepared and failed students, with "Uses N credits" from feedbackCost', () => {
  assert.deepEqual(
    r.toPrepare(LIST).map((paper) => paper.entityId),
    ['s4', 's5']
  );
  assert.equal(r.prepareLabel(2), 'Prepare feedback for 2 students');
  assert.equal(r.prepareLabel(1), 'Prepare feedback for 1 student');
  const me = r.readPlanMe({
    launched: true,
    plan: { name: 'Teacher Free', status: 'free' },
    credits_on: true,
    costs: { script: 10, feedback_document: 15, quiz_ai: 2, assessment: 2, other: 1 },
    allowances: [{ unit: 'credits', period: 'month', limit: 8000, used: 0, left: 8000 }],
  });
  assert.equal(r.usesLine(r.feedbackCost(me, 2)), 'Uses 30 credits'); // design's example: 2 students at 15
  assert.equal(r.usesLine(r.feedbackCost(me, 100)), 'Uses 1,500 credits');
  assert.equal(r.usesLine(1), 'Uses 1 credit');
  assert.equal(r.usesLine(r.feedbackCost(null, 2)), null); // no credits: no cost line
});

test('the Students line: folded with pages and time, open with the ticks; the limits and the row words', () => {
  const sum = (ids, ready, pages, bytes = 0) => ({ ids: Array.from({ length: ids }, String), ready, pages, bytes });
  assert.equal(r.studentsLine(sum(11, 11, 18), false), 'All ready students · 18 pages, under a minute');
  assert.equal(r.studentsLine(sum(9, 11, 14), false), '9 of 11 ready students · 14 pages, under a minute');
  assert.equal(r.studentsLine(sum(11, 11, 18), true), '11 ticked · 18 pages');
  assert.equal(r.studentsLine(sum(1, 1, 1), true), '1 ticked · 1 page');
  assert.equal(r.timeWords(19), 'under a minute');
  assert.equal(r.timeWords(20), 'about 2 minutes');
  assert.equal(r.timeWords(80), 'about 4 minutes');
  assert.equal(r.limitLine(sum(70, 70, 140), 'pages'), "That's 140 pages. Choose up to 80 pages at a time.");
  assert.equal(r.limitLine(sum(9, 9, 20, 139_200_000), 'bytes'), "That's about 140 MB. Choose up to 100 MB at a time.");
  assert.equal(r.limitLine(sum(1, 1, 1), null), null);
  const word = (id, version) =>
    r.rowWords(
      LIST.find((paper) => paper.entityId === id),
      version
    );
  assert.deepEqual(
    ['s2', 's5', 's4', 's7'].map((id) => word(id, 'comments')),
    ['Preparing…', 'Not prepared yet', "Couldn't prepare", 'No marks yet']
  );
  assert.equal(word('s6', 'comments'), 'Without comments (over 4 pages)');
  assert.equal(word('s6', 'grade'), '');
  assert.equal(word('s1', 'comments'), '');
});

test('the Download button says what comes out, and the body keeps the order and double-sided only for one PDF', () => {
  const sum = (n, total) => ({ ids: Array.from({ length: n }, String), total });
  assert.equal(r.downloadLabel(sum(11, 14), false), 'Download 11 of 14 papers');
  assert.equal(r.downloadLabel(sum(14, 14), false), 'Download 14 papers');
  assert.equal(r.downloadLabel(sum(1, 1), false), 'Download 1 paper');
  assert.equal(r.downloadLabel(sum(0, 14), false), 'Download papers');
  assert.equal(r.downloadLabel(sum(11, 14), true), 'Download papers');
  const ids = r.tickedIds(LIST, null);
  assert.deepEqual(r.requestBody({ ids, version: 'grade', format: 'pdf', doubleSided: true }), {
    students: ['s1', 's3', 's6', 'o1'],
    version: 'grade',
    format: 'pdf',
    doubleSided: true,
  });
  assert.equal(r.requestBody({ ids, version: 'comments', format: 'zip', doubleSided: true }).doubleSided, false);
});

test("after the download: everyone in it, or who may not be, in the list's own state words", () => {
  assert.equal(r.doneWords(11), 'Downloaded 11 marked papers.');
  assert.equal(r.doneWords(1), 'Downloaded 1 marked paper.');
  const fresh = r.classList(
    r.readPapers({
      students: [
        { entityId: 'a', name: 'Amira Test', status: 'ready' },
        { entityId: 'c', name: 'Cara Lee', status: 'unavailable', reason: 'not_final' },
        { entityId: 'z', name: 'Zed Other', status: 'needed' }, // not asked for, so not named
      ],
    }).students
  );
  assert.equal(
    r.droppedWords(['a', 'c'], fresh, 'pdf'),
    "Downloaded. Cara Lee may not be in the file (review not finished). The file's bookmarks list everyone in it."
  );
  assert.equal(
    r.droppedWords(['a', 'c'], fresh, 'zip'),
    'Downloaded. Cara Lee may not be in the file (review not finished).'
  );
  assert.equal(r.droppedWords(['a'], fresh, 'pdf'), null);
});

test('a refused file: the limits read the list again, none ready reads it again, busy has its own words', () => {
  assert.deepEqual(r.refusal('too_many_pages'), { action: 'limit', over: 'pages', line: null });
  assert.deepEqual(r.refusal('too_large'), { action: 'limit', over: 'bytes', line: null });
  assert.deepEqual(r.refusal('none_ready'), { action: 'stale', over: null, line: 'No marked papers are ready yet.' });
  assert.equal(r.refusal('busy').line, 'Another class download is being prepared. Try again in a minute.');
  assert.equal(r.refusal('', 'Assessment not found.').line, "Couldn't make the file. Try again. Assessment not found.");
  assert.equal(r.refusal('').line, "Couldn't make the file. Try again.");
});

test('the one-student menu says "without comments" (design §5.1)', () => {
  assert.equal(r.MENU.grade, 'Marked paper · without comments');
  assert.equal(r.MENU.comments, 'Marked paper · with comments');
});

test("paperStates reads the GET; downloadPapers posts the body as a blob with 300 s and saves the server's name", async () => {
  let saved = null;
  globalThis.window = { URL: { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} } };
  globalThis.document = {
    body: { appendChild: () => {} },
    createElement: () => ({
      setAttribute: (key, value) => key === 'download' && (saved = value),
      click() {},
      remove() {},
    }),
  };
  globalThis.apiCalls = [];
  globalThis.apiReply = (method) =>
    method === 'get'
      ? {
          data: { students: [{ entityId: 's1', name: 'Amira Test', status: 'ready', pages: 2 }], counts: { ready: 1 } },
        }
      : { data: 'pdf', headers: { 'content-disposition': 'attachment; filename="Year 6 - Marked papers.pdf"' } };
  const states = await r.realisticService.paperStates('job_1');
  assert.equal(states.students[0].pages, 2);
  const signal = new AbortController().signal;
  const body = r.requestBody({ ids: ['s1'], version: 'comments', format: 'pdf', doubleSided: true });
  await r.realisticService.downloadPapers('job_1', body, { signal });
  const [get, post] = globalThis.apiCalls;
  assert.equal(get.url, '/api/assessments/job_1/realistic/papers');
  assert.equal(post.url, '/api/assessments/job_1/realistic/papers');
  assert.deepEqual(post.body, body);
  assert.deepEqual(
    { responseType: post.config.responseType, timeout: post.config.timeout, signal: post.config.signal === signal },
    { responseType: 'blob', timeout: 300000, signal: true }
  );
  assert.equal(saved, 'Year 6 - Marked papers.pdf');
});

test('how far it is: one call for all students, asked again after each press; an older server says nothing', async () => {
  globalThis.apiCalls = [];
  globalThis.cacheCalls = [];
  globalThis.apiReply = (method) => ({ data: method === 'get' ? { students: { s1: { state: 'ready' } } } : {} });
  const now = await r.realisticService.progress('job_1');
  assert.equal(now.students.s1.state, 'ready');
  assert.equal(globalThis.apiCalls[0].url, '/api/assessments/job_1/realistic/progress');
  for (const press of ['prepareRealistic', 'makeAgain', 'prepareAll']) {
    globalThis.cacheCalls = [];
    await r.realisticService[press]('job_1', press === 'prepareAll' ? ['s1'] : 's1');
    // What was already on its way would bring the answer from before the press.
    assert.deepEqual(globalThis.cacheCalls.flat(), ['drop', 'job_1', 'ask', 'job_1'], press);
  }
  globalThis.apiReply = () => {
    throw { response: { status: 404, data: { detail: 'Not Found' } } };
  };
  assert.deepEqual(await r.realisticService.progress('job_1'), { wait: null, students: {} });
  globalThis.apiReply = () => {
    throw { response: { status: 502, data: '' } };
  };
  const failed = await r.realisticService.progress('job_1').catch((e) => e);
  assert.equal(failed.message, 'Could not check the feedback.');
});

test("a refused download's code and words are read from inside the blob", async () => {
  const refuse = (status, data) => () => {
    throw { response: { status, data: new Blob([JSON.stringify(data)]) } };
  };
  globalThis.apiReply = refuse(409, { detail: 'Another class download is being prepared.', code: 'busy' });
  const busy = await r.realisticService.downloadPapers('job_1', { students: ['s1'], format: 'zip' }).catch((e) => e);
  assert.deepEqual(
    { status: busy.status, code: busy.code, said: busy.said },
    { status: 409, code: 'busy', said: 'Another class download is being prepared.' }
  );
  globalThis.apiReply = refuse(422, { detail: [{ loc: ['body', 'students'], msg: 'too long' }] });
  const invalid = await r.realisticService.downloadPapers('job_1', { students: [], format: 'pdf' }).catch((e) => e);
  assert.deepEqual(
    { status: invalid.status, code: invalid.code, said: invalid.said },
    { status: 422, code: '', said: '' }
  );
  globalThis.apiReply = () => {
    throw { response: { status: 404, data: { detail: 'Assessment not found.' } } };
  };
  const missing = await r.realisticService.paperStates('job_x').catch((e) => e);
  assert.equal(missing.status, 404);
});
