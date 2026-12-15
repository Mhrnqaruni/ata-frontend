// The owner's people pages' rules (Phase 1.53, S6.2; design §3.12; SOT-9, SOT-21.6; R38, R39): which actions fit which
// account, what each asks for and sends (an invoice plan's three extra fields, a member in an organisation), how a
// recorded change reads, and an account's plan facts in words.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { boxOf } from '../src/areas/owner/billing/actionBox.js';
import { creditContext, creditsOn, memberWords, standingLine } from '../src/areas/owner/billing/actionCredits.js';
import {
  actionBody,
  actionOf,
  actionRows,
  actionsFor,
  changedValues,
  drawnFields,
  fieldsOf,
  fillSingles,
  initialValues,
  noteFor,
  resetLinkOf,
  standingFor,
  titleFor,
  validateAction,
  verbFor,
} from '../src/areas/owner/billing/actionRules.js';
import { changeLines, valueWords } from '../src/areas/owner/billing/changeWords.js';
import { endsLabel, endsWords, historyWords, paymentWords, priceWords } from '../src/areas/owner/billing/planWords.js';
import { changeLabel, planLabel, statusLabel, unitLabel } from '../src/areas/owner/billing/billingWords.js';
import { ownerError } from '../src/areas/owner/ownerErrors.js';

const keys = (list) => list.map((item) => item.key);
const PLANS = [
  { code: 'teacher_free', name: 'Teacher Free', kind: 'personal' },
  { code: 'teacher_pro', name: 'Teacher Pro', kind: 'personal' },
  { code: 'department', name: 'Department', kind: 'organization' },
  { code: 'school', name: 'School', kind: 'organization' },
];
const MEMBERS = [
  { user_id: 'u1', name: 'Ana Diaz', email: 'ana@oak.test' },
  { user_id: 'u2', name: null, email: 'bo@oak.test' },
];
const PERSONAL = { kind: 'personal', plans: PLANS, members: [] };
const ORG = { kind: 'organization', plans: PLANS, members: MEMBERS };

test('a teacher and an organisation each get the actions that fit them', () => {
  // A teacher's trial ends with End access, which ends early access too (Phase 1.67, design §3.10).
  assert.deepEqual(keys(actionsFor('personal')), [
    'extend_trial',
    'restart_trial',
    'end_access',
    'restore_access',
    'give_plan',
    'set_limit',
    'grant',
    'end_plan',
    'reset_link',
  ]);
  assert.deepEqual(keys(actionsFor('organization')), [
    'extend_trial',
    'restart_trial',
    'end_trial',
    'give_plan',
    'set_limit',
    'grant',
    'set_seats',
    'end_plan',
  ]);
  assert.equal(actionOf('end_trial').label, 'End trial');
  assert.equal(actionOf('end_trial').needsLaunch, true, 'trial actions wait for the launch');
  assert.equal(actionOf('give_plan').needsLaunch, undefined, 'a plan can be given before launch (SOT-21.1)');
});

test('an invoice plan asks for its price, PO number and billing contact; a free one does not', () => {
  const free = fieldsOf('give_plan', { source: 'owner' }, PERSONAL);
  assert.deepEqual(keys(free), ['plan_code', 'source', 'ends_on']);
  const invoice = fieldsOf('give_plan', { source: 'invoice' }, PERSONAL);
  assert.deepEqual(keys(invoice), [
    'plan_code',
    'source',
    'ends_on',
    'price_year',
    'po_number',
    'billing_contact_email',
  ]);
  assert.deepEqual(keys(fieldsOf('give_plan', { source: 'invoice' }, ORG)).slice(2, 4), ['ends_on', 'seats']);
});

test("the plans offered are the space kind's, and never Teacher Free", () => {
  const options = (ctx) => fieldsOf('give_plan', {}, ctx)[0].options.map((option) => option.value);
  assert.deepEqual(options(PERSONAL), ['teacher_pro']);
  assert.deepEqual(options(ORG), ['department', 'school']);
});

test('in an organisation a limit or a grant names a member; for a teacher it does not', () => {
  assert.equal(keys(fieldsOf('set_limit', {}, PERSONAL)).includes('user_id'), false);
  const member = fieldsOf('set_limit', {}, ORG).find((field) => field.key === 'user_id');
  assert.equal(member.required, true);
  assert.deepEqual(member.options, [
    { value: 'u1', label: 'Ana Diaz' },
    { value: 'u2', label: 'bo@oak.test' },
  ]);
  assert.equal(keys(fieldsOf('grant', {}, ORG)).includes('user_id'), true);
  assert.deepEqual(keys(fieldsOf('set_seats', {}, ORG)), ['seats']);
  assert.deepEqual(fieldsOf('end_trial', {}, PERSONAL), []);
});

test('with credits on, a grant gives credits and a limit can be on them, one amount a month (Phase 1.61, A7)', () => {
  const CREDITS = { ...PERSONAL, credits: true };
  const options = (action, values, ctx) => fieldsOf(action, values, ctx)[0].options.map((option) => option.value);
  assert.deepEqual(options('grant', {}, CREDITS), ['credits']); // the server refuses a unit grant while credits are on
  assert.deepEqual(options('set_limit', {}, CREDITS), [
    'credits',
    'script',
    'assessment',
    'feedback_document',
    'quiz_ai',
    'other',
  ]);
  assert.equal(options('grant', {}, PERSONAL).includes('credits'), false); // credits off: units, as before
  assert.deepEqual(initialValues('grant', CREDITS), { unit: 'credits', quantity: '', ends_on: '', user_id: '' });
  assert.equal(initialValues('set_limit', CREDITS).unit, 'credits');
  assert.equal(initialValues('grant', PERSONAL).unit, 'script');
  assert.equal(fieldsOf('grant', { unit: 'credits' }, CREDITS)[1].label, 'Extra credits');
  const labels = (values) => fieldsOf('set_limit', values, CREDITS).map((field) => field.label);
  assert.deepEqual(labels({ unit: 'credits' }), ['Unit', 'Credits a month', 'Ends on']); // one amount: no period to choose
  assert.deepEqual(labels({ unit: 'script' }), ['Unit', 'Which limit', 'New value', 'Ends on']);
  const periods = fieldsOf('set_limit', { unit: 'script' }, CREDITS)[1].options.map((option) => option.value);
  assert.deepEqual(periods, ['day', 'month', 'total', 'ceiling']);
  assert.deepEqual(
    validateAction('set_limit', { unit: 'credits', period: '', value: '2500', ends_on: '' }, CREDITS),
    {}
  );
  const body = actionBody('set_limit', { unit: 'credits', period: 'day', value: '2500', ends_on: '', user_id: '' });
  assert.deepEqual(body.params, {
    unit: 'credits',
    period: 'month',
    value: 2500,
    ends_on: undefined,
    user_id: undefined,
  });
  assert.equal(unitLabel('credits'), 'Credits');
});

