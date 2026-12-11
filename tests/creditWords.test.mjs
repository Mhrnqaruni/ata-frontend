// Credits read and worded (Phase 1.61, C1; SOT-1.6, SOT-7, design §5): the new fields of plans/me, plans/usage and the
// organisation's usage as the app reads them, the amounts and dates as teachers see them, and the line under Usage's title.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/creditWords.js';
export * from './src/areas/settings/meters.js';
export { readPlanMe, readUsage, readOrgUsage, checkPlan } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-12-08T12:00:00Z');
const plan = { code: 'teacher_free', name: 'Teacher Free', status: 'free' };
const monthRow = {
  unit: 'credits',
  label: 'Credits',
  period: 'month',
  limit: 8000,
  used: 1240,
  left: 7060,
  soft: false,
  ceiling: null,
  resets_at: '2027-01-01T00:00:00Z',
  held: 40,
};
const trialRow = {
  ...monthRow,
  period: 'total',
  limit: 2000,
  used: 1780,
  left: 220,
  resets_at: null,
  ends_at: '2027-01-07T00:00:00Z',
  after: { plan: 'Teacher Free', limit: 500, period: 'month' },
};
const meOf = (row, rest = {}) =>
  r.readPlanMe({
    launched: true,
    plan,
    credits_on: true,
    payments: 'off',
    costs: { script: 10, feedback_document: 15, quiz_ai: 2, assessment: 2, other: 1 },
    pages_per_script: 4,
    allowances: [row],
    grants: [{ unit: 'credits', kind: 'first_class_set', left: 300, total: 300, expires_at: null }],
    ...rest,
  });

test('plans/me: credits_on, the costs and the one credits row are read', () => {
  const me = meOf(monthRow);
  assert.equal(me.creditsOn, true);
  assert.deepEqual(me.costs, { script: 10, assessment: 2, feedback_document: 15, quiz_ai: 2, other: 1 });
  assert.equal(me.pagesPerScript, 4);
  const [row] = me.allowances;
  assert.deepEqual(
    [row.unit, row.period, row.limit, row.used, row.left, row.held, row.resetsAt],
    ['credits', 'month', 8000, 1240, 7060, 40, '2027-01-01T00:00:00Z']
  );
  assert.deepEqual(me.grants[0], { unit: 'credits', kind: 'first_class_set', left: 300, total: 300, expiresAt: null });
});

test('plans/me: a trial row has its end and what follows it; an organisation trial has nothing after', () => {
  const [row] = meOf(trialRow).allowances;
  assert.equal(row.period, 'total');
  assert.equal(row.endsAt, '2027-01-07T00:00:00Z');
  assert.deepEqual(row.after, { plan: 'Teacher Free', limit: 500, period: 'month' });
  assert.equal(meOf({ ...trialRow, after: null }).allowances[0].after, null);
});

test('plans/me: with credits off there is no credits flag and no costs', () => {
  const me = r.readPlanMe({
    launched: true,
    plan,
    allowances: [{ unit: 'script', period: 'month', limit: 30, used: 2 }],
  });
  assert.equal(me.creditsOn, false);
  assert.ok(Object.values(me.costs).every((cost) => cost === null));
  assert.equal(me.allowances[0].endsAt, null);
  assert.equal(me.allowances[0].after, null);
});

test('plans/usage: each month has its credits, or null before credits began or while they are off', () => {
  const usage = r.readUsage({
    months: [
      { month: '2026-12', units: { script: 96 }, credits: { total: 1240, units: { script: 960, other: 40 } } },
      { month: '2026-11', units: { script: 5 }, credits: null },
      { month: '2026-10', units: { script: 2 } },
    ],
  });
  assert.deepEqual(usage.months[0].credits, { total: 1240, units: { script: 960, other: 40 } });
  assert.equal(usage.months[0].units.script, 96); // the count of each action stays
  assert.equal(usage.months[1].credits, null);
  assert.equal(usage.months[2].credits, null);
});

test("an organisation's usage passes each member's credits, whole or null", () => {
  const usage = r.readOrgUsage({
    month: '2026-12',
    members: [
      { user_id: 'a', name: 'Priya', credits: { period: 'month', used: 7320, limit: 8000 } },
      { user_id: 'b', name: 'Sam', credits: { period: 'total', used: 10, limit: 2000 } },
      { user_id: 'c', name: 'Old', credits: { period: 'month', used: 5 } },
      { user_id: 'd', name: 'None' },
    ],
  });
  assert.deepEqual(usage.members[0].credits, { period: 'month', used: 7320, limit: 8000 });
  assert.equal(usage.members[1].credits.period, 'total');
  assert.deepEqual(usage.members[2].credits, { period: 'month', used: 5, limit: null });
  assert.equal(usage.members[3].credits, null);
});

test('the check sends `also` only when it has one', async () => {
  globalThis.apiCalls = [];
  await r.checkPlan('script', 5, { flow: 'batch', also: { assessment: 1 } });
  await r.checkPlan('script', 2);
  assert.deepEqual(globalThis.apiCalls[0], [
    'post',
    '/api/plans/check',
    { unit: 'script', quantity: 5, also: { assessment: 1 } },
  ]);
  assert.deepEqual(globalThis.apiCalls[1], ['post', '/api/plans/check', { unit: 'script', quantity: 2 }]);
});

test('amounts read in en-GB, with a singular credit', () => {
  assert.equal(r.figure(8000), '8,000');
  assert.equal(r.figure(1234567), '1,234,567');
  assert.equal(r.figure(null), '0');
  assert.equal(r.creditsOf(1), '1 credit');
  assert.equal(r.creditsOf(52), '52 credits');
});

test('dates are the UK day, written out: a start as it is, an end as the day before its instant', () => {
  assert.equal(r.creditDate('2027-01-01T00:00:00Z', NOW), '1 January');
  assert.equal(r.creditDate('2027-06-30T23:00:00Z', Date.parse('2027-06-10T12:00:00Z')), '1 July'); // midnight UK in BST
  assert.equal(r.creditEnd('2027-01-07T00:00:00Z', NOW), '6 January');
  assert.equal(r.creditEnd('2027-01-31', NOW), '31 January');
  assert.equal(r.creditDate('2028-03-01T00:00:00Z', NOW), '1 March 2028'); // far away: the year shows
  assert.equal(r.creditDate(null, NOW), '');
});

test('the line under Usage names the space and the amount, or the trial, or the space alone once ended', () => {
  const opts = { now: NOW, space: 'Personal' };
  assert.equal(r.usageHeader(meOf(monthRow), opts), 'Personal · 8,000 credits a month');
  assert.equal(r.usageHeader(meOf(monthRow), { now: NOW }), '8,000 credits a month'); // no space: the credits part alone
  assert.equal(
    r.usageHeader(meOf(trialRow, { plan: { ...plan, status: 'trial' } }), opts),
    'Personal · Trial until 6 January'
  );
  const ended = meOf({ ...monthRow, limit: 0, left: 0 }, { plan: { ...plan, status: 'ended' } });
  assert.equal(
    r.usageHeader(ended, { now: NOW, space: 'Oak Primary School', organisation: true }),
    'Oak Primary School'
  );
});

test("with credits off the line under Usage is today's", () => {
  const me = r.readPlanMe({
    launched: true,
    plan,
    allowances: [{ unit: 'script', period: 'month', limit: 30, used: 2, resets_at: '2026-12-01T00:00:00Z' }],
  });
  assert.equal(r.usageHeader(me, { now: NOW, space: 'Personal' }), 'Teacher Free · resets on 1 Dec');
});
