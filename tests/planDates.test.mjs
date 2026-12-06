// The end dates the plan screens show (Phase 1.53, QA's P1 after launch): the UK day an end instant closes (the instant less
// 1 ms, over both clock changes too), a bare date as that day itself, and the trial's days and early access's end from the plan
// when the server sends none.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/dates.js';
export * from './src/areas/settings/planCard.js';
export { planLine } from './src/areas/settings/planLine.js';
export { usageHeader, usageRows } from './src/areas/settings/meters.js';
export { readPlanMe } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-11-24T12:00:00Z');
const NBSP = String.fromCharCode(0xa0);
const me = (plan, rest = {}) => r.readPlanMe({ plan, payments: 'live', ...rest });

test('an end reads as the UK day it closes: the instant less 1 ms', () => {
  assert.equal(r.ukEndDate('2026-12-25T00:00:00Z', NOW), '24 Dec'); // midnight at GMT
  assert.equal(r.ukEndDate('2027-09-01T00:00:00+01:00', NOW), '31 Aug 2027'); // midnight at BST, in another year
  assert.equal(r.ukEndDate('2027-08-31T23:00:00Z', NOW), '31 Aug 2027'); // the same instant as the server sends it
  assert.equal(r.ukEndDate('2026-12-25T00:00:00.001Z', NOW), '25 Dec'); // a millisecond into the day is that day
  assert.equal(r.ukEndDate('2026-12-24T23:59:59Z', NOW), '24 Dec'); // an end late in the day stays on it
  assert.equal(r.ukEndDateYear('2026-12-25T00:00:00Z'), '24 Dec 2026');
  assert.equal(r.ukEndDate(null, NOW), '');
  assert.equal(r.ukEndDate('not a date', NOW), '');
  // A reset is the day it starts, so the same instant reads as its own day there.
  assert.equal(r.ukDate('2026-12-01T00:00:00Z', NOW), '1 Dec');
  assert.equal(r.ukEndDate('2026-12-01T00:00:00Z', NOW), '30 Nov');
});

test('a bare date, as early_access_until comes, is that day itself in winter and summer', () => {
  assert.equal(r.ukEndDate('2027-08-31', NOW), '31 Aug 2027');
  assert.equal(r.ukEndDate('2027-01-05', NOW), '5 Jan 2027'); // at GMT, less 1 ms would read the 4th
  assert.equal(r.ukEndDate('2026-12-24', NOW), '24 Dec');
  assert.equal(r.ukEndDateYear('2027-01-05'), '5 Jan 2027');
});

test('the days the clocks change are still one UK day each', () => {
  // The clocks go back on 25 Oct 2026, a 25-hour day: it starts at 23:00Z on the 24th, and 26 Oct at 00:00Z.
  assert.equal(r.ukEndDate('2026-10-26T00:00:00Z', NOW), '25 Oct');
  assert.equal(r.ukEndDate('2026-10-24T23:00:00Z', NOW), '24 Oct');
  // The clocks go forward on 28 Mar 2027, a 23-hour day: it starts at 00:00Z, and 29 Mar at 23:00Z on the 28th.
  assert.equal(r.ukEndDate('2027-03-28T23:00:00Z', NOW), '28 Mar 2027');
  assert.equal(r.ukEndDate('2027-03-28T00:00:00Z', NOW), '27 Mar 2027');
  assert.equal(r.ukEndDate('2027-03-29T00:00:00+01:00', NOW), '28 Mar 2027');
});

test('the days to an end count UK calendar days, 0 on the last day and after it', () => {
  assert.equal(r.daysToEnd('2026-12-25T00:00:00Z', NOW), 30); // 24 Nov to the end of 24 Dec
  assert.equal(r.daysToEnd('2026-12-25T00:00:00Z', Date.parse('2026-12-24T10:00:00Z')), 0);
  assert.equal(r.daysToEnd('2026-12-25T00:00:00Z', Date.parse('2026-12-26T10:00:00Z')), 0); // gone, never negative
  // 23:30 BST on 24 Oct is still the 24th, and 00:30 BST is the 25th, the day the clocks go back.
  assert.equal(r.daysToEnd('2026-10-26T00:00:00Z', Date.parse('2026-10-24T22:30:00Z')), 1);
  assert.equal(r.daysToEnd('2026-10-26T00:00:00Z', Date.parse('2026-10-24T23:30:00Z')), 0);
  assert.equal(r.daysToEnd('2027-08-31', NOW), 280);
  assert.equal(r.daysToEnd(null, NOW), null);
});

