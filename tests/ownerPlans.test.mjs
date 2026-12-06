// The owner's plan pages' rules (Phase 1.53, S6.1; design §3.12; SOT-3, SOT-9): UK dates and the field that types
// them, the reason every change needs, prices, a plan as a form and back, and who a save reaches.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { changeSentences } from '../src/areas/owner/billing/changeWords.js';
import {
  REASON_MAX,
  cleanReason,
  reasonLongEnough,
  reasonOk,
  reasonProblem,
} from '../src/areas/owner/billing/reasonRule.js';
import {
  affectedLines,
  editBase,
  formToBody,
  money,
  planChanged,
  planToForm,
  poundsToPence,
  priceShown,
  readPreview,
  sellingPeriod,
  validatePlan,
  whole,
} from '../src/areas/owner/billing/planRules.js';
import { fromLondonField, nextMonthStart, toLondonField, ukDay, ukTime } from '../src/areas/owner/billing/ukTime.js';

const NOW = new Date('2026-11-24T12:00:00Z');

test('dates read on UK time: winter is UTC, summer is an hour on', () => {
  assert.equal(ukTime('2026-12-01T09:30:00Z', NOW), '1 Dec, 09:30');
  assert.equal(ukTime('2026-07-01T08:30:00Z', NOW), '1 Jul, 09:30');
  assert.equal(ukTime('2027-01-05T23:30:00Z', NOW), '5 Jan 2027, 23:30');
  assert.equal(ukDay('2026-12-31T23:30:00Z', NOW), '31 Dec');
  assert.equal(ukTime(null), '—');
});

test('a UK day with no time is that day, whatever the zone', () => {
  assert.equal(ukDay('2027-08-31', NOW), '31 Aug 2027');
  assert.equal(ukDay('2026-12-01', NOW), '1 Dec');
});

test('the date-time field is typed on London time and sent as an instant', () => {
  assert.equal(fromLondonField('2026-12-01T09:30'), '2026-12-01T09:30:00.000Z');
  assert.equal(fromLondonField('2026-07-01T09:30'), '2026-07-01T08:30:00.000Z');
  assert.equal(toLondonField('2026-07-01T08:30:00Z'), '2026-07-01T09:30');
  assert.equal(toLondonField('2026-12-01T09:30:00Z'), '2026-12-01T09:30');
  // the days the clocks change
  assert.equal(fromLondonField('2026-03-29T12:00'), '2026-03-29T11:00:00.000Z');
  assert.equal(fromLondonField('2026-10-25T12:00'), '2026-10-25T12:00:00.000Z');
  assert.equal(fromLondonField('not a date'), null);
  assert.equal(toLondonField(''), '');
});

test('Teacher Free changes on the first of the next month, UK time', () => {
  assert.deepEqual(nextMonthStart(NOW), { iso: '2026-12-01', label: '1 Dec' });
  assert.equal(nextMonthStart(new Date('2026-12-15T10:00:00Z')).iso, '2027-01-01');
  // 23:30 UTC on 30 June is already 1 July in London
  assert.equal(nextMonthStart(new Date('2026-06-30T23:30:00Z')).iso, '2026-08-01');
});

test('the reason rule: 5 to 500 characters once trimmed, as the server keeps it', () => {
  assert.notEqual(reasonProblem(''), '');
  assert.notEqual(reasonProblem('    '), '');
  assert.notEqual(reasonProblem('four'), '');
  assert.equal(reasonProblem('fives'), '');
  assert.equal(reasonOk('  fives  '), true);
  assert.equal(reasonOk('x'.repeat(REASON_MAX)), true);
  assert.equal(reasonOk('x'.repeat(REASON_MAX + 1)), false);
  assert.equal(cleanReason('  a reason \n'), 'a reason');
  assert.equal(cleanReason(undefined), '');
});

test("the dialogs' verb waits for a reason of 5 characters, and a reason that is too long is the field's to say (#342d)", () => {
  assert.equal(reasonLongEnough(''), false);
  assert.equal(reasonLongEnough('four'), false);
  assert.equal(reasonLongEnough('  four  '), false); // spaces don't count
  assert.equal(reasonLongEnough('fives'), true);
  assert.equal(reasonLongEnough('x'.repeat(REASON_MAX + 1)), true); // too long is shown, not waited on
  assert.equal(reasonOk('x'.repeat(REASON_MAX + 1)), false); // and the send is still refused
});

