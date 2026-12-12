// Edit plan's seat fields, the confirmation's reach words, and Plans' Accounts and credits words (Phase 1.62, lane C1;
// SOT-6, SOT-8, SOT-9; design §3.3 to §3.6). Pure rules, proven with made-up answers shaped like SOT-10.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SEATS,
  NO_EFFECT,
  SEAT_WORDS,
  affectedLines,
  changedFields,
  formToBody,
  planChanged,
  planToForm,
  readPreview,
  saveMeaning,
  seatCount,
  seatHelp,
  validatePlan,
} from '../src/areas/owner/billing/planRules.js';
import { IDLE, saveSummary } from '../src/areas/owner/billing/planSummary.js';
import {
  accountsWords,
  creditsLine,
  creditsLink,
  creditsMonth,
  creditsOn,
  offSale,
} from '../src/areas/owner/billing/plansTable.js';

const ORG = {
  kind: 'organization',
  price_month_pence: null,
  extra_seat_year_pence: null,
  limits: {},
  features_off: [],
};
const DEPARTMENT = {
  ...ORG,
  code: 'department',
  name: 'Department',
  price_year_pence: 39900,
  seats_included: 5,
  seats_max: 5,
};
const SCHOOL = {
  ...ORG,
  code: 'school',
  name: 'School',
  price_year_pence: 149500,
  extra_seat_year_pence: 5000,
  seats_included: 30,
  seats_max: 40,
};
const CUSTOM = {
  ...ORG,
  code: 'custom',
  name: 'Custom',
  price_year_pence: null,
  seats_included: null,
  seats_max: null,
};
const PRO = {
  code: 'teacher_pro',
  name: 'Teacher Pro',
  kind: 'personal',
  price_month_pence: 799,
  price_year_pence: 7900,
  extra_seat_year_pence: null,
  seats_included: null,
  seats_max: null,
  limits: { script: { month: 300 } },
  features_off: [],
};

// The form with its seat text replaced.
const withSeats = (plan, included, most) => {
  const form = planToForm(plan);
  return { ...form, seats: { ...form.seats, included, most } };
};

test('only an organization plan has seat fields, and the body carries their numbers', () => {
  assert.equal(planToForm(PRO).seats, null);
  assert.equal('seats_included' in formToBody(planToForm(PRO)), false);
  assert.equal('seats_max' in formToBody(planToForm(PRO)), false);
  assert.deepEqual(planToForm(SCHOOL).seats, {
    included: '30',
    most: '40',
    mayBeBlank: { included: false, most: false },
  });
  const body = formToBody(planToForm(SCHOOL));
  assert.equal(body.seats_included, 30);
  assert.equal(body.seats_max, 40);
  assert.equal(formToBody(withSeats(DEPARTMENT, '12', '1,200')).seats_max, 1200);
});

test('a seat count is a whole number from 1 to 5,000, with commas and spaces dropped', () => {
  assert.equal(MAX_SEATS, 5000);
  assert.equal(seatCount('1'), 1);
  assert.equal(seatCount('5000'), 5000);
  assert.equal(seatCount('5,000'), 5000);
  assert.equal(seatCount(' 1 200 '), 1200);
  assert.equal(seatCount(''), null);
  assert.equal(seatCount('   '), null);
  for (const bad of ['0', '5001', '-3', '5.5', 'ten', '1e3', '100000']) assert.equal(seatCount(bad), undefined, bad);
});

