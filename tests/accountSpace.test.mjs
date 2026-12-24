// The account menu's space (Phase 1.61, B3; SOT-5, design §3.5): the button's space line and label, the school badge only in
// an organisation, the "Working in" rows, the menu's order, and that both old switchers are gone.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf("export * from './src/areas/organizations/accountSpace.js';");
const read = (file) => readFile(new URL(`../src/${file}`, import.meta.url), 'utf8');

const SCHOOL = 'Oak Hill Academy';
const personal = { space: { id: null, name: null }, organization: { id: 'o1', name: SCHOOL, role: 'admin' } };
const school = { space: { id: 'o1', name: SCHOOL }, organization: { id: 'o1', name: SCHOOL, role: 'admin' } };

test('Personal: the button says "Personal" under the name, its label names both, and there is no badge', () => {
  assert.deepEqual(r.accountSpace(personal, 'Test Teacher'), {
    line: 'Personal',
    label: 'Account: Test Teacher, Personal',
    badge: null,
  });
  // a teacher with no organisation is in Personal too
  assert.equal(r.accountSpace({ space: { id: null, name: null }, organization: null }, 'Test Teacher').badge, null);
});

test('an organisation: the school under the name, in the label, and its monogram badges the avatar', () => {
  assert.deepEqual(r.accountSpace(school, 'Test Teacher'), {
    line: SCHOOL,
    label: 'Account: Test Teacher, Oak Hill Academy',
    badge: SCHOOL,
  });
  // a stored space whose name isn't known yet still names it
  assert.equal(r.accountSpace({ space: { id: 'o1', name: null } }, 'T').line, 'Your organisation');
});

test("parent mode has no space: the button's label and line are as they were", () => {
  assert.deepEqual(r.accountSpace(null, 'Test Teacher'), { line: null, label: 'Account: Test Teacher', badge: null });
});

test('"Working in" lists Personal, and the organisation when the teacher is in one', () => {
  assert.deepEqual(
    r.spaceRows(null).map((row) => [row.key, row.id, row.isOrganization]),
    [['personal', null, false]]
  );
  assert.deepEqual(
    r.spaceRows({ id: 'o1', name: SCHOOL }).map((row) => [row.key, row.id, row.name, row.isOrganization]),
    [
      ['personal', null, 'Personal', false],
      ['organization', 'o1', SCHOOL, true],
    ]
  );
});

test("the menu's order is who, Working in, Appearance, Settings, Sign out; the other side is in Settings (Phase 1.71)", async () => {
  const menu = await read('components/common/AccountMenu.jsx');
  const order = [
    'mst-account-who',
    '<AccountSpaces',
    '>\n          Appearance',
    'data-mst="settings"',
    'data-mst="sign-out"',
  ];
  const at = order.map((marker) => menu.indexOf(marker));
  assert.ok(
    at.every((index) => index > 0),
    `a marker is missing: ${at}`
  );
  assert.deepEqual(
    [...at].sort((a, b) => a - b),
    at,
    'the menu is out of order'
  );
  assert.doesNotMatch(menu, /ModeSwitch|Switch to/);
  // Working in is a subheader above radio rows, in the shared Spaces group
  const spaces = await read('areas/organizations/AccountSpaces.jsx');
  assert.match(spaces, /SPACES\.workingIn/);
  const choices = await read('areas/organizations/SpaceChoices.jsx');
  assert.match(choices, /role="menuitemradio"/);
  assert.match(choices, /aria-checked=\{checked\}/);
});

test('the badge is built once, in the account avatar that the button and the phone bar share', async () => {
  const menu = await read('components/common/AccountMenu.jsx');
  assert.equal((menu.match(/<AccountAvatar/g) ?? []).length, 2, 'the full button and the compact one');
  assert.equal((menu.match(/<SpaceBadge/g) ?? []).length, 1);
  const sidebar = await read('components/common/Sidebar.jsx');
  assert.match(sidebar, /<AccountMenu compact=\{collapsed\} \/>/, 'the collapsed rail shows the avatar with its badge');
  const layout = await read('components/common/Layout.jsx');
  assert.match(layout, /<AccountMenu compact \/>/, "the phone's top bar uses the same avatar");
});

test('both old switchers are gone: nothing at the top of the sidebar, and the phone bar shows the logo', async () => {
  for (const file of ['SpaceSwitcher.jsx', 'SpaceMenu.jsx']) {
    assert.equal(existsSync(new URL(`../src/areas/organizations/${file}`, import.meta.url)), false, file);
  }
  const sidebar = await read('components/common/Sidebar.jsx');
  const layout = await read('components/common/Layout.jsx');
  for (const source of [sidebar, layout]) assert.doesNotMatch(source, /SpaceSwitcher|showSpace/);
  assert.match(layout, /<img alt="MySmartTeach" className="mst-mobilebar-logo"/);
});
