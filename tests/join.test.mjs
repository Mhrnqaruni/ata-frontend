// The invite page's state map and safe return (Phase 1.51, S4.4; design §3.6, SOT-5 rounds 1-3): which token the page
// uses, what it shows for each link and account, what a refused Join leads to, and the one address sign-in returns to.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/joinRules.js';
export { safeFamilyReturn } from './src/areas/family/familyPaths.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
});
const r = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

const link = (state, extra = {}) => ({
  organizationId: 'o1',
  organizationName: 'Oak Primary School',
  state,
  expiresAt: '2026-11-29T12:00:00Z',
  ...extra,
});
const THIS = { id: 'o1', name: 'Oak Primary School', role: 'member' };
const OTHER = { id: 'o2', name: 'Maple Academy', role: 'admin' };
const teacher = { teacher: true };

test('the address token wins and is kept, a fragment that is no token clears the old one, and no fragment uses the kept one', () => {
  assert.deepEqual(r.chooseToken('#abc_DEF-123', 'old'), { token: 'abc_DEF-123', keep: true });
  assert.deepEqual(r.chooseToken('#bad token!', 'old'), { token: '', keep: false });
  assert.deepEqual(r.chooseToken('#', 'old'), { token: 'old', keep: false });
  assert.deepEqual(r.chooseToken('', 'old'), { token: 'old', keep: false });
  assert.deepEqual(r.chooseToken('', ''), { token: '', keep: false });
  assert.deepEqual(r.chooseToken('', 'has spaces'), { token: '', keep: false });
  assert.deepEqual(r.chooseToken(undefined, null), { token: '', keep: false });
});

test('signed out: a waiting link offers sign-up and sign-in, and each other state its own card', () => {
  const at = (preview) => r.joinState({ preview, account: null, organization: null }).kind;
  assert.equal(at(null), 'loading');
  assert.equal(at({ notFound: true }), 'not-found');
  assert.equal(at(link('waiting')), 'sign-up');
  assert.equal(at(link('used')), 'used');
  assert.equal(at(link('expired')), 'expired');
  assert.equal(at(link('cancelled')), 'cancelled');
});

test('signed in: join, or the right card; their own organisation is read first and waited for', () => {
  const state = (preview, organization, account = teacher) => r.joinState({ preview, account, organization });
  assert.equal(state(link('waiting'), undefined).kind, 'loading', 'their organisation is not read yet');
  assert.equal(state(link('waiting'), null).kind, 'join');
  assert.equal(state(link('used'), null).kind, 'used');
  assert.equal(state(link('expired'), null).kind, 'expired');
  assert.equal(state(link('cancelled'), null).kind, 'cancelled');
  assert.equal(state({ notFound: true }, null).kind, 'not-found');
  // A parent-only account has no organisation to find, so nothing is waited for.
  assert.equal(state(link('waiting'), undefined, { teacher: false }).kind, 'join');
});

test("an account already in this organisation always gets 'already in', whatever the link's state", () => {
  for (const status of ['waiting', 'used', 'expired', 'cancelled']) {
    const state = r.joinState({ preview: link(status), account: teacher, organization: THIS });
    assert.deepEqual(state, { kind: 'already-here', organization: THIS }, status);
  }
});

test('an account in another organisation gets the other-organisation card for a waiting link only', () => {
  const waiting = r.joinState({ preview: link('waiting'), account: teacher, organization: OTHER });
  assert.deepEqual(waiting, { kind: 'other-org', organization: OTHER });
  assert.equal(r.joinState({ preview: link('used'), account: teacher, organization: OTHER }).kind, 'used');
  assert.equal(r.joinState({ preview: link('expired'), account: teacher, organization: OTHER }).kind, 'expired');
});

test('each refusal of Join leads to its card, and a try-again leaves the join card where it is', () => {
  const after = (code, organization = null) =>
    r.joinState({ preview: link('waiting'), account: teacher, organization: null, refusal: { code, organization } });
  assert.equal(after('INVITE_USED').kind, 'used');
  assert.equal(after('INVITE_EXPIRED').kind, 'expired');
  assert.equal(after('INVITE_CANCELLED').kind, 'cancelled');
  assert.equal(after('INVITE_NOT_FOUND').kind, 'not-found');
  assert.deepEqual(after('ALREADY_MEMBER', THIS), { kind: 'already-here', organization: THIS });
  const theirs = { id: 'o2', name: 'Maple Academy' };
  assert.deepEqual(after('ALREADY_IN_ORGANIZATION', theirs), { kind: 'other-org', organization: theirs });
  assert.equal(after('TRY_AGAIN').kind, 'join');
  assert.equal(after('SOMETHING_ELSE').kind, 'join');
});

test('the kept token is cleared for every final answer to a signed-in person, and for no other', () => {
  for (const kind of ['not-found', 'used', 'expired', 'cancelled', 'already-here', 'other-org']) {
    assert.equal(r.isFinal(kind), true, kind);
  }
  for (const kind of ['loading', 'join', 'sign-up']) assert.equal(r.isFinal(kind), false, kind);
});

test("the other-organisation line: leave it first, how long the link works, and the only admin's last sentence", () => {
  const base = { joining: 'Oak Primary School', current: 'Maple Academy', expiresAt: '2026-11-29T12:00:00Z' };
  const first = 'To join Oak Primary School, leave Maple Academy first.';
  const until = 'This link still works until 29 November.';
  const admin = "If you're its only admin, make someone else an admin first.";
  assert.equal(r.otherOrgLine({ ...base, onlyAdmin: true }), `${first} ${until} ${admin}`);
  assert.equal(r.otherOrgLine({ ...base, onlyAdmin: false }), `${first} ${until}`);
  assert.equal(r.otherOrgLine({ ...base, expiresAt: null, onlyAdmin: false }), first);
});

test('sign-in returns only to /family paths and to exactly /join-organisation, with nothing after it', () => {
  assert.equal(r.safeFamilyReturn('/join-organisation'), '/join-organisation');
  assert.equal(r.safeFamilyReturn('/join-organisation?next=/classes'), '/join-organisation', 'no query goes with it');
  assert.equal(r.safeFamilyReturn('/join-organisation#abc'), '/join-organisation', 'and no fragment');
  assert.equal(r.safeFamilyReturn('/join-organisation/extra'), '');
  assert.equal(r.safeFamilyReturn('/join-organisationx'), '');
  assert.equal(r.safeFamilyReturn('//evil.example/join-organisation'), '');
  assert.equal(r.safeFamilyReturn('https://evil.example/join-organisation'), '');
  assert.equal(r.safeFamilyReturn('/join-organisation/../classes'), '');
  assert.equal(r.safeFamilyReturn('/classes'), '');
  assert.equal(r.safeFamilyReturn('/organisation'), '');
  assert.equal(r.safeFamilyReturn(undefined), '');
  // What it allowed before still holds.
  assert.equal(r.safeFamilyReturn('/family/children/c1?chat=k9'), '/family/children/c1?chat=k9');
  assert.equal(r.safeFamilyReturn('/family/../classes'), '');
});
