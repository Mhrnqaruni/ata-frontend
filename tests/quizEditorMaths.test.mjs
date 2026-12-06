// The quiz editor's maths buttons (Phase 1.54 #328 c): wrapMaths, and each answer box's own Σ, which names itself by
// its box and puts the $ $ in that box only. The answer previews also ask for fractions at the text's size.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// The Σ button focuses its box on the next frame; the test runs that at once.
globalThis.requestAnimationFrame = (run) => run();

// The answers' packages: React as it is, MUI as plain elements, MUI's icons as their names, and the maths preview as
// an element that keeps the props it is given.
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { Chip: 'Chip', IconButton: 'IconButton', InputAdornment: 'InputAdornment', Tooltip: 'Tooltip' },
};
const bundle = await build({
  stdin: {
    contents: `export { ChoiceAnswers } from './src/areas/quizzes/editor/Answers.jsx';
export { wrapMaths, setOption } from './src/areas/quizzes/editor/questionModel.js';
export { CARD } from './src/areas/quizzes/editor/words.js';`,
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
      setup(build) {
        build.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        build.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        build.onResolve({ filter: /MathTextDisplay$/ }, () => ({ path: 'MathTextDisplay', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents:
            "import { createElement } from 'react'; export default (props) => createElement('MathTextDisplay', props);",
        }));
      },
    },
  ],
});
const editor = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], editor, editor.exports);
const { ChoiceAnswers, wrapMaths, CARD } = editor.exports;

test('wrapMaths puts $ $ round the selection, or at the cursor, or at the end with no box', () => {
  assert.deepEqual(wrapMaths({ selectionStart: 1, selectionEnd: 3 }, 'three'), { text: 't$hr$ee', cursor: 4 });
  // Nothing selected: the $ $ go in at the cursor, which sits between them.
  assert.deepEqual(wrapMaths({ selectionStart: 1, selectionEnd: 1 }, 'ab'), { text: 'a$$b', cursor: 2 });
  assert.deepEqual(wrapMaths(null, 'x'), { text: 'x$$', cursor: 2 });
  assert.deepEqual(wrapMaths(undefined, ''), { text: '$$', cursor: 1 });
});

test("each answer box has its own Σ, named by its number, which puts the $ $ in that box's words only", async () => {
  const question = {
    question_type: 'multiple_choice',
    options: ['one', 'two', 'three', '$\\frac{3}{4}$'],
    correct_answer: [],
  };
  const updates = [];
  // A browser input for each box, as the Σ button finds it: its selection, and what it was told to do.
  const inputs = {};
  const input = () => ({
    selectionStart: 0,
    selectionEnd: 0,
    focus() {
      this.focused = true;
    },
    setSelectionRange(start, end) {
      this.range = [start, end];
    },
  });
  let view;
  await act(async () => {
    view = create(
      React.createElement(ChoiceAnswers, { question, number: 2, change: (update) => updates.push(update) }),
      {
        createNodeMock: (element) =>
          element.type === 'input' ? (inputs[element.props['aria-label']] ??= input()) : null,
      }
    );
  });
  const sigmas = view.root.findAll(
    (node) => node.type === 'IconButton' && String(node.props['aria-label']).startsWith(CARD.maths)
  );
  assert.deepEqual(
    sigmas.map((sigma) => sigma.props['aria-label']),
    [1, 2, 3, 4].map((n) => `${CARD.maths}, answer ${n}`)
  );
  // The question box's Σ: the same button in an end adornment, under the same tooltip.
  const adornments = view.root.findAll((node) => node.type === 'InputAdornment');
  assert.deepEqual(
    adornments.map((node) => [node.props.position, node.props.className]),
    Array(4).fill(['end', 'mst-qe-text-tools'])
  );
  assert.deepEqual(view.root.findAll((node) => node.type === 'Tooltip' && node.props.title === CARD.maths).length, 4);
  // Σ in answer 3, with "hr" of "three" selected: only answer 3 changes, and its own box gets the focus and cursor.
  const third = inputs['Question 2, Answer C'];
  [third.selectionStart, third.selectionEnd] = [1, 3];
  await act(async () => sigmas[2].props.onClick());
  assert.equal(updates.length, 1);
  assert.deepEqual(updates[0](question).options, ['one', 'two', 't$hr$ee', '$\\frac{3}{4}$']);
  assert.deepEqual([third.focused, third.range], [true, [4, 4]]);
  assert.equal(Object.entries(inputs).filter(([, box]) => box.focused).length, 1, 'no other box was focused');
  // Σ in answer 1, with nothing selected: its box gets $$, and the question's own words are not part of the update.
  await act(async () => sigmas[0].props.onClick());
  const next = updates[1](question);
  assert.deepEqual(next.options, ['$$one', 'two', 'three', '$\\frac{3}{4}$']);
  assert.equal('question_text' in next, false);
  // The answer previews ask for fractions at the text's size.
  const previews = view.root.findAll((node) => node.type === 'MathTextDisplay');
  assert.deepEqual(
    previews.map((preview) => [preview.props.text, preview.props.displayFractions]),
    [['$\\frac{3}{4}$', true]]
  );
});
