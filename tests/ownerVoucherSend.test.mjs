// Send by email (Phase 1.67, S5.2; design.md §3.9, §5.3; SOT-5.3): the addresses read from the field, the cap shown
// and kept, the warning past the uses left, why a voucher can't be emailed, and each skip reason's words.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOST_PER_SEND,
  SEND,
  blockedBy,
  notEmails,
  notSendable,
  readEmails,
  roomOf,
  sendProblem,
  sendWarning,
  skippedLine,
} from '../src/areas/owner/vouchers/voucherSend.js';

const usable = { state: 'usable', max_uses: 10, uses: 7 };

test('addresses are read one per line or by commas, trimmed, lower-cased and each once', () => {
  assert.deepEqual(readEmails(''), []);
  assert.deepEqual(readEmails('  \n , \n'), []);
  assert.deepEqual(readEmails(' Ann@School.org \nbob@x.com, carl@y.com;dee@z.com ann@school.org'), [
    'ann@school.org',
    'bob@x.com',
    'carl@y.com',
    'dee@z.com',
  ]);
  assert.deepEqual(readEmails('not an email'), ['not', 'an', 'email'], 'the server says which are not addresses');
});

test('the room is the smaller of 100 and the emails that can go now', () => {
  assert.equal(MOST_PER_SEND, 100);
  assert.equal(roomOf(50), 50);
  assert.equal(roomOf(250), 100);
  assert.equal(roomOf(0), 0);
  assert.equal(roomOf(-3), 0);
  assert.equal(roomOf(undefined), 100);
  assert.equal(SEND.hint(50), 'One per line, or separated by commas. Up to 50 now.');
});

test('the cap is kept: more addresses than can go now is a problem, shown at once', () => {
  const twelve = Array.from({ length: 12 }, (_, i) => `t${i}@school.org`);
  assert.equal(sendProblem(twelve, 10, false), "That's 12 addresses. Up to 10 can go now.");
  assert.equal(sendProblem(twelve, 12, false), '', 'exactly the room is fine');
  assert.equal(sendProblem([], 10, false), '', 'no problem while it is being filled');
  assert.equal(sendProblem([], 10, true), 'Add at least one email address.');
});

test("the button counts people, and says Send while it's empty", () => {
  assert.equal(SEND.send(0), 'Send');
  assert.equal(SEND.send(1), 'Send to 1 person');
  assert.equal(SEND.send(3), 'Send to 3 people');
  assert.equal(SEND.sent(3), 'Sent to 3 people.');
  assert.equal(SEND.sent(1), 'Sent to 1 person.');
});

test('a warning when more people get the code than it has uses left', () => {
  assert.equal(sendWarning(['a@x.com', 'b@x.com', 'c@x.com'], usable), '');
  assert.equal(
    sendWarning(['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com'], usable),
    "3 uses are left, and you're sending to 4 people. The first 3 to use it get the plan."
  );
  assert.equal(
    sendWarning(['a@x.com', 'b@x.com'], { ...usable, uses: 9 }),
    "1 use is left, and you're sending to 2 people. The first to use it gets the plan."
  );
});

test("a voucher that's off, past its date or used up says why, and so does a day with no room", () => {
  assert.equal(blockedBy(usable, 10), '');
  assert.equal(blockedBy(usable, 0), 'no_room');
  assert.equal(blockedBy({ ...usable, state: 'off' }, 10), 'off');
  assert.equal(blockedBy({ ...usable, state: 'expired' }, 0), 'expired', "the voucher's reason comes first");
  assert.equal(blockedBy({ ...usable, state: 'used_up' }, 10), 'used_up');
  assert.deepEqual(Object.values(SEND.blocked), [
    'Switch it on first.',
    'Its use-by date has passed.',
    'It has no uses left.',
  ]);
  assert.equal(SEND.noRoom, "Today's voucher emails are used up. Try again later, or copy the message instead.");
});

test('a 409 VOUCHER_NOT_SENDABLE turns into its reason; other failures do not', () => {
  const refused = (data) => ({ response: { status: 409, data } });
  assert.equal(notSendable(refused({ code: 'VOUCHER_NOT_SENDABLE', state: 'used_up' })), 'used_up');
  assert.equal(notSendable(refused({ code: 'VOUCHER_NOT_SENDABLE', state: 'something new' })), 'off');
  assert.equal(notSendable(refused({ code: 'VOUCHER_NOT_FOUND' })), '');
  assert.equal(notSendable(new Error('Network Error')), '');
});

test("each skipped address says why, in design §5.3's words", () => {
  assert.equal(skippedLine({ email: 'a@x.com', why: 'invalid' }), 'a@x.com: Not an email address');
  assert.equal(skippedLine({ email: 'b@x.com', why: 'already_used' }), 'b@x.com: Already used this voucher');
  assert.equal(
    skippedLine({ email: 'c@x.com', why: 'sent_recently' }),
    'c@x.com: Already emailed this voucher in the last hour'
  );
  assert.equal(
    skippedLine({ email: 'd@x.com', why: 'daily_limit' }),
    "d@x.com: Over today's email limit. Try again later."
  );
  assert.equal(skippedLine({ email: 'e@x.com', why: 'other' }), 'e@x.com: other', 'an unknown reason shows as sent');
});

test('the skipped addresses come under "Not sent to", so they never read as the recipients (T4)', () => {
  assert.equal(SEND.notSent(1), 'Not sent to 1 person:');
  assert.equal(SEND.notSent(3), 'Not sent to 3 people:');
});

test('entries that are not email addresses are named before Send, and left out of its count (T3)', () => {
  const emails = readEmails('ann@school.org, not-an-email\nbob@x, carl@y.co.uk, @x.com, dee@');
  assert.deepEqual(notEmails(emails), ['not-an-email', 'bob@x', '@x.com', 'dee@']);
  assert.deepEqual(notEmails(['ann@school.org', 'carl@y.co.uk']), []);
  assert.equal(
    SEND.notEmails(['not-an-email', 'bob@x']),
    "Not an email address, so it won't be sent: not-an-email, bob@x"
  );
  assert.equal(SEND.send(emails.length - notEmails(emails).length), 'Send to 2 people');
});