test('each action starts with a sensible value, and is checked before it is sent', () => {
  assert.deepEqual(initialValues('extend_trial'), { days: '7' });
  assert.equal(initialValues('give_plan').source, 'owner');
  assert.deepEqual(initialValues('end_plan'), {});
  assert.deepEqual(validateAction('extend_trial', { days: '7' }, PERSONAL), {});
  assert.ok(validateAction('extend_trial', { days: '400' }, PERSONAL).days);
  assert.ok(validateAction('extend_trial', { days: '0' }, PERSONAL).days);
  assert.ok(validateAction('extend_trial', { days: '' }, PERSONAL).days);
  assert.deepEqual(validateAction('end_trial', {}, PERSONAL), {});
});

test("Set seats starts at the plan's seats, or the least it could be, and says what that is (#342a)", () => {
  const known = (members, waiting, seats = null) => ({
    kind: 'organization',
    space: { members, invites_waiting: waiting },
    plan: { seats },
  });
  const help = (ctx) => fieldsOf('set_seats', {}, ctx)[0].help;
  // 33 members and 1 waiting invitation, and a trial that stores no seats: it starts at the least, 34
  assert.deepEqual(initialValues('set_seats', known(33, 1)), { seats: '34' });
  assert.equal(help(known(33, 1)), 'At least 34: 33 members and 1 waiting invitation.');
  assert.deepEqual(initialValues('set_seats', known(33, 1, 40)), { seats: '40' }); // a plan with seats starts at them
  assert.equal(help(known(1, 0)), 'At least 1: 1 member and 0 waiting invitations.');
  // without the organisation's numbers: today's empty start and today's words
  assert.deepEqual(initialValues('set_seats', ORG), { seats: '' });
  assert.deepEqual(initialValues('set_seats'), { seats: '' });
  assert.equal(help(ORG), 'Not below the members plus the waiting invitations.');
});

test('every action names the account in its title (Phase 1.62; #342j did the endings)', () => {
  assert.equal(titleFor(actionOf('end_plan'), 'Hill Academy'), 'End plan: Hill Academy');
  assert.equal(titleFor(actionOf('end_trial'), 'ana@oak.test'), 'End trial: ana@oak.test');
  assert.equal(titleFor(actionOf('end_plan')), 'End plan'); // no name known
  assert.equal(titleFor(actionOf('extend_trial'), 'Hill Academy'), 'Extend trial: Hill Academy');
  assert.equal(titleFor(actionOf('grant'), 'Priya Farah'), 'Grant extra: Priya Farah');
  assert.equal(titleFor(actionOf('set_seats'), 'Hill Academy'), 'Set seats: Hill Academy');
});

test('a plan given on invoice needs a price, a PO number and a valid billing contact', () => {
  const base = { ...initialValues('give_plan'), plan_code: 'teacher_pro', ends_on: '2027-08-31', source: 'invoice' };
  const errors = validateAction('give_plan', base, PERSONAL);
  assert.deepEqual(Object.keys(errors).sort(), ['billing_contact_email', 'po_number', 'price_year']);
  const full = { ...base, price_year: '1200', po_number: 'PO-77', billing_contact_email: 'accounts@oak.test' };
  assert.deepEqual(validateAction('give_plan', full, PERSONAL), {});
  assert.ok(
    validateAction('give_plan', { ...full, billing_contact_email: 'accounts' }, PERSONAL).billing_contact_email
  );
  assert.ok(validateAction('give_plan', { ...full, price_year: '0' }, PERSONAL).price_year);
  assert.ok(validateAction('give_plan', { ...full, ends_on: '31/08/2027' }, PERSONAL).ends_on);
  const org = validateAction('give_plan', { ...full, seats: '' }, ORG);
  assert.ok(org.seats);
});

test("the body sent is the server's: the action, its params, and no blank optional value", () => {
  assert.deepEqual(actionBody('extend_trial', { days: '14' }), { action: 'extend_trial', params: { days: 14 } });
  assert.deepEqual(actionBody('end_trial', {}), { action: 'end_trial', params: {} });
  assert.deepEqual(
    actionBody('give_plan', {
      plan_code: 'school',
      source: 'invoice',
      ends_on: '2027-08-31',
      seats: '40',
      price_year: '1200',
      po_number: ' PO-77 ',
      billing_contact_email: 'accounts@oak.test',
    }),
    {
      action: 'give_plan',
      params: {
        plan_code: 'school',
        ends_on: '2027-08-31',
        source: 'invoice',
        seats: 40,
        price_year_pence: 120000,
        po_number: 'PO-77',
        billing_contact_email: 'accounts@oak.test',
      },
    }
  );
  const free = actionBody('give_plan', { plan_code: 'teacher_pro', source: 'owner', ends_on: '2027-01-31', seats: '' });
  assert.equal(free.params.price_year_pence, undefined);
  assert.equal(free.params.po_number, undefined);
  assert.equal(free.params.seats, undefined);
  assert.deepEqual(actionBody('set_seats', { seats: '12' }), { action: 'set_seats', params: { seats: 12 } });
});

test('a blank limit is null (no limit), and a member or an end date are only sent when given', () => {
  const body = actionBody('set_limit', { unit: 'script', period: 'month', value: '', ends_on: '', user_id: '' });
  assert.deepEqual(body.params, {
    unit: 'script',
    period: 'month',
    value: null,
    ends_on: undefined,
    user_id: undefined,
  });
  assert.equal(JSON.stringify(body.params), '{"unit":"script","period":"month","value":null}');
  const org = actionBody('set_limit', {
    unit: 'script',
    period: 'day',
    value: '0',
    ends_on: '2026-12-31',
    user_id: 'u1',
  });
  assert.deepEqual(org.params, { unit: 'script', period: 'day', value: 0, ends_on: '2026-12-31', user_id: 'u1' });
  assert.deepEqual(actionBody('grant', { unit: 'script', quantity: '50', ends_on: '', user_id: 'u2' }).params, {
    unit: 'script',
    quantity: 50,
    ends_on: undefined,
    user_id: 'u2',
  });
  assert.ok(validateAction('grant', { unit: 'script', quantity: '0', ends_on: '', user_id: 'u1' }, ORG).quantity);
  assert.ok(validateAction('grant', { unit: 'script', quantity: '5', ends_on: '', user_id: '' }, ORG).user_id);
  assert.deepEqual(validateAction('set_limit', { unit: 'script', period: 'month', value: '' }, PERSONAL), {});
});

