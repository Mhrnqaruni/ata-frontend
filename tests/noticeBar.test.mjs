// "Oak School has no plan" at the top of the app's pages, drawn with react-test-renderer (Phase 1.58; design.md 3.1 d): it is
// said once, so the bar stays away where the page says it itself, and on Home it waits for the welcome card.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Stand-ins take the page's address, the notices, and the answer about the teacher's work.
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': { Alert: ({ children }) => children, Button: () => null, IconButton: () => null },
  'react-router-dom': { useLocation: () => ({ pathname: globalThis.bar.at }), useNavigate: () => () => {} },
};
const standIns = {
  CloseRounded: 'export default () => null;',
  useSnackbar: 'export const useSnackbar = () => ({});',
  plansService: 'export const dismissNotice = () => {};',
  SpaceProvider: 'export const useSpace = () => ({});',
  queries: `export const usePlanMe = () => ({ me: { notices: globalThis.bar.notices } });
    export const useMoves = ({ enabled }) => {
      globalThis.bar.asked ||= enabled;
      return { data: globalThis.bar.moves, isPending: globalThis.bar.moves === undefined };
    };`,
};
const bundle = await build({
  entryPoints: ['src/areas/settings/NoticeBar.jsx'],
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
        const names = new RegExp(`/(${Object.keys(standIns).join('|')})$`);
        b.onResolve({ filter: names }, (args) => ({ path: args.path.split('/').pop(), namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const NoticeBar = loaded.exports.default;

const answers = JSON.parse(readFileSync(new URL('./fixtures/space_moves.json', import.meta.url), 'utf8'))[
  'GET /api/space-moves'
];
const noPlan = { id: '1', kind: 'org_plan_ended', severity: 'warning', body: 'Oak School has no plan.', action: null };

// Whether the bar shows on the page at this address.
async function shows(t, at, moves, notices = [noPlan]) {
  globalThis.bar = { at, moves, notices, asked: false };
  let view;
  await act(async () => {
    view = create(React.createElement(NoticeBar));
  });
  t.after(() => act(() => view.unmount()));
  return view.toJSON() !== null;
}

test('"no plan" is said once: not where the page says it itself, and on Home as the welcome card is decided', async (t) => {
  for (const at of ['/plans', '/settings/usage', '/settings/organisation', '/settings/plan'])
    assert.equal(await shows(t, at), false, at);
  for (const at of ['/classes', '/settings/account', '/settings/members']) assert.equal(await shows(t, at), true, at);
  assert.equal(globalThis.bar.asked, false, 'only Home asks where the work is');

  const inPersonal = answers['never brought, the admin, no plan'];
  assert.equal(await shows(t, '/', undefined), false, 'the card isn’t decided yet');
  assert.equal(await shows(t, '/', inPersonal), false, 'the card says it');
  const withClass = structuredClone(inPersonal);
  withClass.places[1].counts.classes = 1;
  assert.equal(await shows(t, '/', withClass), true, 'there is no card any more');
  const nothing = structuredClone(answers['nothing anywhere']);
  nothing.places[1].plan.active = false;
  assert.equal(await shows(t, '/', nothing), true, 'the card offers other things');
  assert.equal(await shows(t, '/', null), true, 'nobody can say');
});

test('every other notice shows on every page, and nothing is asked for it', async (t) => {
  for (const at of ['/', '/plans', '/settings/usage'])
    assert.equal(await shows(t, at, undefined, [{ ...noPlan, kind: 'payment_failed' }]), true, at);
  assert.equal(globalThis.bar.asked, false);
});
