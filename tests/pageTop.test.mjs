// Where a new page starts, as the shell's layout draws it with react-test-renderer (Phase 1.58): at its top, and then at the
// part that the page itself was opened for, such as the voucher box of /plans#voucher.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Stand-ins take the address and everything round the page: the menu, the bars, MUI's boxes.
const at = { pathname: '/classes' };
const Plain = ({ children }) => children ?? null;
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { AppBar: Plain, Box: Plain, IconButton: () => null, Toolbar: Plain },
  'react-router-dom': { useLocation: () => ({ ...at }) },
};
const bundle = await build({
  entryPoints: ['src/components/common/Layout.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  loader: { '.css': 'empty', '.png': 'dataurl' },
  external: Object.keys(packages),
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        const names = /\/(MenuRounded|Sidebar|AccountMenu|NoticeBar|useBackToApp)$/;
        b.onResolve({ filter: names }, (args) => ({ path: args.path, namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: 'export default () => null; export const useRememberPage = () => {};',
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const Layout = loaded.exports.default;

test('a new page starts at its top, and a page that opens at one of its parts stays there', async (t) => {
  const went = [];
  globalThis.window = { scrollTo: () => went.push('the top') };
  t.after(() => delete globalThis.window);
  const Page = () => {
    React.useEffect(() => {
      went.push('the voucher box');
    }, []);
    return 'Plans';
  };
  let view;
  await act(async () => {
    view = create(React.createElement(Layout, null, 'Classes'));
  });
  t.after(() => act(() => view.unmount()));
  at.pathname = '/plans';
  await act(async () => view.update(React.createElement(Layout, null, React.createElement(Page))));
  assert.deepEqual(went, ['the top', 'the top', 'the voucher box']);
  await act(async () => view.update(React.createElement(Layout, null, React.createElement(Page))));
  assert.equal(went.length, 3, 'and only when the address changes');
});