test('prices are typed in pounds and kept in pence', () => {
  assert.equal(poundsToPence('7.99'), 799);
  assert.equal(poundsToPence('£79'), 7900);
  assert.equal(poundsToPence('0.1'), 10);
  assert.equal(poundsToPence(''), null);
  assert.equal(poundsToPence('7.999'), undefined);
  assert.equal(poundsToPence('free'), undefined);
  assert.equal(money(799), '£7.99');
  assert.equal(money(7900), '£79');
  assert.equal(money(null), '—');
  assert.equal(whole(''), null);
  assert.equal(whole(' 300 '), 300);
  assert.equal(whole('3.5'), undefined);
  assert.equal(whole('-1'), undefined);
});

const PRO = {
  code: 'teacher_pro',
  name: 'Teacher Pro',
  kind: 'personal',
  version: 2,
  price_month_pence: 799,
  price_year_pence: 7900,
  extra_seat_year_pence: null,
  limits: {
    script: { day: null, month: 300, total: null, soft: true, ceiling: 450 },
    assessment: { day: 20 },
    feedback_document: { month: 300 },
    quiz_ai: { month: 100 },
    other: { day: 200 },
  },
  features_off: [],
};

test('a plan becomes a form and goes back as the same plan', () => {
  const form = planToForm(PRO);
  assert.equal(form.month, '7.99');
  assert.equal(form.grid.script.month, '300');
  assert.equal(form.grid.assessment.day, '20');
  assert.equal(form.ceiling, '450');
  const body = formToBody(form);
  assert.deepEqual(body.limits.script, { day: null, month: 300, total: null, soft: true, ceiling: 450 });
  assert.deepEqual(body.limits.assessment, { day: 20, month: null, total: null });
  assert.deepEqual(body.limits.other, { day: 200 });
  assert.equal(body.price_year_pence, 7900);
  assert.equal(body.extra_seat_year_pence, null);
  assert.deepEqual(body.features_off, []);
  assert.equal(planChanged(form, PRO), false);
});

test('a changed limit, price or switch counts as a change; a blank limit is no limit', () => {
  const form = planToForm(PRO);
  assert.equal(
    planChanged({ ...form, grid: { ...form.grid, script: { ...form.grid.script, month: '350' } } }, PRO),
    true
  );
  assert.equal(planChanged({ ...form, year: '89.00' }, PRO), true);
  const off = { ...form, off: { ...form.off, quiz_ai: true } };
  assert.deepEqual(formToBody(off).features_off, ['quiz_ai']);
  const blank = { ...form, grid: { ...form.grid, assessment: { day: '', month: '', total: '' } }, ceiling: '' };
  assert.equal(formToBody(blank).limits.assessment.day, null);
  assert.equal(formToBody(blank).limits.script.soft, false);
});

test('what is wrong with a plan form is named by field', () => {
  const form = planToForm(PRO);
  assert.deepEqual(validatePlan(form), {});
  assert.ok(validatePlan({ ...form, name: '  ' }).name);
  assert.ok(validatePlan({ ...form, month: '7.999' }).month);
  assert.ok(
    validatePlan({ ...form, grid: { ...form.grid, quiz_ai: { day: '', month: '-4', total: '' } } })['quiz_ai.month']
  );
  assert.ok(validatePlan({ ...form, ceiling: '200' }).ceiling, 'a ceiling below the monthly limit');
  const noMonth = { ...form, grid: { ...form.grid, script: { ...form.grid.script, month: '' } } };
  assert.ok(validatePlan(noMonth).ceiling, 'a ceiling needs a monthly limit');
});

test('the plans table words each plan: price shown, period and whether it is sold', () => {
  assert.equal(priceShown(PRO), '£7.99 a month · £79 a year');
  assert.equal(priceShown({ price_month_pence: null, price_year_pence: null }), 'Free');
  assert.equal(
    priceShown({ price_year_pence: 120000, extra_seat_year_pence: 4000 }),
    '£1,200 a year · £40 an extra seat a year'
  );
  assert.equal(sellingPeriod(PRO), 'Monthly or yearly');
  assert.equal(sellingPeriod({ price_year_pence: 5000 }), 'Yearly');
  assert.equal(sellingPeriod({}), '—');
});