test("the seat fields are checked next to the field, in the design's words", () => {
  assert.equal(SEAT_WORDS.problem, 'Use a whole number from 1 to 5,000.');
  assert.deepEqual(validatePlan(planToForm(SCHOOL)), {});
  const typed = (included, most) => validatePlan(withSeats(SCHOOL, included, most));
  assert.deepEqual(typed('12', '5,000'), {});
  assert.equal(typed('0', '40').seatsIncluded, SEAT_WORDS.problem);
  assert.equal(typed('30', '5001').seatsMax, SEAT_WORDS.problem);
  assert.equal(typed('30', '7.5').seatsMax, SEAT_WORDS.problem);
  // Department and School need both
  assert.equal(typed('', '40').seatsIncluded, SEAT_WORDS.problem);
  assert.equal(typed('30', '').seatsMax, SEAT_WORDS.problem);
  // the most can't be below the seats included, and may equal it
  assert.equal(typed('41', '40').seatsMax, "The most seats can't be below the seats included.");
  assert.deepEqual(typed('40', '40'), {});
  // a field that is wrong is the only thing said about it
  assert.deepEqual(Object.keys(typed('abc', '5')), ['seatsIncluded']);
  // a personal plan has no seat fields to check
  assert.deepEqual(validatePlan(planToForm(PRO)), {});
});

test("Custom's seats may stay blank, but a number set on it can't be cleared", () => {
  const form = planToForm(CUSTOM);
  assert.deepEqual(validatePlan(form), {});
  const body = formToBody(form);
  assert.equal('seats_included' in body, false, 'nothing is sent for a blank seat field');
  assert.equal('seats_max' in body, false);
  assert.equal(planChanged(form, CUSTOM), false);
  // one set, one blank: only the number goes
  const one = withSeats(CUSTOM, '12', '');
  assert.deepEqual(validatePlan(one), {});
  assert.equal(formToBody(one).seats_included, 12);
  assert.equal('seats_max' in formToBody(one), false);
  assert.equal(planChanged(one, CUSTOM), true);
  // a number must still be 1 to 5,000, and in order
  assert.equal(validatePlan(withSeats(CUSTOM, '0', '')).seatsIncluded, SEAT_WORDS.problem);
  assert.equal(validatePlan(withSeats(CUSTOM, '10', '5')).seatsMax, SEAT_WORDS.order);
  // the server keeps what is left out, so a number already on the plan can't go back to blank
  const held = { ...CUSTOM, seats_included: 12 };
  assert.deepEqual(validatePlan(planToForm(held)), {});
  assert.equal(validatePlan(withSeats(held, '', '')).seatsIncluded, SEAT_WORDS.problem);
});

test('a seat change counts as a change and is listed as its own field', () => {
  const form = planToForm(SCHOOL);
  assert.equal(planChanged(form, SCHOOL), false);
  const raised = withSeats(SCHOOL, '30', '45');
  assert.equal(planChanged(raised, SCHOOL), true);
  assert.deepEqual(changedFields(formToBody(form), formToBody(raised)), ['seats_max']);
  const more = { ...withSeats(SCHOOL, '35', '45'), year: '1500.00' };
  assert.deepEqual(changedFields(formToBody(form), formToBody(more)), [
    'price_year_pence',
    'seats_included',
    'seats_max',
  ]);
  assert.deepEqual(changedFields(formToBody(form), formToBody(form)), []);
});

test("each seat field's help follows the plan; Custom's blank fields say they are set for each organization", () => {
  assert.equal(seatHelp(SCHOOL, 'included', false), 'What an organization gets when you give it this plan.');
  assert.equal(seatHelp(SCHOOL, 'most', false), "The most the organization's admin can add.");
  const other = "The most an admin's plan page shows. Admins can't add seats on this plan.";
  assert.equal(seatHelp(DEPARTMENT, 'most', false), other);
  assert.equal(seatHelp(CUSTOM, 'most', false), other);
  assert.equal(seatHelp(CUSTOM, 'included', true), 'Set for each organization');
  assert.equal(seatHelp(CUSTOM, 'most', true), 'Set for each organization');
  assert.equal(seatHelp(DEPARTMENT, 'included', true), 'What an organization gets when you give it this plan.');
});

