// The window that moves a teacher's work, as it's written, drawn with react-test-renderer (Phase 1.58; design.md 3.2): one
// page back keeps every answer, only page 1 closes the window, a phone's Back does the same, a move is never left alone,
// only some classes, the way back, and the wait for what still runs (Phase 1.73, W6).
// Area: space_moves
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI is plain elements. Stand-ins take the space, the API client, the stored reads, the wait for the server, the CSS.
const mui = [
  'Button',
  'Checkbox',
  'CircularProgress',
  'Dialog',
  'DialogActions',
  'DialogContent',
  'DialogTitle',
  'Link',
];
const behind = { key: 'home', type: 'PUSH' }; // the page behind the window, and how the browser came to it
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { ...Object.fromEntries(mui.map((name) => [name, name])), useMediaQuery: () => true },
  'react-router-dom': {
    useLocation: () => ({ key: behind.key }),
    useNavigate: () => () => {},
    useNavigationType: () => behind.type,
  },
};
const standIns = {
  SpaceProvider: `export const useSpace = () => ({
    space: { id: 'oak' }, organization: globalThis.mine, switchSpace: (id, { to }) => globalThis.went = [id, to] });`,
  api: 'export default { post: (url, body) => globalThis.moveWindow(url, body) };',
  queryCache:
    'export const cacheFamilies = {}; export const sessionGeneration = () => 1; export const invalidateTeacher = async () => {};',
  serverWatch: 'export const looksDown = () => false; export const nextTry = async () => {};',
  queries: 'export const usePlanMe = () => ({});',
  css: '',
};
const bundle = await build({
  stdin: { contents: "export { default } from './src/areas/space_moves/MoveDialog.jsx';", resolveDir: process.cwd() },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  define: { 'import.meta.env': '{}' },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: 'export default () => null;' }));
        b.onResolve({ filter: /\/(SpaceProvider|api|queryCache|serverWatch|queries)$|\.css$/ }, (args) => ({
          path: args.path.endsWith('.css') ? 'css' : args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const MoveDialog = loaded.exports.default;

const examples = JSON.parse(readFileSync(new URL('./fixtures/space_moves.json', import.meta.url), 'utf8'));
const CHECK = examples['POST /api/space-moves/check']['a member, one question'];
const BACK = examples['POST /api/space-moves/check']['the way back'];
const { refusals } = examples;
const PAGE_1 = 'Bring your work to Oak School?';
const QUESTIONS = 'Is it the same student?';
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));

// `check` and `press` are the server's answers, each a value or a refusal; a press without one is never answered. `check` can be
// a function of what was asked, too.
async function openWindow(t, { check = CHECK, press = new Promise(() => {}), ...props } = {}) {
  const sent = [];
  globalThis.moveWindow = async (url, body) => {
    sent.push(body);
    const looked = typeof check === 'function' ? () => check(body) : () => check;
    const answer = await (url.endsWith('/check') ? looked() : press);
    if (answer.status) throw Object.assign(new Error('refused'), { response: { ...answer, data: answer.body } });
    return { data: answer };
  };
  Object.assign(behind, { key: 'home', type: 'PUSH' });
  let closed = 0;
  let view;
  const element = () =>
    React.createElement(MoveDialog, {
      direction: 'bring',
      onClose: () => (closed += 1),
      organization: { id: 'oak', name: 'Oak School' },
      ...props,
    });
  await act(async () => {
    view = create(element());
  });
  t.after(() => act(() => view.unmount()));
  const one = (match, n = 0) => view.root.findAll((node) => typeof node.type === 'string' && match(node))[n];
  const button = (words, n) => one((node) => node.type === 'Button' && textOf(node).startsWith(words), n);
  return {
    title: () => textOf(one((node) => node.type === 'DialogTitle')),
    text: () => textOf(one((node) => node.type === 'DialogContent')).replaceAll('\u00a0', ' '),
    buttons: () => view.root.findAll((node) => node.type === 'Button').map(textOf),
    links: () => view.root.findAll((node) => node.type === 'Link').map(textOf),
    off: (words) => Boolean(button(words).props.disabled),
    ticks: () => view.root.findAllByType('label').map((row) => [row.findByType('Checkbox').props.checked, textOf(row)]),
    tick: (n) => act(async () => view.root.findAllByType('Checkbox')[n].props.onChange()),
    sent,
    closed: () => closed,
    press: (words, n) => act(async () => void button(words, n).props.onClick({})), // it doesn't wait for a move's answer
    answer: (n) => act(async () => view.root.findAll((node) => node.type === 'input')[n].props.onChange()),
    chosen: () => view.root.findAll((node) => node.type === 'input').map((node) => node.props.checked),
    way: () => one((node) => node.type === 'Dialog').props.onClose, // Esc, and a press beside the window
    esc: () => act(async () => one((node) => node.type === 'Dialog').props.onClose({}, 'escapeKeyDown')),
    pageBehind: (key, type) =>
      act(async () => {
        Object.assign(behind, { key, type });
        view.update(element());
      }),
  };
}

test('Esc goes one page back with every answer kept, and closes the window only from page 1', async (t) => {
  const page = await openWindow(t);
  await page.press('Next');
  assert.equal(page.title(), QUESTIONS);
  await page.answer(1);
  await page.esc();
  assert.deepEqual([page.title(), page.closed()], [PAGE_1, 0]);
  await page.press('Next');
  assert.deepEqual(page.chosen(), [false, true]);
  await page.esc();

  await page.press('Show them');
  await page.press('Different student');
  await page.esc();
  assert.deepEqual([page.title(), page.closed()], [PAGE_1, 0]);
  await page.press('Show them');
  await page.press('Undo'); // it was kept, too
  await page.esc();

  await page.esc();
  assert.equal(page.closed(), 1);
});

test('a phone’s Back changes the page behind: that is one page back, too, and nothing else is', async (t) => {
  const page = await openWindow(t);
  await page.press('Next');
  await page.answer(0);
  await page.pageBehind('classes', 'PUSH');
  assert.deepEqual([page.title(), page.closed()], [QUESTIONS, 0]);
  await page.pageBehind('home', 'POP');
  assert.deepEqual([page.title(), page.closed()], [PAGE_1, 0]);
  await page.press('Next');
  assert.deepEqual(page.chosen(), [true, false]);
  await page.esc();
  await page.pageBehind('quizzes', 'POP');
  assert.equal(page.closed(), 1);
});

test('while it’s bringing, neither Esc nor Back does anything', async (t) => {
  const page = await openWindow(t);
  await page.press('Next');
  await page.answer(0);
  await page.press('Bring everything');
  assert.equal(page.way(), undefined);
  await page.pageBehind('classes', 'POP');
  assert.deepEqual([page.title(), page.closed()], [QUESTIONS, 0]);
});

const FIVE = examples['POST /api/space-moves/check']['five of ten classes, one name twice'];
const NO_CLASS = 6; // the row under the six of the classes
const partOf = ({ class_ids: classes, no_class: noClass }) => [classes, noClass];

test('Choose classes: those that go together have one tick, and page 1 says what comes then', async (t) => {
  const press = examples['POST /api/space-moves']['five classes'];
  // the server doesn't say them in the order people count, which has 9C before 10A
  const groups = CHECK.class_groups.map((group) => ({ ...group, classes: [...group.classes].reverse() })).reverse();
  const all = { ...CHECK, class_groups: groups };
  const page = await openWindow(t, { check: ({ class_ids: some }) => (some ? FIVE : all), press });
  assert.match(page.text(), /^Everything in PersonalChoose classes10classes/);
  await page.press('Choose classes');
  assert.equal(page.title(), 'Choose classes');
  assert.match(page.text(), /^10 of 10 classesSelect none/);
  assert.deepEqual(page.ticks(), [
    [true, '8A, 8B, 8C, 8D and 8EThey did the same work, so they come together.112 students'],
    [true, '9A24 students'],
    [true, '9B21 students'],
    [true, '9C19 students'],
    [true, '10A22 students'],
    [true, 'Maths club17 students'],
    [true, 'Work with no class6 quizzes and 3 drafts'],
  ]);
  await page.press('Select none');
  assert.match(page.text(), /^0 of 10 classesSelect all/);
  assert.equal(page.off('Done'), false, 'the work with no class is a tick of its own');
  await page.tick(NO_CLASS);
  assert.equal(page.off('Done'), true);
  await page.tick(0);
  assert.match(page.text(), /^5 of 10 classesSelect all/);
  assert.deepEqual(page.buttons(), ['Select all', 'Done']);

  await page.press('Done');
  const five = partOf(examples.requests['check five classes']);
  assert.deepEqual(partOf(page.sent.at(-1)), five);
  assert.equal(page.title(), PAGE_1);
  assert.match(page.text(), /^5 of your 10 classesChange5classes112students41quizzes/);
  assert.match(page.text(), /The other 5 classes and work with no class stay in Personal\. You can bring them later\./);
  await page.press('Bring 5 classes');
  assert.deepEqual(partOf(page.sent.at(-1)), five);
  assert.equal(page.title(), 'Done. 5 classes are in Oak School now.');
});

test('Choose classes: Esc keeps what is ticked, and nobody asks again when nothing has changed', async (t) => {
  // as the server does it: an answer that is sent counts
  const check = ({ class_ids: some, answers }) => {
    const { already_there: there, ...others } = some ? FIVE : CHECK;
    const isDifferent = (pair) => answers.some((one) => one.student_id === pair.student_id && !one.same);
    const settled = there.map((pair) => ({ ...pair, answer: isDifferent(pair) ? 'different' : pair.answer }));
    return { ...others, already_there: settled };
  };
  const page = await openWindow(t, { check });
  await page.press('Choose classes');
  await page.press('Done');
  await page.press('Choose classes');
  await page.press('Select none');
  await page.tick(NO_CLASS);
  await page.esc(); // nothing is ticked, so it stays as it was
  assert.deepEqual([page.title(), page.closed(), page.sent.length], [PAGE_1, 0, 1]);
  assert.match(page.text(), /^Everything in Personal.*4 of your students are already there/);

  await page.press('Show them');
  await page.press('Different student', 2); // Leo Turner, 9C
  await page.esc();
  await page.press('Choose classes');
  await page.press('Select none');
  await page.tick(0);
  await page.pageBehind('classes', 'POP'); // a phone's Back
  assert.deepEqual([page.title(), page.closed()], [PAGE_1, 0]);
  assert.deepEqual(partOf(page.sent.at(-1)), [FIVE.class_groups[0].classes.map(({ id }) => id), true]);
  assert.match(page.text(), /^5 of your 10 classes.*2 of your students are already there/);

  await page.press('Change');
  await page.press('Select all');
  await page.tick(NO_CLASS);
  await page.press('Done');
  assert.deepEqual(partOf(page.sent.at(-1)), [null, true]);
  assert.match(
    page.text(),
    /^Everything in Personal.*3 of your students are already there/,
    'Leo is still a different one'
  );
});

test('Choose classes: after a lost connection the same choice is asked again, and the old numbers are gone', async (t) => {
  let lost = null;
  const page = await openWindow(t, { check: ({ class_ids: some }) => (some && (lost ?? FIVE)) || CHECK });
  await page.press('Choose classes');
  await page.press('Select none');
  await page.tick(0);
  lost = { status: 502, body: {} };
  await page.press('Done');
  assert.equal(page.text(), 'Couldn’t look at your work. Check your connection, then try again. ');
  assert.deepEqual(page.buttons(), ['Cancel', 'Try again']);
  lost = null;
  await page.press('Try again');
  assert.match(page.text(), /^5 of your 10 classes/);
  assert.deepEqual(partOf(page.sent.at(-1)), partOf(page.sent.at(-2)));
});

test('Choose classes: when the chosen ones have moved in another tab, the choice begins anew', async (t) => {
  const gone = { status: 409, body: { code: 'CLASSES_GONE' } };
  const page = await openWindow(t, { check: ({ class_ids: some }) => (some ? gone : CHECK) });
  await page.press('Choose classes');
  await page.press('Select none');
  await page.tick(0);
  await page.press('Done');
  assert.match(page.text(), /^These classes aren’t in Personal any more\.\s*$/);
  assert.deepEqual(page.buttons(), ['Cancel', 'Choose again']);
  await page.press('Choose again');
  assert.equal(page.title(), 'Choose classes');
  assert.match(page.text(), /^10 of 10 classes/);
  assert.equal(page.sent.at(-1).class_ids, undefined);
  await page.press('Done');
  assert.match(page.text(), /^Everything in Personal/);
});

test('Choose classes isn’t there when there’s nothing to choose from', async (t) => {
  const [, one] = CHECK.class_groups;
  for (const [groups, rest] of [
    [[], null],
    [[], CHECK.no_class],
    [[one], null],
  ]) {
    const page = await openWindow(t, { check: { ...CHECK, class_groups: groups, no_class: rest } });
    assert.match(page.text(), /^Everything in Personal10classes/);
    assert.deepEqual(page.buttons(), ['Show them', 'Cancel', 'Next']);
  }
  const both = await openWindow(t, { check: { ...CHECK, class_groups: [one] } });
  assert.ok(both.buttons().includes('Choose classes'), 'a class, and the work with no class');
});

const back = {
  direction: 'take_back',
  check: BACK,
  organization: { id: 'oak', name: 'Oak School', membership: 'ended' },
};

test('the way back: one page and one press, for one bringing, and then to the classes in Personal', async (t) => {
  const press = examples['POST /api/space-moves']['taken back'];
  const page = await openWindow(t, { ...back, bringingId: 'the-first', press });
  assert.equal(page.title(), 'Take your work back to Personal?');
  // its row’s name
  assert.match(page.text(), /^8A, 8B, 8C and 7 more, brought on 27 December11classes221students1assessment88quizzes/);
  assert.match(page.text(), /9D goes with them: it did “Fractions” with 8A\./);
  await page.press('Take it back');
  const asked = page.sent.at(-1);
  const agreed = { ...examples.requests['take back one bringing'], organization_id: 'oak', bringing_id: 'the-first' };
  assert.deepEqual(asked, { ...agreed, request_id: asked.request_id });
  assert.ok(asked.request_id);
  assert.equal(page.title(), 'Done. Your work is in Personal again.');
  assert.doesNotMatch(page.text(), /take it back/, 'there is no way back from the way back');
  await page.press('Go to my classes');
  assert.deepEqual([page.closed(), globalThis.went], [1, [null, '/classes']]);
});

test('the way back: a part has its row’s name, everything says every day', async (t) => {
  const [one] = BACK.bringings;
  const noClass = { ...BACK, bringings: [{ ...one, class_names: [] }] };
  const part = await openWindow(t, { ...back, bringingId: one.id, check: noClass });
  assert.match(part.text(), /^Work with no class, brought on 27 December/);
  const all = await openWindow(t, { ...back, check: BACK });
  assert.match(all.text(), /^Everything you brought on 27 December/);
});

test('the way back: too late, or nothing left, says so and only closes', async (t) => {
  const late = await openWindow(t, { ...back, check: refusals.TOO_LATE });
  assert.equal(late.text(), 'The time to take it back ended on 26 January. Your work stays in Oak School. ');
  assert.deepEqual(late.buttons(), ['Close']);
  const nothing = await openWindow(t, { ...back, press: refusals.NOTHING_TO_MOVE });
  await nothing.press('Take it back');
  assert.equal(nothing.text(), 'There’s nothing left to take back.  ');
  assert.deepEqual(nothing.buttons(), ['Close']);
});

test('the way back: no plan in Personal is said, and nobody gets a link to a page they can’t open any more', async (t) => {
  const quick = { id: 'q', title: 'Quick check' };
  const plan = { ...BACK.plan, active: false, left_behind: true };
  const check = { ...BACK, plan, waiting_quicks: [quick] };
  const { running } = refusals.WORK_RUNNING.body;
  const NO_PLAN =
    'AI work will pause. Personal has no plan yet, and Oak School’s plan doesn’t count there. Use a voucher';
  const QUICK = 'A quick assessment is waiting for you. Finish it first, or it needs Personal’s credits. Open it';
  t.after(() => delete globalThis.mine);

  globalThis.mine = { id: 'oak' };
  assert.ok((await openWindow(t, { ...back, check })).text().startsWith(`${NO_PLAN}${QUICK}`));
  assert.equal((await openWindow(t, { ...back, check: { ...BACK, running } })).links().length, running.length);

  globalThis.mine = null;
  const left = await openWindow(t, { ...back, check });
  assert.ok(left.text().startsWith(`${NO_PLAN}Everything`));
  const runs = await openWindow(t, { ...back, check: { ...BACK, running } });
  assert.match(runs.text(), /Year 9 mock paper, 9A is being marked\. Autumn paper is being read\./);
  assert.match(runs.text(), /Live quiz [^.]+ is open\. Please end it\./);
  const ending = running.map((item) => ({ ...item, ends_itself: true })); // MST ends it for somebody who has left
  const gone = await openWindow(t, { ...back, check: { ...BACK, running: ending } });
  assert.match(gone.text(), /Live quiz [^.]+ is open\. Year 9 mock paper/);
  assert.deepEqual(runs.links(), []);
});

// What runs, with what the server puts beside each piece: how long it runs already and how long in all, or null when nobody
// knows. An older server puts nothing there.
const nowRuns = (waits) =>
  refusals.WORK_RUNNING.body.running.map((item) => ({ ...item, wait: waits[item.kind] ?? null }));
const wait = (since, expected, more) => ({
  ...{ state: 'running', step: 'writing', since, expected, late: false, seen: 3 },
  ...more,
});

test('while something runs, each line says how far it is, and that the window can be closed', async (t) => {
  const running = nowRuns({
    marking: wait(60, 170, { step: 'marking', done: 9, total: 42 }), // its counts are the AI's answers, so no papers
    question_paper: wait(200, 180, { late: true }),
    feedback: wait(95, 433),
  });
  const page = await openWindow(t, { check: { ...CHECK, running } });
  const box = [
    '5 things are still running Live quiz Fractions, 8A is open. Please end it.',
    'Year 9 mock paper, 9A is being marked. About 2 minutes left.',
    'Autumn paper is being read. Taking longer than usual.',
    'Quick check, 8B is being prepared. ',
    'The feedback for Year 9 mock paper, 9A is being written. About 6 minutes left.',
    'You can close this and come back later. Nothing is lost.',
  ].join('');
  assert.ok(page.text().startsWith(box), page.text());
  assert.deepEqual(page.buttons().slice(-2), ['Cancel', 'Check again']);
});

test('the window asks again every 10 seconds, then the button wakes up, and nothing moves by itself', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-31T03:00:00Z') });
  const pass = (ms) => act(async () => t.mock.timers.tick(ms));
  const after = (since) => ({ ...BACK, running: nowRuns({ marking: wait(since, 170) }).slice(1, 2) });
  let answer = after(10);
  const page = await openWindow(t, { ...back, check: () => answer });
  assert.match(page.text(), /is being marked\. About 3 minutes left\./);
  await pass(9_999);
  assert.equal(page.sent.length, 1);
  answer = after(120);
  await pass(1);
  assert.match(page.text(), /is being marked\. Less than a minute left\./);
  answer = { status: 503, body: {} };
  await pass(10_000);
  assert.match(page.text(), /Less than a minute left\./, 'without an answer the last one stays');

  answer = BACK;
  await pass(10_000);
  assert.match(page.text(), /^Everything you brought/);
  await page.press('Take it back'); // meant for "Check again", which stood there a moment ago
  await pass(60_000);
  assert.equal(page.sent.length, 4, 'nothing runs any more, so it neither asks again nor moves the work');
  await page.press('Take it back');
  assert.ok(page.sent.at(-1).request_id);
});

test('on "Choose classes" the window doesn’t ask, so every tick stays', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] });
  const page = await openWindow(t, { check: { ...CHECK, running: nowRuns({}) } });
  await page.press('Choose classes');
  await page.press('Select none');
  await act(async () => t.mock.timers.tick(30_000));
  assert.match(page.text(), /^0 of 10 classes/);
  assert.equal(page.sent.length, 1);
});
