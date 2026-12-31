// The organisation page's rules and the service's reading of the server's answers (Phase 1.51, S4.3; design §3.4, §3.5
// and §3.13; SOT-4 to SOT-6): the invite link and its days left, the state chips, who may leave, what a refusal says.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The shared files as written, with stand-ins for the API client and the query cache.
const standIns = {
  api: 'export default {};',
  queryCache: 'export const sessionGeneration = () => 3; export const invalidateTeacher = async () => {};',
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/orgRules.js';
export { ORG, codeWords } from './src/areas/organizations/orgWords.js';
export { refusalWords } from './src/areas/organizations/otherSpace.js';
export { itemFromReply, noticeFor } from './src/areas/organizations/itemSpace.js';
export { codeOf, readInvite, readMembers, readOrganization, readSpaces } from './src/services/organizationService.js';`,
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
const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.parse('2026-11-22T12:00:00Z');

test('the invite link is built by the page, with the token in the fragment', () => {
  assert.equal(
    r.inviteLink('https://app.mysmartteach.com', 'tok_1'),
    'https://app.mysmartteach.com/join-organisation#tok_1'
  );
});

test('days left are rounded up, and none once the time is gone or unreadable', () => {
  const at = (ms) => new Date(NOW + ms).toISOString();
  assert.equal(r.daysLeft(at(6 * DAY), NOW), 6);
  assert.equal(r.daysLeft(at(6 * DAY - 1), NOW), 6);
  assert.equal(r.daysLeft(at(6 * DAY + 1), NOW), 7);
  assert.equal(r.daysLeft(at(60 * 1000), NOW), 1);
  assert.equal(r.daysLeft(at(0), NOW), 0);
  assert.equal(r.daysLeft(at(-DAY), NOW), 0);
  assert.equal(r.daysLeft('soon', NOW), 0);
  assert.equal(r.daysLeft(null, NOW), 0);
});

test('dates are in the en-GB style, with the year or without it', () => {
  assert.equal(r.formatDate('2026-11-22T12:00:00Z'), '22 Nov 2026');
  assert.equal(r.formatDate('2026-11-29T12:00:00Z', { long: true }), '29 November');
  assert.equal(r.formatDate('nonsense'), '');
  assert.equal(r.formatDate(null), '');
});

test('each invite state has its own chip: waiting with the days left, used with the name, the others plain', () => {
  const soon = new Date(NOW + 6 * DAY).toISOString();
  assert.deepEqual(r.inviteChip({ state: 'waiting', expiresAt: soon }, NOW), {
    label: 'Waiting · 6 days left',
    color: 'primary',
  });
  const one = new Date(NOW + DAY / 2).toISOString();
  assert.equal(r.inviteChip({ state: 'waiting', expiresAt: one }, NOW).label, 'Waiting · 1 day left');
  assert.deepEqual(r.inviteChip({ state: 'used', usedByName: 'Jo Patel', usedByLeft: false }, NOW), {
    label: 'Used by Jo Patel',
    color: 'success',
  });
  assert.equal(
    r.inviteChip({ state: 'used', usedByName: 'Jo Patel', usedByLeft: true }, NOW).label,
    'Used by Jo Patel (left)'
  );
  assert.deepEqual(r.inviteChip({ state: 'expired' }, NOW), { label: 'Expired', color: undefined });
  assert.deepEqual(r.inviteChip({ state: 'cancelled' }, NOW), { label: 'Cancelled', color: undefined });
  // A link that ran out since the list was read isn't shown as waiting.
  assert.equal(r.inviteChip({ state: 'waiting', expiresAt: new Date(NOW - 1000).toISOString() }, NOW).label, 'Expired');
});

test("the last admin can't leave: with other teachers they make an admin, alone they delete the organisation", () => {
  const admin = (isYou = false) => ({ role: 'admin', isYou });
  const member = { role: 'member', isYou: false };
  assert.equal(r.leaveBlock([admin(true)]), 'only-teacher');
  assert.equal(r.leaveBlock([admin(true), member]), 'only-admin');
  assert.equal(r.leaveBlock([admin(true), admin()]), null);
  assert.equal(r.leaveBlock([admin(true), admin(), member]), null);
  assert.equal(r.ORG.leaveOnlyAdmin, "You're the only admin. Make another teacher an admin first.");
  assert.equal(
    r.ORG.leaveOnlyTeacher('Oak Primary School'),
    "You're the only teacher here. To close Oak Primary School, delete it below.",
    'a plain line, with no contact link: Delete is the next row of the same card'
  );
});

test("only the last admin's own role is locked", () => {
  const me = { role: 'admin', isYou: true };
  const other = { role: 'admin', isYou: false };
  const member = { role: 'member', isYou: false };
  assert.equal(r.roleLocked(me, [me, member]), true);
  assert.equal(r.roleLocked(me, [me, other]), false);
  assert.equal(r.roleLocked(member, [me, member]), false);
  assert.equal(r.roleLocked(other, [me, other]), false);
});

test('making a member says what happens: for yourself, and for another admin with or without waiting links', () => {
  assert.equal(r.makeMemberLine({ isYou: true }, 'Oak Primary School'), "You'll no longer manage Oak Primary School.");
  assert.equal(
    r.makeMemberLine({ isYou: false, waitingInvites: null }, 'Oak'),
    'Their waiting invite links will be cancelled.'
  );
  assert.equal(
    r.makeMemberLine({ isYou: false, waitingInvites: 2 }, 'Oak'),
    'Their waiting invite links will be cancelled.'
  );
  assert.equal(
    r.makeMemberLine({ isYou: false, waitingInvites: 0 }, 'Oak'),
    '',
    'nothing to cancel, so nothing to say'
  );
});

test("the server's spaces and organisation are read as built: the role is admin or member, and owner means admin", () => {
  const read = r.readSpaces({ personal: { id: 'p1' }, organization: { id: 'o1', name: 'Oak', role: 'admin' } });
  assert.deepEqual(read, {
    personalId: 'p1',
    organization: { id: 'o1', name: 'Oak', role: 'admin' },
    wasInOrganization: false,
  });
  assert.equal(r.readSpaces({ organization: null, was_in_organization: true }).wasInOrganization, true);
  assert.equal(r.readSpaces({ personal: { id: 'p1' }, organization: null }).organization, null);
  assert.equal(r.readSpaces(undefined).organization, null);
  assert.equal(r.readOrganization({ id: 'o1', name: 'Oak', role: 'member' }).role, 'member');
  assert.equal(r.readOrganization({ id: 'o1', name: 'Oak', role: 'owner' }).role, 'admin');
  assert.equal(r.readOrganization({ id: 'o1', name: 'Oak' }).role, 'member');
  assert.equal(r.readOrganization({}), null);
});

test("an admin's members reply has everyone; a member's has only the admins' names, whatever shape they come in", () => {
  const admin = r.readMembers([
    {
      user_id: 'u1',
      name: 'Sam Lee',
      email: 'sam@oak.org',
      role: 'admin',
      joined_at: '2026-11-22T10:00:00Z',
      is_you: true,
    },
    {
      user_id: 'u2',
      name: 'Ana Diaz',
      email: 'ana@oak.org',
      role: 'teacher',
      joined_at: null,
      is_you: false,
      waiting_invites: 2,
    },
  ]);
  assert.equal(admin.admin, true);
  assert.deepEqual(admin.members[0], {
    id: 'u1',
    name: 'Sam Lee',
    email: 'sam@oak.org',
    role: 'admin',
    joinedAt: '2026-11-22T10:00:00Z',
    isYou: true,
    waitingInvites: null,
  });
  assert.equal(admin.members[1].role, 'member');
  assert.equal(admin.members[1].waitingInvites, 2);
  assert.deepEqual(
    r.readMembers({ members: [{ user_id: 'u1', name: 'A', email: 'a@x.org', role: 'owner' }] }).members[0].role,
    'admin'
  );
  for (const reply of [
    ['Sam Lee', 'Ana Diaz'],
    [{ name: 'Sam Lee' }, { name: 'Ana Diaz' }],
    { admins: ['Sam Lee', 'Ana Diaz'] },
  ]) {
    assert.deepEqual(r.readMembers(reply), { admin: false, admins: ['Sam Lee', 'Ana Diaz'] });
  }
  assert.deepEqual(r.readMembers(undefined), { admin: false, admins: [] });
});

test("the server's own `view` decides, as lane A sends it: an admin's rows carry the waiting-invite count", () => {
  const row = { user_id: 'u2', name: 'Ana Diaz', email: 'ana@oak.org', role: 'admin', joined_at: 'j', is_you: false };
  const admin = r.readMembers({
    view: 'admin',
    members: [
      { ...row, waiting_invites: 0 },
      { ...row, user_id: 'u3', waiting_invites: 3 },
    ],
  });
  assert.equal(admin.admin, true);
  assert.deepEqual(
    admin.members.map((member) => member.waitingInvites),
    [0, 3]
  );
  const member = r.readMembers({ view: 'member', admins: [{ name: 'Sam Lee' }, { name: 'Ana Diaz' }] });
  assert.deepEqual(member, { admin: false, admins: ['Sam Lee', 'Ana Diaz'] });
  assert.equal(JSON.stringify(member).includes('email'), false, 'a member never gets an email');
});

test('an invite is read as the list sends it, and never holds a token', () => {
  const row = {
    id: 'i1',
    label: 'Jo Patel',
    state: 'used',
    created_at: 'c',
    expires_at: 'e',
    used_at: 'u',
    used_by_name: 'Jo Patel',
    used_by_left: true,
    token: 'secret',
  };
  const invite = r.readInvite(row);
  assert.deepEqual(invite, {
    id: 'i1',
    label: 'Jo Patel',
    state: 'used',
    createdAt: 'c',
    expiresAt: 'e',
    usedAt: 'u',
    usedByName: 'Jo Patel',
    usedByLeft: true,
    // Phase 1.66: an invite with no email (tests/inviteEmails.test.mjs reads one with).
    email: null,
    emailedAt: null,
    emailState: null,
  });
  assert.ok(!('token' in invite));
  assert.equal(r.readInvite({ id: 'i2', label: 'Ben', state: 'waiting' }).usedByName, null);
});

test('each refusal has its words, the ones that name the organisation get it, and any other gets the fallback', () => {
  assert.equal(r.codeWords('ADMIN_ONLY'), 'Only admins can do this.');
  assert.equal(r.codeWords('LAST_ADMIN'), "You're the only admin. Make another teacher an admin first.");
  assert.equal(r.codeWords('NAME_INVALID'), 'Use 80 characters or fewer.');
  assert.equal(r.codeWords('LABEL_INVALID'), 'Enter who the link is for, in 80 characters or fewer.');
  assert.equal(r.codeWords('TRY_AGAIN'), "Couldn't finish. Try again.");
  assert.equal(r.codeWords('MEMBER_NOT_FOUND', 'Oak'), 'This teacher is no longer in Oak.');
  assert.equal(r.codeWords('USE_LEAVE', 'Oak'), 'To leave, use Leave Oak.');
  assert.equal(r.codeWords('INVITE_NOT_WAITING'), 'This invite is no longer waiting.');
  assert.equal(r.codeWords('ORG_NOT_FOUND'), "This organisation isn't available.");
  assert.equal(r.codeWords('SOMETHING_NEW'), "Couldn't finish. Try again.");
  assert.equal(r.codeWords('', 'Oak', 'Custom.'), 'Custom.');
  assert.equal(r.codeOf({ response: { data: { detail: 'x', code: 'LAST_ADMIN' } } }), 'LAST_ADMIN');
  assert.equal(r.codeOf(new Error('network')), '');
});

test('the other-space refusals have the teacher own words, naming the other space', () => {
  assert.equal(r.refusalWords('OTHER_SPACE', 'Personal'), 'This is in Personal. Switch to Personal first.');
  const school = r.refusalWords('OTHER_SPACE', 'Oak Primary School');
  assert.equal(school, 'This is in Oak Primary School. Switch to Oak Primary School first.');
  assert.equal(r.refusalWords('OTHER_SPACE', ''), '', 'with no name known, what the server said stays');
  assert.equal(r.refusalWords('LINK_OTHER_SPACE', 'Personal'), 'You can only link things in the same space.');
  assert.equal(r.refusalWords('ADMIN_ONLY', 'Personal'), '');
  assert.equal(r.refusalWords('PUPIL_SHARED', 'Personal'), '', 'a question, not a refusal (Phase 1.58)');
  assert.equal(r.refusalWords(undefined, 'Personal'), '');
});

test("a page's item is noted from a single-item reply that names its space and whose id is in the address", () => {
  const data = { id: 'c1', workspace_id: 'w-personal' };
  const noted = r.itemFromReply('get', '/api/classes/c1', data, '/classes/c1');
  assert.deepEqual(noted, { kind: 'class', workspaceId: 'w-personal', pathname: '/classes/c1' });
  assert.equal(r.itemFromReply('GET', '/api/quizzes/q9?x=1', data, '/quizzes/q9/edit').kind, 'quiz');
  assert.equal(r.itemFromReply('get', '/api/quiz-sessions/s1', data, '/quizzes/sessions/s1/host').kind, 'quiz');
  assert.equal(r.itemFromReply('get', '/api/quiz-sp-sessions/s2', data, '/quizzes/sp-sessions/s2/host').kind, 'quiz');
  assert.equal(r.itemFromReply('get', '/api/assessments/j1', data, '/assessments/j1/results').kind, 'assessment');
  assert.equal(
    r.itemFromReply('get', '/api/assessments/j1/overview', data, '/assessments/j1/results').kind,
    'assessment'
  );
  assert.equal(r.itemFromReply('get', '/api/students/s3/transcript', data, '/students/s3').kind, 'student');
  assert.equal(r.itemFromReply('post', '/api/classes/c1', data, '/classes/c1'), null, 'a save is not a page');
  assert.equal(r.itemFromReply('get', '/api/classes', data, '/classes'), null, 'a list is not one item');
  assert.equal(r.itemFromReply('get', '/api/classes/c1/students', data, '/classes/c1'), null, 'nor is a part of it');
  assert.equal(r.itemFromReply('get', '/api/classes/c1', {}, '/classes/c1'), null, 'no space named');
  assert.equal(r.itemFromReply('get', '/api/classes/c1', data, '/classes/c2'), null, 'a side read for another page');
  assert.equal(r.itemFromReply('get', '/api/tags/t1', data, '/tags/t1'), null, 'not an item that has a page');
});

test("the notice names the item's own space when it isn't the tab's, and has none in the tab's own or an unknown one", () => {
  const organization = { id: 'w-org', name: 'Oak Primary School', role: 'member' };
  const where = { organization, personalId: 'w-personal' };
  const quiz = (workspaceId) => ({ kind: 'quiz', workspaceId, pathname: '/quizzes/q1/edit' });
  // Working in the organisation, a Personal quiz: the notice says so, and Switch goes to Personal (null).
  assert.deepEqual(r.noticeFor(quiz('w-personal'), { ...where, here: 'w-org' }), {
    text: 'This quiz is in Personal.',
    button: 'Switch to Personal',
    switchTo: null,
  });
  // Working in Personal, an organisation's class: its own kind and the school's name.
  const cls = { kind: 'class', workspaceId: 'w-org', pathname: '/classes/c1' };
  assert.deepEqual(r.noticeFor(cls, { ...where, here: 'w-personal' }), {
    text: 'This class is in Oak Primary School.',
    button: 'Switch to Oak Primary School',
    switchTo: 'w-org',
  });
  assert.equal(r.noticeFor(quiz('w-org'), { ...where, here: 'w-org' }), null, "in the tab's own space");
  assert.equal(r.noticeFor(quiz('w-other'), { ...where, here: 'w-org' }), null, "not one of the teacher's spaces");
  assert.equal(r.noticeFor(quiz('w-personal'), { ...where, here: null }), null, "the tab's space is not known yet");
  assert.equal(r.noticeFor(null, { ...where, here: 'w-org' }), null);
});