test("the reset link is the server's url, shown once, and a path is completed by this site's address", () => {
  const reply = { url: 'https://app.example/reset-password#abc', expires_at: '2026-11-25T10:00:00Z' };
  assert.deepEqual(resetLinkOf(reply, 'https://owner.example'), {
    url: 'https://app.example/reset-password#abc',
    expiresAt: '2026-11-25T10:00:00Z',
  });
  const path = resetLinkOf({ url: '/reset-password#abc' }, 'https://app.example');
  assert.equal(path.url, 'https://app.example/reset-password#abc');
  assert.deepEqual(resetLinkOf(undefined), { url: '', expiresAt: null });
});

test('a recorded change reads as a few short lines: name, before, after', () => {
  assert.equal(valueWords(null), '—');
  assert.equal(valueWords(true), 'yes');
  assert.equal(valueWords(1830), '1,830');
  assert.equal(valueWords('2026-12-31'), '31 Dec');
  assert.equal(valueWords('2026-12-01T09:30:00Z').endsWith('09:30'), true);
  assert.equal(valueWords([]), 'none');
  assert.equal(valueWords(['a', 'b']), 'a, b');
  assert.equal(valueWords('x'.repeat(60)).length, 48);
  const { shown, more } = changeLines(
    { status: 'trial', ends_on: '2026-12-31', seats: 5 },
    { status: 'active', ends_on: '2027-01-15', seats: 5, plan_code: 'teacher_pro' }
  );
  assert.deepEqual(shown, [
    { key: 'Status', from: 'trial', to: 'active' },
    { key: 'Ends', from: '31 Dec', to: '15 Jan 2027' },
    { key: 'Plan', from: 'not set', to: 'Teacher Pro' },
  ]);
  assert.equal(more, 0);
  const many = changeLines({}, { a: 1, b: 2, c: 3, d: 4, e: 5 });
  assert.equal(many.shown.length, 3);
  assert.equal(many.more, 2);
  assert.deepEqual(changeLines(null, null), { shown: [], more: 0 });
});

test('the words the panel uses for statuses, units and actions', () => {
  assert.equal(statusLabel('past_due'), 'Payment failing');
  assert.equal(statusLabel('payment_failing'), 'Payment failing');
  assert.equal(statusLabel('lapsed'), 'Ended'); // a teacher's ended trial reads as an organisation's (D26)
  assert.equal(statusLabel('owner_given'), 'Owner-given');
  assert.equal(statusLabel('some_new_status'), 'Some new status');
  assert.equal(statusLabel(null), '—');
  assert.equal(unitLabel('feedback_document'), 'Feedback documents');
  assert.equal(changeLabel('extend_trial'), 'Extended a trial');
  assert.equal(changeLabel('set_launch'), 'Set the launch date');
  assert.equal(changeLabel('set_cutoff'), 'Set cutoff');
});

test("an account's plan facts in words: when it ends, how it pays, what it costs", () => {
  assert.equal(endsWords({ ends_on: '2026-12-31', days_left: 21 }), '31 Dec · 21 days left');
  assert.equal(
    endsWords({ ends_on: '2026-12-31', days_left: 1, cancel_at_period_end: true }),
    '31 Dec · 1 day left · cancelled, so it ends then'
  );
  assert.equal(endsWords({ ends_on: null }), 'No end');
  assert.equal(
    paymentWords({
      payment_source: 'card',
      card_brand: 'Visa',
      card_last4: '4242',
      card_exp_month: 8,
      card_exp_year: 2028,
    }),
    'Card · Visa •••• 4242 · expires 08/28'
  );
  // The provider's own code reads as the brand's name (#342e), and a brand it doesn't know reads Card.
  const cardOf = (brand) => paymentWords({ payment_source: 'card', card_brand: brand, card_last4: '4242' });
  assert.equal(cardOf('visa'), 'Card · Visa •••• 4242');
  assert.equal(cardOf('eftpos_au'), 'Card · EFTPOS Australia •••• 4242');
  assert.equal(cardOf('unknown'), 'Card · Card •••• 4242');
  assert.equal(paymentWords({ payment_source: 'invoice', price_year_pence: 120000 }), 'Invoice · £1,200 a year');
  assert.equal(paymentWords({ payment_source: 'owner' }), 'Given by the owner');
  assert.equal(paymentWords({ payment_source: 'none' }), 'No payment');
  assert.equal(paymentWords(null), 'No payment');
  assert.equal(priceWords({ price_pence: 7900, interval: 'year' }), '£79 a year');
  assert.equal(priceWords({ price_pence: null }), '—');
});

test("a refusal shows in the dialog in the server's plain words, even from a 422's list", () => {
  const failed = (detail) => ({ response: { data: { detail } } });
  assert.equal(
    ownerError(failed("The launch date has arrived, so it can't change."), 'x'),
    "The launch date has arrived, so it can't change."
  );
  assert.equal(
    ownerError(failed([{ msg: 'Value error, Give a reason of 5 to 500 characters.' }]), 'x'),
    'Give a reason of 5 to 500 characters.'
  );
  assert.equal(ownerError(failed([]), 'fallback'), 'fallback');
  assert.equal(ownerError({}, 'fallback'), 'fallback');
});

test("a plan's history reads one change a line, with plan names rather than codes", () => {
  const first = { from_status: null, to_status: 'trial', from_plan: null, to_plan: 'teacher_pro' };
  assert.equal(historyWords(first), 'Started as Trial on Teacher Pro');
  const same = { from_status: 'trial', to_status: 'active', from_plan: 'teacher_pro', to_plan: 'teacher_pro' };
  assert.equal(historyWords(same), 'Trial → Active');
  const moved = { from_status: 'active', to_status: 'active', from_plan: 'department', to_plan: 'school' };
  assert.equal(historyWords(moved), 'Active · Department → School');
  assert.equal(planLabel('custom'), 'Custom');
  assert.equal(planLabel('mystery_plan'), 'Mystery plan');
  assert.equal(planLabel(null), '—');
});

test('a change inside an object reads leaf by leaf, as a path in words', () => {
  const { shown, more } = changeLines(
    { limits: { script: { month: 300, day: null } }, features_off: [] },
    { limits: { script: { month: 350, day: null } }, features_off: ['quiz_ai'] }
  );
  assert.deepEqual(shown, [
    { key: 'Marked scripts a month', from: '300', to: '350' },
    { key: 'Features off', from: 'none', to: 'Quizzes made with AI' },
  ]);
  assert.equal(more, 0);
  assert.deepEqual(
    changeLines({ plans_launch_at: null }, { plans_launch_at: '2026-12-01T09:00:00Z' }).shown[0].from,
    'not set'
  );
  assert.deepEqual(changeLines({}, {}), { shown: [], more: 0 });
});

