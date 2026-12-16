// The teacher's homework and results pages while marks are still to come (Phase 1.68 S2.9; design.md §3.4, §3.5): the
// pupils' rows and their answers window, the results page's "Marking n typed answers…" notice and the reading that
// follows it. The real screens are drawn with stand-ins for MUI, the queries and the server, on a fake clock.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const h = React.createElement;

// MUI as plain elements, whose props the tests read. Alert shows its icon and its action, Button becomes its
// `component`, and a closed Dialog shows nothing.
const mui = {
  Alert: ({ icon, action, children, ...props }) => h('Alert', props, icon, children, action),
  Button: ({ component, ...props }) => h(component ?? 'Button', props),
  Dialog: ({ open, children }) => (open ? h('Dialog', null, children) : null),
};
const PLAIN = ['Box', 'ButtonBase', 'Collapse', 'DialogActions', 'DialogContent', 'DialogTitle', 'MenuItem', 'Paper'];
for (const name of [...PLAIN, 'Skeleton', 'Stack', 'TextField', 'Typography']) mui[name] = name;
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/material/styles': { keyframes: () => 'keyframes' },
  'react-router-dom': { Link: 'RouterLink' },
};

// Each stand-in: [which import it answers, its code or a function from the import to its code].
const plain = (name) => `export default ${JSON.stringify(name)};`;
const SCREEN_STAND_INS = [
  [
    /^\.\/queries$/,
    `export const usePupilAnswers = () => ({ data: { question_results: [] }, isError: false, isPending: false });
export const useQuizOptions = () => ({});`,
  ],
  [/^\.\/api$/, 'export const marksWaiting = async () => []; export const saveMark = async () => ({});'],
  [/\/components\/common\/MathTextDisplay$/, plain('MathText')],
  [/\/components\/common\/QueryNotice$/, plain('QueryNotice')],
  [/\/components\/tags\/TagAnalytics$/, plain('TagAnalytics')],
  [
    /\/services\/queryCache$/,
    'export const cacheFamilies = { quiz: "quiz" }; export const invalidateTeacher = async () => {};',
  ],
  [/^\.\/(BeforeAfter|NotOnList|PupilTable|QuestionList|Summary)$/, (name) => plain(name.slice(2))],
];

// Bundles `contents` with those stand-ins (and plain strings for icons) and runs it.
async function load(contents, standIns) {
  const built = await build({
    stdin: { contents, resolveDir: process.cwd() },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    write: false,
    logLevel: 'error',
    external: Object.keys(packages),
    plugins: [
      {
        name: 'stand-ins',
        setup(b) {
          b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({
            path: args.path,
            namespace: 'stand-in',
            pluginData: plain(args.path.split('/').pop()),
          }));
          for (const [filter, code] of standIns) {
            b.onResolve({ filter }, (args) => ({
              path: args.path,
              namespace: 'stand-in',
              pluginData: typeof code === 'function' ? code(args.path) : code,
            }));
          }
          b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
            contents: args.pluginData,
            resolveDir: process.cwd(),
          }));
        },
      },
    ],
  });
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', built.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
  return loaded.exports;
}