test('a seat-only save never says "get it now": no reach lines, and organizations keep their seats', () => {
  const only = saveMeaning(['seats_max']);
  assert.equal(only.reach, false);
  assert.deepEqual(only.notes, ['Organizations already on this plan keep their seats.']);
  assert.equal(only.limitsIdle, false);
  assert.equal(saveMeaning(['seats_included', 'seats_max']).reach, false);
  // beside another change, the reach lines stay for that change, and the seat sentence stays too
  const mixed = saveMeaning(['seats_included', 'price_year_pence']);
  assert.equal(mixed.reach, true);
  assert.deepEqual(mixed.notes, [SEAT_WORDS.kept]);
  // no seat change, no seat sentence
  assert.deepEqual(saveMeaning(['price_year_pence']).notes, []);
  assert.equal(saveMeaning(['price_year_pence']).reach, true);
});

test('with credits on, unit limits do nothing: alone they say so, beside other changes their own line does', () => {
  const alone = saveMeaning(['limits'], true);
  assert.equal(NO_EFFECT, 'No effect while credits are on.');
  assert.equal(alone.reach, false);
  assert.deepEqual(alone.notes, [NO_EFFECT]);
  assert.equal(alone.limitsIdle, false);
  const beside = saveMeaning(['limits', 'name'], true);
  assert.equal(beside.reach, true);
  assert.deepEqual(beside.notes, []);
  assert.equal(beside.limitsIdle, true);
  const seats = saveMeaning(['limits', 'seats_max'], true);
  assert.equal(seats.reach, false);
  assert.deepEqual(seats.notes, [SEAT_WORDS.kept]);
  assert.equal(seats.limitsIdle, true);
  // with credits off the limits reach people as they always did
  const off = saveMeaning(['limits'], false);
  assert.equal(off.reach, true);
  assert.deepEqual(off.notes, []);
  assert.equal(off.limitsIdle, false);
});

// What GET /plans gives each plan after SOT-10's change, and GET /plan-settings' amounts.
const PLAN_ROW = { customers: 214, paying: 0, early_access: 190, trial: 23, owner_given: 1 };
const AMOUNTS = {
  credit_amounts: { teacher_free: 500, teacher_pro: 2000, department: 8000, school: 8000, first_class_set: 300 },
};

test('Accounts reads on two lines: the count, then who they are, with "0 paying" always on a paid plan', () => {
  assert.deepEqual(accountsWords({ ...PRO, ...PLAN_ROW }), {
    total: '214 accounts',
    groups: '0 paying · 190 early access · 23 on trial · 1 given by you',
  });
  // any other empty group is left out, but "0 paying" stays
  assert.deepEqual(
    accountsWords({ ...DEPARTMENT, customers: 12, paying: 0, early_access: 0, trial: 9, owner_given: 3 }),
    {
      total: '12 accounts',
      groups: '0 paying · 9 on trial · 3 given by you',
    }
  );
  assert.equal(
    accountsWords({ ...SCHOOL, customers: 4, paying: 0, early_access: 0, trial: 0, owner_given: 4 }).groups,
    '0 paying · 4 given by you'
  );
  assert.equal(
    accountsWords({ ...CUSTOM, customers: 0, paying: 0, early_access: 0, trial: 0, owner_given: 0 }).groups,
    '0 paying'
  );
  // numbers read with commas, and one account is singular
  assert.equal(
    accountsWords({ ...PRO, ...PLAN_ROW, customers: 1830, early_access: 1830 - 24 }).total,
    '1,830 accounts'
  );
  assert.equal(
    accountsWords({ ...PRO, customers: 1, paying: 1, early_access: 0, trial: 0, owner_given: 0 }).total,
    '1 account'
  );
});