test('the actions go by use: the everyday ones in a row, the rare and risky ones under More (design §3.19, B6)', () => {
  const rows = (kind, plan) => {
    const { main, more } = actionRows(actionsFor(kind, plan));
    return { main: keys(main), more: keys(more) };
  };
  assert.deepEqual(rows('personal', { status: 'trial', derived: true, payment_source: 'none' }), {
    main: ['grant', 'set_limit', 'extend_trial', 'give_plan'],
    more: ['restart_trial', 'end_access', 'reset_link'],
  });
  const restorable = { status: 'free', derived: true, payment_source: 'none', restore_early_access: true };
  assert.deepEqual(rows('personal', restorable).more, ['restart_trial', 'restore_access', 'reset_link']);
  assert.deepEqual(rows('organization'), {
    main: ['grant', 'set_limit', 'extend_trial', 'set_seats', 'give_plan'],
    more: ['restart_trial', 'end_trial', 'end_plan'],
  });
  const { more } = actionRows(actionsFor('organization'));
  assert.deepEqual(
    more.filter((action) => action.danger).map((action) => action.label),
    ['End trial', 'End plan'],
    'the two endings take the error colour'
  );
  assert.deepEqual(actionRows([]), { main: [], more: [] }, 'nothing that fits, nothing drawn');
});

const fitting = (kind, plan) => keys(actionsFor(kind, plan));
const PERSONAL_ALL = [
  'extend_trial',
  'restart_trial',
  'end_access',
  'restore_access',
  'give_plan',
  'set_limit',
  'grant',
  'end_plan',
  'reset_link',
];

test("only the actions the server would take are offered, by the plan's state", () => {
  const trial = { status: 'trial', derived: true, payment_source: 'none' };
  assert.deepEqual(fitting('personal', trial), [
    'extend_trial',
    'restart_trial',
    'end_access',
    'give_plan',
    'set_limit',
    'grant',
    'reset_link',
  ]);
  // a derived early access: nothing to extend or cancel, but End access ends it (SOT-6.1)
  const early = { status: 'early_access', derived: true, payment_source: 'none' };
  assert.deepEqual(fitting('personal', early), [
    'restart_trial',
    'end_access',
    'give_plan',
    'set_limit',
    'grant',
    'reset_link',
  ]);
  const free = { status: 'free', derived: true, payment_source: 'none' };
  assert.deepEqual(fitting('personal', free), ['restart_trial', 'give_plan', 'set_limit', 'grant', 'reset_link']);
  // Restore early access only while the server says it would help (D19)
  assert.equal(fitting('personal', { ...free, restore_early_access: true }).includes('restore_access'), true);
  assert.equal(fitting('personal', { ...free, restore_early_access: false }).includes('restore_access'), false);
  // a plan the owner gave can be ended, by End plan or End access, and a trial can be restarted over it
  const given = { status: 'owner_given', derived: false, payment_source: 'owner' };
  assert.deepEqual(fitting('personal', given), [
    'restart_trial',
    'end_access',
    'give_plan',
    'set_limit',
    'grant',
    'end_plan',
    'reset_link',
  ]);
  // paid by invoice: ended by the owner, not restarted, and a plan can still be given
  const invoice = { status: 'active', derived: false, payment_source: 'invoice' };
  assert.deepEqual(fitting('personal', invoice), ['give_plan', 'set_limit', 'grant', 'end_plan', 'reset_link']);
  // paid by card: Stripe's dashboard ends it, and nothing is given over it
  const card = { status: 'active', derived: false, payment_source: 'card' };
  assert.deepEqual(fitting('personal', card), ['set_limit', 'grant', 'reset_link']);
  assert.deepEqual(fitting('personal', { ...card, status: 'past_due' }), ['set_limit', 'grant', 'reset_link']);
  // a plan that has already ended has nothing to end
  assert.equal(
    fitting('personal', { status: 'lapsed', derived: false, payment_source: 'owner' }).includes('end_plan'),
    false
  );
  assert.equal(
    fitting('organization', { status: 'ended', derived: false, payment_source: 'none' }).includes('end_plan'),
    false
  );
});

test("an organisation's seats can be set only on a stored plan, and a trial is ended by End trial", () => {
  const orgTrial = { status: 'trial', derived: false, payment_source: 'none' };
  assert.deepEqual(fitting('organization', orgTrial), [
    'extend_trial',
    'restart_trial',
    'end_trial',
    'give_plan',
    'set_limit',
    'grant',
    'set_seats',
  ]);
  const school = { status: 'active', derived: false, payment_source: 'card' };
  assert.deepEqual(fitting('organization', school), ['set_limit', 'grant', 'set_seats']);
  const launchTrial = { status: 'trial', derived: true, payment_source: 'none' };
  assert.equal(fitting('organization', launchTrial).includes('set_seats'), false, 'a derived plan has no seats to set');
});

test('before launch there is no plan state, so only the actions that need none are offered', () => {
  const dormant = { status: null, derived: false, payment_source: null, launched: false };
  assert.deepEqual(fitting('personal', dormant), ['restart_trial', 'give_plan', 'set_limit', 'grant', 'reset_link']);
  assert.deepEqual(fitting('organization', dormant), ['restart_trial', 'give_plan', 'set_limit', 'grant']);
  assert.deepEqual(keys(actionsFor('personal')), PERSONAL_ALL, 'with no plan given, every action for the kind');
});

test('an ending is a danger and says what follows, for a teacher and for an organisation', () => {
  assert.equal(actionOf('end_trial').danger, true);
  assert.equal(actionOf('end_plan').danger, true);
  assert.equal(actionOf('end_access').danger, true);
  assert.equal(actionOf('restore_access').danger, undefined);
  assert.equal(actionOf('extend_trial').danger, undefined);
  assert.equal(actionOf('restart_trial').danger, undefined);
  assert.equal(
    noteFor(actionOf('end_trial'), 'organization'),
    'The trial ends now, and AI work pauses here until an admin chooses a plan.'
  );
  // A teacher's two endings each say how they differ, in one line (design §3.10, SOT-6.1).
  assert.equal(
    noteFor(actionOf('end_plan'), 'personal'),
    'Ends this given plan. If they had early access, it comes back.'
  );
  assert.equal(noteFor(actionOf('end_access'), 'personal'), 'Ends all their free access, early access too.');
  // An organisation's End plan note counts its teachers (#342j); with no count it keeps the old words.
  assert.equal(
    noteFor(actionOf('end_plan'), 'organization', 4),
    'The plan ends now, and AI work pauses for its 4 teachers until an admin chooses a plan.'
  );
  assert.equal(
    noteFor(actionOf('end_plan'), 'organization', 1),
    'The plan ends now, and AI work pauses for its 1 teacher until an admin chooses a plan.'
  );
  assert.equal(
    noteFor(actionOf('end_plan'), 'organization'),
    'The plan ends now, and AI work pauses for every teacher here until an admin chooses a plan.'
  );
  assert.equal(
    noteFor(actionOf('restart_trial'), 'personal'),
    'A new trial starts now, for the trial length in Plan settings.'
  );
  assert.equal(
    noteFor({ note: 'The trial of sam@example.com ends now.' }, 'personal'),
    'The trial of sam@example.com ends now.'
  );
  assert.equal(noteFor(actionOf('give_plan'), 'personal'), undefined);
});

