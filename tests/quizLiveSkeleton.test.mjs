// The live host page while its run loads (Phase 1.54 #256 part 4; design.md §3, lane D): the lobby in outline, a header
// and three rim cards (Join, Start, Who's here) at the loaded cards' sizes, in the same role="status" and label.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements, which keep the props the test reads; the router's two parts; and the page's run, which is
// still loading, and its room, which the page doesn't reach.
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(['Alert', 'Box', 'Button', 'Paper', 'Skeleton'].map((name) => [name, name])),
  'react-router-dom': { Navigate: 'Navigate', useParams: () => ({ sessionId: 'run-1' }) },
};
const standIns = {
  HostRoom: 'export default () => null;',
  queries: 'export const useRun = () => ({ data: undefined, isError: false });',
};
const bundle = await build({
  stdin: { contents: "export { default } from './src/areas/quizzes/live/HostPage.jsx';", resolveDir: process.cwd() },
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
        build.onResolve({ filter: /^\.\/(HostRoom|queries)$/ }, (args) => ({
          path: args.path.slice(2),
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const page = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], page, page.exports);
const HostPage = page.exports.default;

const WIDE = '@container (min-width: 900px)';
const NARROW = '@container (max-width: 439.98px)';
// The bars inside an element, in order: [variant, width, height] as given to MUI's Skeleton.
const bars = (node) =>
  node.findAll((item) => item.type === 'Skeleton').map((bar) => [bar.props.variant, bar.props.width, bar.props.height]);

test('while the run loads, the page is the lobby in outline: the header, then the Join card, Start panel and Who’s here', async () => {
  let view;
  await act(async () => {
    view = create(React.createElement(HostPage));
  });
  // The one status, with its label, which holds the page's width for the container queries.
  const [status, ...others] = view.root.findAll((node) => node.props.role === 'status');
  assert.equal(others.length, 0);
  assert.deepEqual(
    [status.props['aria-label'], status.props.sx],
    ['Loading the quiz', { containerType: 'inline-size' }]
  );
  // The header's two lines, in the header's own height.
  const header = status.find((node) => node.props.sx?.minHeight);
  assert.deepEqual(header.props.sx, { minHeight: { xs: 112, md: 76 }, mb: 3.5 });
  assert.deepEqual(bars(header), [
    ['text', '40%', 40],
    ['text', 96, 20],
  ]);
  // The lobby's grid: one column, and from 900 px of page the Join card and the Start panel side by side.
  const grid = status.find(
    (node) => node.props.sx?.gridTemplateColumns === 'minmax(0, 1fr)' && node.props.sx.gap === 2
  );
  assert.deepEqual(grid.props.sx[WIDE], { gridTemplateColumns: 'minmax(0, 3fr) minmax(320px, 2fr)' });
  // Three rim cards in the lobby's order, each with the loaded cards' padding and radius.
  const [join, start, here] = grid.findAll((node) => node.type === 'Paper');
  for (const card of [join, start, here]) {
    assert.deepEqual([card.props.className, card.props.sx.p, card.props.sx.borderRadius], ['mst-rim', 3, '20px']);
  }
  // Who's here spans both columns from 900 px; the Start panel's button stays at its foot.
  assert.deepEqual(here.props.sx[WIDE], { gridColumn: '1 / -1' });
  assert.deepEqual(bars(here), [['text', 180, 24]]);
  assert.deepEqual(bars(start), [
    ['text', '70%', 32],
    ['text', '55%', 16],
    ['rounded', undefined, 48],
  ]);
  const [, , pill] = start.findAll((node) => node.type === 'Skeleton');
  assert.deepEqual([pill.props.sx.borderRadius, pill.props.sx.mt], ['999px', 'auto']);
  // The Join card has its own container, and the grid of JoinCard: the label, address, code and foot beside the QR code,
  // and under 440 px one column with the QR code between the code and the foot.
  assert.equal(join.props.sx.containerType, 'inline-size');
  const inner = join.find((node) => node.props.sx?.gridTemplateAreas);
  assert.deepEqual(
    [inner.props.sx.gridTemplateColumns, inner.props.sx.gridTemplateAreas, inner.props.sx.columnGap],
    ['minmax(0, 1fr) auto', '"label qr" "address qr" "code qr" "foot qr"', 3]
  );
  assert.deepEqual(inner.props.sx[NARROW], {
    gridTemplateColumns: 'minmax(0, 1fr)',
    gridTemplateAreas: '"label" "address" "code" "qr" "foot"',
  });
  assert.deepEqual(bars(join), [
    ['text', 96, 16],
    ['text', '60%', 24],
    ['rounded', 164, 48],
    ['rounded', 36, 36],
    ['rounded', undefined, undefined], // the QR code: its sizes are in sx, so the narrow query can change them
    ['text', 150, 28],
  ]);
  const qr = join.findAll((node) => node.type === 'Skeleton')[4];
  assert.deepEqual(qr.props.sx, {
    width: 128,
    height: 128,
    borderRadius: '12px',
    [NARROW]: { width: 112, height: 112 },
  });
  assert.deepEqual(qr.parent.props.sx[NARROW], { justifySelf: 'start', mt: 2 });
});
