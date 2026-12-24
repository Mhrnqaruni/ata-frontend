// The two sides around a sign-in (Phase 1.71, SOT A-1; its follow-up, F1.3 and F1.4): every line of their tables, the side
// that a link names, the start at "/", and which pages come back after a sign-in ran out.
// Area: identity
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { WIZARD_PATH } from '../src/areas/assessments/wizardDraft.js';
import { JOIN_PATH } from '../src/areas/organizations/paths.js';
import {
  deviceSide,
  expiryNext,
  landing,
  leaveSide,
  ownHome,
  rememberSide,
  signInAs,
  startsAsParent,
  throughDoor,
} from '../src/services/sides.js';

const store = () => {
  const map = new Map();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => map.set(key, String(value)),
    clear: () => map.clear(),
  };
};
const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define('localStorage', store());
define('sessionStorage', store());
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
const newTab = () => sessionStorage.clear();

const teacher = { id: 't1', role: 'teacher', modes: ['teacher'] };
const parent = { id: 'p1', role: 'parent', modes: ['parent'] };
const both = { id: 'b1', role: 'teacher', modes: ['teacher', 'parent'] };
const kept = `${WIZARD_PATH}?analysisId=a1`;
const chat = '/family/children/c1/notebook?chat=k9';
const to = (options) => landing(options).to;

test('1. the page that was asked for comes first', () => {
  assert.equal(to({ user: parent, next: chat }), chat);
  assert.equal(to({ user: parent, from: { pathname: '/family/settings', search: '' } }), '/family/settings');
  assert.equal(to({ user: teacher, from: { pathname: '/classes/7', search: '?tab=x' } }), '/classes/7');
  assert.equal(to({ user: teacher, next: JOIN_PATH }), JOIN_PATH);
  assert.equal(to({ user: teacher, next: WIZARD_PATH, keptPath: kept }), kept);
  assert.equal(to({ user: teacher, next: WIZARD_PATH }), '/');
  assert.equal(to({ user: both, side: 'parent', from: { pathname: '/classes' } }), '/classes'); // a page beats a side
});

test('1. "/" is no page, a form isn’t either, and an address typed into `next` opens nothing', () => {
  assert.equal(to({ user: parent, from: { pathname: '/' } }), '/family');
  assert.equal(to({ user: parent, from: { pathname: '/switch/school' } }), '/family');
  for (const next of ['//evil.example', 'https://evil.example/family', '/classes', `${WIZARD_PATH}?analysisId=evil`])
    assert.equal(to({ user: teacher, next, keptPath: kept }), '/');
  assert.equal(to({ user: parent, next: '/family/../classes' }), '/family');
});

test('2. a voucher’s code goes to the plans, 3. then the side that a link named, for this one step', () => {
  assert.equal(to({ user: teacher, voucher: true }), '/plans');
  assert.equal(to({ user: both, side: 'parent', voucher: true }), '/plans');
  assert.equal(to({ user: both, side: 'parent' }), '/family');
  assert.equal(to({ user: { ...both, lastSide: 'parent' }, side: 'teacher' }), '/');
  assert.equal(to({ user: both }), '/', 'nothing of it stays behind');
  assert.equal(to({ user: both, side: 'nonsense' }), '/');
});

test('a side the account doesn’t have opens its short form, which knows the page', () => {
  assert.deepEqual(landing({ user: teacher, side: 'parent' }), {
    to: '/switch/parent',
    state: { from: { pathname: '/family' }, signedIn: true },
  });
  assert.equal(to({ user: parent, side: 'teacher' }), '/switch/school');
  assert.deepEqual(landing({ user: parent, from: { pathname: '/classes/7' } }).state.from, { pathname: '/classes/7' });
  assert.deepEqual(landing({ user: parent, voucher: true }).state.from, { pathname: '/plans' });
  assert.equal(to({ user: parent, next: JOIN_PATH }), JOIN_PATH); // the invitation's page asks for the form itself
});

test('4. the account’s last side on this device, 5. anywhere, 6. the side it signed up with', () => {
  assert.equal(to({ user: both }), '/'); // signed up as a teacher
  assert.equal(to({ user: { ...both, lastSide: 'parent' } }), '/family');
  rememberSide('teacher', both.id);
  newTab();
  assert.equal(to({ user: { ...both, lastSide: 'parent' } }), '/');
  assert.equal(to({ user: { ...teacher, lastSide: 'parent' } }), '/'); // only a side that the account has
  rememberSide('parent', parent.id); // somebody else on the same device
  newTab();
  assert.equal(to({ user: both }), '/');
});

test('somebody else signs in where a page ran out: their own Home, without the page', () => {
  rememberSide('parent', parent.id);
  assert.equal(to({ user: teacher, next: chat }), '/');
  assert.equal(to({ user: { ...parent, id: 'p2' }, next: chat }), '/family');
  assert.equal(to({ user: parent, next: chat }), chat);
  assert.equal(to({ user: teacher, next: JOIN_PATH }), JOIN_PATH); // an invitation is for whoever signs in
  leaveSide(); // signed out: the next page that is asked for counts again
  assert.equal(to({ user: teacher, from: { pathname: '/classes' } }), '/classes');
});

// The table of F1.3, line by line: there's one sign-in, and this is where it leads.
const knows = (user, side) => (rememberSide(side, user.id), newTab()); // the device, from an earlier visit
const ranOutOn = (user, page, options = {}) => {
  const [pathname, search] = page.split('?');
  return to({ user, next: expiryNext(pathname, search ? `?${search}` : ''), ...options });
};
const child = '/family/children/c1';