test('a card plan that is paid up and goes on "renews"; everything else "ends"', () => {
  assert.equal(endsLabel({ payment_source: 'card', status: 'active', cancel_at_period_end: false }), 'Renews');
  assert.equal(endsLabel({ payment_source: 'card', status: 'past_due', cancel_at_period_end: false }), 'Renews');
  assert.equal(endsLabel({ payment_source: 'card', status: 'active', cancel_at_period_end: true }), 'Ends');
  assert.equal(endsLabel({ payment_source: 'invoice', status: 'active' }), 'Ends');
  assert.equal(endsLabel({ payment_source: 'owner', status: 'owner_given' }), 'Ends');
  assert.equal(endsLabel({ payment_source: 'none', status: 'trial' }), 'Ends');
});

// ---- Phase 1.62, S9a: the dialogs speak of credits (design §3.14–3.17; SOT-4 and SOT-5) ----
const ROW = {
  period: 'month',
  limit: 2000,
  used: 1240,
  left: 760,
  held: 0,
  resets_at: '2027-01-01T00:00:00Z',
  ends_at: null,
};
const TRIAL_ROW = { ...ROW, period: 'total', resets_at: null, ends_at: '2026-12-17T23:59:59Z' };
// A teacher on credits, as the dialog builds its ctx from the space's detail (`credit_row`, `credit_plan`).
const teacher = (row = ROW, credit_plan = { month: 2000 }) => ({
  ...PERSONAL,
  credits: true,
  credit: creditContext({ credit_row: row, credit_plan }),
});
const SCHOOL = [
  { user_id: 'u1', name: 'Leah Reed', email: 'leah@oak.test', credits: { used: 7950, limit: 8000, left: 50 } },
  { user_id: 'u2', name: null, email: 'bo@oak.test', credits: { used: 100, limit: 8000, left: 7900 } },
  { user_id: 'u3', name: 'Cy Wu', email: 'cy@oak.test', credits: { used: 10, limit: 9000, left: 8990 } },
];
const school = (members = SCHOOL, plan = { month: 8000 }) => ({
  kind: 'organization',
  plans: PLANS,
  members,
  credits: true,
  credit: creditContext({ credit_plan: plan }),
});
const drawn = (action, values, ctx) => keys(drawnFields(fieldsOf(action, values, ctx)));
const fieldOf = (action, key, values, ctx) => fieldsOf(action, values, ctx).find((field) => field.key === key);

test('a select with one choice is no dropdown: Grant extra has no Unit row while credits are on (R4)', () => {
  assert.deepEqual(drawn('grant', { unit: 'credits' }, teacher()), ['quantity', 'ends_on']);
  assert.deepEqual(drawn('grant', { unit: 'script' }, PERSONAL), ['unit', 'quantity', 'ends_on']); // credits off: as before
  // the form still holds that one choice, so the body is unchanged: unit credits
  const fields = fieldsOf('grant', { unit: 'script' }, teacher());
  const body = actionBody('grant', fillSingles(fields, { unit: 'script', quantity: '2000', ends_on: '', user_id: '' }));
  assert.deepEqual(body.params, { unit: 'credits', quantity: 2000, ends_on: undefined, user_id: undefined });
  // Change limits has six choices while credits are on (a unit limit is the owner's brake, Phase 1.61), so it isn't one
  assert.deepEqual(drawn('set_limit', { unit: 'credits' }, teacher()), ['unit', 'value', 'ends_on']);
  assert.equal(creditsOn({ limits: [{ unit: 'script' }, { unit: 'credits' }] }), true);
  assert.equal(creditsOn({ limits: [{ unit: 'script' }] }), false);
  assert.equal(creditsOn(undefined), false);
});

test('any other one-choice select reads as plain text and holds its choice', () => {
  const one = school([SCHOOL[0]]);
  const member = drawnFields(fieldsOf('grant', { unit: 'credits' }, one))[0];
  assert.deepEqual([member.key, member.type, member.label], ['user_id', 'fixed', 'Member']);
  assert.equal(member.text, 'Leah Reed · 7,950 of 8,000 used');
  assert.equal(fillSingles(fieldsOf('grant', { unit: 'credits' }, one), { user_id: '' }).user_id, 'u1');
  // two members: a real choice, so a select
  assert.equal(drawnFields(fieldsOf('grant', { unit: 'credits' }, school()))[0].type, 'select');
  // a teacher can be given only Teacher Pro, so the plan reads as text and is chosen: nothing to pick
  const plan = drawnFields(fieldsOf('give_plan', { source: 'owner' }, PERSONAL))[0];
  assert.deepEqual([plan.type, plan.label, plan.text], ['fixed', 'Plan', 'Teacher Pro']);
  const values = fillSingles(fieldsOf('give_plan', { source: 'owner' }, PERSONAL), {
    ...initialValues('give_plan'),
    ends_on: '2027-08-31',
  });
  assert.equal(values.plan_code, 'teacher_pro');
  assert.deepEqual(validateAction('give_plan', values, PERSONAL), {});
  assert.equal(drawnFields(fieldsOf('give_plan', { source: 'owner' }, ORG))[0].type, 'select'); // two plans: a select
});

