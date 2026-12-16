// The quiz review page's "Needs your mark" (Phase 1.68 S2.9; design.md §3.6, §6): an answer the AI gave up on has its own
// state, chip, map square and legend line, counts in "Needs a look", starts with an empty mark box, and turns into
// "Marked by you" once the teacher marks it. The real card and layout are drawn with stand-ins for MUI and the cards.
// Area: quizzes
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const h = React.createElement;

const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { Chip: 'Chip' },
};
// Stand-ins by import: icons and the parts of a card that are not under test are plain elements.
const plain = (name) => `export default ${JSON.stringify(name)};`;
const STAND_INS = [
  [/\/components\/common\/MathTextDisplay$/, plain('MathText')],
  [/\/components\/review\/(CardStatus|MarkField)$/, (path) => plain(path.split('/').pop())],
  [
    /\/components\/review\/ReviewCard$/,
    "import { createElement as h } from 'react'; export default ({ chip, question, children }) => h('ReviewCard', null, chip, question, children);",
  ],
  [/^\.\/CommentField$/, plain('CommentField')],
  [/\/config$/, 'export const config = { apiBaseUrl: "" };'],
];
const built = await build({
  stdin: {
    contents: `export { default as QuizCard } from './src/areas/quizzes/review/QuizCard.jsx';
export { default as ReviewLayout } from './src/components/review/ReviewLayout.jsx';
export * from './src/areas/quizzes/review/answers.js';
export { PUPIL_REVIEW } from './src/areas/quizzes/review/words.js';
export { REVIEW } from './src/components/review/words.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  loader: { '.css': 'empty' },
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
        for (const [filter, code] of STAND_INS) {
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
const r = loaded.exports;
const { QuizCard, ReviewLayout, PUPIL_REVIEW, REVIEW } = r;

const textOf = (node) => (typeof node === 'string' ? node : (node.children ?? []).map(textOf).join(''));

// A C3 question with its answer, as the review page reads it.
const question = (answer, extra = {}) => ({
  question_id: extra.id ?? 'q1',
  number: extra.number ?? 1,
  type: extra.type ?? 'short_answer',
  text: 'Which is the capital of Iran?',
  options: [],
  correct_answer: ['Tehran'],
  points: extra.points ?? 10,
  match_level: 'meaning',
  answer: { state: 'answered', points: 0, comment: null, marked_by: 'ai', revision: 'r1', ...answer },
});
const gaveUp = (extra, answer) =>
  question({ state: 'needs_teacher', points: null, value: ['teh ran'], ...answer }, extra);
const waiting = (extra) => question({ state: 'waiting_for_mark', points: null, value: ['teh ran'] }, extra);
const right = (extra) => question({ points: 10, is_correct: true, value: ['Tehran'] }, extra);

test('an answer the AI gave up on is its own state: not waiting, counted in Needs a look, and never a made-up 0', () => {
  const needs = gaveUp();
  assert.equal(r.stateOf(needs), 'needs');
  assert.equal(r.stateOf(waiting()), 'waiting', 'the AI is still on a waiting one');
  assert.equal(r.needsLook(needs), true);
  assert.equal(r.chipOf(needs), 'needs');
  assert.deepEqual(r.mapItem({ ...needs, number: 3 }), {
    id: 'q1',
    label: '3',
    state: 'needs',
    changed: false,
    needsLook: true,
  });
  assert.equal(r.stateOf(gaveUp({}, { points: 0 })), 'needs', 'its state wins over any points');
  assert.equal(r.stateOf(gaveUp({ type: 'poll' })), 'plain', 'a poll is never marked');
  assert.deepEqual(r.valuesOf(needs), { mark: '', comment: '' }, 'the mark box starts empty');
  assert.deepEqual(r.valuesOf(gaveUp({}, { points: 0 })), { mark: '', comment: '' }, 'even if the server sends 0');
});

test('marking it turns the chip into "Marked by you", and a full mark takes it out of Needs a look', () => {
  const marked = question({ state: 'answered', points: 10, marked_by: 'teacher', is_correct: true });
  assert.equal(r.chipOf(marked), 'teacher');
  assert.equal(r.needsLook(marked), false);
  const part = question({ state: 'answered', points: 6, marked_by: 'teacher' });
  assert.deepEqual([r.chipOf(part), r.stateOf(part)], ['teacher', 'part']);
  assert.deepEqual(r.valuesOf(marked), { mark: '10', comment: '' });
});

const chipOf = (view) => view.root.findAll((node) => node.type === 'Chip')[0];
const card = async (item) => {
  let view;
  await act(async () => {
    view = create(h(QuizCard, { question: item, card: null, locked: false, onReload: () => {} }));
  });
  return view;
};

test('the card\'s chip reads "Needs your mark", outlined with an icon, beside the others', async () => {
  const chip = chipOf(await card(gaveUp()));
  assert.equal(chip.props.label, 'Needs your mark');
  assert.equal(chip.props['data-key'], 'needs');
  assert.equal(chip.props.variant, 'outlined');
  assert.equal(chip.props.color, 'default');
  assert.ok(chip.props.icon, 'a state is never colour alone');
  assert.equal(chipOf(await card(waiting())).props.label, 'Waiting for a mark');
  const marked = question({ state: 'answered', points: 4, marked_by: 'teacher' });
  assert.equal(chipOf(await card(marked)).props.label, 'Marked by you');
  assert.equal(chipOf(await card(right())).props.label, 'Right');
});

test('the map: a square and a legend line in their own state, after "Waiting for a mark", and it counts in Needs a look', async () => {
  const items = [right({ id: 'a', number: 1 }), gaveUp({ id: 'b', number: 2 }), waiting({ id: 'c', number: 3 })];
  let view;
  await act(async () => {
    view = create(
      h(ReviewLayout, {
        items: items.map(r.mapItem),
        legend: PUPIL_REVIEW.legend,
        renderCard: (item) => h('Card', { key: item.id }, item.id),
      })
    );
  });
  const squares = view.root.findAll((node) => node.type === 'button' && node.props.className === 'mst-rv-square');
  assert.deepEqual(
    squares.map((square) => square.props['data-state']),
    ['right', 'needs', 'waiting']
  );
  assert.equal(squares[1].props['aria-label'], 'Question 2, Needs your mark');
  const legend = view.root.findAll((node) => node.type === 'li' && node.props['data-state']);
  assert.deepEqual(
    legend.map((line) => [line.props['data-state'], textOf(line)]),
    [
      ['right', 'Right'],
      ['waiting', 'Waiting for a mark'],
      ['needs', 'Needs your mark'],
    ]
  );
  const filter = view.root.findAll((node) => node.type === 'button' && /^Needs a look/.test(textOf(node)));
  assert.equal(textOf(filter[0]), 'Needs a look (2)', 'the answer needing the teacher and the waiting one');
});

test('the words, as the design says them, and the page hands its legend to the layout', () => {
  assert.equal(PUPIL_REVIEW.chips.needs, 'Needs your mark');
  assert.deepEqual(PUPIL_REVIEW.legend, { needs: 'Needs your mark' });
  assert.equal(
    REVIEW.legend.needs,
    undefined,
    "the shared legend is the assessment page's too: the quiz page words its own"
  );
  assert.deepEqual(r.neverShownIn(Object.values(PUPIL_REVIEW.chips).join(' ') + PUPIL_REVIEW.legend.needs), []);
  const page = fs.readFileSync('src/areas/quizzes/review/ReviewPage.jsx', 'utf8');
  assert.match(page, /legend=\{PUPIL_REVIEW\.legend\}/);
});

test('the look: the one filled square, in the warning colour with a solid number, and a solid-outline chip, tokens only (design.md §3.6, §6)', () => {
  const rules = fs.readFileSync('src/components/review/review.css', 'utf8');
  const square =
    '.mst-rv-square[data-state="needs"] { border-color: var(--mst-warn); background: var(--mst-warn); color: var(--mst-solid); }';
  const legend =
    '.mst-rv-legend li[data-state="needs"]::before { border-color: var(--mst-warn); background: var(--mst-warn); }';
  assert.ok(
    rules.includes(square),
    'the square: filled with the warn token, its number in the solid colour (DES-S F8)'
  );
  assert.ok(rules.includes(legend), "the legend's swatch matches");
  assert.match(rules.split(square)[0].split('\n').at(-2), /waiting/, 'after the waiting rule');
  assert.match(rules, /\.mst-rv-square\[data-state="waiting"\] \{ border-style: dashed;/, 'waiting stays dashed');
  assert.doesNotMatch(rules, /\.mst-rv-square[^{]*:(hover|active)/, 'nothing takes the fill off on hover or press');
  const chips = fs.readFileSync('src/areas/quizzes/review/review.css', 'utf8');
  const chip = chips.split('\n').find((line) => line.includes('[data-key="needs"]'));
  assert.match(chip, /border: 1px solid var\(--mst-warn\)/);
  assert.match(chip, /color: var\(--mst-warn-ink\)/);
  for (const line of [square, legend, chip]) {
    assert.doesNotMatch(line, /#[0-9a-f]{3,8}\b|color-mix|dashed/i, 'no hex, no tint, not dashed like waiting');
  }
});

test('the review page opens on the first answer that needs the teacher, not on question 1 (DES-S F9)', async () => {
  const page = fs.readFileSync('src/areas/quizzes/review/ReviewPage.jsx', 'utf8');
  assert.match(page, /const firstNeeds = items\.find\(\(item\) => item\.state === 'needs'\);/);
  assert.match(page, /initialId=\{firstNeeds\?\.id\}/);
  assert.match(page, /items=\{items\}/);
  // The layout opens on it: the map lights its square, and the page scrolls to the card once.
  const asked = [];
  globalThis.document = { getElementById: (id) => (asked.push(id), null) };
  try {
    const items = [right({ id: 'a', number: 1 }), gaveUp({ id: 'b', number: 2 }), waiting({ id: 'c', number: 3 })];
    let view;
    await act(async () => {
      view = create(
        h(ReviewLayout, {
          items: items.map(r.mapItem),
          initialId: 'b',
          legend: PUPIL_REVIEW.legend,
          renderCard: (item) => h('Card', { key: item.id }, item.id),
        })
      );
    });
    const lit = view.root.findAll((node) => node.type === 'button' && node.props['aria-current'] === 'true');
    assert.deepEqual(
      lit.map((square) => square.props['aria-label']),
      ['Question 2, Needs your mark']
    );
    assert.deepEqual(asked, ['review-q-b']);
  } finally {
    delete globalThis.document;
  }
});

test('question text avoids a lone last word: the review card, the pupil screens and the answers window (DES-S F7)', () => {
  const rules = fs.readFileSync('src/components/review/review.css', 'utf8');
  const question = rules.split('\n').find((line) => line.startsWith('.mst-rv-card-question {'));
  assert.match(question, /text-wrap: pretty;/);
  for (const file of ['play/AnswerReview', 'play/QuestionTop', 'homework/PupilAnswers']) {
    const source = fs.readFileSync(`src/areas/quizzes/${file}.jsx`, 'utf8');
    assert.match(source, /textWrap: 'pretty'/, `${file} asks for pretty wrapping`);
  }
});
