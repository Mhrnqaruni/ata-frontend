// The invite page's state map and safe return (Phase 1.51, S4.4; design §3.6, SOT-5 rounds 1-3): which token the page
// uses, what it shows for each link and account, what a refused Join leads to, and the one address sign-in returns to.
// Phase 1.66 (SOT-8.2): the email's inbox proof, the preview's new fields, and comparing addresses.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The shared files as written, with stand-ins for the API client (which records each post) and the query cache.
const standIns = {
  api: `export default {
    post: async (...args) => {
      globalThis.joinPosts.push(args);
      return { data: globalThis.joinAnswer };
    },
  };`,
  queryCache: 'export const sessionGeneration = () => 1; export const invalidateTeacher = async () => {};',
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/joinRules.js';
export { JOIN } from './src/areas/organizations/orgWords.js';
export { acceptInvite, previewInvite, readPreview, signUpFromInvite } from './src/services/organizationService.js';
export { safeFamilyReturn } from './src/areas/family/familyPaths.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /(^|\/)(api|queryCache)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const r = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
const PROOF = 'Ab3_dE-fG7hIjKlMnOpQrS'; // 22 characters, as the email's link carries one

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
  // A bare token, as a copied link (and an older one, R3) has it: kept, and no proof goes with it.
  assert.deepEqual(r.chooseToken('#abc_DEF-123', 'old', PROOF), { token: 'abc_DEF-123', proof: '', keep: true });
  assert.deepEqual(r.chooseToken('#bad token!', 'old'), { token: '', proof: '', keep: false });
  assert.deepEqual(r.chooseToken('#', 'old'), { token: 'old', proof: '', keep: false });
  assert.deepEqual(r.chooseToken('', 'old'), { token: 'old', proof: '', keep: false });
  assert.deepEqual(r.chooseToken('', ''), { token: '', proof: '', keep: false });
  assert.deepEqual(r.chooseToken('', 'has spaces'), { token: '', proof: '', keep: false });
  assert.deepEqual(r.chooseToken(undefined, null), { token: '', proof: '', keep: false });
});

test("the email's link, <token>.<proof>: both are kept; a bad proof part makes it no link; the kept ones come back", () => {
  assert.deepEqual(r.chooseToken(`#abc_DEF-123.${PROOF}`, 'old'), { token: 'abc_DEF-123', proof: PROOF, keep: true });
  // A proof that isn't 22 URL-safe characters, an empty one, or a third part: neither form, so it clears both.
  for (const bad of ['short', PROOF.slice(1), `${PROOF}x`, `${PROOF.slice(1)}!`, '', `${PROOF}.more`]) {
    assert.deepEqual(r.chooseToken(`#abc.${bad}`, 'old', PROOF), { token: '', proof: '', keep: false }, bad);
  }
  assert.deepEqual(r.chooseToken(`#bad token!.${PROOF}`, 'old'), { token: '', proof: '', keep: false });
  // An empty fragment uses the kept token and proof; a proof is never used without a token, nor a bad kept one.
  assert.deepEqual(r.chooseToken('', 'old', PROOF), { token: 'old', proof: PROOF, keep: false });
  assert.deepEqual(r.chooseToken('#', 'old', PROOF), { token: 'old', proof: PROOF, keep: false });
  assert.deepEqual(r.chooseToken('', '', PROOF), { token: '', proof: '', keep: false });
  assert.deepEqual(r.chooseToken('', 'old', 'not a proof'), { token: 'old', proof: '', keep: false });
});

test('two addresses are the same when they match trimmed and lowercased, and an empty one never matches', () => {
  assert.equal(r.sameAddress('New@Example.org ', 'new@example.org'), true);
  assert.equal(r.sameAddress('new@example.org', ' NEW@EXAMPLE.ORG'), true);
  assert.equal(r.sameAddress('new@example.org', 'new@example.org.uk'), false);
  assert.equal(r.sameAddress('other@example.org', 'new@example.org'), false);
  assert.equal(r.sameAddress('', ''), false);
  assert.equal(r.sameAddress(' ', ' '), false);
  assert.equal(r.sameAddress(undefined, null), false);
});