test("a teacher's credits dialogs say where the account stands, under the title", () => {
  assert.equal(standingLine(teacher().credit), 'This month: 1,240 of 2,000 credits used.');
  const extra = creditContext({ credit_row: { ...ROW, left: 1260 } }); // 500 granted: left + used - limit
  assert.equal(standingLine(extra), 'This month: 1,240 of 2,000 + 500 extra credits used.');
  assert.equal(standingLine(teacher(TRIAL_ROW).credit), 'This trial: 1,240 of 2,000 credits used.');
  assert.equal(
    standingLine(creditContext({ credit_row: { ...ROW, limit: null, left: null } })),
    'This month: 1,240 credits used, with no limit.'
  );
  assert.equal(
    standingLine(creditContext({ credit_row: { ...ROW, used: 0, limit: 1, left: 1 } })),
    'This month: 0 of 1 credit used.'
  );
  assert.equal(standingLine(creditContext({})), ''); // credits off
  const line = (key, ctx) => standingFor(actionOf(key), ctx);
  assert.equal(line('grant', teacher()), 'This month: 1,240 of 2,000 credits used.');
  assert.equal(line('set_limit', teacher()), 'This month: 1,240 of 2,000 credits used.');
  assert.equal(line('extend_trial', teacher(TRIAL_ROW)), 'This trial: 1,240 of 2,000 credits used.');
  assert.equal(line('end_plan', teacher()), ''); // only the three that work with credits
  assert.equal(line('grant', school()), ''); // an organisation's credits are each teacher's own
});

test('the helpers say what Grant extra adds and what Change limits replaces', () => {
  const help = (action, key, values, ctx) => fieldOf(action, key, values, ctx).help;
  const credits = { unit: 'credits' };
  assert.equal(help('grant', 'quantity', credits, teacher()), 'Adds credits on top of their 2,000 a month.');
  assert.equal(
    help('grant', 'ends_on', credits, teacher()),
    "Optional. Without a date, they last until they're used up."
  );
  assert.equal(
    help('set_limit', 'value', credits, teacher()),
    "Replaces the plan's 2,000 a month until the end date. Blank means no limit."
  );
  assert.equal(help('set_limit', 'ends_on', credits, teacher()), 'Optional. Blank means no end.');
  // their own amount in force is what extra sits on, so a change to 2,500 reads 2,500
  assert.equal(
    help('grant', 'quantity', credits, teacher({ ...ROW, limit: 2500 })),
    'Adds credits on top of their 2,500 a month.'
  );
  // an organisation: the plan's amount for each teacher until a member is chosen, then theirs
  assert.equal(help('grant', 'quantity', credits, school()), 'Adds credits on top of their 8,000 a month.');
  assert.equal(
    help('grant', 'quantity', { ...credits, user_id: 'u3' }, school()),
    'Adds credits on top of their 9,000 a month.'
  );
  // a trial: the amount is the trial's own, in the label, the helper and the end date
  const trial = teacher(TRIAL_ROW, { total: 2000 });
  assert.equal(fieldOf('set_limit', 'value', credits, trial).label, 'Credits for the trial');
  assert.equal(
    help('set_limit', 'value', credits, trial),
    "Replaces the plan's 2,000 for the trial until the end date. Blank means no limit."
  );
  assert.equal(
    help('set_limit', 'ends_on', credits, trial),
    'Optional. Blank means no end, so it carries on after the trial.'
  );
  assert.equal(help('grant', 'quantity', credits, trial), 'Adds credits on top of their 2,000 for the trial.');
  assert.equal(fieldOf('set_limit', 'value', credits, teacher()).label, 'Credits a month');
  // without the plan's amount (older answers) or with credits off: today's words
  assert.equal(help('set_limit', 'value', credits, { ...PERSONAL, credits: true }), 'Blank means no limit.');
  assert.equal(help('set_limit', 'value', { unit: 'script' }, PERSONAL), 'Blank means no limit.');
  assert.equal(help('grant', 'ends_on', { unit: 'script' }, PERSONAL), 'Optional. Blank means no end.');
  assert.equal(fieldOf('grant', 'quantity', { unit: 'script' }, PERSONAL).label, 'Extra units');
});

test('while Change limits is blank the button says Remove the limit', () => {
  assert.equal(verbFor(actionOf('set_limit'), { value: '' }), 'Remove the limit');
  assert.equal(verbFor(actionOf('set_limit'), { value: '  ' }), 'Remove the limit');
  assert.equal(verbFor(actionOf('set_limit'), {}), 'Remove the limit');
  assert.equal(verbFor(actionOf('set_limit'), { value: '2500' }), 'Change limits');
  assert.equal(verbFor(actionOf('set_limit'), { value: '0' }), 'Change limits'); // zero is a limit
  assert.equal(verbFor(actionOf('grant'), { quantity: '' }), 'Grant extra');
});

test('Change limits starts at the amount in force, for a teacher and for each member', () => {
  assert.equal(initialValues('set_limit', teacher()).value, '2000');
  assert.equal(initialValues('set_limit', teacher({ ...ROW, limit: 2500 })).value, '2500'); // their own change
  assert.equal(initialValues('set_limit', teacher({ ...ROW, limit: null, left: null })).value, ''); // no limit in force
  assert.equal(initialValues('set_limit', teacher(null)).value, '2000'); // no row: the plan's amount
  assert.equal(initialValues('set_limit', PERSONAL).value, ''); // credits off: blank, as before
  assert.equal(initialValues('set_limit', school()).value, '8000'); // nobody chosen yet: the plan's, for each teacher
  assert.equal(initialValues('set_limit', school(), { user_id: 'u3' }).value, '9000');
  assert.equal(initialValues('set_limit', school(), { user_id: 'u3', value: '1' }).value, '1'); // asked for, kept
  // choosing another member brings that member's amount, unless the owner typed one
  const ctx = school();
  const first = initialValues('set_limit', ctx);
  const chosen = changedValues('set_limit', first, 'user_id', 'u3', ctx);
  assert.deepEqual([chosen.user_id, chosen.value], ['u3', '9000']);
  assert.equal(changedValues('set_limit', { ...chosen, value: '5000' }, 'user_id', 'u1', ctx).value, '5000');
  // another unit starts blank (a unit's limit isn't a credits amount), and back to credits is the amount in force
  const unit = changedValues('set_limit', first, 'unit', 'script', ctx);
  assert.deepEqual([unit.unit, unit.value], ['script', '']);
  assert.equal(changedValues('set_limit', unit, 'unit', 'credits', ctx).value, '8000');
  assert.equal(changedValues('grant', { quantity: '' }, 'quantity', '5', ctx).quantity, '5');
});

