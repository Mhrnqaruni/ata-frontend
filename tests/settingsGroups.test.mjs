// The Settings sidebar's groups and "Back to app" (Phase 1.61, B1; SOT-3, SOT-4, design §3.1): the groups for each space,
// where a section the teacher can't see goes, where Settings begins, and the page Back returns to (QA Q17, Q55).
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/sections.js';
export * from './src/areas/settings/backToApp.js';
export * from './src/areas/settings/sectionLine.js';
export * from './src/areas/organizations/orgRedirect.js';`);

const SCHOOL = 'Oak Primary School';
const shape = (groups) => groups.map((group) => [group.label, group.ids]);

test('Personal has one group, "Personal", with five rows after launch and three before', () => {
  assert.deepEqual(shape(r.settingsGroups({ launched: true, inOrganisation: false })), [
    ['Personal', ['account', 'plan', 'usage', 'appearance', 'switch']],
  ]);
  assert.deepEqual(shape(r.settingsGroups({ launched: false, inOrganisation: false })), [
    ['Personal', ['account', 'appearance', 'switch']],
  ]);
});

test('"My work" comes right after Account in both spaces, for a teacher who has a second place for it', () => {
  const personal = r.settingsGroups({ launched: true, inOrganisation: false, work: true });
  assert.deepEqual(shape(personal), [['Personal', ['account', 'work', 'plan', 'usage', 'appearance', 'switch']]]);
  const [own] = r.settingsGroups({ launched: true, inOrganisation: true, work: true, schoolName: SCHOOL });
  assert.deepEqual(own.ids, ['account', 'work', 'usage', 'appearance', 'switch']);
  assert.equal(r.sectionFor('work', r.visibleSections({ launched: true, inOrganisation: false })), null, 'nobody else');
});

test('an organisation has "Your account" with no Plan and billing, then the school\'s group named by the school', () => {
  assert.deepEqual(shape(r.settingsGroups({ launched: true, inOrganisation: true, schoolName: SCHOOL })), [
    ['Your account', ['account', 'usage', 'appearance', 'switch']],
    [SCHOOL, ['organisation']],
  ]);
  // before launch there is no Usage either, and the school's group stays
  assert.deepEqual(shape(r.settingsGroups({ launched: false, inOrganisation: true, schoolName: SCHOOL })), [
    ['Your account', ['account', 'appearance', 'switch']],
    [SCHOOL, ['organisation']],
  ]);
  for (const launched of [true, false]) {
    const ids = r.settingsGroups({ launched, inOrganisation: true, schoolName: SCHOOL }).flatMap((group) => group.ids);
    assert.equal(ids.includes('plan'), false, "the school's plan shows once, in Organisation");
  }
});

test('the visible sections are the groups, flattened in order', () => {
  for (const options of [
    { launched: true, inOrganisation: false },
    { launched: true, inOrganisation: true, schoolName: SCHOOL },
    { launched: false, inOrganisation: true, schoolName: SCHOOL },
  ]) {
    assert.deepEqual(
      r.visibleSections(options),
      r.settingsGroups(options).flatMap((group) => group.ids)
    );
  }
});

test("in an organisation the plan's address opens Organisation, and in Personal it still opens Plan", () => {
  const school = r.visibleSections({ launched: true, inOrganisation: true });
  assert.equal(r.sectionFor('plan', school), 'organisation');
  assert.equal(r.sectionFor('organisation', school), 'organisation');
  assert.equal(r.sectionFor('plan', r.visibleSections({ launched: true, inOrganisation: false })), 'plan');
  // Personal before launch has no plan at all: nothing opens
  assert.equal(r.sectionFor('plan', r.visibleSections({ launched: false, inOrganisation: false })), null);
  assert.equal(r.sectionFor('organisation', r.visibleSections({ launched: true, inOrganisation: false })), null);
});

test("a section the teacher can't see goes to the first one they can, or to the list on a phone (QA Q56)", () => {
  const personal = r.visibleSections({ launched: false, inOrganisation: false });
  assert.equal(r.fallbackPath(personal, true), '/settings/account');
  assert.equal(r.fallbackPath(personal, false), '/settings');
  assert.equal(r.fallbackPath([], true), '/settings/account');
});

test('Settings is /settings and its sections, and nothing that only starts the same', () => {
  for (const path of ['/settings', '/settings/usage', '/settings/organisation'])
    assert.equal(r.inSettings(path), true, path);
  for (const path of ['/', '/settingsx', '/classes/settings', '/organisation', '/family']) {
    assert.equal(r.inSettings(path), false, path);
  }
});

const store = () => {
  const items = new Map();
  return { getItem: (key) => items.get(key) ?? null, setItem: (key, value) => items.set(key, value) };
};
const visit = (storage, key, address) => {
  const [pathname, search = ''] = address.split(/(?=\?)/);
  r.rememberBack(storage, key, { pathname, search });
};

test('Back to app returns to the last page outside Settings, after any clicks inside it (QA Q17)', () => {
  const storage = store();
  const key = r.backKey('u1', null);
  assert.equal(r.readBack(storage, key), null, 'a new tab has nothing stored, so the link goes Home');
  for (const address of [
    '/classes',
    '/classes/7?tab=students',
    '/settings/account',
    '/settings/usage',
    '/settings/appearance',
  ]) {
    visit(storage, key, address);
  }
  assert.equal(r.readBack(storage, key), '/classes/7?tab=students');
  assert.equal(r.HOME, '/');
});

test('Back to app skips /organisation and the Settings page it redirects to, so it cannot loop (QA Q55)', () => {
  const storage = store();
  const key = r.backKey('u1', 'org-1');
  visit(storage, key, '/assessments');
  visit(storage, key, '/organisation');
  visit(storage, key, '/settings/members');
  assert.equal(r.readBack(storage, key), '/assessments');
  assert.equal(r.isRememberable('/organisation'), false);
  assert.equal(r.isRememberable('/organisation/anything'), false);
  assert.equal(r.isRememberable('/organisations'), true);
  assert.equal(r.isRememberable('/settings/plan'), false);
});

test("each teacher and space keeps its own page, so a switch never brings back the other space's page", () => {
  const storage = store();
  visit(storage, r.backKey('u1', null), '/classes/7');
  assert.equal(r.readBack(storage, r.backKey('u1', 'org-1')), null);
  assert.equal(r.readBack(storage, r.backKey('u2', null)), null);
  assert.equal(r.readBack(storage, r.backKey('u1', null)), '/classes/7');
});

test('a stored address is never trusted: only a path of this app comes back', () => {
  const key = r.backKey('u1', null);
  for (const bad of [
    '//evil.example/x',
    'https://evil.example',
    'javascript:alert(1)',
    '/settings/usage',
    '/organisation',
    '',
  ]) {
    const storage = store();
    storage.setItem(key, bad);
    assert.equal(r.readBack(storage, key), null, bad);
  }
  // storage that throws (blocked cookies) means Home, never an error
  const blocked = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.equal(r.readBack(blocked, key), null);
  assert.doesNotThrow(() => r.rememberBack(blocked, key, { pathname: '/classes' }));
});

test('Usage\'s line names the space once: "Personal" or the school', () => {
  assert.equal(r.spaceNameOf({ space: { id: null, name: null } }), 'Personal');
  assert.equal(r.spaceNameOf(null), 'Personal');
  assert.equal(r.spaceNameOf({ space: { id: 'org-1', name: SCHOOL } }), SCHOOL);
  assert.equal(r.sectionLine('account', { shell: null, me: null }), null);
  assert.equal(r.sectionLine('usage', { shell: null, me: null }), null, 'nothing before plans have launched');
});

test("Members is the school group's first row, for admins only", () => {
  const options = { launched: true, inOrganisation: true, schoolName: SCHOOL };
  assert.deepEqual(shape(r.settingsGroups({ ...options, admin: true })), [
    ['Your account', ['account', 'usage', 'appearance', 'switch']],
    [SCHOOL, ['members', 'organisation']],
  ]);
  assert.deepEqual(r.settingsGroups({ ...options, admin: false })[1].ids, ['organisation']);
  assert.deepEqual(r.settingsGroups({ ...options, admin: true, launched: false })[1].ids, ['members', 'organisation']);
  // Personal never shows the school's rows, whatever the teacher's role there
  assert.equal(r.visibleSections({ launched: true, inOrganisation: false, admin: true }).includes('members'), false);
  // a member who opens the Members address goes to the first section they have (QA Q56)
  const member = r.visibleSections({ ...options, admin: false });
  assert.equal(r.sectionFor('members', member), null);
  assert.equal(r.fallbackPath(member, true), '/settings/account');
  assert.equal(r.sectionFor('members', r.visibleSections({ ...options, admin: true })), 'members');
});

test('the sub lines: Members names the school and its plan, Organisation the school', () => {
  assert.equal(r.membersLine(SCHOOL, 'School'), 'Oak Primary School · School');
  assert.equal(r.membersLine(SCHOOL, undefined), SCHOOL, 'before plans launch there is no plan name');
  const shell = { space: { id: 'org-1', name: SCHOOL }, organization: { id: 'org-1', name: SCHOOL, role: 'admin' } };
  assert.equal(r.sectionLine('organisation', { shell, me: null }), SCHOOL);
  assert.equal(r.sectionLine('organisation', { shell: null, me: null }), null);
});

test('/organisation goes to Members for an admin, Organisation for a member and Account with no organisation (QA Q19)', () => {
  assert.equal(r.organisationTarget({ id: 'o', name: SCHOOL, role: 'admin' }), '/settings/members');
  assert.equal(r.organisationTarget({ id: 'o', name: SCHOOL, role: 'member' }), '/settings/organisation');
  assert.equal(r.organisationTarget(null), '/settings/account');
});

test('the redirect waits for the spaces and the role, switches into the organisation first, then goes', () => {
  const org = { id: 'o', name: SCHOOL, role: 'admin' };
  assert.equal(r.redirectStep({ known: false, organization: null, spaceId: null }), 'wait');
  assert.equal(r.redirectStep({ known: true, organization: null, spaceId: null }), 'go', 'no organisation: Account');
  assert.equal(
    r.redirectStep({ known: true, organization: { ...org, role: null }, spaceId: 'o' }),
    'wait',
    'role unknown'
  );
  assert.equal(
    r.redirectStep({ known: true, organization: org, spaceId: null }),
    'switch',
    'in Personal: switch first'
  );
  assert.equal(r.redirectStep({ known: true, organization: org, spaceId: 'o' }), 'go');
});
