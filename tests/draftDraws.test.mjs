// What "Check the questions" of a new assessment draws again while the teacher types, with react-test-renderer and the
// wizard's own reducer (Phase 1.73): with every question open, a key draws only its own question, once (all 58 were drawn,
// twice, and typing froze), and what is typed, opened, added and removed still shows.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.h = React.createElement;

// MUI is plain elements. The stand-ins for a question's text in its row and for a field write down that they were drawn.
const names = 'Alert Box Button Chip IconButton TextField Typography'.split(' ');
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(names.map((name) => [name, name])),
};
const standIns = {
  MathTextDisplay: 'export default ({ text }) => { globalThis.drawn.push(text); return text; };',
  MathInputWithPreview:
    'export default (props) => { globalThis.fields.push(props.label); return globalThis.h("TextField", props); };',
};
const bundle = await build({
  stdin: {
    contents: `export { default as Reviewer } from './src/components/assessments/uploader/StructureReviewer.jsx';
export { wizardReducerV2, initialStateV2 } from './src/pages/assessments/NewAssessmentV2.state.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  loader: { '.css': 'empty' },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: 'export default () => null;' }));
        b.onResolve({ filter: /\/(MathTextDisplay|MathInputWithPreview)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { Reviewer, wizardReducerV2, initialStateV2 } = loaded.exports;

const one = (n) => ({
  id: `q${n}`,
  printedLabel: String(n),
  text: `Text ${n}`,
  answer: `Answer ${n}`,
  rubric: '',
  maxScore: 2,
});
const reading = {
  sections: [
    { id: 's1', title: 'A', questions: [1, 2, 3].map(one) },
    { id: 's2', title: 'B', questions: [4, 5, 6].map(one) },
  ],
  extractionReview: {
    issues: [
      {
        questionId: 'q2',
        document: 'question_paper',
        field: 'text',
        note: 'A word is hard to read.',
        alternatives: [],
      },
    ],
  },
};

// The wizard's part around the questions: its state and its reducer.
function Wizard({ openAt }) {
  const [state, dispatch] = React.useReducer(wizardReducerV2, {
    ...initialStateV2,
    config: reading,
    status: 'reviewing',
  });
  return React.createElement(Reviewer, { config: state.config, dispatch, disabled: false, reading, openAt });
}

async function open(t, openAt) {
  let view;
  globalThis.drawn = [];
  globalThis.fields = [];
  await act(async () => {
    view = create(React.createElement(Wizard, { openAt }));
  });
  t.after(() => act(() => view.unmount()));
  const button = (words) =>
    view.root.findAll((node) => node.type === 'Button' && [node.props.children].flat().includes(words))[0];
  const row = (n) =>
    view.root.findAll((node) => node.props.className === 'mst-sr-q').find((node) => textOf(node).includes(`Text ${n}`));
  const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(' '));
  return {
    row,
    button,
    field: (n, label) => row(n).findAll((node) => node.type === 'TextField' && node.props.label === label)[0].props,
    toggle: (n) => row(n).findAll((node) => node.props.className === 'mst-extracted-toggle')[0].props,
    rows: () => view.root.findAll((node) => node.props.className === 'mst-sr-q').length,
    async drawnBy(deed) {
      globalThis.drawn = [];
      globalThis.fields = [];
      await act(async () => deed());
      return globalThis.drawn;
    },
  };
}

test('with all shown, a key draws only its own question, and once', async (t) => {
  const page = await open(t);
  assert.equal(page.rows(), 1);
  await page.drawnBy(() => page.button('See all').props.onClick());
  assert.equal(page.rows(), 6);
  const type = (n, label, value) => () => page.field(n, label).onChange({ target: { value } });
  assert.deepEqual(await page.drawnBy(type(5, 'Model answer', 'Answer 5!')), ['Text 5']);
  assert.deepEqual(globalThis.fields, ['Model answer'], 'and only the field that is typed in');
  assert.equal(page.field(5, 'Model answer').value, 'Answer 5!');
  assert.deepEqual(await page.drawnBy(type(2, 'Marking scheme', 'x')), ['Text 2']); // with a note of the reading's
  assert.deepEqual(await page.drawnBy(type(3, 'Question', 'Text 3?')), ['Text 3?']);
  // Emptying an answer leaves nothing to mark by: the dot comes to that question alone.
  assert.deepEqual(await page.drawnBy(type(4, 'Model answer', '')), ['Text 4']);
  assert.match(page.toggle(4)['aria-label'], /Needs review/);
});

test('opening, closing, adding and removing questions still show', async (t) => {
  const page = await open(t);
  await page.drawnBy(() => page.button('See all').props.onClick());
  assert.deepEqual(await page.drawnBy(() => page.toggle(6).onClick()), ['Text 6']);
  assert.equal(page.toggle(6)['aria-expanded'], false);
  const remove = page.row(1).findAll((node) => node.type === 'IconButton')[0].props;
  await page.drawnBy(remove.onClick);
  assert.equal(page.rows(), 5);
  assert.equal(page.toggle(6)['aria-expanded'], false);
  await page.drawnBy(() => page.button('Add a question').props.onClick());
  assert.equal(page.rows(), 1, 'the new one stands alone, open, to be filled in');
});

test('from Review & start it opens with the question that lacks an answer', async (t) => {
  const page = await open(t, 'q4');
  assert.equal(page.rows(), 1);
  assert.equal(page.toggle(4)['aria-expanded'], true);
});
