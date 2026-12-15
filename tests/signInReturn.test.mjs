// Where the app goes around a sign-in (Phase 1.59, SOT-5): the pages that come back after an expiry, and where
// signing in lands, in its order.
// Area: identity
import test from 'node:test';
import assert from 'node:assert/strict';
import { WIZARD_PATH } from '../src/areas/assessments/wizardDraft.js';
import { JOIN_PATH } from '../src/areas/organizations/paths.js';
import { expiryNext, landingAfterSignIn } from '../src/services/signInReturn.js';

const teacher = { id: 'u1', role: 'teacher' };
const parent = { id: 'p1', role: 'parent' };
const kept = `${WIZARD_PATH}?analysisId=a1`;

test('expiryNext brings back family pages with their query, and the invite page', () => {
  assert.equal(expiryNext('/family', ''), '/family');
  assert.equal(expiryNext('/family/children/c1/notebook', '?chat=k9'), '/family/children/c1/notebook?chat=k9');
  assert.equal(expiryNext(JOIN_PATH, '?token=t'), JOIN_PATH);
});

test('expiryNext brings back the wizard without its query, but never a retry', () => {
  assert.equal(expiryNext(WIZARD_PATH, ''), WIZARD_PATH);
  assert.equal(expiryNext(WIZARD_PATH, '?analysisId=a1'), WIZARD_PATH);
  assert.equal(expiryNext(WIZARD_PATH, '?retryJobId=j1'), '');
  assert.equal(expiryNext(WIZARD_PATH, '?retryJobId=j1&analysisId=a1'), '');
});

test('expiryNext signs in afresh from any other page', () => {
  assert.equal(expiryNext('/classes', '?view=students'), '');
  assert.equal(expiryNext('/', ''), '');
  assert.equal(expiryNext('/familyx', ''), '');
  assert.equal(expiryNext(`${WIZARD_PATH}/more`, ''), '');
  assert.equal(expiryNext('/assessments', ''), '');
});

test('1. the family or invite return comes first, from next or from the sending page', () => {
  const chat = '/family/children/c1/notebook?chat=k9';
  assert.equal(landingAfterSignIn({ next: chat, user: teacher, keptPath: kept }), chat);
  assert.equal(landingAfterSignIn({ next: chat, user: parent }), chat);
  assert.equal(
    landingAfterSignIn({ from: { pathname: '/family/children/c1/notebook', search: '?chat=k9' }, user: parent }),
    chat
  );
  assert.equal(landingAfterSignIn({ next: JOIN_PATH, user: teacher }), JOIN_PATH);
});

test('2. a parent goes to parent mode, even when the wizard sent them', () => {
  assert.equal(landingAfterSignIn({ user: parent }), '/family');
  assert.equal(landingAfterSignIn({ next: WIZARD_PATH, user: parent, keptPath: kept }), '/family');
  assert.equal(landingAfterSignIn({ from: { pathname: '/classes' }, user: parent }), '/family');
});

test('3. the wizard lands on its kept set-up, or Home when none is kept', () => {
  assert.equal(landingAfterSignIn({ next: WIZARD_PATH, user: teacher, keptPath: kept }), kept);
  assert.equal(landingAfterSignIn({ next: WIZARD_PATH, user: teacher, keptPath: '' }), '/');
  assert.equal(
    landingAfterSignIn({ from: { pathname: WIZARD_PATH, search: '' }, user: teacher, keptPath: kept }),
    kept
  );
  assert.equal(landingAfterSignIn({ from: { pathname: WIZARD_PATH, search: '?analysisId=x' }, user: teacher }), '/');
});

test('3. only the exact wizard address counts; an id in a link is never used', () => {
  const link = `${WIZARD_PATH}?analysisId=evil`;
  assert.equal(landingAfterSignIn({ next: link, user: teacher, keptPath: kept }), '/');
  assert.equal(landingAfterSignIn({ next: `${WIZARD_PATH}/`, user: teacher, keptPath: kept }), '/');
});

test('4. otherwise the sending page without its query, or Home; an unsafe next is ignored', () => {
  assert.equal(landingAfterSignIn({ from: { pathname: '/classes/7', search: '?tab=x' }, user: teacher }), '/classes/7');
  assert.equal(landingAfterSignIn({ user: teacher }), '/');
  assert.equal(landingAfterSignIn({ next: '//evil.example', user: teacher }), '/');
  assert.equal(landingAfterSignIn({ next: 'https://evil.example/family', user: teacher }), '/');
  assert.equal(landingAfterSignIn({ next: '/classes', user: teacher }), '/');
  assert.equal(landingAfterSignIn({ next: null, from: undefined, user: undefined }), '/');
});

test("5. a voucher email's code (Phase 1.67, SOT-7.2): sign-up, or a sign-in with no sending page, lands on /plans", () => {
  assert.equal(landingAfterSignIn({ user: teacher, voucher: true }), '/plans');
  // the sending page still wins: ProtectedRoute sent them from /plans, or from wherever they were going
  assert.equal(landingAfterSignIn({ from: { pathname: '/classes' }, user: teacher, voucher: true }), '/classes');
  // and the earlier rules still come first
  assert.equal(landingAfterSignIn({ user: parent, voucher: true }), '/family');
  assert.equal(landingAfterSignIn({ next: WIZARD_PATH, user: teacher, keptPath: kept, voucher: true }), kept);
  assert.equal(landingAfterSignIn({ user: teacher, voucher: false }), '/');
});

test("5. without the flag, the tab's kept code decides (voucherLink.js), and an empty tab goes Home", () => {
  const store = new Map();
  globalThis.sessionStorage = { getItem: (key) => store.get(key) ?? null, removeItem: (key) => store.delete(key) };
  try {
    assert.equal(landingAfterSignIn({ user: teacher }), '/');
    store.set('mst-voucher', 'ABCD2345');
    assert.equal(landingAfterSignIn({ user: teacher }), '/plans');
  } finally {
    delete globalThis.sessionStorage;
  }
});
