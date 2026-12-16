// The pupil's end screens while marks are still to come (Phase 1.68 S2.9; design.md §3.1, §3.3, §4): the real HandedIn and
// LiveEnd drawn with stand-ins for MUI, the query cache, the router and the server, on a fake clock, so the asking, the
// words and the stops show without a browser.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements, whose props the tests read.
const mui = {};
for (const name of ['Alert', 'Box', 'Button', 'Paper', 'Skeleton', 'Typography']) mui[name] = name;

// The query cache as a small store: a query reads once when it is enabled, and setQueryData writes and redraws.
const cache = new Map();
const watchers = new Set();
const queryOptions = [];
const client = {
  setQueryData: (key, data) => {
    cache.set(JSON.stringify(key), data);
    watchers.forEach((redraw) => redraw());
    return data;
  },
};
const reactQuery = {
  useQueryClient: () => client,
  useQuery: (options) => {
    const [, redraw] = React.useReducer((count) => count + 1, 0);
    const key = JSON.stringify(options.queryKey);
    queryOptions.push(options);
    React.useEffect(() => {
      watchers.add(redraw);
      return () => watchers.delete(redraw);
    }, []);
    React.useEffect(() => {
      if (options.enabled !== false && !cache.has(key)) {
        options.queryFn().then(
          (data) => client.setQueryData(options.queryKey, data),
          () => {}
        );
      }
    }, [options.enabled, key]);
    const data = cache.get(key);
    return { data, isPending: data === undefined, isError: false, error: null, refetch: async () => {} };
  },
};
const navigated = [];
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/material/styles': { keyframes: () => 'keyframes' },
  '@tanstack/react-query': reactQuery,
  'react-router-dom': { useNavigate: () => (path) => navigated.push(path) },
};