test('a trial shows the server count when it sends one, and the days to its end when it does not', () => {
  const trial = { name: 'Teacher Pro', status: 'trial', period_end: '2026-12-25T00:00:00Z' }; // the end of 24 Dec
  assert.equal(r.trialDays(me(trial), NOW), 30);
  assert.equal(r.trialDays(me(trial, { trial_days_left: 12 }), NOW), 12); // the server's count wins
  assert.equal(r.trialDays(me(trial, { trial_days_left: 0 }), NOW), 0); // and 0 is a count
  assert.equal(r.trialDays(me({ name: 'Teacher Pro', status: 'trial' }), NOW), null);

  assert.equal(r.personalCard(me(trial), NOW).lines[0], '30 days left · ends 24 Dec');
  assert.equal(r.planLine(me(trial), { now: NOW }), 'Free trial · 30 days left');
  assert.equal(r.usageHeader(me(trial, { allowances: [] }), { now: NOW }), 'Teacher Pro, free trial, 30 days left');

  // On the last UK day it says so.
  const last = Date.parse('2026-12-24T09:00:00Z');
  assert.equal(r.personalCard(me(trial), last).lines[0], 'Ends today');
  assert.equal(r.planLine(me(trial), { now: last }), 'Free trial · ends today');
  assert.equal(r.usageHeader(me(trial, { allowances: [] }), { now: last }), 'Teacher Pro, free trial, ends today');

  // With nothing to work from it says no days at all, never "0 days left".
  const unknown = me({ name: 'Teacher Pro', status: 'trial' }, { allowances: [] });
  assert.deepEqual(r.personalCard(unknown, NOW).lines, ["Then you'll move to Teacher Free. Nothing is charged."]);
  assert.equal(r.planLine(unknown, { now: NOW }), 'Free trial');
  assert.equal(r.usageHeader(unknown, { now: NOW }), 'Teacher Pro, free trial');
});

test("an organisation's trial counts the same way", () => {
  const plan = { name: 'Department', status: 'trial', period_end: '2026-12-08T00:00:00Z' }; // the end of 7 Dec
  const trial = r.readPlanMe({ plan, seats: { total: 5 } });
  assert.equal(r.organisationCard(trial, NOW).lines[0], '13 days left · 5 seats');
  assert.equal(r.organisationCard(trial, Date.parse('2026-12-07T10:00:00Z')).lines[0], 'Ends today · 5 seats');
  const server = r.readPlanMe({ plan, seats: { total: 5 }, trial_days_left: 14 });
  assert.equal(r.organisationCard(server, NOW).lines[0], '14 days left · 5 seats');
  const unknown = r.readPlanMe({ plan: { name: 'Department', status: 'trial' }, seats: { total: 5 } });
  assert.equal(r.organisationCard(unknown, NOW).lines[0], '5 seats');
});

test("early access ends on early_access_until, and otherwise on the day the plan's end closes", () => {
  const early = { name: 'Teacher Pro', status: 'early_access', period_end: '2027-08-31T23:00:00Z' }; // 00:00 BST on 1 Sep
  const words = 'Free until 31 Aug 2027. Nothing is charged automatically.';
  assert.deepEqual(r.personalCard(me(early, { early_access_until: '2027-08-31' }), NOW).lines, [words]);
  assert.deepEqual(r.personalCard(me(early), NOW).lines, [words]); // from the end instant: not "1 Sep"
  assert.equal(
    r.planLine(me(early, { early_access_until: '2027-08-31' }), { now: NOW }),
    'Early access · free until 31 Aug 2027'
  );
  assert.equal(r.planLine(me(early), { now: NOW }), 'Early access · free until 31 Aug 2027');
  // What the server sends wins over the plan's end.
  assert.equal(
    r.planLine(me(early, { early_access_until: '2027-01-05' }), { now: NOW }),
    'Early access · free until 5 Jan 2027'
  );
});

test('a renewal is the day of its instant, and an end or a gift is the day it closes', () => {
  const yearly = {
    name: 'Teacher Pro',
    status: 'active',
    payment_source: 'card',
    interval: 'year',
    price_pence: 7900,
    period_end: '2027-09-01T00:00:00+01:00',
  };
  assert.equal(r.personalCard(me(yearly), NOW).lines[0], `£79.00${NBSP}a${NBSP}year · renews 1 Sep 2027`);
  const cancelled = r.personalCard(me({ ...yearly, cancel_at_period_end: true }), NOW);
  assert.deepEqual(cancelled.chip, { label: 'Ends 31 Aug 2027', tone: 'neutral' });
  const gift = { name: 'Teacher Pro', status: 'owner_given', period_end: '2027-04-01T00:00:00+01:00' };
  assert.deepEqual(r.personalCard(me(gift), NOW).lines, ['Until 31 Mar 2027.']);
  const org = r.organisationCard(
    r.readPlanMe({
      plan: { name: 'School', status: 'owner_given', period_end: '2026-12-16T00:00:00Z' },
      seats: { total: 20 },
    }),
    NOW
  );
  assert.deepEqual(org.lines, ['Pilot, 20 seats, until 15 Dec']);
});

test('a one-time allowance runs until the day it closes, and a reset is the day it starts', () => {
  const grants = [{ unit: 'script', kind: 'extra', left: 50, total: 50, expires_at: '2027-01-01T00:00:00Z' }];
  const allowances = [{ unit: 'script', period: 'month', limit: 30, used: 5, resets_at: '2026-12-01T00:00:00Z' }];
  const free = me({ name: 'Teacher Free', status: 'free' }, { allowances, grants });
  assert.equal(r.usageRows(free, NOW).month[0].subs[0].label, 'Extra from MySmartTeach · until 31 Dec');
  assert.equal(r.usageHeader(free, { now: NOW }), 'Teacher Free · resets on 1 Dec');
});
