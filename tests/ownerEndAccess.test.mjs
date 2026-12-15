// End access and Restore early access (Phase 1.67, S5.3; design §3.10; SOT-6.1–6.2): which teachers the two actions
// fit, the pasted addresses, each row in words, the voucher, the typed count, and the body the server takes.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accessFits,
  addressesIn,
  addressesProblem,
  daysAfter,
  doneLine,
  emailsLine,
  endBody,
  endProblems,
  flaggedWords,
  happensLines,
  outcomeWords,
  planNow,
  restoreLine,
  resultWords,
  startValues,
  teachers,
  ukToday,
  vouchersNeeded,
} from '../src/areas/owner/access/accessRules.js';

const TODAY = '2030-03-10';
const row = (outcome, more = {}) => ({
  email: `${outcome}@example.org`,
  name: 'Ana Diaz',
  space_id: 's1',
  status: 'trial',
  plan_name: 'Teacher Pro',
  ends_on: null,
  organisations: [],
  outcome,
  no_voucher: false,
  ...more,
});
const PREVIEW = {
  rows: [row('no_account', { name: null, status: null }), row('will_end'), row('will_end', { no_voucher: true })],
  will_end: 2,
  emails_can_go_now: 5,
  free_credits: 1000,
};

test('End access fits a trial, early access or a plan from MySmartTeach; Restore only when the server says so', () => {
  for (const status of ['trial', 'early_access', 'owner_given'])
    assert.equal(accessFits('end_access', { status }), true);
  for (const status of ['free', 'active', 'past_due', null]) assert.equal(accessFits('end_access', { status }), false);
  assert.equal(accessFits('restore_access', { status: 'free', restore_early_access: true }), true);
  assert.equal(accessFits('restore_access', { status: 'free', restore_early_access: false }), false);
  assert.equal(accessFits('restore_access', { status: 'free' }), false);
  assert.equal(restoreLine('2030-08-31'), 'Their early access comes back now, until 31 Aug 2030.');
  assert.equal(restoreLine(null), 'Their early access comes back now.');
});

test('pasted addresses: one per line or by commas, a mail app\'s "Name <address>", each once in lower case', () => {
  const pasted = 'Ana@Example.org, bo@example.org;\nAna Diaz <ana@example.org>\n\ncy@example.org.\n  not an address  ';
  assert.deepEqual(addressesIn(pasted), ['ana@example.org', 'bo@example.org', 'cy@example.org']);
  assert.deepEqual(addressesIn(''), []);
  assert.equal(addressesProblem([]), 'Add at least one email address.');
  assert.equal(addressesProblem(['a@example.org']), '');
  const many = Array.from({ length: 101 }, (_, n) => `t${n}@example.org`);
  assert.equal(addressesProblem(many), "That's 101 addresses. Check up to 100 at a time.");
  assert.equal(addressesProblem(many.slice(0, 100)), '');
});

test("a row says the teacher's plan now and its end, and what End access does (design §3.10)", () => {
  assert.equal(
    planNow(row('will_end', { status: 'early_access', ends_on: '2030-08-31' })),
    'Early access until 31 Aug 2030'
  );
  assert.equal(planNow(row('will_end', { ends_on: '2031-01-12' })), 'Teacher Pro trial until 12 Jan 2031');
  assert.equal(planNow(row('will_end', { status: 'owner_given' })), 'Teacher Pro from MySmartTeach');
  assert.equal(planNow(row('nothing_to_end', { status: 'free', plan_name: 'Teacher Free' })), 'Teacher Free');
  assert.equal(planNow(row('no_account', { status: null })), '—');
  assert.equal(outcomeWords(row('will_end')), 'Ends now');
  assert.equal(outcomeWords(row('no_account')), 'No account with this email');
  assert.equal(outcomeWords(row('paid', { status: 'active' })), 'Paid plan: not changed');
  assert.equal(outcomeWords(row('nothing_to_end', { status: 'free' })), 'Already on Teacher Free');
  // no plan read: no Personal space, or plans not launched yet
  assert.equal(outcomeWords(row('nothing_to_end', { status: null })), 'Nothing to end');
  assert.equal(flaggedWords(row('will_end', { no_voucher: true })), 'No voucher: account flagged');
  assert.equal(flaggedWords(row('will_end')), '');
  assert.equal(flaggedWords(row('paid', { no_voucher: true })), '', 'only a teacher whose access ends needs saying');
});

test('the results say what happened to each, and the ones left as they were keep their words', () => {
  const result = (value, code) => ({ email: 'a@example.org', name: null, result: value, code });
  assert.equal(resultWords(result('ended')), 'Ended');
  assert.equal(resultWords(result('ended_voucher_emailed')), 'Ended · voucher emailed');
  assert.equal(resultWords(result('not_ended_email_limit')), 'Not ended: email limit');
  assert.equal(resultWords(result('not_ended', 'WRONG_STATE')), 'Not ended: their plan changed');
  assert.equal(resultWords(result('not_ended', 'SOMETHING_NEW')), 'Not ended');
  assert.equal(resultWords(result('no_account')), 'No account with this email');
  assert.equal(resultWords(result('paid')), 'Paid plan: not changed');
  assert.equal(
    resultWords(result('nothing_to_end'), { outcome: 'nothing_to_end', status: 'free' }),
    'Already on Teacher Free'
  );
  assert.equal(teachers(1), '1 teacher');
  assert.equal(teachers(3), '3 teachers');
});