// The server, as the screens' own api file sees it: each call goes to globalThis.pupilServer, which a test sets.
const STAND_INS = {
  api: `export const getHomeworkProgress = (...args) => globalThis.pupilServer.progress(...args);
export const getHomeworkReview = (...args) => globalThis.pupilServer.homeworkReview(...args);
export const getLiveReview = (...args) => globalThis.pupilServer.liveReview(...args);`,
  review: "import { createElement } from 'react'; export default (props) => createElement('AnswerReview', props);",
};
const bundle = await build({
  stdin: {
    contents: `export { default as HandedIn } from './src/areas/quizzes/play/HandedIn.jsx';
export { default as LiveEnd } from './src/areas/quizzes/play/LiveEnd.jsx';`,
    resolveDir: process.cwd(),
  },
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
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'stand-in' }));
        b.onResolve({ filter: /^\.\/api$/ }, () => ({ path: 'api', namespace: 'stand-in' }));
        b.onResolve({ filter: /^\.\/AnswerReview$/ }, () => ({ path: 'review', namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
          contents: STAND_INS[args.path] ?? `export default ${JSON.stringify(args.path.split('/').pop())};`,
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { HandedIn, LiveEnd } = loaded.exports;

const NOW = Date.parse('2026-12-16T09:01:00.000Z');
const settle = () => new Promise((resolve) => setImmediate(resolve)); // setImmediate isn't faked

// A page on a fake clock, with `server` answering its reads. advance() moves the clock on 5 s at a time, as it really
// goes, and lets each ask finish before the next step; line() is the score line, dots() the waiting dots in it. Opening
// a page closes the one before it, so an old page never asks the new test's server.
const mounted = [];
async function mount(t, element, server) {
  await act(async () => mounted.splice(0).forEach((old) => old.unmount()));
  t.mock.timers.reset(); // a test may open two pages
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  cache.clear();
  queryOptions.length = 0;
  globalThis.pupilServer = server;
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
  const line = () =>
    view.root.findAll((node) => node.type === 'Box' && node.props['data-mst'] === 'pupil-score-line')[0];
  const dots = () => view.root.findAll((node) => node.type === 'Box' && node.props.sx?.width === 12);
  return { view, advance, line, dots };
}

// A server call answered from `replies` in order (an Error fails the call); after the last one, `still`. Every call is
// noted in `calls`.
const replying =
  (replies, calls, still) =>
  async (...args) => {
    const next = replies[calls.push(args) - 1] ?? still;
    if (next instanceof Error) throw next;
    return next;
  };

const textOf = (node) => {
  if (typeof node === 'string') return node;
  if (node == null) return '';
  return (Array.isArray(node) ? node : (node.children ?? [])).map(textOf).join('');
};
// The words the score line says: every text in it, from the screen's own elements.
const said = (page) => {
  const found = page.line();
  if (!found) return null;
  return found
    .findAll((node) => typeof node.type === 'string')
    .flatMap((node) => node.children.filter((child) => typeof child === 'string'))
    .join('');
};
// Whether the score arrives with the 200 ms fade (RightLine's fadeIn).
const fades = (page) => page.line().findAll((node) => String(node.props.sx?.animation).includes('200ms')).length > 0;
const button = (page, words) =>
  page.view.root.findAll((node) => node.type === 'Button' && textOf(node.children) === words)[0];
const press = (node) => act(async () => node.props.onClick());

// --- homework: the hand-in screen ---
const WAITING = { marking_pending: true, needs_teacher: false, score: null };
const MARKED = { marking_pending: false, needs_teacher: false, score: 7 };
const teacher = { marking_pending: true, needs_teacher: true, score: null };
const run = (settings = {}) => ({
  session_id: 's1',
  student_token: 'tok',
  settings,
  questions: [{ points: 4 }, { points: 6 }],
});
const handedIn = { submitted_at: '2026-12-16T09:00:00Z', final_score: null, total_possible_points: 10, ...WAITING };

// The hand-in screen, and the progress asks it makes (`asks`), answered from `replies`.
async function openHomework(t, { settings, result = handedIn, replies = [] } = {}) {
  const asks = [];
  const element = React.createElement(HandedIn, { run: run(settings), result, teacher: 'Ms Patel' });
  const page = await mount(t, element, {
    progress: replying(replies, asks, WAITING),
    homeworkReview: async () => ({ reviews: [] }),
  });
  return { ...page, asks };
}

test('a typed answer is still marked: the dot and "Checking your answers…", asked again every 5 s, then the score fades in', async (t) => {
  const page = await openHomework(t, { replies: [WAITING, MARKED] });
  assert.equal(said(page), 'Checking your answers…');
  assert.equal(page.line().props['data-stage'], 'checking');
  assert.equal(page.line().props.role, 'status', 'a screen reader says the score when it comes');
  assert.equal(page.dots().length, 1);
  assert.equal(page.asks.length, 0, 'nothing is asked at once: the hand-in reply already said');
  await page.advance(5000);
  assert.equal(page.asks.length, 1);
  assert.equal(said(page), 'Checking your answers…');
  await page.advance(5000);
  assert.equal(page.asks.length, 2);
  assert.equal(said(page), 'You got 7 of 10 points');
  assert.equal(page.dots().length, 0);
  assert.equal(fades(page), true, 'it replaces the waiting row with a 200 ms fade');
  await page.advance(120000);
  assert.equal(page.asks.length, 2, 'nothing more is asked once the score is here');
  assert.deepEqual(page.asks[0], ['s1', 'tok']);
});

test('an answer needs the teacher: its words, and the page stops asking, even while another mark is still to come', async (t) => {
  const page = await openHomework(t, { replies: [WAITING, teacher] });
  await page.advance(10000);
  assert.equal(said(page), 'Your score shows when your teacher finishes marking.');
  assert.equal(page.line().props['data-stage'], 'teacher');
  assert.equal(page.dots().length, 0);
  await page.advance(120000);
  assert.equal(page.asks.length, 2);
});

test('after 4 minutes the asking stops, and the row is plain text that points to the answers, or here without them', async (t) => {
  const page = await openHomework(t);
  await page.advance(235000);
  assert.deepEqual([page.asks.length, said(page)], [47, 'Checking your answers…']);
  await page.advance(5000);
  assert.equal(page.asks.length, 48);
  assert.equal(said(page), "Your score isn't ready yet. Your marks will show in your answers once marking is done.");
  assert.equal(page.dots().length, 0);
  await page.advance(120000);
  assert.equal(page.asks.length, 48, 'no ask after 4 minutes');
  const without = await openHomework(t, { settings: { show_answer_feedback: false } });
  await without.advance(240000);
  assert.equal(said(without), "Your score isn't ready yet. It will show here once marking is done.");
  assert.match(textOf(without.view.toJSON()), /Your teacher will share the answers later\./);
});

test('the score is off for this homework: no row at all, even while marks wait, and nothing is asked', async (t) => {
  const page = await openHomework(t, { settings: { show_final_score_to_students: false } });
  assert.equal(page.line(), undefined);
  await page.advance(60000);
  assert.equal(page.asks.length, 0);
  assert.match(textOf(page.view.toJSON()), /Handed in to Ms Patel/);
});

test('a failed ask is silent: the row stays, and the next ask tries again', async (t) => {
  const page = await openHomework(t, { replies: [new Error('offline'), WAITING, MARKED] });
  await page.advance(5000);
  assert.equal(said(page), 'Checking your answers…');
  assert.equal(page.view.root.findAll((node) => node.type === 'Alert').length, 0, 'no error for the pupil');
  await page.advance(10000);
  assert.equal(said(page), 'You got 7 of 10 points');
});

test('the tick, the heading and Done never wait', async (t) => {
  const page = await openHomework(t);
  const text = textOf(page.view.toJSON());
  assert.match(text, /Handed in to Ms Patel/);
  assert.match(text, /See my answers/);
  assert.match(text, /Done/);
  button(page, 'Done').props.onClick();
  assert.deepEqual(navigated.splice(0), ['/join']);
});

test('a hand-in with nothing waiting shows the score at once, as today: no asking and no fade', async (t) => {
  const result = { ...handedIn, final_score: 7, marking_pending: false };
  const page = await openHomework(t, { result });
  assert.equal(said(page), 'You got 7 of 10 points');
  assert.equal(fades(page), false);
  await page.advance(30000);
  assert.equal(page.asks.length, 0);
});

test('a pupil coming back is asked once, at once: the score, or the waiting row that goes on being asked', async (t) => {
  const back = { submitted_at: '2026-12-16T09:00:00Z' };
  const marked = await openHomework(t, { result: back, replies: [MARKED] });
  await marked.advance(1, 1);
  assert.equal(marked.asks.length, 1);
  assert.equal(said(marked), 'You got 7 of 10 points', "the total comes from the homework's own questions");
  assert.equal(fades(marked), false, 'they never saw a waiting row');
  await marked.advance(60000);
  assert.equal(marked.asks.length, 1);
  const waiting = await openHomework(t, { result: back, replies: [WAITING, MARKED] });
  await waiting.advance(1, 1);
  assert.equal(said(waiting), 'Checking your answers…');
  await waiting.advance(5000);
  assert.equal(said(waiting), 'You got 7 of 10 points');
  assert.equal(fades(waiting), true);
});

test('the answers are read again on each opening while marks wait, and the pupil opens them only with feedback on', async (t) => {
  const page = await openHomework(t);
  const options = () => queryOptions.at(-1);
  assert.equal(options().enabled, false);
  assert.equal(options().staleTime({ state: { data: { reviews: [{ marking_status: 'pending' }] } } }), 0);
  assert.equal(options().staleTime({ state: { data: { reviews: [{ marking_status: 'graded' }] } } }), Infinity);
  await press(button(page, 'See my answers'));
  assert.equal(options().enabled, true);
});

// --- live: the end screen ---
const right = {
  question_type: 'multiple_choice',
  student_answer: [0],
  is_correct: true,
  points_earned: 10,
  max_points: 10,
  marking_status: 'graded',
};
const typed = { question_type: 'short_answer', student_answer: ['x'], is_correct: null, points_earned: null };
const SCORED = {
  marking_pending: false,
  total_score: 26,
  max_possible_score: 40,
  total_questions: 4,
  correct_count: 3,
  reviews: [right, right, right, { ...right, is_correct: false, points_earned: 0 }],
};
const LANDING = {
  ...SCORED,
  marking_pending: true,
  total_score: null,
  reviews: [right, { ...typed, marking_status: 'pending' }],
};
// One answer the AI gave up on while another is still pending, and then with nothing pending: marking_pending is true
// throughout, since it stays true while any answer is unmarked, the teacher's included.
const STILL_LANDING = {
  ...LANDING,
  reviews: [right, { ...typed, marking_status: 'pending' }, { ...typed, marking_status: 'teacher' }],
};
const GAVE_UP = {
  ...LANDING,
  reviews: [
    right,
    { ...typed, is_correct: true, points_earned: 5, marking_status: 'graded' },
    { ...typed, marking_status: 'teacher' },
  ],
};
const REVIEW_KEY = JSON.stringify(['quizPupil', 'live1', 'review']);
const statusesCached = () => cache.get(REVIEW_KEY).reviews.map((item) => item.marking_status);
const SHOWN = { showResults: true, showLeaderboard: false };

// The end screen, and every read of the pupil's review it makes (`reads`, the first one included).
async function openLive(t, { end = SHOWN, replies = [] } = {}) {
  const reads = [];
  const place = { session: { id: 'live1' }, guestToken: 'g1', participant: { id: 'p1' } };
  const element = React.createElement(LiveEnd, { place, end, leaderboard: [] });
  const page = await mount(t, element, { liveReview: replying(replies, reads, LANDING) });
  return { ...page, reads };
}

test('live end, marks landing: the dot and "Checking your answers…", asked every 5 s, then the score fades in', async (t) => {
  const page = await openLive(t, { replies: [LANDING, LANDING, SCORED] });
  assert.equal(said(page), 'Checking your answers…');
  assert.equal(page.line().props.role, 'status');
  assert.equal(page.dots().length, 1);
  assert.match(textOf(page.view.toJSON()), /See my answers/, 'See my answers stays the card’s main button');
  assert.equal(page.reads.length, 1, 'the first read, when the screen opened');
  await page.advance(5000);
  assert.equal(page.reads.length, 2);
  assert.equal(said(page), 'Checking your answers…');
  await page.advance(5000);
  assert.equal(page.reads.length, 3);
  assert.match(said(page), /^You got 26 of 40 points3 right · 1 wrongWell done!$/);
  assert.equal(page.dots().length, 0);
  assert.equal(fades(page), true, 'it replaces the waiting row with a 200 ms fade');
  await page.advance(120000);
  assert.equal(page.reads.length, 3, 'nothing more is asked once the score is here');
  assert.deepEqual(page.reads[0], ['live1', 'g1']);
});

test('live end, an answer needs the teacher: its words win at once, and the asking goes on while another answer is pending', async (t) => {
  const page = await openLive(t, { replies: [LANDING, STILL_LANDING, STILL_LANDING, GAVE_UP] });
  assert.equal(said(page), 'Checking your answers…');
  await page.advance(5000);
  assert.equal(said(page), 'Your score shows when your teacher finishes marking.', 'the teacher words win at once');
  assert.equal(page.dots().length, 0);
  assert.deepEqual(statusesCached(), ['graded', 'pending', 'teacher']);
  await page.advance(5000);
  assert.equal(page.reads.length, 3, 'an answer is still pending, so its mark is still asked for');
  await page.advance(5000);
  assert.equal(page.reads.length, 4);
  assert.deepEqual(statusesCached(), ['graded', 'graded', 'teacher'], 'the mark that landed on the way is kept');
  assert.equal(said(page), 'Your score shows when your teacher finishes marking.');
  await page.advance(120000);
  assert.equal(page.reads.length, 4, 'only the teacher is left: it stops');
});

test('live end, the teacher is the only one left, from the first read: nothing is asked again', async (t) => {
  const already = await openLive(t, { replies: [GAVE_UP] });
  assert.equal(said(already), 'Your score shows when your teacher finishes marking.');
  await already.advance(60000);
  assert.equal(already.reads.length, 1);
  const beside = await openLive(t, { replies: [STILL_LANDING, GAVE_UP] });
  assert.equal(said(beside), 'Your score shows when your teacher finishes marking.');
  await beside.advance(60000);
  assert.deepEqual([beside.reads.length, statusesCached()], [2, ['graded', 'graded', 'teacher']]);
});

test('live end, still waiting after 4 minutes: the asking stops, and the row says the score shows in the answers', async (t) => {
  const page = await openLive(t);
  await page.advance(235000);
  assert.deepEqual([page.reads.length, said(page)], [48, 'Checking your answers…']);
  await page.advance(5000);
  assert.equal(page.reads.length, 49);
  assert.equal(said(page), "Your score isn't ready yet. Your marks will show in your answers once marking is done.");
  assert.equal(page.dots().length, 0);
  assert.match(textOf(page.view.toJSON()), /See my answers/);
  await page.advance(120000);
  assert.equal(page.reads.length, 49, 'no ask after 4 minutes');
});

test('live end, a failed ask is silent: the card stays, and the next ask tries again', async (t) => {
  const page = await openLive(t, { replies: [LANDING, new Error('offline'), SCORED] });
  await page.advance(5000);
  assert.equal(said(page), 'Checking your answers…');
  assert.equal(page.view.root.findAll((node) => node.type === 'Alert').length, 0, 'no error for the pupil');
  await page.advance(5000);
  assert.match(said(page), /^You got 26 of 40 points/);
});

test('live end, marked at once: the score as today, with no asking and no fade', async (t) => {
  const page = await openLive(t, { replies: [SCORED] });
  assert.match(said(page), /^You got 26 of 40 points/);
  assert.equal(fades(page), false);
  await page.advance(30000);
  assert.equal(page.reads.length, 1);
});

test('live end, results hidden: "All done!" as today, and nothing is read', async (t) => {
  const page = await openLive(t, { end: { showResults: false, showLeaderboard: false } });
  assert.match(textOf(page.view.toJSON()), /All done!Your answers are with your teacher\./);
  assert.equal(page.line(), undefined);
  await page.advance(60000);
  assert.equal(page.reads.length, 0);
});

test('live end, opening the answers while marks wait asks again, quietly; with nothing waiting it asks nothing', async (t) => {
  const page = await openLive(t, { replies: [LANDING, SCORED] });
  await press(button(page, 'See my answers'));
  assert.equal(page.reads.length, 2, 'asked again as the answers open');
  const review = page.view.root.findAll((node) => node.type === 'AnswerReview')[0];
  assert.ok(review, 'the answers are shown at once, from what is there');
  const failed = await openLive(t, { replies: [LANDING, new Error('offline')] });
  await press(button(failed, 'See my answers'));
  assert.equal(failed.reads.length, 2);
  assert.equal(
    failed.view.root.findAll((node) => node.type === 'AnswerReview').length,
    1,
    'a failed ask changes nothing'
  );
  assert.equal(failed.view.root.findAll((node) => node.type === 'Alert').length, 0);
  const marked = await openLive(t, { replies: [SCORED] });
  await press(button(marked, 'See my answers'));
  assert.equal(marked.reads.length, 1);
});

// --- the cards' layout (Phase 1.68 S2.9, the Designer's fixes F1, F2, F10, F13, F14) ---
const TIME = /^[A-Z][a-z]{2} \d{1,2} [A-Z][a-z]{2}, \d{2}:\d{2}$/; // "Wed 16 Dec, 09:00"
const LATER = 'Your teacher will share the answers later.';
const nodes = (root, type) => root.findAll((node) => node.type === type);
const cardOf = (page, name) => page.view.root.findAll((node) => node.props['data-mst'] === name)[0];
// Where each node comes in the card, top to bottom (-1: not in it).
const placesIn = (card, ...found) => {
  const tree = card.findAll(() => true);
  return found.map((node) => tree.indexOf(node));
};

test('the hand-in heading says who it went to, and the time is its own line under it (F1)', async (t) => {
  const page = await openHomework(t, { result: { ...handedIn, final_score: 7, marking_pending: false } });
  const [heading, when] = nodes(cardOf(page, 'pupil-handed-in'), 'Typography');
  assert.deepEqual([heading.props.component, textOf(heading)], ['h1', 'Handed in to Ms Patel']);
  assert.match(textOf(when), TIME);
  assert.deepEqual(
    [when.props.sx.fontSize, when.props.sx.lineHeight, when.props.sx.color],
    [15, '24px', 'var(--mst-ink-2)']
  );
  const unknown = await openHomework(t, { result: { ...handedIn, submitted_at: null } });
  const lines = nodes(cardOf(unknown, 'pupil-handed-in'), 'Typography').map(textOf);
  assert.equal(lines[0], 'Handed in to Ms Patel');
  assert.equal(lines.filter((line) => TIME.test(line)).length, 0, 'no time known: no time line');
});

test('the answers-later note sits with the score, above the buttons; the buttons are as tall as each other; the score is bold (F1, F13, F14)', async (t) => {
  const off = await openHomework(t, { settings: { show_answer_feedback: false } });
  const card = cardOf(off, 'pupil-handed-in');
  const actions = card.findAll((node) => node.type === 'Box' && node.props.sx?.mt === 1)[0];
  const note = nodes(card, 'Typography').find((node) => textOf(node) === LATER);
  assert.deepEqual(nodes(actions, 'Button').map(textOf), ['Done'], 'the group holds buttons only');
  assert.equal(nodes(actions, 'Typography').length, 0);
  const [lineAt, noteAt, actionsAt] = placesIn(card, off.line(), note, actions);
  assert.ok(lineAt > -1 && lineAt < noteAt && noteAt < actionsAt, 'the score line, then the note, then the buttons');
  assert.deepEqual([note.props.sx.fontSize, note.props.sx.lineHeight], [15, '24px']);
  const on = await openHomework(t, { result: { ...handedIn, final_score: 7, marking_pending: false } });
  const buttons = nodes(cardOf(on, 'pupil-handed-in'), 'Button');
  assert.deepEqual(buttons.map(textOf), ['See my answers', 'Done']);
  assert.deepEqual(
    buttons.map((button) => button.props.sx.minHeight),
    [56, 56],
    'one group, one height'
  );
  assert.equal(nodes(cardOf(on, 'pupil-handed-in'), 'Typography').filter((node) => textOf(node) === LATER).length, 0);
  const score = nodes(on.line(), 'Typography')[0];
  assert.deepEqual([textOf(score), score.props.sx.fontWeight], ['You got 7 of 10 points', 600]);
});

test('the waiting rows balance their lines, so a last word is never alone on a line (F2)', async (t) => {
  const row = (page) => page.line().findAll((node) => node.props.sx?.textWrap)[0];
  const checking = await openHomework(t);
  assert.equal(row(checking).props.sx.textWrap, 'balance', 'the dot and "Checking your answers…"');
  const forTeacher = await openHomework(t, { replies: [teacher] });
  await forTeacher.advance(5000);
  assert.equal(row(forTeacher).props.sx.textWrap, 'balance', 'the teacher line');
  const late = await openHomework(t);
  await late.advance(240000);
  assert.equal(row(late).props.sx.textWrap, 'balance', 'the late line');
});

test('live end, marks still to come: "All done!" heads the card above the row, and the score replaces it (F10)', async (t) => {
  const heads = (page) => nodes(cardOf(page, 'pupil-end'), 'Typography').filter((node) => textOf(node) === 'All done!');
  const page = await openLive(t, { replies: [LANDING, SCORED] });
  assert.equal(heads(page).length, 1, 'while the AI marks');
  const [head] = heads(page);
  const { fontFamily, fontSize, lineHeight, fontWeight, mb } = head.props.sx;
  assert.deepEqual([fontFamily, fontSize, lineHeight, fontWeight, mb], ['var(--font-display)', 24, '30px', 600, 1]);
  const [headAt, lineAt] = placesIn(cardOf(page, 'pupil-end'), head, page.line());
  assert.ok(headAt > -1 && headAt < lineAt, 'above the status row');
  assert.equal(nodes(page.line(), 'Typography').filter((node) => node === head).length, 0, 'and outside it');
  await page.advance(5000);
  assert.equal(heads(page).length, 0, 'the score replaces it');
  assert.match(said(page), /^You got 26 of 40 points/);
  const late = await openLive(t);
  await late.advance(240000);
  assert.equal(heads(late).length, 1, 'still headed after 4 minutes');
  const forTeacher = await openLive(t, { replies: [GAVE_UP] });
  assert.equal(heads(forTeacher).length, 1, 'and while an answer waits for the teacher');
  const marked = await openLive(t, { replies: [SCORED] });
  assert.equal(heads(marked).length, 0, 'marked at once: the score alone, as today');
});
