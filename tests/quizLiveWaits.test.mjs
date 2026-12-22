// When part of MySmartTeach isn't working, in a live quiz (Phase 1.69 S4.3; SOT-4 items 2 and 3; design.md §3.5, §5):
// the teacher's words for the API's 503 helper_down, the 0 s rule on the real live page with a fake clock, the
// pupil's "Checking your answer…" giving way after 10 s, their "Next question in 0 s" after 5 s, and (S5.1) the
// teacher's "Reconnecting…" giving way to "back shortly". MUI, the server, the room's socket and fetch are stand-ins.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements whose props the tests read; the phone query answers `screen.phone`.
const screen = { phone: false };
const mui = { useMediaQuery: () => screen.phone };
for (const name of ['Alert', 'Box', 'Button', 'IconButton', 'LinearProgress', 'Paper', 'Tooltip', 'Typography']) {
  mui[name] = name;
}
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/material/styles': { keyframes: () => 'keyframes' },
  'react-router-dom': { useNavigate: () => () => {} },
};

// Stand-ins, by the name a file imports them by. The shared API client sends each post to globalThis.liveServer, which
// a test sets; its apiError keeps the real one's contract (the reply's sentence or the fallback, and the status), so
// the code can only come from the live page's own api.js. The room's socket runs the real reducer, and
// globalThis.hostSocket(message) is a message arriving now. The rest are plain elements, or wrappers that draw what
// they hold.
const element = (name) => `import { createElement } from 'react'; export default (p) => createElement('${name}', p);`;
const holder = (name, ...parts) =>
  `import { createElement } from 'react';
export default (p) => createElement('${name}', { open: p.open, error: p.error }, ${parts.map((part) => `p.${part}`)});`;
const STAND_INS = {
  api: `export default { post: async (path) => ({ data: await globalThis.liveServer(path) }) };
export const apiError = (error, fallback) => {
  const detail = error?.response?.data?.detail;
  const message = typeof detail === 'string' && detail ? detail : fallback;
  return Object.assign(new Error(message), { status: error?.response?.status });
};`,
  queryCache: 'export const cacheFamilies = { quiz: "quiz" }; export const invalidateTeacher = async () => {};',
  queries: `export const usePeople = () => ({ data: {}, refetch: () => {} });
export const useAnswerCounts = () => ({ data: null });
export const useRunClasses = () => [];`,
  useHostRoom: `import { useEffect, useReducer } from 'react';
import { initialRoom, roomReducer } from './src/areas/quizzes/live/roomState.js';
export function useHostRoom(run) {
  const [room, dispatch] = useReducer(roomReducer, run, initialRoom);
  useEffect(() => {
    globalThis.hostSocket = (message) => dispatch({ message, now: Date.now() });
  }, []);
  return [room, globalThis.hostConnected ?? true];
}`,
  useSnackbar: 'export const useSnackbar = () => ({ showSnackbar: () => {} });',
  PageHeader: holder('PageHeader', 'actions'),
  JoinStrip: holder('JoinStrip', 'actions'),
  PresentJoin: holder('PresentJoin', 'controls', 'children'),
  ConfirmDialog: holder('ConfirmDialog'),
  MathTextDisplay: 'export default (p) => p.text;',
};
for (const name of [
  'ShareJoin',
  'Lobby',
  'NameChips',
  'QuestionCard',
  'AnsweredList',
  'Leaderboard',
  'StillToAnswer',
]) {
  STAND_INS[name] = element(name);
}
const STANDING_IN = new RegExp(
  '/services/(api|queryCache)$|^\\./(queries|useHostRoom)$|/(useSnackbar|PageHeader|JoinStrip|PresentJoin|ShareJoin|' +
    'ConfirmDialog|MathTextDisplay)$|^\\./(Lobby|NameChips|QuestionCard|AnsweredList|Leaderboard|StillToAnswer)$'
);

