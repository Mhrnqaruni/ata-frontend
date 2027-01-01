// The organisation's look (Phase 1.61, B4; SOT-6, design §6): the nested theme changes only the primary colour, the CSS
// tokens are design §6's and only under the organisation's attribute, and each space's attribute clears only its own value.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/theme/orgTheme.js';
export { createTheme } from '@mui/material/styles';`);
const read = (file) => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');

test("the organisation's theme sets the primary colour for each mode and leaves everything else as the teacher theme has it", () => {
  const light = r.createTheme({
    palette: { mode: 'light', primary: { main: '#3d5bd9' }, secondary: { main: '#7a4bd8' } },
  });
  const dark = r.createTheme({ palette: { mode: 'dark', primary: { main: '#4a67e2' } } });
  const orgLight = r.orgTheme(light);
  const orgDark = r.orgTheme(dark);
  assert.equal(orgLight.palette.primary.main, '#2b5fb3');
  assert.equal(orgDark.palette.primary.main, '#3a64c8');
  assert.equal(orgLight.palette.mode, 'light');
  assert.equal(orgDark.palette.mode, 'dark');
  // light, dark and the text colour on it are worked out again, not left from the old primary
  assert.notEqual(orgLight.palette.primary.light, light.palette.primary.light);
  assert.equal(orgLight.palette.primary.contrastText, '#fff');
  // nothing else moves
  assert.equal(orgLight.palette.secondary.main, '#7a4bd8');
  assert.equal(orgLight.spacing(2), light.spacing(2));
  assert.deepEqual(orgLight.typography.h1, light.typography.h1);
  // and the teacher theme itself is not edited in place
  assert.equal(light.palette.primary.main, '#3d5bd9');
  assert.equal(dark.palette.primary.main, '#4a67e2');
});

test("Personal keeps today's theme: its provider passes the outer theme through unchanged", async () => {
  const source = await read('areas/organizations/OrgTheme.jsx');
  assert.match(source, /const unchanged = \(outer\) => outer;/);
  assert.match(source, /inOrganisation \? orgTheme : unchanged/);
});

test("design §6's tokens are in org-theme.css, light and dark, and every rule sits under the organisation's attribute", async () => {
  const css = await read('theme/org-theme.css');
  const light = css.match(/:root\[data-space="org"\] \{([^}]*)\}/)[1];
  const dark = css.match(/:root\[data-space="org"\]\[data-theme-mode="dark"\] \{([^}]*)\}/)[1];
  const has = (block, token, value) => assert.ok(block.includes(`${token}: ${value};`), `${token}: ${value}`);
  for (const [token, value] of [
    ['--mst-ground', '#f3f5f8'],
    ['--mst-accent', '#2b5fb3'],
    ['--mst-accent-ink', '#21509e'],
    ['--mst-accent-solid', '#2b5fb3'],
    ['--mst-accent-tint', 'rgb(43 95 179 / 0.1)'],
    ['--mst-orb-1', 'rgb(43 95 179 / 0.18)'],
  ]) {
    has(light, token, value);
  }
  for (const [token, value] of [
    ['--mst-ground', '#070b16'],
    ['--mst-accent', '#78a6ff'],
    ['--mst-accent-ink', '#a9c8ff'],
    ['--mst-accent-solid', '#3a64c8'],
    ['--mst-accent-tint', 'rgb(120 166 255 / 0.16)'],
    ['--mst-solid', '#121a2e'],
    ['--mst-orb-1', 'rgb(80 130 230 / 0.22)'],
  ]) {
    has(dark, token, value);
  }
  // every token the light block sets, the dark block sets too, so dark mode never shows a light value
  const names = (block) => [...block.matchAll(/(--mst-[a-z0-9-]+):/g)].map((match) => match[1]);
  for (const token of names(light)) assert.ok(names(dark).includes(token), `dark lacks ${token}`);
  assert.ok(css.includes('linear-gradient(180deg, rgb(43 95 179 / 0.12), transparent 220px), var(--mst-g2-sheen)'));
  assert.ok(css.includes('linear-gradient(180deg, rgb(120 166 255 / 0.14), transparent 220px), var(--mst-g2-sheen)'));
  const selectors = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(^|\})\s*([^{}]+)\{/g)].map((match) =>
    match[2].trim()
  );
  for (const selector of selectors) assert.match(selector, /^:root\[data-space="org"\]/, selector);
});

test("each space's attribute clears only its own value, so leaving parent mode keeps the organisation's look (SOT-12 #17)", async () => {
  const provider = await read('areas/organizations/SpaceProvider.jsx');
  assert.match(provider, /setAttribute\('data-space', 'org'\)/);
  assert.match(provider, /getAttribute\('data-space'\) === 'org' && root\.removeAttribute/);
  assert.match(
    provider,
    /useLayoutEffect\(\(\) => \{\n\s+const root = document\.documentElement;/,
    'a layout effect, before the first paint'
  );
  // the parent side's value is set and cleared with its look (Phase 1.71)
  const look = await read('hooks/useThemeMode.jsx');
  assert.match(look, /getAttribute\('data-space'\) === 'family'\) root\.removeAttribute/);
});

test("OrgTheme wraps all of the space provider's children, the dialogs and the terms gate included", async () => {
  const app = await read('components/common/TeacherShell.jsx');
  assert.match(app, /<SpaceProvider>\s*<OrgTheme>\s*<Layout>/);
  assert.match(app, /<LimitDialogHost \/>\s*<MoveHost \/>\s*<TermsGate \/>\s*<\/OrgTheme>\s*<\/SpaceProvider>/);
});
