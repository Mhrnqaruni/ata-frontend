// The owner's people pages' rules (Phase 1.53, S6.2; design §3.12; SOT-9, SOT-21.6; R38, R39): which actions fit which
// account, what each asks for and sends (an invoice plan's three extra fields, a member in an organisation), how a
// recorded change reads, and an account's plan facts in words.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actionBody,
  actionOf,
  actionsFor,
  fieldsOf,
  initialValues,
  noteFor,
  resetLinkOf,
  titleFor,
  validateAction,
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
  assert.deepEqual(keys(actionsFor('personal')), [
    'extend_trial',
    'restart_trial',
    'end_trial',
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

test('End trial and End plan name the account in their titles; the other actions keep theirs (#342j)', () => {
  assert.equal(titleFor(actionOf('end_plan'), 'Hill Academy'), 'End plan: Hill Academy');
  assert.equal(titleFor(actionOf('end_trial'), 'ana@oak.test'), 'End trial: ana@oak.test');
  assert.equal(titleFor(actionOf('end_plan')), 'End plan'); // no name known
  assert.equal(titleFor(actionOf('extend_trial'), 'Hill Academy'), 'Extend trial');
  assert.equal(titleFor(actionOf('set_seats'), 'Hill Academy'), 'Set seats');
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
    { key: 'Ends on', from: '31 Dec', to: '15 Jan 2027' },
    { key: 'Plan code', from: '—', to: 'teacher_pro' },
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
    { key: 'Limits · Script · Month', from: '300', to: '350' },
    { key: 'Features off', from: 'none', to: 'quiz_ai' },
  ]);
  assert.equal(more, 0);
  assert.deepEqual(
    changeLines({ plans_launch_at: null }, { plans_launch_at: '2026-12-01T09:00:00Z' }).shown[0].from,
    '—'
  );
  assert.deepEqual(changeLines({}, {}), { shown: [], more: 0 });
});

const fitting = (kind, plan) => keys(actionsFor(kind, plan));
const PERSONAL_ALL = [
  'extend_trial',
  'restart_trial',
  'end_trial',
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
    'end_trial',
    'give_plan',
    'set_limit',
    'grant',
    'reset_link',
  ]);
  // a derived early access: nothing to extend, end or cancel
  const early = { status: 'early_access', derived: true, payment_source: 'none' };
  assert.deepEqual(fitting('personal', early), ['restart_trial', 'give_plan', 'set_limit', 'grant', 'reset_link']);
  const free = { status: 'free', derived: true, payment_source: 'none' };
  assert.deepEqual(fitting('personal', free), ['restart_trial', 'give_plan', 'set_limit', 'grant', 'reset_link']);
  // a plan the owner gave can be ended, and a trial can be restarted over it
  const given = { status: 'owner_given', derived: false, payment_source: 'owner' };
  assert.deepEqual(fitting('personal', given), [
    'restart_trial',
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
  assert.equal(actionOf('extend_trial').danger, undefined);
  assert.equal(actionOf('restart_trial').danger, undefined);
  assert.equal(
    noteFor(actionOf('end_trial'), 'personal'),
    'The trial ends now, and the teacher moves to Teacher Free.'
  );
  assert.equal(
    noteFor(actionOf('end_trial'), 'organization'),
    'The trial ends now, and AI work pauses here until an admin chooses a plan.'
  );
  assert.equal(
    noteFor(actionOf('end_plan'), 'personal'),
    'The plan ends now, and the teacher goes back to their free plan.'
  );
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