test('an organisation names a member first, and the choices say what each has used', () => {
  assert.deepEqual(keys(fieldsOf('grant', { unit: 'credits' }, school())), ['user_id', 'unit', 'quantity', 'ends_on']);
  assert.deepEqual(keys(fieldsOf('set_limit', { unit: 'credits' }, school())), ['user_id', 'unit', 'value', 'ends_on']);
  assert.deepEqual(fieldsOf('grant', { unit: 'credits' }, school())[0].options, [
    { value: 'u1', label: 'Leah Reed · 7,950 of 8,000 used' },
    { value: 'u2', label: 'bo@oak.test · 100 of 8,000 used' },
    { value: 'u3', label: 'Cy Wu · 10 of 9,000 used' },
  ]);
  assert.equal(memberWords(SCHOOL[0], true), 'Leah Reed · 7,950 of 8,000 used');
  assert.equal(memberWords(SCHOOL[0], false), 'Leah Reed'); // credits off: the name
  assert.equal(memberWords({ ...SCHOOL[0], credits: null }, true), 'Leah Reed'); // no credits row
  assert.equal(
    memberWords({ ...SCHOOL[1], credits: { used: 5, limit: null, left: null } }, true),
    'bo@oak.test · 5 used'
  );
  // an organisation with no credits row for anyone reads names, as before
  assert.deepEqual(
    fieldsOf('grant', {}, ORG)[0].options.map((option) => option.label),
    ['Ana Diaz', 'bo@oak.test']
  );
});

test("the dialog's `initial` values lie over the action's own, such as a member's own row", () => {
  assert.deepEqual(initialValues('grant', school(), { user_id: 'u1' }), {
    unit: 'credits',
    quantity: '',
    ends_on: '',
    user_id: 'u1',
  });
  assert.equal(initialValues('grant', school()).user_id, ''); // nothing chosen without it
  assert.equal(initialValues('extend_trial', PERSONAL, { days: '30' }).days, '30');
  assert.equal(initialValues('grant', school(), undefined).user_id, '');
});

