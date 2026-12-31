// The Settings sidebar, the phone list and the organisation's theme, drawn on the server (Phase 1.61, lane B): the real
// components with the space, the plan and the sign-in stubbed, so a crash or a wrong row shows without a browser.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const STUBS = {
  space: 'export const useSpace = () => globalThis.__shell;',
  plan: 'export const usePlanMe = () => globalThis.__plan;',
  moves: 'export const useMoves = () => ({ data: globalThis.__moves });',
  auth: "export const useAuth = () => ({ user: { id: 'u1' } });",
  icon: "import { createElement } from 'react'; export default (props) => createElement('svg', { className: props.className });", // the icons are CommonJS: their default import needs this stand-in; the svg keeps each icon's class
};
const entry = `
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { Button } from '@mui/material';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import SettingsSidebar from './src/areas/settings/SettingsSidebar.jsx';
import SettingsNav from './src/areas/settings/SettingsNav.jsx';
import OrgTheme from './src/areas/organizations/OrgTheme.jsx';
import { settingsGroups } from './src/areas/settings/sections.js';
export const sidebar = (path, collapsed = false) =>
  renderToString(<MemoryRouter initialEntries={[path]}><SettingsSidebar collapsed={collapsed} /></MemoryRouter>);
export const phoneList = (options) =>
  renderToString(<MemoryRouter><SettingsNav groups={settingsGroups(options)} /></MemoryRouter>);
export const button = (mode, main) =>
  renderToString(
    <ThemeProvider theme={createTheme({ palette: { mode, primary: { main } } })}>
      <OrgTheme><Button variant="contained">Go</Button></OrgTheme>
    </ThemeProvider>
  );`;

