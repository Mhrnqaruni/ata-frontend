// The owner's plan pages' rules (Phase 1.53, S6.1; design §3.12; SOT-3, SOT-9): UK dates and the field that types
// them, the reason every change needs, prices, a plan as a form and back, who a save reaches, and every change in words
// (Phase 1.62, SOT-4: the words table, one test per kind, the singulars and the record's stored shapes).
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { labelOf } from '../src/areas/owner/billing/changeLabels.js';
import {
  changeItems,
  changeLines,
  changeSentences,
  countWords,
  valueWords,
} from '../src/areas/owner/billing/changeWords.js';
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
  monthPlaceholder,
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

test('a yearly-only plan\'s empty "Price a month" reads "Yearly only" (design §3.19, A14)', () => {
  assert.equal(monthPlaceholder({ month: '', year: '1495' }), 'Yearly only');
  assert.equal(monthPlaceholder({ month: '  ', year: '1495' }), 'Yearly only', 'spaces are blank');
  assert.equal(monthPlaceholder({ month: '8.99', year: '79' }), undefined, 'a monthly price shows itself');
  assert.equal(monthPlaceholder({ month: '', year: '' }), undefined, 'no price at all is not yearly only');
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
    "Paying teachers get it at their first renewal after 30 days' notice.",
    '40 on a trial or early access get it now.',
    '1,830 on Teacher Free get it on 1 Dec.',
  ]);
  const one = readPreview({ affected_at_renewal: 1, effective_from: '2026-11-24T10:00:00Z' });
  assert.deepEqual(affectedLines(PRO, one, NOW), [
    'New customers get this now.',
    "Paying teachers get it at their first renewal after 30 days' notice.",
  ]);
  const free = readPreview({ affected_at_reset: 3, effective_from: '2026-11-24T10:00:00Z' });
  assert.deepEqual(affectedLines({ code: 'teacher_free', kind: 'personal' }, free, NOW), [
    'New sign-ups get this now.',
    '3 on Teacher Free get it on 1 Dec.',
  ]);
  const later = readPreview({ effective_from: '2026-12-10T00:00:00Z' });
  assert.equal(affectedLines(PRO, later, NOW)[0], 'New customers get this from 10 Dec.');
  assert.equal(
    affectedLines({ code: 'school', kind: 'organization' }, one, NOW)[1].startsWith('Paying organizations get it'),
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

// The words table (SOT-4, R3; SOT-13.5 B): one line per kind, as the confirmations and the record read them.
const line = (key, was, now) => changeSentences({ [key]: was }, { [key]: now });

test('a save dialog lists every change in words, and with { max } the first lines then how many more (#342b)', () => {
  const form = planToForm(PRO);
  const was = formToBody(form);
  const scripts = (month) => ({ ...form.grid, script: { ...form.grid.script, month } });
  const lines = (changes, options) => changeSentences(was, formToBody({ ...form, ...changes }), options);
  assert.deepEqual(lines({ grid: scripts('250') }), ['Marked scripts a month: 300 → 250']);
  assert.deepEqual(lines({}), [], 'nothing changed, nothing listed');
  const changes = { name: 'Teacher Plus', month: '8.99', year: '89', seat: '40', grid: scripts('250') };
  assert.deepEqual(lines(changes), [
    'Name: Teacher Pro → Teacher Plus',
    'Price a month: £7.99 → £8.99',
    'Price a year: £79 → £89',
    'Price for each extra seat a year: not set → £40',
    'Marked scripts a month: 300 → 250',
  ]);
  const three = lines(changes, { max: 3 });
  assert.deepEqual(three.slice(0, 3), lines(changes).slice(0, 3));
  assert.equal(three[3], 'and 2 more');
  assert.equal(lines(changes, 3)[3], 'and 2 more', 'a bare number is still the most lines');
  assert.equal(lines({ month: '8.99' }, { max: 3 }).length, 1, 'no "and 0 more"');
});

test('each kind reads in its own words: money, limits, credits with their period, days, seats and counts', () => {
  assert.deepEqual(line('price_month_pence', 799, 899), ['Price a month: £7.99 → £8.99']);
  assert.deepEqual(line('extra_seat_year_pence', 5000, 4500), ['Price for each extra seat a year: £50 → £45']);
  assert.deepEqual(changeSentences({ limits: { script: { month: null } } }, { limits: { script: { month: 5 } } }), [
    'Marked scripts a month: No limit → 5',
  ]);
  assert.deepEqual(
    changeSentences(
      { limits: { script: { soft: false, ceiling: null } } },
      { limits: { script: { soft: true, ceiling: 400 } } }
    ),
    ['Fair-use ceiling: No limit → 400 scripts']
  );
  const ceilings = (day) => ({ trial_ceilings: { script: { day }, quiz_ai: { day: 20 } } });
  assert.deepEqual(changeSentences(ceilings(20), ceilings(null)), [
    'Trial daily limit · Marked scripts: 20 → No limit',
  ]);
  const amounts = (values) => ({
    credit_amounts: { teacher_pro: 8000, school: 8000, first_class_set: 300, ...values },
  });
  assert.deepEqual(changeSentences(amounts({}), amounts({ teacher_pro: 5000, school: 9000, first_class_set: 200 })), [
    'Teacher Pro: 8,000 → 5,000 credits a month',
    'School: 8,000 → 9,000 credits a month for each teacher',
    'First class set: 300 → 200 credits, once',
  ]);
  assert.deepEqual(changeSentences({ credit_amounts: { trial: 2000 } }, { credit_amounts: { trial: 1500 } }), [
    'Teacher trial: 2,000 → 1,500 credits for the trial',
  ]);
  assert.deepEqual(changeSentences({ credit_amounts: { org_trial: 2000 } }, { credit_amounts: { org_trial: 2500 } }), [
    'Organization trial: 2,000 → 2,500 credits for the trial, for each teacher',
  ]);
  assert.deepEqual(changeSentences({ credits_per_unit: { script: '10.00' } }, { credits_per_unit: { script: 12 } }), [
    'Credits per action · Marked script: 10 → 12 credits',
  ]);
  assert.deepEqual(line('trial_days_personal', 30, 21), ['Teacher trial: 30 days → 21 days']);
  assert.deepEqual(line('trial_days_org', 30, 45), ['Organization trial: 30 days → 45 days']);
  assert.deepEqual(line('org_trial_seats', 5, 12), ['Organization trial seats: 5 → 12 seats']);
  assert.deepEqual(line('seats_included', 5, 12), ['Seats included: 5 → 12 seats']);
  assert.deepEqual(line('seats_max', 5, 12), ['Most seats: 5 → 12 seats']);
  assert.deepEqual(line('pages_per_script', 4, 5), ['Pages per script: 4 → 5 pages']);
  assert.deepEqual(line('first_class_set_scripts', 30, 40), ['First class set (scripts): 30 → 40 scripts']);
});

test('times, days, lists and text read in words too, and a blank reads "not set"', () => {
  const launch = '2026-12-09T11:00:00Z';
  assert.deepEqual(line('plans_launch_at', null, launch), [`Plans launch: not set → ${ukTime(launch)}`]);
  const end = '2027-08-31T22:59:59+00:00';
  const later = '2027-09-30T22:59:59+00:00';
  assert.equal(ukDay(end), '31 Aug 2027', 'an end instant reads as its UK day');
  assert.deepEqual(line('early_access_end', end, later), [`Early access ends: ${ukDay(end)} → ${ukDay(later)}`]);
  assert.deepEqual(line('blocked_domains', ['a.test'], ['a.test', 'mailinator.com']), [
    'No trial for these email domains: added mailinator.com',
  ]);
  assert.deepEqual(line('blocked_domains', ['a.test', 'b.test'], ['b.test', 'c.test']), [
    'No trial for these email domains: added c.test; removed a.test',
  ]);
  assert.deepEqual(line('features_off', [], ['quiz_ai']), ['Features off: added Quizzes made with AI']);
  assert.deepEqual(line('support_contact', null, 'mailto:info@mst.test'), [
    'Support contact: not set → mailto:info@mst.test',
  ]);
  assert.deepEqual(line('name', 'Teacher Pro', 'Pro'), ['Name: Teacher Pro → Pro']);
  assert.deepEqual(line('terms_version', '2026-11', '2027-01'), ['Terms version: 2026-11 → 2027-01']);
  // credits switched on from an empty map: each amount was not set
  assert.deepEqual(changeSentences({ credit_amounts: {} }, { credit_amounts: { teacher_free: 500 } }), [
    'Teacher Free: not set → 500 credits a month',
  ]);
});

test('singulars: 1 credit, 1 day, 1 seat, 1 page, 1 script, 1 teacher', () => {
  assert.equal(countWords(1, 'credit'), '1 credit');
  assert.equal(countWords(8000, 'credit'), '8,000 credits');
  assert.equal(countWords(1, 'teacher'), '1 teacher');
  assert.equal(countWords(0, 'teacher'), '0 teachers');
  assert.equal(valueWords('credit_amounts.teacher_pro', 1), '1 credit a month');
  assert.equal(valueWords('credit_amounts.school', 8000), '8,000 credits a month for each teacher');
  assert.equal(valueWords('credits_per_unit.other', 1), '1 credit');
  assert.equal(valueWords('trial_days_personal', 1), '1 day');
  assert.equal(valueWords('org_trial_seats', 1), '1 seat');
  assert.equal(valueWords('pages_per_script', 1), '1 page');
  assert.equal(valueWords('first_class_set_scripts', 1), '1 script');
  assert.deepEqual(line('trial_days_personal', 2, 1), ['Teacher trial: 2 days → 1 day']);
  assert.deepEqual(line('seats', 2, 1), ['Seats: 2 → 1 seat']);
  assert.equal(valueWords('price_month_pence', 899), '£8.99');
  assert.equal(valueWords('limits.script.month', null), 'No limit');
});

// The stored shapes of the record's actions (plan_block.snapshot, action_limits, reset), ids and reasons made up.
const SNAPSHOT = {
  status: 'trial',
  plan_code: 'department',
  ends_on: '2026-12-12',
  seats: 5,
  payment_source: null,
  price_pence: null,
};

test('every stored action reads in words: the plan actions, Change limits, Grant extra and a reset link (QA Q22)', () => {
  const after = (changes) => changeSentences(SNAPSHOT, { ...SNAPSHOT, ...changes });
  assert.deepEqual(after({ ends_on: '2026-12-26' }), [`Ends: ${ukDay('2026-12-12')} → ${ukDay('2026-12-26')}`]);
  assert.deepEqual(after({ status: 'ended' }), ['Status: trial → ended']);
  assert.deepEqual(after({ seats: 12 }), ['Seats: 5 → 12 seats']);
  assert.deepEqual(
    after({
      status: 'owner_given',
      plan_code: 'school',
      ends_on: null,
      seats: 30,
      payment_source: 'invoice',
      price_pence: 149500,
    }),
    [
      'Status: trial → owner-given',
      'Plan: Department → School',
      `Ends: ${ukDay('2026-12-12')} → no end`,
      'Seats: 5 → 30 seats',
      'Paid by: not paid → invoice',
      'Price: not set → £1,495',
    ]
  );
  const limit = { unit: 'credits', period: 'month', value: 10000, ends_on: '2026-12-31', user_id: 'member-1' };
  assert.deepEqual(changeSentences({ value: 8000, ends_on: null }, limit), [
    `Credits a month: 8,000 → 10,000, until ${ukDay('2026-12-31')} · for one member`,
  ]);
  const everyone = { ...limit, ends_on: null, user_id: null };
  assert.deepEqual(changeSentences(null, everyone), [
    "Credits a month: the plan's amount → 10,000, no end · for every member",
  ]);
  assert.deepEqual(changeSentences({ value: null, ends_on: null }, everyone), [
    'Credits a month: No limit → 10,000, no end · for every member',
  ]);
  assert.deepEqual(changeSentences(null, { ...everyone, unit: 'script', value: null }), [
    "Marked scripts a month: the plan's limit → No limit, no end · for every member",
  ]);
  assert.deepEqual(changeSentences({ value: 2000, ends_on: null }, { ...everyone, period: 'total', value: 2500 }), [
    'Credits for the trial: 2,000 → 2,500, no end · for every member',
  ]);
  const grant = { unit: 'credits', quantity: 2000, ends_on: '2026-12-31', user_id: 'member-1' };
  assert.deepEqual(changeSentences(null, grant), [
    `Extra credits: +2,000, until ${ukDay('2026-12-31')} · for one member`,
  ]);
  assert.deepEqual(changeSentences(null, { ...grant, ends_on: null, user_id: null }), [
    'Extra credits: +2,000, no end · for every member',
  ]);
  const expires = '2026-12-09T18:00:00Z';
  assert.deepEqual(changeSentences(null, { expires_at: expires }), [`Link expires: ${ukTime(expires)}`]);
});

test("an edit's record reads its fields and version, not the server's kind of change", () => {
  const was = { ...formToBody(planToForm(PRO)), seats_included: null, seats_max: null, version: 2 };
  const now = { ...was, price_month_pence: 899, version: 3, change: 'price_rise' };
  assert.deepEqual(changeSentences(was, now), ['Price a month: £7.99 → £8.99', 'Version: 2 → 3']);
});

test("the record keeps 3 lines then how many more, as { key, from, to }, and an unknown key reads in today's words", () => {
  const amounts = { teacher_free: 500, teacher_pro: 8000, school: 8000, custom: 8000 };
  const lowered = { teacher_free: 400, teacher_pro: 5000, school: 7000, custom: 7000 };
  const { shown, more } = changeLines({ credit_amounts: amounts }, { credit_amounts: lowered });
  assert.equal(shown.length, 3);
  assert.equal(more, 1);
  assert.deepEqual(
    { key: shown[1].key, from: shown[1].from, to: shown[1].to },
    { key: 'Teacher Pro', from: '8,000', to: '5,000 credits a month' }
  );
  assert.equal(changeLines(null, { unit: 'credits', quantity: 5, ends_on: null, user_id: null }).shown[0].from, '—');
  assert.deepEqual(line('mystery_field', 3, 4), ['Mystery field: 3 → 4']);
  assert.deepEqual(changeSentences({ some_group: { inner_key: 'a' } }, { some_group: { inner_key: 'b' } }), [
    'Some group · Inner key: a → b',
  ]);
  assert.equal(valueWords('mystery_field', null), '—');
  assert.equal(labelOf('credit_amounts.new_plan').label, 'New plan', 'a new amount key still has a name');
});

test('every line of the record starts with its label, which the change log draws in bold (design §3.18)', () => {
  const stored = [
    [SNAPSHOT, { ...SNAPSHOT, seats: 12, status: 'ended' }],
    [
      { value: 8000, ends_on: null },
      { unit: 'credits', period: 'month', value: 10000, ends_on: null, user_id: null },
    ],
    [null, { unit: 'credits', quantity: 2000, ends_on: null, user_id: null }],
    [null, { expires_at: '2026-12-09T18:00:00Z' }],
  ];
  for (const [before, after] of stored) {
    const lines = changeItems(before, after);
    assert.ok(lines.length > 0);
    for (const line of lines) assert.ok(line.text.startsWith(`${line.key}: `), line.text);
  }
});