test('what is left over reads "N other", so the parts add up; Teacher Free names only the groups it has', () => {
  const rest = accountsWords({ ...PRO, customers: 10, paying: 2, early_access: 0, trial: 3, owner_given: 0 });
  assert.equal(rest.groups, '2 paying · 3 on trial · 5 other');
  // never a negative leftover
  assert.equal(
    accountsWords({ ...PRO, customers: 3, paying: 5, early_access: 0, trial: 0, owner_given: 0 }).groups,
    '5 paying'
  );
  // Free's accounts are just free ones: no "0 paying", and no "1,830 other"
  const free = {
    code: 'teacher_free',
    kind: 'personal',
    customers: 1830,
    paying: 0,
    early_access: 0,
    trial: 0,
    owner_given: 0,
  };
  assert.deepEqual(accountsWords(free), { total: '1,830 accounts', groups: '' });
  assert.equal(accountsWords({ ...free, owner_given: 2 }).groups, '2 given by you');
  // an answer without the groups (an older server) gives the count alone
  assert.deepEqual(accountsWords({ ...PRO, customers: 214 }), { total: '214 accounts', groups: '' });
  assert.deepEqual(accountsWords({ ...PRO }), { total: '—', groups: '' });
});

test('Credits a month: the plan\'s amount, "for each teacher" on an organization plan, a dash while credits are off', () => {
  assert.equal(creditsOn(AMOUNTS), true);
  assert.equal(creditsMonth({ code: 'teacher_free', kind: 'personal' }, AMOUNTS), '500');
  assert.equal(creditsMonth(PRO, AMOUNTS), '2,000');
  assert.equal(creditsMonth(SCHOOL, AMOUNTS), '8,000 for each teacher');
  // credits off: the amounts map is empty, or the settings aren't known
  assert.equal(creditsOn({ credit_amounts: {} }), false);
  assert.equal(creditsMonth(PRO, { credit_amounts: {} }), '—');
  assert.equal(creditsMonth(PRO, undefined), '—');
  // a plan the map doesn't name reads as a dash too, never "undefined"
  assert.equal(creditsMonth(CUSTOM, AMOUNTS), '—');
});

test('"Not on sale" shows only for a plan with a price that can not be bought', () => {
  assert.equal(offSale({ ...PRO, on_sale: true }), false);
  assert.equal(offSale({ ...PRO, on_sale: false }), true);
  assert.equal(offSale({ ...DEPARTMENT, on_sale: false }), true, 'a yearly price counts');
  // Teacher Free and Custom have no price, so there's nothing to take off sale
  assert.equal(
    offSale({ code: 'teacher_free', price_month_pence: null, price_year_pence: null, on_sale: false }),
    false
  );
  assert.equal(offSale({ ...CUSTOM, on_sale: false }), false);
});

test("Edit plan's amount reads as Plan settings and the record read it, and its link lands on the plan's own field", () => {
  assert.equal(creditsLine({ code: 'teacher_pro' }, AMOUNTS), '2,000 credits a month');
  assert.equal(creditsLine(SCHOOL, AMOUNTS), '8,000 credits a month for each teacher');
  assert.equal(creditsLine({ code: 'teacher_pro' }, { credit_amounts: { teacher_pro: 1 } }), '1 credit a month');
  assert.equal(creditsLine(PRO, { credit_amounts: {} }), null, 'credits off');
  assert.equal(creditsLine(CUSTOM, AMOUNTS), null, 'no amount for this plan');
  assert.equal(creditsLink(PRO), '/owner/plan-settings#credit-teacher_pro');
  assert.equal(creditsLink(SCHOOL), '/owner/plan-settings#credit-school');
});

const NOW = new Date('2026-12-09T12:00:00Z');
const REACH = readPreview({ affected_now: 3, affected_at_renewal: 12, effective_from: '2026-12-09T11:59:00Z' });

test('the renewal line has no count: the server counts every account on the plan, not only the payers', () => {
  assert.deepEqual(affectedLines(PRO, REACH, NOW), [
    'New customers get this now.',
    "Paying teachers get it at their first renewal after 30 days' notice.",
    '3 on a trial or early access get it now.',
  ]);
  const one = readPreview({ affected_at_renewal: 1, effective_from: '2026-12-09T11:59:00Z' });
  assert.equal(
    affectedLines(SCHOOL, one, NOW)[1],
    "Paying organizations get it at their first renewal after 30 days' notice."
  );
  // nobody to renew, no line
  assert.equal(affectedLines(PRO, readPreview({ effective_from: '2026-12-09T11:59:00Z' }), NOW).length, 1);
});

