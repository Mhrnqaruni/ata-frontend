// The notice bar, the terms dialog, the password-reset page and the check before upload (Phase 1.53, S5.3; design §3.9 and §3.10,
// SOT-10, SOT-20.11): which notice shows first, where its button goes, when the terms dialog shows, what the reset link and
// its refusals mean, and how many scripts an upload counts as.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/notices.js';
export * from './src/areas/settings/terms.js';
export * from './src/areas/settings/resetRules.js';
export * from './src/areas/settings/scripts.js';`);
const auth = (await bundleOf(`export { default } from './src/services/authService.js';`)).default;

const notice = (kind, id = kind) => ({ id, kind, severity: 'info', body: kind, action: null, dismissible: true });

test('the first notice the server sends shows, as they come most pressing first', () => {
  const list = [
    notice('payment_failed'),
    notice('org_plan_ended'),
    notice('usage_100'),
    notice('trial_ends_7d'),
    notice('usage_80'),
  ];
  assert.equal(r.pickNotice(list).kind, 'payment_failed');
  assert.equal(r.pickNotice([notice('usage_80'), notice('payment_failed')]).kind, 'usage_80'); // their order is the server's
  assert.equal(r.pickNotice([notice('a_kind_we_never_heard_of'), notice('usage_80')]).kind, 'a_kind_we_never_heard_of');
  assert.equal(r.pickNotice([]), null);
  assert.equal(r.pickNotice(undefined), null);
});

test('a notice the teacher put away stays away, and the next one shows, one at a time down to none', () => {
  const list = [notice('usage_100', '7'), notice('usage_80', '8')];
  assert.equal(r.pickNotice(list, new Set(['7'])).id, '8');
  assert.equal(r.pickNotice(list, new Set(['7', '8'])), null);
  const hidden = new Set();
  const seen = [];
  for (let i = 0; i < list.length; i += 1) {
    const picked = r.pickNotice(list, hidden);
    seen.push(picked.id);
    hidden.add(picked.id);
  }
  assert.deepEqual(seen, ['7', '8']);
});

test("a notice's button goes to a page, a secure link or a mail link, and nowhere else", () => {
  assert.deepEqual(r.noticeTarget('/settings/usage'), { to: '/settings/usage' });
  assert.deepEqual(r.noticeTarget('https://mysmartteach.com/help'), { link: 'https://mysmartteach.com/help' });
  assert.deepEqual(r.noticeTarget('mailto:help@mysmartteach.com'), { link: 'mailto:help@mysmartteach.com' });
  assert.deepEqual(r.noticeTarget('space:personal'), { space: 'personal' }); // Switch to Personal
  assert.equal(r.noticeTarget('space:other'), null);
  assert.equal(r.noticeTarget('//evil.example'), null);
  assert.equal(r.noticeTarget('javascript:alert(1)'), null);
  assert.equal(r.noticeTarget('http://insecure.example'), null);
  assert.equal(r.noticeTarget(undefined), null);
});

test('the terms dialog is open while the server says the account needs them, until Accept or Later', () => {
  const needed = { id: 'u1', termsNeeded: true, termsVersion: '2026-11' };
  const quiet = { id: 'u1', termsNeeded: false, termsVersion: '2026-11' }; // after Accept, or for a day after Later
  assert.equal(r.gateOpen(needed, { closed: false }), true);
  assert.equal(r.gateOpen(quiet, { closed: false }), false); // accepted in another tab: the dialog goes
  assert.equal(r.gateOpen(needed, { closed: true }), false); // Accept or Later was pressed here, even if the call failed
  assert.equal(r.gateOpen({ id: 'u1' }, { closed: false }), false); // before launch the server doesn't ask
  assert.equal(r.gateOpen(null, { closed: false }), false);
  assert.equal(r.termsNeeded(needed), true);
  assert.equal(r.termsVersion(needed), '2026-11');
  assert.equal(r.termsVersion({}), null);
  assert.equal(r.SIGNUP_TERMS_VERSION, '1');
});

test('the terms dialog asks to read and accept the terms, without claiming an update (Phase 1.59, #378)', async () => {
  const { TERMS } = await bundleOf(`export * from './src/areas/settings/termsWords.js';`);
  const line = [TERMS.lead, TERMS.termsName, TERMS.and, TERMS.privacyName, TERMS.end].join('');
  assert.equal(TERMS.title, 'Our terms');
  assert.equal(line, 'Please read and accept our Terms of service and Privacy notice.');
});

test('Accept and Later each tell the server which version was shown', async () => {
  await auth.acceptTerms('2026-11');
  await auth.termsLater('2026-11');
  assert.deepEqual(globalThis.apiCalls.slice(-2), [
    ['post', '/api/auth/terms', { version: '2026-11' }],
    ['post', '/api/auth/terms/later', { version: '2026-11' }], // then the server is quiet for 24 hours
  ]);
});

test("the reset link's token is read from the fragment", () => {
  assert.equal(r.tokenFromHash('#abc123'), 'abc123');
  assert.equal(r.tokenFromHash('abc123'), 'abc123');
  assert.equal(r.tokenFromHash(''), '');
  assert.equal(r.tokenFromHash(undefined), '');
  assert.equal(r.tokenFromHash('#'), '');
});

test('the new password must be 8 characters and typed twice the same', () => {
  assert.equal(r.passwordProblem('short', 'short'), 'short');
  assert.equal(r.passwordProblem('longenough', 'different1'), 'mismatch');
  assert.equal(r.passwordProblem('longenough', 'longenough'), null);
  assert.equal(r.passwordProblem('12345678', '12345678'), null);
  assert.equal(r.MIN_PASSWORD, 8);
});

test('a refused reset means a wrong or used link, too many tries, a weak password, or a failure', () => {
  for (const status of [400, 401, 403, 404, 410]) assert.equal(r.resetRefusal(status), 'invalid');
  assert.equal(r.resetRefusal(429), 'too_many');
  assert.equal(r.resetRefusal(422), 'weak');
  assert.equal(r.resetRefusal(500), 'failed');
  assert.equal(r.resetRefusal(undefined), 'failed');
});

test('an upload counts one script for each 4 pages of a file, rounded up, an unreadable file as one page', () => {
  assert.equal(r.scriptsFor([1]), 1);
  assert.equal(r.scriptsFor([4]), 1);
  assert.equal(r.scriptsFor([5]), 2);
  assert.equal(r.scriptsFor([8]), 2);
  assert.equal(r.scriptsFor([9]), 3);
  assert.equal(r.scriptsFor([1, 2, 5, 12]), 1 + 1 + 2 + 3);
  assert.equal(r.scriptsFor([null, undefined, 0]), 3);
  assert.equal(r.scriptsFor([]), 0);
});

test("manual marking counts each pupil's pages together", () => {
  assert.equal(r.scriptsForPupils([[1, 1, 1], [2, 3], [4]]), 1 + 2 + 1);
  assert.equal(r.scriptsForPupils([[null], []]), 2);
  assert.equal(r.scriptsForPupils([]), 0);
});

test('each paper makes its own scripts, for "Grade up to N papers now"', () => {
  assert.deepEqual(r.scriptsPerFile([9, 1, 1]), [3, 1, 1]);
  assert.deepEqual(r.scriptsPerFile([9, null], 8), [2, 1]);
  assert.deepEqual(r.scriptsPerFile([]), []);
});

test("Quick counts the whole upload's pages together (D25)", () => {
  assert.equal(r.uploadScripts([30]), 8); // 30 one-page papers in one file: "At least 82 credits" at 10 + 2
  assert.equal(r.uploadScripts([1, null, 2]), 1); // an unreadable file as one page: 4 pages in all
  assert.equal(r.uploadScripts([9, 1, 1], 8), 2);
  assert.equal(r.uploadScripts([]), 0);
});

test('the owner can change how many pages make a script, and an unusable setting falls back to 4', () => {
  assert.equal(r.scriptsFor([9], 8), 2);
  assert.equal(r.scriptsFor([9], 3), 3);
  assert.equal(r.scriptsFor([9]), 3); // 4 to begin with
  assert.equal(r.scriptsFor([9], null), 3);
  assert.equal(r.scriptsFor([9], 0), 3);
  assert.equal(r.scriptsForPupils([[4, 4]], 8), 1);
  assert.equal(r.DEFAULT_PAGES_PER_SCRIPT, 4);
});