test('F1.3, parent only: the child’s Home on every device; where the sign-in ran out, that page again', () => {
  assert.equal(to({ user: parent }), '/family');
  knows(parent, 'parent');
  assert.equal(to({ user: parent }), '/family');
  knows(teacher, 'teacher');
  assert.equal(to({ user: parent }), '/family');
  rememberSide('parent', parent.id);
  assert.equal(ranOutOn(parent, child), child);
});

test('F1.3, school only: the classes on every device; where it ran out, the assessment being set up, else Home', () => {
  assert.equal(to({ user: teacher }), '/');
  knows(teacher, 'teacher');
  assert.equal(to({ user: teacher }), '/');
  knows(parent, 'parent');
  assert.equal(to({ user: teacher }), '/');
  rememberSide('teacher', teacher.id);
  assert.equal(ranOutOn(teacher, WIZARD_PATH, { keptPath: kept }), kept);
  assert.equal(ranOutOn(teacher, '/classes/7'), '/');
});

test('F1.3, both sides: the side used last on any device, then the one used last here; where it ran out, that page', () => {
  const lastSide = (side) => ({ ...both, lastSide: side });
  assert.deepEqual([to({ user: lastSide('parent') }), to({ user: lastSide('teacher') })], ['/family', '/']);
  knows(both, 'parent');
  assert.equal(to({ user: lastSide('teacher') }), '/family');
  knows(teacher, 'teacher'); // somebody else used the other side last
  assert.equal(to({ user: lastSide('teacher') }), '/family');
  rememberSide('teacher', both.id);
  assert.equal(ranOutOn(lastSide('teacher'), child), child, 'that page, and so that side');
});

test('F1.3, somebody else than before, where a sign-in ran out: their own Home, never the other person’s page', () => {
  rememberSide('parent', parent.id);
  assert.equal(ranOutOn(teacher, child), '/');
  assert.equal(ranOutOn({ ...parent, id: 'p2' }, child), '/family');
  assert.equal(ranOutOn({ ...both, lastSide: 'teacher' }, child), '/', 'and not the side that this tab showed');
  rememberSide('teacher', teacher.id);
  assert.equal(ranOutOn(parent, WIZARD_PATH), '/family');
});

test('a link names its side for one step: through the door to /login, with what the address carried (F1.4)', () => {
  assert.equal(signInAs('parent'), '/login/parent?chosen=1');
  assert.equal(signInAs('teacher', `?next=${JOIN_PATH}`), '/login/school?next=%2Fjoin-organisation&chosen=1');
  assert.deepEqual(throughDoor('parent', '?chosen=1'), { search: '', side: 'parent' });
  assert.deepEqual(throughDoor('teacher', '?forgot=1&chosen=1&next=%2Ffamily'), {
    search: '?forgot=1&next=%2Ffamily',
    side: 'teacher',
  });
  assert.deepEqual(throughDoor('parent', '?forgot=1'), { search: '?forgot=1', side: '' }, 'a bookmark chooses nothing');
  assert.deepEqual(throughDoor('parent', undefined), { search: '', side: '' });
});

test('signing out: this tab forgets who sat here, the device keeps the side used last', () => {
  assert.equal(deviceSide(), '');
  rememberSide('parent', parent.id);
  leaveSide();
  assert.equal(deviceSide(), 'parent');
  assert.equal(ranOutOn(teacher, child), '/switch/parent', 'nobody sat here: the page is for whoever signs in');
});

test('"/" typed or bookmarked opens the side used last; the teacher’s Home button stays with the teacher', () => {
  const typed = { pathname: '/', key: 'default' };
  assert.equal(startsAsParent(both, typed), false);
  rememberSide('parent', both.id);
  assert.equal(startsAsParent(both, typed), true);
  assert.equal(startsAsParent(both, { pathname: '/', key: 'k3x9' }), false); // a button inside the app
  assert.equal(startsAsParent(both, { pathname: '/classes', key: 'default' }), false);
  const mst = 'https://app.example.org';
  assert.equal(startsAsParent(both, typed, { cameFrom: `${mst}/classes`, origin: mst }), false); // "open in a new tab"
  rememberSide('teacher', both.id); // this tab is the teacher's now
  assert.equal(startsAsParent(both, typed), false);
  assert.equal(startsAsParent(parent, { pathname: '/', key: 'k3x9' }), true); // no teacher's Home for them
  assert.equal(ownHome(parent), '/family');
});

test('a browser that refuses its storage only forgets the side', () => {
  const refusing = {
    getItem: () => {
      throw new Error('no');
    },
    setItem: () => {
      throw new Error('no');
    },
  };
  define('localStorage', refusing);
  define('sessionStorage', refusing);
  rememberSide('parent', parent.id);
  assert.equal(to({ user: parent }), '/family');
  assert.equal(deviceSide(), '');
  define('localStorage', store());
  define('sessionStorage', store());
});

test('after a sign-in ran out: family pages come back with their query, the invite page, the wizard but no retry', () => {
  assert.equal(expiryNext('/family', ''), '/family');
  assert.equal(expiryNext('/family/children/c1/notebook', '?chat=k9'), chat);
  assert.equal(expiryNext(JOIN_PATH, '?token=t'), JOIN_PATH);
  assert.equal(expiryNext(WIZARD_PATH, '?analysisId=a1'), WIZARD_PATH);
  assert.equal(expiryNext(WIZARD_PATH, '?retryJobId=j1&analysisId=a1'), '');
  for (const page of ['/classes', '/', '/familyx', `${WIZARD_PATH}/more`, '/switch/school'])
    assert.equal(expiryNext(page, ''), '');
});
