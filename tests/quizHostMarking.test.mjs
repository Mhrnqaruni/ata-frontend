// The teacher's Next is never held for marks (Phase 1.68 S2.9; design.md §3.4): the 20 s wait, its hook and its words are
// gone, and the real main button stays ready, with a fake clock, while typed answers are still marked.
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

const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { Button: 'Button' },
};
const bundle = await build({
  stdin: {
    contents: `export { default as MainAction } from './src/areas/quizzes/live/MainAction.jsx';
export { LIVE } from './src/areas/quizzes/live/words.js';`,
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
      name: 'icons',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { MainAction, LIVE } = loaded.exports;

const FOLDER = 'src/areas/quizzes/live';

test('the 20 s wait is gone: no hook, no words, and no host file that holds a move on while marks wait', () => {
  assert.equal(fs.existsSync(`${FOLDER}/useMarkingWait.js`), false, 'the hook that held Next for up to 20 s');
  assert.equal(LIVE.markingWait, undefined, '"Marking… one moment" is deleted');
  assert.equal(LIVE.marking, 'Marking typed answers…', 'the right line still says the marks are coming');
  const hold = /useMarkingWait|markingWait|MOST_MS/;
  const holding = fs
    .readdirSync(FOLDER)
    .filter((name) => /\.jsx?$/.test(name) && hold.test(fs.readFileSync(`${FOLDER}/${name}`, 'utf8')));
  assert.deepEqual(holding, []);
});

test('Next is ready at once: the main button is never held, whatever the marks do', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const pressed = [];
  // A caller still passing the old waiting flag must not hold the button.
  const props = { action: 'next', onPress: (action) => pressed.push(action), waiting: true };
  let view;
  await act(async () => {
    view = create(React.createElement(MainAction, props));
  });
  const next = view.root.findByType('Button');
  assert.equal(next.props.disabled, false);
  assert.equal(next.children.join(''), 'Next question');
  assert.equal(next.props['data-action'], 'next');
  next.props.onClick();
  assert.deepEqual(pressed, ['next'], 'the press goes at once, with no 20 s timer behind it');
  await act(async () => t.mock.timers.tick(25000));
  assert.deepEqual(pressed, ['next'], 'and nothing is pressed again later');
  assert.equal(next.children.join(''), LIVE.next);
});

test('the main button still stops while it is busy, or the quiz is starting', async () => {
  const render = async (props) => {
    let view;
    await act(async () => {
      view = create(React.createElement(MainAction, { onPress: () => {}, ...props }));
    });
    return view.root.findByType('Button');
  };
  const busy = await render({ action: 'next', busy: true });
  assert.equal(busy.props.disabled, true);
  assert.equal(busy.children.join(''), LIVE.working);
  assert.equal((await render({ action: 'starting' })).props.disabled, true);
  assert.equal((await render({ action: 'next', seconds: 8 })).children.join(''), 'Next question in 8 s');
});