test('a save says who it reaches: new customers, payers at renewal, trials, and Free at the reset', () => {
  const preview = readPreview({
    affected_now: 40,
    affected_at_renewal: 214,
    affected_at_reset: 1830,
    reset_on: '2026-12-01',
    effective_from: '2026-11-24T10:00:00Z',
  });
  assert.deepEqual(affectedLines(PRO, preview, NOW), [
    'New customers get this now.',
    "214 paying teachers get it at their first renewal after 30 days' notice.",
    '40 on a trial or early access get it now.',
    '1,830 on Teacher Free get it on 1 Dec.',
  ]);
  const one = readPreview({ affected_at_renewal: 1, effective_from: '2026-11-24T10:00:00Z' });
  assert.deepEqual(affectedLines(PRO, one, NOW), [
    'New customers get this now.',
    "1 paying teacher gets it at their first renewal after 30 days' notice.",
  ]);
  const free = readPreview({ affected_at_reset: 3, effective_from: '2026-11-24T10:00:00Z' });
  assert.deepEqual(affectedLines({ code: 'teacher_free', kind: 'personal' }, free, NOW), [
    'New sign-ups get this now.',
    '3 on Teacher Free get it on 1 Dec.',
  ]);
  const later = readPreview({ effective_from: '2026-12-10T00:00:00Z' });
  assert.equal(affectedLines(PRO, later, NOW)[0], 'New customers get this from 10 Dec.');
  assert.equal(
    affectedLines({ code: 'school', kind: 'organization' }, one, NOW)[1].startsWith('1 paying organization gets'),
    true
  );
});

test('an edit builds on the newest version, the waiting one, so a second edit does not undo the first', () => {
  const v1 = {
    code: 'teacher_free',
    version: 1,
    name: 'Teacher Free',
    limits: { script: { month: 30 }, quiz_ai: { month: 5 } },
  };
  const v2 = {
    code: 'teacher_free',
    version: 2,
    name: 'Teacher Free',
    limits: { script: { month: 20 }, quiz_ai: { month: 5 } },
  };
  assert.equal(editBase(v1), v1, 'nothing waiting: the version in force');
  const waiting = { ...v1, scheduled: v2 };
  assert.equal(editBase(waiting), v2);
  // the form starts from version 2's 20 scripts, so cutting quizzes sends 20 scripts, not version 1's 30
  const form = planToForm(editBase(waiting));
  assert.equal(form.grid.script.month, '20');
  assert.equal(planChanged(form, editBase(waiting)), false, 'untouched is unchanged, not changed from version 1');
  const edited = { ...form, grid: { ...form.grid, quiz_ai: { ...form.grid.quiz_ai, month: '3' } } };
  assert.equal(planChanged(edited, editBase(waiting)), true);
  assert.equal(formToBody(edited).limits.script.month, 20, 'the first edit survives');
  assert.equal(formToBody(edited).limits.quiz_ai.month, 3);
});

test('the save dialog lists what changes: up to 3 lines, then how many more (#342b)', () => {
  const form = planToForm(PRO);
  const was = formToBody(form);
  const scripts = (month) => ({ ...form.grid, script: { ...form.grid.script, month } });
  const lines = (changes) => changeSentences(was, formToBody({ ...form, ...changes }));
  assert.deepEqual(lines({ grid: scripts('250') }), ['Limits · Script · Month: 300 → 250']);
  assert.deepEqual(lines({}), [], 'nothing changed, nothing listed');
  // three changes are all listed, with no "and 0 more"
  const three = lines({ name: 'Teacher Plus', month: '8.99', grid: scripts('250') });
  assert.equal(three.length, 3);
  assert.ok(three.every((line) => line.includes(': ') && line.includes(' → ')));
  // five changes: the first three, then how many are left
  const five = lines({ name: 'Teacher Plus', month: '8.99', year: '89', seat: '40', grid: scripts('250') });
  assert.equal(five.length, 4);
  assert.ok(five.slice(0, 3).every((line) => line.includes(' → ')));
  assert.equal(five[3], 'and 2 more');
});