test('the preview sends the proof only when the page has one, and reads the new fields; an older answer reads as before', async () => {
  globalThis.joinPosts = [];
  globalThis.joinAnswer = {
    organization_id: 'o1',
    organization_name: 'Oak Primary School',
    state: 'waiting',
    expires_at: '2026-12-21T12:00:00Z',
    invited_by_name: 'Sam Lee',
    invited_email: 'new@example.org',
    has_account: false,
    seats_full: false,
  };
  assert.deepEqual(await r.previewInvite('tok', PROOF), {
    organizationId: 'o1',
    organizationName: 'Oak Primary School',
    state: 'waiting',
    expiresAt: '2026-12-21T12:00:00Z',
    invitedByName: 'Sam Lee',
    invitedEmail: 'new@example.org',
    hasAccount: false,
    seatsFull: false,
  });
  await r.previewInvite('tok');
  assert.deepEqual(
    globalThis.joinPosts.map(([url, body]) => [url, body]),
    [
      ['/api/organization-invites/preview', { token: 'tok', proof: PROOF }],
      ['/api/organization-invites/preview', { token: 'tok' }],
    ]
  );
  // Today's answer (no proof matched, or an older server): no inviter, no address, nothing about seats.
  const before = { organization_id: 'o1', organization_name: 'Oak', state: 'used' };
  assert.deepEqual(r.readPreview(before), {
    organizationId: 'o1',
    organizationName: 'Oak',
    state: 'used',
    expiresAt: null,
    invitedByName: '',
    invitedEmail: '',
    hasAccount: null,
    seatsFull: false,
  });
  const nulls = { ...before, invited_by_name: null, invited_email: null, has_account: null, seats_full: false };
  assert.deepEqual(r.readPreview(nulls), r.readPreview(before));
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
  for (const kind of ['loading', 'join', 'sign-up', 'no-seats']) assert.equal(r.isFinal(kind), false, kind);
});

// Phase 1.66 (SOT-4.2's table): a waiting link from the email, with its proof matched by the server.
const emailed = (extra = {}) =>
  link('waiting', { invitedByName: 'Sam Lee', invitedEmail: 'new@example.org', hasAccount: false, ...extra });

test("from the email's link, signed out: 'Sent to', and the one main button follows whether the address has an account", () => {
  const at = (preview) => r.joinState({ preview, account: null, organization: null });
  assert.deepEqual(at(emailed()), { kind: 'sign-up', sentTo: 'new@example.org', hasAccount: false });
  assert.deepEqual(at(emailed({ hasAccount: true })), { kind: 'sign-up', sentTo: 'new@example.org', hasAccount: true });
  // A copied link names its address (F2, D11) but not whether it has an account: null, so both buttons show.
  assert.deepEqual(at(emailed({ hasAccount: null })), { kind: 'sign-up', sentTo: 'new@example.org', hasAccount: null });
  // A link with no address: both buttons, as before.
  assert.deepEqual(at(link('waiting')), { kind: 'sign-up' });
  assert.deepEqual(at(emailed({ invitedEmail: '', hasAccount: null })), { kind: 'sign-up' });
});

test('signed in: the invited address joins with no alert; another address gets the alert, and Join still joins', () => {
  const as = (email, preview = emailed(), account = { teacher: true, email }) =>
    r.joinState({ preview, account, organization: null });
  assert.deepEqual(as(' New@Example.org'), { kind: 'join' });
  assert.deepEqual(as('other@example.org'), { kind: 'join', sentTo: 'new@example.org' });
  assert.deepEqual(as('other@example.org', link('waiting')), { kind: 'join' }); // a copied link names no address
  // A parent-only account has no organisation to wait for, and gets the alert all the same.
  assert.deepEqual(as('p@example.org', emailed(), { teacher: false, email: 'p@example.org' }), {
    kind: 'join',
    sentTo: 'new@example.org',
  });
});

test('no seats left: the card from the preview, after the other-organisation check, and from a refused Join', () => {
  const full = emailed({ seatsFull: true });
  assert.deepEqual(r.joinState({ preview: full, account: null, organization: null }), { kind: 'no-seats' });
  assert.deepEqual(r.joinState({ preview: full, account: teacher, organization: null }), { kind: 'no-seats' });
  assert.deepEqual(r.joinState({ preview: full, account: teacher, organization: OTHER }), {
    kind: 'other-org',
    organization: OTHER,
  });
  assert.deepEqual(r.joinState({ preview: full, account: teacher, organization: THIS }), {
    kind: 'already-here',
    organization: THIS,
  });
  const refusal = { code: 'PLAN_LIMIT', organization: null };
  assert.deepEqual(r.joinState({ preview: emailed(), account: teacher, organization: null, refusal }), {
    kind: 'no-seats',
  });
});