// The dialog's summary for a form changed by `edit`, against the plan it started from.
const summary = (plan, edit, creditsOnNow) =>
  saveSummary({
    plan,
    was: formToBody(planToForm(plan)),
    body: formToBody({ ...planToForm(plan), ...edit }),
    preview: REACH,
    creditsOn: creditsOnNow,
    now: NOW,
  });
const scripts = (month) => {
  const form = planToForm(PRO);
  return { grid: { ...form.grid, script: { ...form.grid.script, month } } };
};

test('with credits on, a limits-only save lists the change in words and says it has no effect', () => {
  const only = summary(PRO, scripts('250'), true);
  assert.deepEqual(only.changes, ['Marked scripts a month: 300 → 250']);
  assert.deepEqual(only.reach, [], 'not one "get it now"');
  assert.deepEqual(only.notes, ['No effect while credits are on.']);
});

test('with credits on, a limit beside another change ends " · no effect while credits are on" and the reach stays', () => {
  const both = summary(PRO, { ...scripts('250'), year: '89.00' }, true);
  assert.deepEqual(both.changes, ['Price a year: £79 → £89', `Marked scripts a month: 300 → 250${IDLE}`]);
  assert.equal(IDLE, ' · no effect while credits are on');
  assert.deepEqual(both.reach, affectedLines(PRO, REACH, NOW));
  assert.deepEqual(both.notes, []);
});

test('with credits off a limit change reaches people as it always did, and its line is plain', () => {
  const off = summary(PRO, scripts('250'), false);
  assert.deepEqual(off.changes, ['Marked scripts a month: 300 → 250']);
  assert.deepEqual(off.reach, affectedLines(PRO, REACH, NOW));
  assert.deepEqual(off.notes, []);
});

test('a seat change reads in words and reaches nobody already on the plan', () => {
  const department = planToForm(DEPARTMENT).seats;
  const raised = summary(DEPARTMENT, { seats: { ...department, most: '12' } }, true);
  assert.deepEqual(raised.changes, ['Most seats: 5 → 12 seats']);
  assert.deepEqual(raised.reach, []);
  assert.deepEqual(raised.notes, ['Organizations already on this plan keep their seats.']);
  const said = [...raised.changes, ...raised.reach, ...raised.notes].join(' ');
  assert.equal(/get (it|this) now/.test(said), false, 'a seat change never says "get it now"');
  // both seat fields, and a blank Custom field set for the first time
  const both = summary(DEPARTMENT, { seats: { ...department, included: '4', most: '12' } });
  assert.deepEqual(both.changes, ['Seats included: 5 → 4 seats', 'Most seats: 5 → 12 seats']);
  const custom = summary(CUSTOM, { seats: { ...planToForm(CUSTOM).seats, included: '12' } });
  assert.deepEqual(custom.changes, ['Seats included: not set → 12 seats']);
  // a seat change beside a price change: the reach lines are the price's, and the seat sentence is added
  const mixed = summary(SCHOOL, { year: '1600.00', seats: { ...planToForm(SCHOOL).seats, most: '45' } });
  assert.deepEqual(mixed.changes, ['Price a year: £1,495 → £1,600', 'Most seats: 40 → 45 seats']);
  assert.equal(mixed.reach[0], 'New customers get this now.');
  assert.deepEqual(mixed.notes, ['Organizations already on this plan keep their seats.']);
});

test('every changed value is listed, not just the first three', () => {
  const many = summary(PRO, { name: 'Teacher Plus', month: '8.99', year: '89', ...scripts('250') }, false);
  assert.equal(many.changes.length, 4);
  assert.deepEqual(many.changes[0], 'Name: Teacher Pro → Teacher Plus');
  assert.equal(
    many.changes.some((line) => line.startsWith('and ')),
    false,
    'no "and N more"'
  );
  assert.deepEqual(summary(PRO, {}, false).changes, [], 'nothing changed, nothing listed');
});
