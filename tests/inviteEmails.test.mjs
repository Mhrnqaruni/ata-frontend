// Phase 1.66 S2.1 (1.65 design §3.6, §4 and §5; S1's API): the invite dialog's and table's email rules and the service's
// invite calls. The line under a name by its email's state, a row's buttons, where a refused create or Send again is
// said, the cap's minutes and hours, readInvite's email fields, createInvite leaving out a blank email, Copy link's token.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The files as written, with a stand-in API client that notes each call and answers with `inviteApi.answer`.
const standIns = {
  api: `const call = (method) => async (...args) => {
    globalThis.inviteApi.calls.push([method, ...args]);
    return { data: globalThis.inviteApi.answer };
  };
  export default { get: call('get'), post: call('post') };`,
  queryCache: 'export const sessionGeneration = () => 3; export const invalidateTeacher = async () => {};',
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/inviteRules.js';
export { inviteLink } from './src/areas/organizations/orgRules.js';
export { INVITE, INVITES } from './src/areas/organizations/orgWords.js';
export { createInvite, readInvite, sendInviteAgain } from './src/services/organizationService.js';`,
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

globalThis.inviteApi = { calls: [], answer: null };
const answerWith = (data) => Object.assign(globalThis.inviteApi, { calls: [], answer: data });
const NBSP = '\u00a0';
// A refusal as axios throws it: the status, and the server's body ({ detail, code } and any extras).
const refused = (status, data = {}) =>
  Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } });
const ROW = {
  id: 'i1',
  label: 'Jo Patel',
  state: 'waiting',
  created_at: 'c',
  expires_at: 'e',
  used_at: null,
  used_by_name: null,
  used_by_left: false,
};

test("design §5's words, as the dialog and the table say them", () => {
  assert.deepEqual(
    [r.INVITE.email, r.INVITE.emailHelp, r.INVITE.create, r.INVITE.send, r.INVITE.sending],
    ['Their email (optional)', "We'll email them the link.", 'Create link', 'Send invite', 'Sending…']
  );
  assert.equal(r.INVITE.sentTo('jo@example.org'), 'Sent to jo@example.org.');
  assert.equal(r.INVITE.sentAgain('jo@example.org'), 'Sent again to jo@example.org. The earlier link no longer works.');
  assert.deepEqual([r.INVITES.sendAgain, r.INVITES.inviteAgain], ['Send again', 'Invite again']);
});

test('readInvite reads the email, when it was emailed and how it went; an unknown or missing state is none', () => {
  const row = { ...ROW, email: 'jo@example.org', emailed_at: '2026-12-14T12:52:00Z', email_state: 'sent', token: 'x' };
  const invite = r.readInvite(row);
  assert.deepEqual(invite, {
    id: 'i1',
    label: 'Jo Patel',
    state: 'waiting',
    createdAt: 'c',
    expiresAt: 'e',
    usedAt: null,
    usedByName: null,
    usedByLeft: false,
    email: 'jo@example.org',
    emailedAt: '2026-12-14T12:52:00Z',
    emailState: 'sent',
  });
  assert.ok(!('token' in invite));
  for (const state of ['waiting', 'sent', 'failed']) {
    assert.equal(r.readInvite({ ...ROW, email: 'jo@example.org', email_state: state }).emailState, state);
  }
  const odd = r.readInvite({ ...ROW, email: '', emailed_at: null, email_state: 'bounced' });
  assert.deepEqual([odd.email, odd.emailedAt, odd.emailState], [null, null, null]);
  const older = r.readInvite(ROW); // a server from before Phase 1.66
  assert.deepEqual([older.email, older.emailedAt, older.emailState], [null, null, null]);
});

test('createInvite sends an email only when it is not blank, trimmed; the answer keeps the bare token', async () => {
  for (const blank of [undefined, null, '', '   ']) {
    answerWith({ ...ROW, token: 'tok_1', emailed: false });
    const made = await r.createInvite('o 1', 'Jo Patel', blank);
    assert.deepEqual(globalThis.inviteApi.calls, [['post', '/api/organizations/o%201/invites', { label: 'Jo Patel' }]]);
    assert.deepEqual([made.token, made.emailed, made.invite.email], ['tok_1', false, null]);
  }
  answerWith({
    ...ROW,
    email: 'jo@example.org',
    emailed_at: 'now',
    email_state: 'waiting',
    token: 'tok_2',
    emailed: true,
  });
  const made = await r.createInvite('o1', 'Jo Patel', '  Jo@Example.org ');
  const body = { label: 'Jo Patel', email: 'Jo@Example.org' };
  assert.deepEqual(globalThis.inviteApi.calls, [['post', '/api/organizations/o1/invites', body]]);
  assert.deepEqual(
    [made.token, made.emailed, made.invite.email, made.invite.emailState],
    ['tok_2', true, 'jo@example.org', 'waiting']
  );
  assert.ok(!('token' in made.invite));
  // Copy link is still the page's own link with the bare token: no proof after it (SOT-3, change 1).
  assert.equal(
    r.inviteLink('https://app.mysmartteach.com', made.token),
    'https://app.mysmartteach.com/join-organisation#tok_2'
  );
  // While emails are off the server ignores the address and says so: the dialog then shows today's link step.
  answerWith({ ...ROW, token: 'tok_3', emailed: false });
  assert.equal((await r.createInvite('o1', 'Jo Patel', 'jo@example.org')).emailed, false);
});

test('Send again posts with no body, and answers with the invite as it is now and its new bare token', async () => {
  answerWith({
    ...ROW,
    expires_at: 'e2',
    email: 'jo@example.org',
    emailed_at: 'later',
    email_state: 'waiting',
    token: 'tok_new',
    emailed: true,
  });
  const sent = await r.sendInviteAgain('o1', 'i 1');
  assert.deepEqual(globalThis.inviteApi.calls, [['post', '/api/organizations/o1/invites/i%201/send-again']]);
  assert.deepEqual(
    [sent.token, sent.emailed, sent.invite.expiresAt, sent.invite.emailedAt, sent.invite.emailState],
    ['tok_new', true, 'e2', 'later', 'waiting']
  );
});

test('the emailed time is "14 Dec, 12:52" in the admin\'s own time, held on one line', () => {
  assert.equal(r.emailedWhen('2026-12-14T12:52:00Z', 'UTC'), `14${NBSP}Dec,${NBSP}12:52`);
  // British Summer Time, past midnight: the next day, at 00:05.
  assert.equal(r.emailedWhen('2026-07-01T23:05:00Z', 'Europe/London'), `2${NBSP}Jul,${NBSP}00:05`);
  assert.equal(r.emailedWhen('2026-09-03T08:07:00Z', 'UTC'), `3${NBSP}Sep,${NBSP}08:07`, 'Sep, never "Sept"');
  for (const unreadable of [null, undefined, 'soon']) assert.equal(r.emailedWhen(unreadable, 'UTC'), '');
});

test('the line under the name says the email and how it went; a used, expired or cancelled one its email alone', () => {
  const at = '2026-12-14T12:52:00Z';
  const invite = (emailState, extra = {}) => ({
    state: 'waiting',
    email: 'jo@example.org',
    emailedAt: at,
    emailState,
    ...extra,
  });
  assert.equal(r.emailLine(invite('waiting'), 'UTC'), 'jo@example.org · sending…');
  assert.equal(r.emailLine(invite('sent'), 'UTC'), `jo@example.org · emailed 14${NBSP}Dec,${NBSP}12:52`);
  assert.equal(r.emailLine(invite('failed'), 'UTC'), 'jo@example.org · not delivered. Check the address.');
  for (const state of ['used', 'expired', 'cancelled']) {
    assert.equal(r.emailLine(invite(null, { state }), 'UTC'), 'jo@example.org');
  }
  assert.equal(r.emailLine(invite(null), 'UTC'), 'jo@example.org', 'waiting, while emails are off');
  assert.equal(r.emailLine(invite('sent', { emailedAt: null }), 'UTC'), 'jo@example.org');
  assert.equal(r.emailLine({ state: 'waiting', email: null, emailedAt: null, emailState: null }), '');
});

test('Send again: a waiting invite with an email that may still arrive, while emails are on; Invite again: expired or cancelled', () => {
  const waiting = { state: 'waiting', email: 'jo@example.org', emailState: 'sent' };
  const both = { sendAgain: true, cancel: true, inviteAgain: false };
  const cancelOnly = { sendAgain: false, cancel: true, inviteAgain: false };
  assert.deepEqual(r.rowActions(waiting, true), both);
  assert.deepEqual(r.rowActions({ ...waiting, emailState: 'waiting' }, true), both);
  assert.deepEqual(r.rowActions({ ...waiting, emailState: null }, true), both, 'its email row tidied away');
  assert.deepEqual(
    r.rowActions({ ...waiting, emailState: 'failed' }, true),
    cancelOnly,
    'not delivered: no Send again'
  );
  assert.deepEqual(r.rowActions(waiting, false), cancelOnly, 'emails off');
  assert.deepEqual(r.rowActions({ ...waiting, email: null, emailState: null }, true), cancelOnly, 'no email');
  for (const state of ['expired', 'cancelled']) {
    const again = { sendAgain: false, cancel: false, inviteAgain: true };
    assert.deepEqual(r.rowActions({ ...waiting, state, emailState: null }, true), again);
    assert.deepEqual(r.rowActions({ ...waiting, state, email: null, emailState: null }, false), again);
  }
  const none = { sendAgain: false, cancel: false, inviteAgain: false };
  assert.deepEqual(r.rowActions({ ...waiting, state: 'used', emailState: null }, true), none);
});

test('too many invitation emails says how long: minutes, then hours from 60 minutes, rounded up', () => {
  const said = (wait) => `Too many invitation emails. Try again in ${wait}.`;
  assert.deepEqual([1, 59, 61, 1800, 3540, 3541, 3600, 5400, 86_400].map(r.capWords), [
    said(`1${NBSP}minute`),
    said(`1${NBSP}minute`),
    said(`2${NBSP}minutes`),
    said(`30${NBSP}minutes`),
    said(`59${NBSP}minutes`),
    said(`1${NBSP}hour`),
    said(`1${NBSP}hour`),
    said(`2${NBSP}hours`),
    said(`24${NBSP}hours`),
  ]);
});

test('a refused create is said under Their email, in the alert, or (null) under Who is it for? as before', () => {
  const notSupported = "We can't send email to this address. Use another one, or leave it empty to create a link.";
  assert.deepEqual(r.emailRefusal(refused(400, { detail: 'x', code: 'EMAIL_NOT_SUPPORTED' }), true), {
    place: 'email',
    words: notSupported,
  });
  // pydantic's 422: a detail list and no code.
  const malformed = refused(422, { detail: [{ loc: ['body', 'email'], msg: 'value is not a valid email address' }] });
  assert.deepEqual(r.emailRefusal(malformed, true), { place: 'email', words: 'Please enter a valid email address.' });
  assert.equal(r.emailRefusal(malformed, false), null, 'no address was sent, so it is not about one');
  assert.equal(r.emailRefusal(refused(422, { detail: 'x', code: 'LABEL_INVALID' }), true), null);
  const cap = (seconds) => refused(429, { detail: 'x', code: 'TOO_MANY_INVITE_EMAILS', retry_after_seconds: seconds });
  assert.deepEqual(r.emailRefusal(cap(1800), true), {
    place: 'alert',
    words: `Too many invitation emails. Try again in 30${NBSP}minutes.`,
  });
  assert.equal(r.emailRefusal(cap(7200), true).words, `Too many invitation emails. Try again in 2${NBSP}hours.`);
  assert.equal(r.emailRefusal(cap(undefined), true).words, `Too many invitation emails. Try again in 1${NBSP}hour.`);
  for (const other of [
    refused(402, { code: 'PLAN_LIMIT' }),
    refused(403, { code: 'ADMIN_ONLY' }),
    refused(404, { code: 'ORG_NOT_FOUND' }),
    refused(429, { error: 'Rate limit exceeded' }),
    new Error('Network Error'),
  ]) {
    assert.equal(r.emailRefusal(other, true), null);
  }
});

test('a refused Send again has its snackbar words, and EMAILS_OFF asks the server again', () => {
  const said = (status, data) => r.sendAgainRefusal(refused(status, data));
  assert.deepEqual(said(429, { code: 'SEND_AGAIN_TOO_SOON', retry_after_seconds: 42 }), {
    words: 'Wait a minute before sending again.',
    emailsOff: false,
  });
  assert.deepEqual(said(429, { code: 'TOO_MANY_INVITE_EMAILS', retry_after_seconds: 600 }), {
    words: `Too many invitation emails. Try again in 10${NBSP}minutes.`,
    emailsOff: false,
  });
  for (const [status, code] of [
    [409, 'INVITE_NOT_WAITING'],
    [404, 'INVITE_NOT_FOUND'],
  ]) {
    assert.deepEqual(said(status, { code }), { words: "This invite isn't waiting any more.", emailsOff: false });
  }
  const failed = "Couldn't send the email. Try again.";
  assert.deepEqual(said(404, { code: 'EMAILS_OFF' }), { words: failed, emailsOff: true });
  assert.deepEqual(said(403, { code: 'ADMIN_ONLY' }), { words: 'Only admins can do this.', emailsOff: false });
  for (const failure of [refused(409, { code: 'INVITE_HAS_NO_EMAIL' }), refused(500), new Error('Network Error')]) {
    assert.deepEqual(r.sendAgainRefusal(failure), { words: failed, emailsOff: false });
  }
});

test('the invites are read again only while an email is still sending', () => {
  assert.equal(r.anySending([{ emailState: 'sent' }, { emailState: 'waiting' }]), true);
  assert.equal(r.anySending([{ emailState: 'sent' }, { emailState: 'failed' }, { emailState: null }]), false);
  assert.equal(r.anySending([]), false);
  assert.equal(r.anySending(undefined), false);
});
