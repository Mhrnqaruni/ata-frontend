// The message to a teacher who isn't in the organisation any more, or whose organisation was deleted, drawn with
// react-test-renderer (Phase 1.58; design.md 3.6): while their work there can go back, it says until when, with the button.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const mui = ['Button', 'DialogActions', 'DialogContent', 'DialogContentText', 'DialogTitle'];
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': {
    ...Object.fromEntries(mui.map((name) => [name, name])),
    Dialog: ({ open, children }) => (open ? children : null),
  },
};
const standIns = {
  MoveHost: `export const MoveDialog = null;
    export const openMove = () => {};
    export const openTakeBack = (place) => (globalThis.taken = place);`,
  preloadPages: 'export const preloadNext = () => () => {};',
};
const bundle = await build({
  entryPoints: ['src/areas/organizations/RemovedDialog.jsx'],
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
        b.onResolve({ filter: /\/(MoveHost|preloadPages)$/ }, (args) => ({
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
const RemovedDialog = loaded.exports.default;

const moves = JSON.parse(readFileSync(new URL('./fixtures/space_moves.json', import.meta.url), 'utf8'))[
  'GET /api/space-moves'
];
const textOf = (node) => (typeof node === 'string' ? node : node.children.map(textOf).join(''));

async function message(t, removed) {
  let closed = 0;
  let view;
  await act(async () => {
    view = create(
      React.createElement(RemovedDialog, { onClose: () => (closed += 1), removed: { open: true, ...removed } })
    );
  });
  t.after(() => act(() => view.unmount()));
  const all = (type) => view.root.findAll((node) => node.type === type);
  return {
    says: [...all('DialogTitle'), ...all('DialogContentText')].map((node) => textOf(node).replaceAll('\u00a0', ' ')),
    buttons: all('Button').map(textOf),
    press: (n) => act(async () => all('Button')[n].props.onClick()),
    closed: () => closed,
  };
}

test('the message says until when the work can go back, and its button opens that window', async (t) => {
  const [, left] = moves['not in it any more'].places;
  const removed = await message(t, { name: 'Oak School', place: left, saved: true });
  assert.deepEqual(removed.says, [
    'You’re no longer in Oak School',
    'Your work is still there. You can take it back until 26 January.',
    'Your last change there wasn’t saved.',
  ]);
  assert.deepEqual(removed.buttons, ['OK', 'Take it back']);
  await removed.press(1);
  assert.deepEqual([removed.closed(), globalThis.taken], [1, left]);

  const [, gone] = moves['the organisation was deleted'].places;
  const deleted = await message(t, { name: 'Oak School', deleted: true, place: gone });
  assert.deepEqual(deleted.says, [
    'Oak School was deleted',
    'An admin deleted it. You can take your work back until 4 February.',
  ]);
});

test('with nothing that can go back, or no answer about it, there is only OK', async (t) => {
  const [, over] = moves['after the 30 days'].places;
  for (const place of [over, undefined]) {
    const removed = await message(t, { name: null, place });
    assert.deepEqual(removed.says, [
      'You’re no longer in your organisation',
      'Your work is still there. You’re back in Personal.',
    ]);
    assert.deepEqual(removed.buttons, ['OK']);
  }
  const deleted = await message(t, { name: 'Oak School', deleted: true });
  assert.equal(deleted.says[1], 'An admin deleted it. You’re back in Personal.');
});