test("step 3's line counts who ended and who didn't, listed first (F9 G9, design §3.10)", () => {
  const rows = (...results) => results.map((value, i) => ({ email: `t${i}@example.org`, result: value }));
  assert.equal(doneLine(rows('ended', 'ended_voucher_emailed', 'no_account', 'paid')), 'Ended for 2 teachers.');
  assert.equal(
    doneLine(rows('ended', 'not_ended_email_limit', 'not_ended', 'nothing_to_end')),
    'Ended for 1 teacher. Not ended for 2 teachers, listed first.'
  );
  assert.equal(doneLine(rows('not_ended')), 'Ended for 0 teachers. Not ended for 1 teacher, listed first.');
});

test('the voucher starts at a month, to use within 30 UK days, and the reason starts filled in (SOT-6.4)', () => {
  assert.equal(daysAfter('2026-12-14', 30), '2027-01-13');
  assert.equal(ukToday(new Date('2026-07-01T23:30:00Z')), '2026-07-02', 'past midnight in London (BST)');
  assert.equal(ukToday(new Date('2026-12-14T23:30:00Z')), '2026-12-14');
  assert.deepEqual(startValues(TODAY), {
    voucher: false,
    length: '30',
    days: '',
    useBy: '2030-04-09',
    count: '',
    reason: 'Access ended by MySmartTeach',
  });
});

test('how many voucher emails can go now, and red when the list needs more (SOT-5.3, 6.2)', () => {
  assert.equal(vouchersNeeded(PREVIEW.rows), 1, 'a flagged teacher gets no voucher');
  assert.deepEqual(emailsLine(5, 1), { text: '5 voucher emails can go now.', over: false });
  assert.deepEqual(emailsLine(1, 1), { text: '1 voucher email can go now.', over: false });
  assert.deepEqual(emailsLine(2, 3), {
    text: '2 voucher emails can go now. This list needs 3: end access without vouchers, or split the list.',
    over: true,
  });
  assert.equal(emailsLine(undefined, 3), null, 'nothing when the check did not say');
});

test('End access needs the typed count, a reason, and a voucher that can go (design §3.10)', () => {
  const start = startValues(TODAY);
  assert.deepEqual(endProblems(start, PREVIEW, TODAY), {
    count: 'Type 2, the number of teachers whose access ends.',
  });
  const ready = { ...start, count: '2' };
  assert.deepEqual(endProblems(ready, PREVIEW, TODAY), {});
  assert.ok(endProblems({ ...ready, count: '3' }, PREVIEW, TODAY).count, 'a wrong count');
  assert.equal(
    endProblems({ ...ready, reason: 'ok' }, PREVIEW, TODAY).reason,
    'Write a reason of at least 5 characters.'
  );
  const voucher = { ...ready, voucher: true };
  assert.deepEqual(endProblems(voucher, PREVIEW, TODAY), {});
  assert.equal(
    endProblems({ ...voucher, length: 'other' }, PREVIEW, TODAY).days,
    'Choose how many days, from 1 to 730.'
  );
  assert.ok(endProblems({ ...voucher, length: 'other', days: '731' }, PREVIEW, TODAY).days);
  assert.deepEqual(endProblems({ ...voucher, length: 'other', days: '45' }, PREVIEW, TODAY), {});
  assert.equal(endProblems({ ...voucher, useBy: '2030-03-09' }, PREVIEW, TODAY).useBy, 'Choose today or a later date.');
  assert.deepEqual(endProblems({ ...voucher, useBy: TODAY }, PREVIEW, TODAY), {});
  const full = { ...PREVIEW, emails_can_go_now: 0 };
  assert.equal(endProblems(voucher, full, TODAY).voucher, 'over');
  assert.deepEqual(endProblems(ready, full, TODAY), {}, 'without vouchers, the email cap does not matter');
});

test("the end's body: the addresses checked, the typed count, each teacher's voucher or none, and the reason", () => {
  const emails = ['a@example.org', 'b@example.org'];
  const values = { ...startValues(TODAY), count: '2', reason: '  Access ended by MySmartTeach  ' };
  assert.deepEqual(endBody(emails, values), {
    emails,
    confirm_count: 2,
    voucher: null,
    reason: 'Access ended by MySmartTeach',
  });
  assert.deepEqual(endBody(emails, { ...values, voucher: true }).voucher, { days: 30, use_by: '2030-04-09' });
  assert.deepEqual(endBody(emails, { ...values, voucher: true, length: '7' }).voucher.days, 7);
  assert.deepEqual(endBody(emails, { ...values, voucher: true, length: 'other', days: '45' }).voucher.days, 45);
});

test('what happens, in plain lines: Free, the credits this month, and who is told (QA Q38, Q71)', () => {
  assert.deepEqual(happensLines(1000, false), [
    'Their access ends now and they move to Teacher Free. Their work stays.',
    "This month's AI use so far counts against Teacher Free's 1,000 credits, so some may have to wait until the 1st.",
    "They won't be told. Give each a voucher to email them.",
  ]);
  assert.deepEqual(happensLines(null, true), [
    'Their access ends now and they move to Teacher Free. Their work stays.',
  ]);
});