const bundle = await build({
  stdin: { contents: entry, loader: 'jsx', resolveDir: process.cwd() },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  loader: { '.css': 'empty', '.png': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'stubs',
      setup(b) {
        b.onResolve({ filter: /(^|\/)SpaceProvider$/ }, () => ({ path: 'space', namespace: 'stub' }));
        b.onResolve({ filter: /^\.\/queries$/ }, () => ({ path: 'plan', namespace: 'stub' }));
        b.onResolve({ filter: /space_moves\/queries$/ }, () => ({ path: 'moves', namespace: 'stub' }));
        b.onResolve({ filter: /(^|\/)useAuth$/ }, () => ({ path: 'auth', namespace: 'stub' }));
        b.onResolve({ filter: /^@mui\/icons-material\// }, () => ({ path: 'icon', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
          contents: STUBS[args.path],
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
  createRequire(import.meta.url),
  loaded,
  loaded.exports
);
const r = loaded.exports;

const store = new Map();
globalThis.window = { sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
const personal = { known: true, space: { id: null, name: null }, organization: null };
const school = (role) => ({
  known: true,
  space: { id: 'o1', name: 'Oak Hill Academy' },
  organization: { id: 'o1', name: 'Oak Hill Academy', role },
});
const launched = { launched: true, me: {}, query: { isPending: false } };
const labels = (html) => [...html.matchAll(/class="mst-side-text">([^<]*)</g)].map((match) => match[1]);
const lit = (html, id) =>
  new RegExp(
    `aria-current="page"[^>]*data-mst="settings-${id}"|data-mst="settings-${id}"[^>]*aria-current="page"`
  ).test(html);

test('Personal: Back to app, one group "Personal" and five rows, the open one marked, no school items', () => {
  globalThis.__shell = personal;
  globalThis.__plan = launched;
  const html = r.sidebar('/settings/usage');
  assert.match(
    html,
    /<nav aria-label="Settings"[^>]*data-mst="settings-nav"|data-mst="settings-nav"[^>]*aria-label="Settings"/
  );
  assert.deepEqual(labels(html), [
    'Back to app',
    'Account',
    'Plan and billing',
    'Usage',
    'Appearance',
    'Switch to parent',
  ]);
  assert.match(html, /mst-set-group-label"[^>]*>Personal</);
  assert.match(html, /href="\/"[^>]*data-mst="settings-back-to-app"|data-mst="settings-back-to-app"[^>]*href="\/"/);
  assert.equal(lit(html, 'usage'), true);
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  for (const absent of ['Members', 'Organisation', 'Your account']) assert.equal(html.includes(absent), false, absent);
});

test('Personal shows My work to a teacher who is in an organisation, or can take something back from one', () => {
  const mine = ['Back to app', 'Account', 'My work', 'Plan and billing', 'Usage', 'Appearance', 'Switch to parent'];
  globalThis.__plan = launched;
  globalThis.__shell = { ...personal, organization: school('member').organization };
  assert.deepEqual(labels(r.sidebar('/settings/work')), mine);
  globalThis.__shell = personal;
  globalThis.__moves = { places: [{ take_back_until: null }, { take_back_until: '2027-01-26' }] };
  assert.deepEqual(labels(r.sidebar('/settings/work')), mine);
  assert.equal(lit(r.sidebar('/settings/work'), 'work'), true);
  globalThis.__moves = undefined;
  assert.equal(labels(r.sidebar('/settings/account')).includes('My work'), false);
});

test("an organisation's admin sees Your account (five rows) and the school's group with Members and Organisation", () => {
  globalThis.__shell = school('admin');
  globalThis.__plan = launched;
  const html = r.sidebar('/settings/members');
  assert.deepEqual(labels(html), [
    'Back to app',
    'Account',
    'My work',
    'Usage',
    'Appearance',
    'Switch to parent',
    'Members',
    'Organisation',
  ]);
  assert.match(html, /mst-set-group-label"[^>]*>Your account</);
  assert.match(html, /mst-set-group-label"[^>]*>Oak Hill Academy</);
  assert.equal(html.includes('Plan and billing'), false, "the school's plan shows once, in Organisation");
  assert.equal(lit(html, 'members'), true);
  // /settings/plan opens Organisation there, so Organisation is the lit row
  assert.equal(lit(r.sidebar('/settings/plan'), 'organisation'), true);
});

test('a member sees Organisation only in the school group', () => {
  globalThis.__shell = school('member');
  globalThis.__plan = launched;
  assert.deepEqual(labels(r.sidebar('/settings/organisation')), [
    'Back to app',
    'Account',
    'My work',
    'Usage',
    'Appearance',
    'Switch to parent',
    'Organisation',
  ]);
});

test('collapsed, the back arrow comes first and every row is an icon named by its label, with a rule between groups', () => {
  globalThis.__shell = school('admin');
  globalThis.__plan = launched;
  const html = r.sidebar('/settings/usage', true);
  assert.ok(html.indexOf('aria-label="Back to app"') < html.indexOf('aria-label="Account"'));
  for (const name of ['Account', 'Usage', 'Appearance', 'Switch to parent', 'Members', 'Organisation']) {
    assert.match(html, new RegExp(`aria-label="${name}"`));
  }
  assert.equal((html.match(/mst-side-rule/g) ?? []).length, 2);
  assert.equal(html.includes('mst-set-group-label'), false, 'no labels on the rail');
});

test('"Back to app" returns to the remembered page', () => {
  globalThis.__shell = personal;
  globalThis.__plan = launched;
  store.set('mst.back.u1.personal', '/classes/7?tab=students');
  assert.match(r.sidebar('/settings/account'), /href="\/classes\/7\?tab=students"/);
  store.clear();
});

test("the phone's list has a card for each group under its label", () => {
  const html = r.phoneList({ launched: true, inOrganisation: true, admin: true, schoolName: 'Oak Hill Academy' });
  assert.match(html, /<nav aria-label="Settings sections"/);
  assert.deepEqual(
    [...html.matchAll(/<h2[^>]*>([^<]*)</g)].map((match) => match[1]),
    ['Your account', 'Oak Hill Academy']
  );
  assert.equal((html.match(/mst-set-chevron/g) ?? []).length, 6);
  assert.equal(r.phoneList({ launched: true, inOrganisation: false }).includes('Personal'), true);
});

test("in an organisation the buttons take the school's blue, in Personal they keep today's", () => {
  globalThis.__shell = school('admin');
  const org = r.button('light', '#3d5bd9');
  assert.ok(/#2b5fb3|rgb\(43, ?95, ?179\)/i.test(org), 'the school accent is on the button');
  assert.equal(/#3d5bd9|rgb\(61, ?91, ?217\)/i.test(org), false);
  assert.ok(/#3a64c8|rgb\(58, ?100, ?200\)/i.test(r.button('dark', '#4a67e2')));
  globalThis.__shell = personal;
  const own = r.button('light', '#3d5bd9');
  assert.ok(/#3d5bd9|rgb\(61, ?91, ?217\)/i.test(own));
  assert.equal(/#2b5fb3|rgb\(43, ?95, ?179\)/i.test(own), false);
});
