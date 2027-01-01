// The window that moves a teacher's work opens, and the message that's still there goes, so that it doesn't lie over the
// window's title (Phase 1.58; design.md 3.2). An error stays until it's closed. Drawn with react-test-renderer.
// Area: space_moves
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.window = new EventTarget();

// Stand-ins take the space, the window itself and what an error's reference needs.
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { Alert: 'Alert', Button: 'Button', Snackbar: 'Snackbar' },
};
const standIns = {
  SpaceProvider: "export const useSpace = () => ({ organization: { id: 'oak', name: 'Oak School' } });",
  pageViews: "export const lazyPage = () => 'move-window';",
  MoveDialog: '',
  ErrorReference: 'export default () => null;',
  clientErrors: 'export const formatReference = (reference) => reference;',
};
const bundle = await build({
  stdin: {
    contents: `export { default as MoveHost, openMove } from './src/areas/space_moves/MoveHost.jsx';
      export { SnackbarProvider, useSnackbar } from './src/hooks/useSnackbar.jsx';`,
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
        const names = new RegExp(`/(${Object.keys(standIns).join('|')})$`);
        b.onResolve({ filter: names }, (args) => ({ path: args.path.split('/').pop(), namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const { MoveHost, openMove, SnackbarProvider, useSnackbar } = loaded.exports;

test('a message that’s still there goes when the window opens; an error stays until it’s closed', async (t) => {
  let say;
  const Page = () => {
    say = useSnackbar().showSnackbar;
    return null;
  };
  let view;
  await act(async () => {
    view = create(
      React.createElement(SnackbarProvider, null, React.createElement(Page), React.createElement(MoveHost))
    );
  });
  t.after(() => act(() => view.unmount()));
  const seen = () => ({
    message: view.root.findByType('Snackbar').props.open,
    window: view.root.findAllByType('move-window').length === 1,
  });

  await act(async () => say('You’ve joined Oak School.', 'success'));
  assert.deepEqual(seen(), { message: true, window: false });
  await act(async () => openMove());
  assert.deepEqual(seen(), { message: false, window: true });

  await act(async () => say('Couldn’t save the name.', 'error'));
  await act(async () => openMove());
  assert.deepEqual(seen(), { message: true, window: true });
});