const screens = await load(
  `export { default as PupilList } from './src/areas/quizzes/homework/PupilList.jsx';
export { default as PupilAnswers } from './src/areas/quizzes/homework/PupilAnswers.jsx';
export { default as PendingMarks } from './src/areas/quizzes/results/PendingMarks.jsx';
export { default as RunResults } from './src/areas/quizzes/results/RunResults.jsx';
export { default as useMarksLanding } from './src/areas/quizzes/results/useMarksLanding.js';
export { homeworkRows } from './src/areas/quizzes/homework/pupils.js';
export { HOMEWORK } from './src/areas/quizzes/homework/words.js';
export { RESULTS } from './src/areas/quizzes/results/words.js';
export { reviewPath } from './src/areas/quizzes/results/figures.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
  SCREEN_STAND_INS
);
const { PupilList, PupilAnswers, PendingMarks, RunResults, useMarksLanding, homeworkRows, HOMEWORK, RESULTS } = screens;
const { reviewPath, neverShownIn } = screens;

const reads = await load("export { getExtras } from './src/areas/quizzes/results/api.js';", [
  [
    /\/services\/api$/,
    `export default { get: (...args) => globalThis.teacherServer.get(...args) };
export const apiError = (error, fallback) => new Error(fallback);`,
  ],
  [/\/services\/quizService$/, 'export default {};'],
  [/\/services\/quizSPService$/, 'export default {};'],
  [/^\.\/files$/, 'export const fileNameOf = () => ""; export const saveBlob = () => {};'],
]);

const textOf = (node) => (typeof node === 'string' ? node : (node.children ?? []).map(textOf).join(''));
const NOW = Date.parse('2026-12-16T09:01:00.000Z');
const settle = () => new Promise((resolve) => setImmediate(resolve)); // setImmediate isn't faked

// A page on a fake clock; advance() moves it on 5 s at a time, as it really goes, and lets each read finish. Opening a
// page closes the one before it.
const mounted = [];
async function mount(t, element) {
  await act(async () => mounted.splice(0).forEach((old) => old.unmount()));
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  let view;
  await act(async () => {
    view = create(element);
  });
  mounted.push(view);
  const advance = async (ms, step = 5000) => {
    for (let left = ms; left > 0; left -= step) {
      await act(async () => {
        t.mock.timers.tick(Math.min(step, left));
        await settle();
      });
    }
  };
  return { view, advance };
}

// --- the homework page: who needs the teacher ---
// A class of five and a walk-in. Cleo handed in with an answer the AI gave up on; Dev is still working (a flag before
// hand-in means nothing); Eli never started, so has no attempt.
const summary = {
  max_points: 20,
  questions: [{ id: 'q1' }, { id: 'q2' }],
  pupils: [
    { id: 'l1', name: 'Ada Okafor', display_id: 'S-700', score: 20, status: 'done', attempt_id: 'a1' },
    {
      id: 'l2',
      name: 'Ben Diaz',
      display_id: 'S-701',
      score: null,
      status: 'done',
      needs_teacher: false,
      attempt_id: 'a2',
    },
    {
      id: 'l3',
      name: 'Cleo Patel',
      display_id: 'S-702',
      score: null,
      status: 'done',
      needs_teacher: true,
      attempt_id: 'a3',
    },
    {
      id: 'l4',
      name: 'Dev Rao',
      display_id: 'S-703',
      score: null,
      status: 'working',
      needs_teacher: true,
      attempt_id: 'a4',
    },
    { id: 'l5', name: 'Eli Kim', display_id: 'S-704', score: null, status: 'not_started' },
  ],
  not_on_class_list: [
    {
      id: 'w1',
      name: 'Sam Walker',
      display_id: 'S-990',
      score: null,
      status: 'done',
      needs_teacher: true,
      attempt_id: 'a9',
    },
  ],
};
const opened = (id, display = id, extra = {}) => ({
  student_id: id,
  display_student_id: display,
  progress_percentage: 100,
  time_spent_seconds: 600,
  ...extra,
});
const progress = [
  opened('S-700'),
  opened('S-701'),
  opened('S-702'),
  opened('S-703'),
  opened('outsider_S-990', 'S-990'),
];

test("the homework rows keep who needs the teacher, and each pupil's attempt for their review", () => {
  const { pupils, walkIns } = homeworkRows(summary, progress);
  assert.deepEqual(
    pupils.map((row) => [row.name, row.needsTeacher, row.attemptId]),
    [
      ['Ada Okafor', false, 'a1'],
      ['Ben Diaz', false, 'a2'],
      ['Cleo Patel', true, 'a3'],
      ['Dev Rao', false, 'a4'],
      ['Eli Kim', false, null],
    ]
  );
  assert.deepEqual(
    walkIns.map((row) => [row.name, row.needsTeacher, row.attemptId]),
    [['Sam Walker', true, 'a9']]
  );
});

test('the points cell: the score, "Being marked" while the AI works, "Needs your mark" in warn ink when it gave up', async () => {
  const { pupils, walkIns } = homeworkRows(summary, progress);
  let view;
  await act(async () => {
    view = create(h(PupilList, { rows: pupils, walkIns, onOpen: () => {}, empty: 'Nobody yet' }));
  });
  const rows = view.root.findAll((node) => node.type === 'Box' && node.props.component === 'li').map(textOf);
  assert.equal(rows.length, 6, 'five pupils and a walk-in');
  const [ada, ben, cleo, dev, eli, sam] = rows;
  assert.match(ada, /20 \/ 20/);
  assert.match(ben, /Being marked/);
  assert.doesNotMatch(ben, /Needs your mark/);
  assert.match(cleo, /Needs your mark/);
  assert.doesNotMatch(cleo, /Being marked/, 'the teacher\'s words replace "Being marked"');
  assert.doesNotMatch(dev, /Needs your mark|Being marked/, 'working: nothing is marked yet');
  assert.doesNotMatch(eli, /Needs your mark|Being marked/);
  assert.match(sam, /Needs your mark/, 'a walk-in too');
  const cells = view.root.findAll((node) => node.props['data-mst'] === 'homework-needs-mark' && node.type === 'Box');
  assert.equal(cells.length, 2);
  const look = cells[0].props.sx;
  assert.deepEqual(
    [look.color, look.fontSize, look.lineHeight, look.fontWeight],
    ['var(--mst-warn-ink)', 14, '20px', 600],
    'warn ink, not red, and as strong as a score: nobody did anything wrong, but only the teacher can mark it'
  );
  assert.equal(textOf(cells[0]), HOMEWORK.needsMark);
  // "Being marked" is the quieter one (14/400 in ink-2), and a score stays 14/600 in ink (DES-S F6).
  const cell = (words) => view.root.findAll((node) => node.type === 'Box' && textOf(node) === words)[0].props.sx;
  const [marking, score] = [cell(HOMEWORK.marking), cell('20 / 20')];
  assert.deepEqual([marking.fontSize, marking.fontWeight, marking.color], [14, 400, 'var(--mst-ink-2)']);
  assert.deepEqual([score.fontSize, score.fontWeight, score.color], [14, 600, 'var(--mst-ink)']);
  assert.ok(look.fontWeight > marking.fontWeight, 'the state that needs the teacher reads stronger');
  // The 4th column holds "Needs your mark", which is 113.6 px wide at 14 px.
  const head = view.root.findAll((node) => node.type === 'Box' && node.props['aria-hidden'] === 'true')[0];
  assert.equal(head.props.sx.gridTemplateColumns, 'minmax(0, 2fr) 136px 144px 120px 88px');
});

test("the answers window: Done, then Mark answers filled as its main action, to that pupil's review page", async () => {
  const { pupils } = homeworkRows(summary, progress);
  const window = async (row) => {
    let view;
    await act(async () => {
      view = create(h(PupilAnswers, { sessionId: 's1', quizId: 'q1', row, onClose: () => {} }));
    });
    return view;
  };
  const cleo = await window(pupils[2]);
  assert.deepEqual(cleo.root.findByType('DialogActions').children.map(textOf), ['Done', 'Mark answers']);
  assert.equal(cleo.root.findByType('DialogActions').children[0].props.variant, undefined, 'Done is plain text');
  const link = cleo.root.findByType('RouterLink');
  assert.equal(link.props.to, '/quizzes/q1/runs/s1/pupils/a3');
  assert.equal(
    link.props.to,
    reviewPath('q1', 's1', { attempt_id: 'a3' }),
    "the link the results table's Review makes"
  );
  assert.equal(link.props.variant, 'contained');
  const ben = await window(pupils[1]);
  assert.deepEqual(
    ben.root.findByType('DialogActions').children.map(textOf),
    ['Done'],
    'nothing for the teacher to mark'
  );
  const lost = await window({ ...pupils[2], attemptId: null });
  assert.deepEqual(lost.root.findByType('DialogActions').children.map(textOf), ['Done'], 'no attempt, nowhere to go');
});

// --- the results page after Finish ---
const analytics = (extra) => ({ pending_answer_count: 0, pre_post_comparison: null, ...extra });

test('the results read counts the answers the AI is still marking, beside those waiting for the teacher', async () => {
  const urls = [];
  let reply;
  globalThis.teacherServer = { get: async (url) => (urls.push(url), { data: reply }) };
  reply = analytics({ pending_answer_count: 2, marking_answer_count: 3 });
  assert.deepEqual(await reads.getExtras('live', 'r1'), { waiting: 2, marking: 3, comparison: null });
  reply = analytics({ pending_answer_count: '4', marking_answer_count: null });
  assert.deepEqual(await reads.getExtras('homework', 'r 2'), { waiting: 4, marking: 0, comparison: null });
  reply = analytics({ pending_answer_count: 1 });
  assert.equal((await reads.getExtras('live', 'r1')).marking, 0, 'a server that does not say is not marking');
  assert.deepEqual(urls, [
    '/api/quiz-sessions/r1/analytics',
    '/api/quiz-sp-sessions/r%202/analytics',
    '/api/quiz-sessions/r1/analytics',
  ]);
});

const notice = (page) =>
  page.view.root.findAll((node) => node.type === 'Alert' && node.props['data-mst'] === 'marks-landing')[0];
const warning = (page) =>
  page.view.root.findAll((node) => node.type === 'Alert' && node.props['data-mst'] === 'marks-waiting')[0];
const render = async (props) => {
  let view;
  await act(async () => {
    view = create(h(PendingMarks, { runId: 'r1', waiting: 0, ...props }));
  });
  return { view };
};

test('the notice while the AI marks: its words, the AI sparkle, no button, a status', async () => {
  const three = notice(await render({ marking: 3 }));
  assert.equal(textOf(three), 'Marking 3 typed answers…');
  assert.equal(three.props.severity, 'info');
  assert.equal(three.props.role, 'status');
  assert.equal(three.findAll((node) => node.type === 'Button').length, 0, 'it has no button');
  const sparkle = three.findAll((node) => node.type === 'Box' && node.props.component === 'svg');
  assert.equal(sparkle.length, 1, 'the AI sparkle');
  assert.equal(textOf(notice(await render({ marking: 1 }))), 'Marking 1 typed answer…');
  assert.equal(notice(await render({ marking: 0 })), undefined, 'nothing is marking: no notice');
  assert.equal(notice(await render({})), undefined, 'a page that does not say has none');
});

test("the notice and the answers waiting for the teacher: today's warning stays, and the two can show together", async () => {
  const only = await render({ waiting: 2 });
  assert.match(textOf(warning(only)), /^2 answers are waiting for your mark\./);
  assert.equal(warning(only).findAll((node) => node.type === 'Button').length, 1, 'Mark them stays');
  const [markThem] = warning(only).findAll((node) => node.type === 'Button');
  assert.equal(textOf(markThem), RESULTS.markThem);
  assert.equal(markThem.props.sx.whiteSpace, 'nowrap', 'its label never wraps to two lines (DES-S F5)');
  assert.equal(notice(only), undefined);
  const both = await render({ waiting: 2, marking: 1 });
  const shown = both.view.root.findAll((node) => node.type === 'Alert').map((node) => node.props['data-mst']);
  assert.deepEqual(shown, ['marks-waiting', 'marks-landing'], 'the one to act on stays on top and does not move');
  const neither = await render({});
  assert.equal(neither.view.root.findAll((node) => node.type === 'Alert').length, 0);
});

// --- the page reads again while the AI marks ---
// A stand-in for the page's two queries: the server's count, how often each was read, and what each read brings (a
// number, or an Error for a read that fails).
function server(marking, replies = [], still = marking) {
  return { marking, replies, still, summary: 0, extras: 0 };
}
function queries(state, redraw) {
  const extras = {
    isPending: false,
    fetchStatus: 'idle',
    data: { waiting: 0, marking: state.marking },
    refetch: async () => {
      const reply = state.replies[state.extras] ?? state.still;
      state.extras += 1;
      if (reply instanceof Error) throw reply;
      state.marking = reply;
      redraw();
      return { data: { waiting: 0, marking: reply } };
    },
  };
  const data = { kind: 'live', status: 'completed', took_part: 6, not_on_class_list: [], questions: [] };
  const summaryQuery = {
    isPending: false,
    isPlaceholderData: false,
    data,
    refetch: async () => {
      state.summary += 1;
      return { data };
    },
  };
  return { summary: summaryQuery, extras };
}
function Hook({ state }) {
  const [, redraw] = React.useReducer((count) => count + 1, 0);
  useMarksLanding(queries(state, redraw));
  return null;
}
const RUN = { id: 'r1', kind: 'live' };
function Results({ state }) {
  const [, redraw] = React.useReducer((count) => count + 1, 0);
  const { summary: summaryQuery, extras } = queries(state, redraw);
  return h(RunResults, { quizId: 'q1', quiz: {}, run: RUN, runs: [RUN], summary: summaryQuery, extras });
}

test('while the AI marks, the page reads its two queries every 5 s, and stops when the count reaches 0', async (t) => {
  const state = server(3, [2, 1, 0]);
  const page = await mount(t, h(Hook, { state }));
  assert.deepEqual([state.summary, state.extras], [0, 0], 'the first read is 5 s away');
  await page.advance(5000);
  assert.deepEqual([state.summary, state.extras], [1, 1], 'the summary follows: its scores change as marks land');
  await page.advance(10000);
  assert.deepEqual([state.summary, state.extras, state.marking], [3, 3, 0]);
  await page.advance(120000);
  assert.deepEqual([state.summary, state.extras], [3, 3], 'nothing more once the notice has gone');
});

test('nothing is marking: nothing is read again', async (t) => {
  const state = server(0);
  const page = await mount(t, h(Hook, { state }));
  await page.advance(60000);
  assert.deepEqual([state.summary, state.extras], [0, 0]);
});

test('the AI never finishes: the page asks for 5 minutes, 60 times, and then stops', async (t) => {
  const state = server(3);
  const page = await mount(t, h(Hook, { state }));
  await page.advance(295000);
  assert.equal(state.extras, 59);
  await page.advance(5000);
  assert.equal(state.extras, 60, 'the last read is at 5 minutes');
  await page.advance(120000);
  assert.deepEqual([state.summary, state.extras], [60, 60]);
});

test('a read that fails is silent, and the next one tries again', async (t) => {
  const state = server(3, [new Error('offline'), 2, 0]);
  const page = await mount(t, h(Hook, { state }));
  await page.advance(5000);
  assert.equal(state.marking, 3, 'the page keeps what it had');
  await page.advance(10000);
  assert.deepEqual([state.extras, state.marking], [3, 0]);
});

test('the results page: the notice counts down as the marks land, then goes, and the summary was read each time', async (t) => {
  const state = server(3, [2, 0]);
  const page = await mount(t, h(Results, { state }));
  const said = () => (notice(page) ? textOf(notice(page)) : null);
  assert.equal(said(), 'Marking 3 typed answers…');
  await page.advance(5000);
  assert.equal(said(), 'Marking 2 typed answers…');
  await page.advance(5000);
  assert.equal(said(), null, 'the notice goes when they land');
  assert.deepEqual([state.summary, state.extras], [2, 2]);
});

test('the new words: exactly as the design says, and all ones the screens may say', () => {
  const words = [HOMEWORK.needsMark, HOMEWORK.markAnswers, RESULTS.marking(1), RESULTS.marking(3)];
  assert.deepEqual(words, ['Needs your mark', 'Mark answers', 'Marking 1 typed answer…', 'Marking 3 typed answers…']);
  assert.deepEqual(neverShownIn(words.join(' ')), []);
});