test('the words: who invited them, on every state; the dead ends\' line; no seats left; and "You\'ve joined"', () => {
  assert.equal(r.JOIN.line('Sam Lee'), 'Sam Lee invited you.');
  assert.equal(r.JOIN.line(''), 'An admin invited you.');
  assert.equal(r.JOIN.sentTo('new@example.org'), 'Sent to new@example.org');
  assert.equal(
    r.JOIN.otherAddress.join('new@example.org'),
    'This invitation was sent to new@example.org. To join with that address instead, switch account.'
  );
  assert.equal(
    `${r.JOIN.askHaveAccount}${r.JOIN.signIn}${r.JOIN.comeAlong}`,
    'Already use MySmartTeach, even with another email? Sign in, and your classes can come along.'
  );
  assert.equal(`${r.JOIN.askNoAccount}${r.JOIN.signUp}`, "Don't have an account? Sign up");
  assert.equal(r.JOIN.askForNew('Sam Lee'), 'Ask Sam Lee for a new one.');
  assert.equal(r.JOIN.askForNew(''), 'Ask for a new one.');
  assert.equal(r.JOIN.noSeats('Oak Primary School'), 'Oak Primary School has no seats left');
  assert.equal(r.JOIN.noSeatsLine('Sam Lee'), 'Ask Sam Lee to free a seat, then open this link again.');
  assert.equal(r.JOIN.noSeatsLine(''), 'Ask an admin to free a seat, then open this link again.');
  assert.equal(r.JOIN.welcome('Oak Primary School'), "You've joined Oak Primary School.");
});

test('Join marks its call quiet, so a 402 for no free seat shows the card and not the plan dialog', async () => {
  globalThis.joinPosts = [];
  globalThis.joinAnswer = { organization: { id: 'o1', name: 'Oak Primary School', role: 'member' } };
  assert.deepEqual(await r.acceptInvite('tok'), { id: 'o1', name: 'Oak Primary School', role: 'member' });
  assert.deepEqual(globalThis.joinPosts, [
    ['/api/organization-invites/accept', { token: 'tok' }, { mstQuietLimit: true }],
  ]);
});

test("sign-up skips the code only from the email's link, for the address it was sent to (D5)", () => {
  const join = { active: true, token: 'tok', proof: PROOF, invitedEmail: 'new@example.org', hasAccount: false };
  assert.equal(r.skipsCode(join, 'new@example.org'), true);
  assert.equal(r.skipsCode(join, ' New@Example.ORG '), true);
  assert.equal(r.skipsCode(join, 'other@example.org'), false); // another address: Continue, then the code
  assert.equal(r.skipsCode(join, ''), false);
  assert.equal(r.skipsCode({ ...join, proof: '' }, 'new@example.org'), false); // a copied link has no proof
  assert.equal(r.skipsCode({ ...join, invitedEmail: '' }, 'new@example.org'), false); // the server matched no proof
  assert.equal(r.skipsCode({ active: false, token: '', proof: '', invitedEmail: '' }, ''), false); // no invitation
  assert.equal(r.skipsCode(undefined, 'new@example.org'), false);
});

test('sign-in fills in the invited address unless the server said it has no account (F2, D11)', () => {
  const join = { active: true, token: 'tok', proof: '', invitedEmail: 'new@example.org', hasAccount: null };
  assert.equal(r.signInAddress(join), 'new@example.org'); // a copied link: its address, with no proof
  assert.equal(r.signInAddress({ ...join, proof: PROOF, hasAccount: true }), 'new@example.org');
  assert.equal(r.signInAddress({ ...join, proof: PROOF, hasAccount: false }), ''); // no account: sign up instead
  assert.equal(r.signInAddress({ ...join, invitedEmail: '' }), ''); // a link with no address
  assert.equal(r.signInAddress(undefined), '');
});

test("sign-up from the email sends register's body with the token and proof, quietly, and answers the organisation", async () => {
  globalThis.joinPosts = [];
  globalThis.joinAnswer = { organization: { id: 'o1', name: 'Oak Primary School', role: 'member' } };
  const details = {
    fullName: 'Ada Lovelace',
    email: 'new@example.org',
    password: 'correct-horse',
    accountType: 'teacher',
    acceptedTermsVersion: '2026-11-24',
  };
  const joined = await r.signUpFromInvite(details, 'tok', PROOF);
  assert.deepEqual(joined, { id: 'o1', name: 'Oak Primary School', role: 'member' });
  assert.deepEqual(globalThis.joinPosts, [
    ['/api/organization-invites/sign-up', { ...details, token: 'tok', proof: PROOF }, { mstQuietLimit: true }],
  ]);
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