const bundle = await build({
  stdin: {
    contents: `export { default as HostRoom } from './src/areas/quizzes/live/HostRoom.jsx';
export { default as LiveClosed } from './src/areas/quizzes/play/LiveClosed.jsx';
export * from './src/areas/quizzes/live/roomState.js';
export * from './src/areas/quizzes/live/words.js';
export * from './src/areas/quizzes/play/playState.js';
export { PLAY } from './src/areas/quizzes/play/words.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('https://api.example.org') }, // for the health check
  external: Object.keys(packages),
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        b.onResolve({ filter: STANDING_IN }, (args) => ({ path: args.path.split('/').pop(), namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
          contents: STAND_INS[args.path],
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { HostRoom, LiveClosed, LIVE, PLAY, actionError, neverShownIn, closedOutcome, CHECKING_MS, nextLine } =
  loaded.exports;
const { initialRoom, roomReducer, mainAction, timedChoice, timeIsUp, pauseLeft } = loaded.exports;

// design.md §5's words, exactly.
const HELPER_DOWN =
  "Part of MySmartTeach isn't working right now, so this step will finish by itself when it's back. Answers are saved. If you can't wait, finish the quiz: results so far are kept.";
const BUSY = 'Still finishing the last step. Try again in a moment.';

const NOW = Date.parse('2026-12-21T14:00:00.000Z');
const at = (seconds) => NOW + seconds * 1000;
const QUESTIONS = ['Which part controls the cell?', 'Which part releases energy?'].map((text, index) => ({
  id: `q${index + 1}`,
  text,
  type: 'multiple_choice',
  options: ['Nucleus', 'Mitochondria'],
  order_index: index,
  time_limit_seconds: 30,
  correct_answer: [index],
}));
const asked = (index) => ({ type: 'question_started', question: QUESTIONS[index], remaining_ms: 30000 });
// The question closes with a 10 s pause, as the API's own room shows it even while the helper is stopped.
const closing = (auto = true) => [
  { type: 'question_ended', question_index: 0, cooldown_seconds: 10, auto_advance_enabled: auto },
  { type: 'cooldown_started', cooldown_seconds: 10, auto_advance_enabled: auto },
];

const textOf = (node) =>
  typeof node === 'string' || typeof node === 'number' ? String(node) : (node?.children || []).map(textOf).join('');
const nodes = (scope, match) => (scope ? scope.findAll((node) => typeof node.type === 'string' && match(node)) : []);
const byMst = (scope, name) => nodes(scope, (node) => node.props['data-mst'] === name)[0];
const timerOf = (scope) => nodes(scope, (node) => node.props.role === 'timer')[0]?.props['aria-label'] ?? null;
const settle = () => new Promise((resolve) => setImmediate(resolve)); // setImmediate isn't faked

// The teacher's live page on a fake clock. server.refuse answers every post as S4.1's API does while the background
// helper is stopped: 503, with the code in the app's JSON reply. calls are the posts' last parts.
const mounted = [];
async function openRoom(t, { auto = true, phone = false } = {}) {
  await act(async () => mounted.splice(0).forEach((old) => old.unmount()));
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
  screen.phone = phone;
  const calls = [];
  const server = { refuse: false };
  globalThis.liveServer = async (path) => {
    calls.push(path.split('/').pop());
    if (!server.refuse) return {};
    const reply = { status: 503, data: { detail: 'The background helper is down.', code: 'helper_down' } };
    throw Object.assign(new Error('Request failed with status code 503'), { response: reply });
  };
  const run = {
    id: 'run-1',
    quiz_id: 'quiz-1',
    quiz_title: 'Cells',
    room_code: 'ABC123',
    status: 'active',
    config_snapshot: { auto_advance_enabled: auto, cooldown_seconds: 10 },
    questions: QUESTIONS,
  };
  let view;
  await act(async () => {
    view = create(React.createElement(HostRoom, { run }));
  });
  mounted.push(view);
  return {
    view,
    calls,
    server,
    socket: (...messages) => act(async () => messages.forEach((message) => globalThis.hostSocket(message))),
    wait: (ms) => act(async () => t.mock.timers.tick(ms)),
    press: (button) =>
      act(async () => {
        button.props.onClick();
        await settle();
      }),
  };
}

// What the teacher sees beside the question: the clock's place (the ring's label, or its words), the main button as
// "action: words", the timed run's small control, and the error line; and the same clock and button on Present.
function look(view) {
  const panel = byMst(view.root, 'live-side');
  const present = nodes(view.root, (node) => node.type === 'PresentJoin')[0];
  const main = (scope) => {
    const button = byMst(scope, 'live-main');
    return button ? `${button.props['data-action']}: ${textOf(button)}` : null;
  };
  const small = byMst(panel, 'live-early') || byMst(panel, 'live-everyone');
  const alert = nodes(panel, (node) => node.type === 'Alert')[0];
  return {
    clock: timerOf(panel) ?? (textOf(panel).includes("Time's up") ? "Time's up" : null),
    main: main(panel),
    small: small ? textOf(small) : null,
    error: alert ? textOf(alert) : null,
    present: [timerOf(present), /Time's up|\d+ s left/.exec(textOf(present))?.[0] ?? null, main(present)],
  };
}

test('the words: a 503 with helper_down gets design.md §5’s sentence; any other 503 keeps "busy"', () => {
  assert.equal(actionError({ status: 503, code: 'helper_down' }), HELPER_DOWN);
  assert.equal(actionError({ status: 503, code: null }), BUSY, 'the 30 s wait’s 503 has no code');
  assert.equal(actionError({ status: 503 }), BUSY);
  assert.equal(actionError({ status: 503, code: 'LIVE_GRADING_BUSY' }), BUSY);
  assert.equal(actionError({ status: 409, code: 'helper_down' }), LIVE.movedOn, 'only a 503 says the helper is down');
  assert.equal(LIVE.helperDown, HELPER_DOWN);
  assert.equal(LIVE.timesUp, "Time's up");
  assert.doesNotMatch(
    HELPER_DOWN,
    /try again|owner/i,
    'design.md §5: never "try again", never "the owner has been told"'
  );
  assert.deepEqual(neverShownIn(`${LIVE.helperDown} ${LIVE.timesUp}`), []);
});

test('the 0 s rule as the room tells it: exactly 5 s after 0, and only while a timed question is still open', () => {
  const run = { status: 'active', config_snapshot: { auto_advance_enabled: true, cooldown_seconds: 10 } };
  const room = roomReducer(initialRoom(run), { message: asked(0), now: NOW });
  assert.deepEqual([timeIsUp(room, at(30)), timeIsUp(room, at(34.999)), timeIsUp(room, at(35))], [false, false, true]);
  assert.equal(mainAction(room, 2), null, 'a timed run still has no big button while its question is open');
  assert.equal(timedChoice(room, false), 'early');
  assert.equal(mainAction(room, 2, { timeUp: true }), 'reveal', 'the big Show answers');
  assert.equal(timedChoice(room, false, { timeUp: true }), null, '"Show answers now" gives way to it');
  assert.equal(timedChoice(room, true, { timeUp: true }), null, 'and so does "Everyone’s answered · Move on"');
  assert.equal(
    mainAction(room, 1, { timeUp: true, lastClosed: true }),
    'finish',
    'the last one already closed: Finish'
  );
  const untimed = { ...asked(0), question: { ...QUESTIONS[0], time_limit_seconds: null }, remaining_ms: null };
  const waits = roomReducer(initialRoom(run), { message: untimed, now: NOW });
  assert.equal(timeIsUp(waits, at(3600)), false, 'an untimed question waits for the teacher (#352)');
  const closed = closing().reduce((r, message) => roomReducer(r, { message, now: at(30) }), room);
  assert.equal(timeIsUp(closed, at(60)), false, 'closed: the answers show');
  // The pause before the next question: "Next question in 0 s" for 5 s, then no countdown.
  const left = [30, 40, 44.999, 45].map((second) => pauseLeft(closed, at(second)));
  assert.deepEqual(left, [10, 0, 0, null]);
  const byHand = closing(false).reduce((r, message) => roomReducer(r, { message, now: at(30) }), room);
  assert.equal(pauseLeft(byHand, at(31)), null, 'I’ll press Next: nothing counts down');
});

test('a timed question still open 5 s after 0: nothing changes before; then "Time’s up" and the big Show answers', async (t) => {
  const { view, calls, server, socket, wait, press } = await openRoom(t);
  await socket(asked(0));
  assert.deepEqual(look(view), {
    clock: '30 seconds left',
    main: null,
    small: 'Show answers now',
    error: null,
    present: ['30 seconds left', '30 s left', null],
  });
  const atZero = {
    clock: '0 seconds left',
    main: null,
    small: 'Show answers now',
    error: null,
    present: ['0 seconds left', '0 s left', null],
  };
  await wait(30000);
  assert.deepEqual(look(view), atZero, 'at 0');
  await wait(4750);
  assert.deepEqual(look(view), atZero, '4.75 s after 0: still the same');
  await wait(250);
  assert.deepEqual(look(view), {
    clock: "Time's up",
    main: 'reveal: Show answers',
    small: null,
    error: null,
    present: [null, "Time's up", 'reveal: Show answers'],
  });
  // Show answers meets the stopped helper: design.md's words at once, where the main button's error shows.
  server.refuse = true;
  await press(byMst(byMst(view.root, 'live-side'), 'live-main'));
  assert.deepEqual(calls, ['next-question']);
  assert.equal(look(view).error, HELPER_DOWN);
  // The API's own room shows the question closed; the words stay while the step waits for the helper.
  await socket(...closing());
  assert.deepEqual([look(view).main, look(view).error], ['next: Next question in 10 s', HELPER_DOWN]);
  // The helper is back and the quiz moves on by itself: the words go.
  await socket(asked(1));
  assert.deepEqual([look(view).clock, look(view).error], ['30 seconds left', null]);
});

test('the pause: "Next question in 0 s" for 5 s, then the big Next question; Finish opens without the helper’s words', async (t) => {
  const { view, calls, server, socket, wait, press } = await openRoom(t);
  await socket(asked(0), ...closing());
  assert.equal(look(view).main, 'next: Next question in 10 s');
  await wait(10000);
  assert.equal(look(view).main, 'next: Next question in 0 s');
  await wait(4750);
  assert.equal(look(view).main, 'next: Next question in 0 s', 'nothing changes before 5 s past 0');
  await wait(250);
  assert.equal(look(view).main, 'next: Next question');
  assert.equal(look(view).present[2], 'next: Next question', 'on Present too');
  server.refuse = true;
  await press(byMst(byMst(view.root, 'live-side'), 'live-main'));
  assert.deepEqual([calls, look(view).error], [['skip-cooldown'], HELPER_DOWN]);
  // The words offer finishing; the Finish window doesn't show them as its own failure.
  const finish = nodes(view.root, (node) => node.type === 'Button' && textOf(node) === 'Finish quiz')[0];
  await act(async () => finish.props.onClick());
  const dialog = nodes(view.root, (node) => node.type === 'ConfirmDialog')[0];
  assert.deepEqual([dialog.props.open, dialog.props.error], [true, null]);
});

test('teacher-paced: Show answers was already the main button, and 5 s after 0 the clock says "Time’s up"', async (t) => {
  const { view, socket, wait } = await openRoom(t, { auto: false });
  await socket(asked(0));
  await wait(34750);
  assert.deepEqual([look(view).clock, look(view).main], ['0 seconds left', 'reveal: Show answers']);
  await wait(250);
  assert.deepEqual([look(view).clock, look(view).main], ["Time's up", 'reveal: Show answers']);
});

// The Designer's P1 (15:30): inside the button's auto-wide column, the sentence squeezed "3 of 4 answered" to one
// letter a line at 1024 and 768 px. It is the side panel's own row now: under the count and button below 900 px,
// just above the button in the wide column.
test('the side panel: a failed press’s words are a row of their own, outside the button’s group', async (t) => {
  const { view, server, socket, press } = await openRoom(t, { auto: false });
  await socket(asked(0));
  const part = (match) => byMst(view.root, 'live-side').children.find(match);
  const names = () => part((child) => child.props.sx?.overflowY === 'auto');
  const group = () => part((child) => child.props.sx?.gridColumn === 3);
  const message = () => part((child) => child.type === 'Alert');
  assert.equal(names().props.sx.gridRow, 2);
  server.refuse = true;
  await press(byMst(group(), 'live-main'));
  assert.equal(textOf(message()), HELPER_DOWN, 'a direct child of the side panel');
  assert.deepEqual(
    nodes(group(), (node) => node.type === 'Alert'),
    [],
    'not in the button’s group'
  );
  const { py, textWrap, gridColumn, gridRow } = message().props.sx;
  assert.deepEqual(
    { py, textWrap, gridColumn, gridRow, wide: message().props.sx['@container (min-width: 900px)'] },
    { py: 0, textWrap: 'pretty', gridColumn: '1 / -1', gridRow: 2, wide: { gridColumn: 'auto', gridRow: 'auto' } }
  );
  assert.equal(names().props.sx.gridRow, 3, 'the names move down a row');
  await act(async () => message().props.onClose());
  assert.deepEqual([message(), names().props.sx.gridRow], [undefined, 2]);
});

test('at phone width the strip says "Time’s up" in the ring’s place, and holds the big Show answers', async (t) => {
  const { view, socket, wait } = await openRoom(t, { phone: true });
  await socket(asked(0));
  const strip = () => byMst(view.root, 'live-strip');
  await wait(34750);
  assert.deepEqual([timerOf(strip()), Boolean(byMst(strip(), 'live-early'))], ['0 seconds left', true]);
  await wait(250);
  assert.equal(timerOf(strip()), null);
  assert.match(textOf(strip()), /Time's up/);
  assert.deepEqual(
    [byMst(strip(), 'live-main')?.props['data-action'], byMst(strip(), 'live-early')],
    ['reveal', undefined]
  );
});

test('pupils: "Checking your answer…" for 10 s, then "Answer sent ✓" and "Wait for your teacher", until the mark shows', async (t) => {
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
  const typed = { ...QUESTIONS[0], type: 'short_answer', options: [], points: 10, match_level: 'meaning' };
  const draw = (feedback) => React.createElement(LiveClosed, { question: typed, feedback, answered: true });
  let view;
  await act(async () => {
    view = create(draw({ is_correct: null, points_earned: 0, pending: true }));
  });
  const seen = () => {
    const panel = byMst(view.root, 'pupil-closed');
    return [panel.props['data-tone'], textOf(panel)];
  };
  assert.deepEqual(seen(), ['waiting', 'Checking your answer…']);
  await act(async () => t.mock.timers.tick(9999));
  assert.deepEqual(seen(), ['waiting', 'Checking your answer…'], 'not before 10 s');
  await act(async () => t.mock.timers.tick(1));
  assert.deepEqual(seen(), ['plain', 'Answer sent ✓Wait for your teacher'], 'no error: their teacher has the message');
  // The helper is back and the mark arrives: the screen goes on as normal.
  await act(async () => view.update(draw({ is_correct: true, points_earned: 10, pending: false })));
  assert.deepEqual(seen(), ['right', 'Right · 10 of 10 points']);
  await act(async () => view.unmount());
});

test('pupils, the closed question’s words: the long wait changes only "Checking your answer…"', () => {
  const typed = { type: 'short_answer', points: 10, match_level: 'close' };
  const pending = { is_correct: null, pending: true };
  assert.equal(CHECKING_MS, 10000);
  assert.deepEqual(closedOutcome(typed, pending, true, { waitedLong: true }), {
    tone: 'plain',
    title: PLAY.answerSent,
    line: PLAY.waitForTeacher,
  });
  assert.deepEqual([PLAY.answerSent, PLAY.waitForTeacher], ['Answer sent ✓', 'Wait for your teacher'], 'no new words');
  assert.deepEqual(closedOutcome(typed, pending, true), { tone: 'waiting', title: 'Checking your answer…' });
  const marked = closedOutcome(typed, { is_correct: true, points_earned: 10 }, true, { waitedLong: true });
  assert.equal(marked.tone, 'right', 'a mark always shows');
  const teacher = closedOutcome(typed, { ...pending, marking_status: 'teacher' }, true, { waitedLong: true });
  assert.equal(teacher.title, PLAY.teacherWillMark);
});

// The pupils' 0 s (design.md §3.5 and §4, amended 15:02): the teacher's STUCK_MS rule, in words pupils already know.
test('pupils, the next-question line: "in 0 s" stands for 5 s, then "Next question…"; teacher-paced, at once', () => {
  const movesOnAt = at(10);
  assert.deepEqual(
    [0, 9.001, 10, 14.999, 15, 60].map((seconds) => nextLine(movesOnAt, at(seconds))),
    [
      'Next question in 10 s',
      'Next question in 1 s',
      'Next question in 0 s',
      'Next question in 0 s',
      'Next question…',
      'Next question…',
    ]
  );
  assert.equal(nextLine(null, at(0)), 'Next question…', 'teacher-paced, as before');
  assert.deepEqual([PLAY.nextSoon, PLAY.nextIn(0)], ['Next question…', 'Next question in 0 s'], 'no new words');
});

test('pupils, auto pace, rendered: "Next question in 0 s" until 5 s after 0, then "Next question…"', async (t) => {
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
  const draw = (movesOnAt) =>
    React.createElement(LiveClosed, {
      question: QUESTIONS[0],
      feedback: { is_correct: true, points_earned: 10 },
      answered: true,
      movesOnAt,
    });
  let view;
  await act(async () => {
    view = create(draw(at(10)));
  });
  const line = () => textOf(nodes(view.root, (node) => node.props['aria-live'] === 'polite')[0]);
  assert.equal(line(), 'Next question in 10 s');
  await act(async () => t.mock.timers.tick(10000));
  assert.equal(line(), 'Next question in 0 s');
  await act(async () => t.mock.timers.tick(4500));
  assert.equal(line(), 'Next question in 0 s', 'not before 5 s after 0');
  await act(async () => t.mock.timers.tick(500));
  assert.equal(line(), 'Next question…', 'the next question is late: no count stuck at 0');
  await act(async () => view.update(draw(null)));
  assert.equal(line(), 'Next question…', 'teacher-paced');
  await act(async () => view.unmount());
});

// S5.1 (SOT-5 item 2, R2-Q43): the room keeps its own line for short drops, and never shows it with the dialog.
test('the teacher’s room: "Reconnecting…" while the link is down; after 8 s, if the API doesn’t answer, only "back shortly"', async (t) => {
  const net = { api: false, asked: 0 };
  const original = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  const fetch = async (url) => {
    net.asked += 1;
    if (String(url).endsWith('/api/health') && !net.api) throw new TypeError('Failed to fetch');
    return { ok: true, status: 200 };
  };
  Object.defineProperty(globalThis, 'fetch', { value: fetch, configurable: true, writable: true });
  globalThis.hostConnected = false;
  t.after(() => {
    Object.defineProperty(globalThis, 'fetch', original);
    globalThis.hostConnected = undefined;
  });
  const room = await openRoom(t);
  await room.socket(asked(0)); // the line shows in the strip above the running question
  const linkLine = () => textOf(room.view.root).includes(LIVE.reconnecting);
  const pass = (ms) => act(async () => (t.mock.timers.tick(ms), await settle()));
  assert.equal(linkLine(), true);
  await pass(7999);
  assert.deepEqual([linkLine(), net.asked], [true, 0], 'a short drop: the room’s own line only');
  await pass(1);
  assert.equal(linkLine(), false, 'the health check fails too: "back shortly" shows instead');
  net.api = true;
  await pass(7000);
  assert.equal(linkLine(), true, 'the API answers while the link is still down: the room’s own line again');
});