// ---- Phase 1.62, S9c: the "what changes" box (design §2, §3.14–3.17; SOT-4 point 5) ----
// A day in this year reads without its year, so the dates below follow the clock.
const YEAR = new Date().getFullYear();
const day = (month, date, year = YEAR) => `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
const lines = (made) => (made ? [made.line, made.result].filter(Boolean) : null);

test('Grant extra: the line says how long, and the result adds the amount to what is left', () => {
  const grant = { unit: 'credits', quantity: '2000', ends_on: '', user_id: '' };
  assert.deepEqual(lines(boxOf('grant', grant, teacher())), [
    "Extra credits: +2,000, until they're used up",
    'Left this month: 760 → 2,760',
  ]);
  assert.deepEqual(lines(boxOf('grant', { ...grant, ends_on: day(12, 31) }, teacher())), [
    'Extra credits: +2,000, until 31 Dec',
    'Left this month: 760 → 2,760',
  ]);
  assert.equal(boxOf('grant', grant, teacher(TRIAL_ROW)).result, 'Left this trial: 760 → 2,760'); // a trial's window
  // nothing yet while the amount isn't a number; a unit grant (credits off) has no credits to add up
  assert.equal(boxOf('grant', { ...grant, quantity: '' }, teacher()), null);
  assert.equal(boxOf('grant', { ...grant, quantity: 'x' }, teacher()), null);
  assert.deepEqual(lines(boxOf('grant', { unit: 'script', quantity: '20', ends_on: '', user_id: '' }, PERSONAL)), [
    'Extra marked scripts: +20, no end',
  ]);
  assert.equal(boxOf('grant', grant, teacher({ ...ROW, limit: null, left: null })).result, undefined); // no limit
});

test('Grant extra on an organisation names the member, and waits for one', () => {
  const grant = { unit: 'credits', quantity: '2000', ends_on: '', user_id: 'u1' };
  assert.deepEqual(lines(boxOf('grant', grant, school())), [
    "Extra credits: +2,000, until they're used up · for Leah Reed",
    "Leah Reed's credits left this month: 50 → 2,050",
  ]);
  assert.deepEqual(lines(boxOf('grant', { ...grant, ends_on: day(12, 31), user_id: 'u2' }, school())), [
    'Extra credits: +2,000, until 31 Dec · for bo@oak.test',
    "bo@oak.test's credits left this month: 7,900 → 9,900",
  ]);
  assert.equal(boxOf('grant', { ...grant, user_id: '' }, school()), null); // no member chosen yet
});

test('Change limits: the amount before and after, and what the account would have left', () => {
  const limit = { unit: 'credits', period: 'month', value: '2500', ends_on: '', user_id: '' };
  assert.deepEqual(lines(boxOf('set_limit', limit, teacher())), [
    'Credits a month: 2,000 → 2,500, no end',
    'Left this month: 760 → 1,260',
  ]);
  assert.equal(
    boxOf('set_limit', { ...limit, ends_on: day(12, 31) }, teacher()).line,
    'Credits a month: 2,000 → 2,500, until 31 Dec'
  );
  // extra credits stay on top of the new limit: 500 were granted, so 1,260 are left now
  assert.equal(boxOf('set_limit', limit, teacher({ ...ROW, left: 1260 })).result, 'Left this month: 1,260 → 1,760');
  // a limit under what is used leaves nothing, and zero is a limit
  assert.deepEqual(lines(boxOf('set_limit', { ...limit, value: '0' }, teacher())), [
    'Credits a month: 2,000 → 0, no end',
    'Left this month: 760 → 0',
  ]);
  // on a trial the amount is the trial's own
  assert.deepEqual(lines(boxOf('set_limit', limit, teacher(TRIAL_ROW))), [
    'Credits for the trial: 2,000 → 2,500, no end',
    'Left this trial: 760 → 1,260',
  ]);
  // an account with no limit reads "No limit" before the arrow; credits not read yet leave the arrow out
  const unlimited = teacher({ ...ROW, limit: null, left: null });
  assert.deepEqual(lines(boxOf('set_limit', limit, unlimited)), [
    'Credits a month: No limit → 2,500, no end',
    'Left this month: no limit → 1,260',
  ]);
  assert.equal(boxOf('set_limit', limit, { ...PERSONAL, credits: true }).line, 'Credits a month: 2,500, no end');
  assert.equal(boxOf('set_limit', { ...limit, value: '1.5' }, teacher()), null); // not a whole number
  // a member of an organisation
  assert.deepEqual(lines(boxOf('set_limit', { ...limit, user_id: 'u3', value: '9500' }, school())), [
    'Credits a month: 9,000 → 9,500, no end · for Cy Wu',
    "Cy Wu's credits left this month: 8,990 → 9,490",
  ]);
  assert.equal(boxOf('set_limit', limit, school()), null); // no member chosen yet
});

test('A blank Change limits is a warning: no limit, and for how long', () => {
  const blank = { unit: 'credits', period: 'month', value: '', ends_on: '', user_id: '' };
  const made = boxOf('set_limit', blank, teacher());
  assert.deepEqual(
    [made.line, made.result, made.tone],
    ['Credits a month: 2,000 → No limit', 'No limit on AI work with no end date.', 'warn']
  );
  assert.deepEqual(lines(boxOf('set_limit', { ...blank, ends_on: day(12, 31) }, teacher())), [
    'Credits a month: 2,000 → No limit, until 31 Dec',
    'No limit on AI work until the end date.',
  ]);
  assert.deepEqual(lines(boxOf('set_limit', { ...blank, user_id: 'u3', ends_on: day(12, 31) }, school())), [
    'Credits a month: 9,000 → No limit, until 31 Dec · for Cy Wu',
    'Cy Wu has no limit on AI work until the end date.',
  ]);
  assert.equal(boxOf('set_limit', { ...blank, value: '5' }, teacher()).tone, undefined); // an amount isn't a warning
});

test("Change limits on one unit reads that unit's limit in force, and has no credits result", () => {
  const limits = [{ unit: 'script', day: null, month: 300, total: null, soft: true, ceiling: 500 }];
  const ctx = { ...PERSONAL, limits };
  const unit = { unit: 'script', period: 'month', value: '250', ends_on: '', user_id: '' };
  assert.deepEqual(lines(boxOf('set_limit', unit, ctx)), ['Marked scripts a month: 300 → 250, no end']);
  assert.equal(
    boxOf('set_limit', { ...unit, period: 'day' }, ctx).line,
    'Marked scripts a day: No limit → 250, no end'
  );
  assert.equal(
    boxOf('set_limit', { ...unit, period: 'ceiling', value: '600' }, ctx).line,
    'Fair-use ceiling: 500 → 600, no end'
  );
  assert.deepEqual(lines(boxOf('set_limit', { ...unit, value: '' }, ctx)), ['Marked scripts a month: 300 → No limit']);
  assert.equal(boxOf('set_limit', unit, PERSONAL).line, 'Marked scripts a month: 250, no end'); // limits not read yet
  assert.equal(boxOf('set_limit', unit, { ...teacher(), limits }).result, undefined); // credits on: still a unit's limit
});

test('Extend trial moves the last day on, and a trial keeps its credits', () => {
  const plan = { status: 'trial', ends_on: day(12, 17) };
  const ctx = { ...teacher(TRIAL_ROW), plan };
  assert.deepEqual(lines(boxOf('extend_trial', { days: '14' }, ctx)), [
    'Trial ends: 17 Dec → 31 Dec',
    "The trial's credits stay at 2,000: 760 left.",
  ]);
  assert.equal(boxOf('extend_trial', { days: '1' }, ctx).line, 'Trial ends: 17 Dec → 18 Dec');
  // an organisation's trial, or a month's credits: the line alone
  assert.deepEqual(lines(boxOf('extend_trial', { days: '14' }, { ...school(), plan })), [
    'Trial ends: 17 Dec → 31 Dec',
  ]);
  assert.equal(boxOf('extend_trial', { days: '14' }, { ...teacher(), plan }).result, undefined);
  assert.equal(boxOf('extend_trial', { days: '' }, ctx), null);
  assert.equal(boxOf('extend_trial', { days: '14' }, teacher(TRIAL_ROW)), null); // the plan isn't read yet
});

test('Restart trial reads the new trial from the trial length, and an organisation keeps its seats', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  const person = { ...PERSONAL, plan: { status: 'lapsed' }, settings: { trial_days_personal: 21 } };
  assert.equal(boxOf('restart_trial', {}, person, now).line, 'Trial: ended → ends 30 Dec');
  const org = { ...ORG, plan: { status: 'ended', seats: null }, settings: { trial_days_org: 14 } };
  assert.equal(boxOf('restart_trial', {}, org, now).line, 'Trial: ended → ends 23 Dec · Seats: 5');
  const seated = { ...org, plan: { status: 'ended', seats: 12 } };
  assert.equal(boxOf('restart_trial', {}, seated, now).line, 'Trial: ended → ends 23 Dec · Seats: 12');
  // a running trial starts again from now; a plan that isn't a trial has none to compare
  const running = { ...person, plan: { status: 'trial', ends_on: day(12, 17) } };
  assert.equal(boxOf('restart_trial', {}, running, now).line, 'Trial: ends 17 Dec → ends 30 Dec');
  assert.equal(
    boxOf('restart_trial', {}, { ...person, plan: { status: 'free' } }, now).line,
    'Trial: none → ends 30 Dec'
  );
  // the trial length not read yet: the line says only that a trial starts now
  assert.equal(boxOf('restart_trial', {}, { ...person, settings: undefined }, now).line, 'Trial: ended → starts now');
});

test('End trial, End plan, Give a plan and Set seats read as the change log will', () => {
  const trial = { status: 'trial', ends_on: day(12, 17) };
  // the server ends a teacher's trial as "lapsed" (on Teacher Free) and an organisation's as "ended": both read "ended" (D26)
  assert.equal(boxOf('end_trial', {}, { ...PERSONAL, plan: trial }).line, 'Status: trial → ended');
  assert.equal(boxOf('end_trial', {}, { ...ORG, plan: trial }).line, 'Status: trial → ended');
  assert.equal(boxOf('end_trial', {}, PERSONAL), null);
  const school30 = { ...ORG, plan: { name: 'School', status: 'active' } };
  assert.equal(boxOf('end_plan', {}, school30).line, 'Plan: School → ends now');
  assert.equal(boxOf('end_plan', {}, ORG), null);
  const next = YEAR + 1; // another year, so the day reads with its year
  const give = { plan_code: 'school', ends_on: day(8, 31, next), seats: '30' };
  const department = { ...ORG, plan: { name: 'Department', status: 'trial' } };
  assert.equal(
    boxOf('give_plan', give, department).line,
    `Plan: Department trial → School, ends 31 Aug ${next} · Seats: 30`
  );
  const free = { ...PERSONAL, plan: { name: 'Teacher Free', status: 'free' } };
  const pro = { plan_code: 'teacher_pro', ends_on: day(8, 31, next), seats: '' };
  assert.equal(boxOf('give_plan', pro, free).line, `Plan: Teacher Free → Teacher Pro, ends 31 Aug ${next}`);
  assert.equal(boxOf('give_plan', { ...pro, plan_code: '' }, free), null); // no plan chosen yet
  const seats = (n, was) => boxOf('set_seats', { seats: n }, { ...ORG, plan: { seats: was } })?.line;
  assert.equal(seats('40', 35), 'Seats: 35 → 40 seats');
  assert.equal(seats('1', 35), 'Seats: 35 → 1 seat');
  assert.equal(seats('40', null), 'Seats: not set → 40 seats'); // a trial stores none
  assert.equal(seats('35', 35), undefined); // nothing changes
  assert.equal(seats('', 35), undefined);
  assert.equal(boxOf('reset_link', {}, PERSONAL), null); // Help back in changes no plan value
});
