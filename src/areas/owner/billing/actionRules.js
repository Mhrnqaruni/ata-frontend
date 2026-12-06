// The owner's actions on an account (SOT-9, SOT-21.6, R39): which apply to a Personal space or an organisation, the
// fields each asks for, what is wrong with them, and the body the server takes. The dialog adds the reason.
// Area: owner

import { OVERRIDE_PERIODS, UNITS } from './billingWords.js';
import { poundsToPence, whole } from './planRules.js';

const DATE = /^\d{4}-\d\d-\d\d$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const BOTH = ['personal', 'organization'];

// An organisation's teachers in words: "its 4 teachers", "its 1 teacher", or "every teacher here" when the count isn't known.
const teachersOf = (count) =>
  Number.isInteger(count) ? `its ${count} ${count === 1 ? 'teacher' : 'teachers'}` : 'every teacher here';

// Every action in the order of its button. `needsLaunch` actions are refused before plans launch (409 NOT_LAUNCHED),
// so their buttons say so instead of failing. "Help back in" isn't a space action: it makes a reset link for a teacher.
export const ACTIONS = [
  { key: 'extend_trial', label: 'Extend trial', kinds: BOTH, needsLaunch: true },
  {
    key: 'restart_trial',
    label: 'Restart trial',
    kinds: BOTH,
    needsLaunch: true,
    note: 'A new trial starts now, for the trial length in Plan settings.',
  },
  {
    key: 'end_trial',
    label: 'End trial',
    kinds: BOTH,
    needsLaunch: true,
    danger: true,
    note: {
      personal: 'The trial ends now, and the teacher moves to Teacher Free.',
      organization: 'The trial ends now, and AI work pauses here until an admin chooses a plan.',
    },
  },
  { key: 'give_plan', label: 'Give a plan', kinds: BOTH },
  { key: 'set_limit', label: 'Change limits', kinds: BOTH },
  { key: 'grant', label: 'Grant extra', kinds: BOTH },
  { key: 'set_seats', label: 'Set seats', kinds: ['organization'] },
  {
    key: 'end_plan',
    label: 'End plan',
    kinds: BOTH,
    danger: true,
    note: {
      personal: 'The plan ends now, and the teacher goes back to their free plan.',
      organization: (teachers) =>
        `The plan ends now, and AI work pauses for ${teachersOf(teachers)} until an admin chooses a plan.`,
    },
  },
  { key: 'reset_link', label: 'Help back in', kinds: ['personal'] },
];

// What an action's dialog says first: a sentence, or one for each kind of account. An organisation's End plan note
// counts its teachers, so that one is a function of `count` (#342j).
export function noteFor(spec, kind, count) {
  const note = typeof spec.note === 'object' ? spec.note[kind] : spec.note;
  return typeof note === 'function' ? note(count) : note;
}

// An action dialog's title: a destructive action names the account it ends, "End plan: Hill Academy" (#342j).
export const titleFor = (spec, label) => (spec.danger && label ? `${spec.label}: ${label}` : spec.label);

const PAID = ['active', 'past_due'];

// Whether the server would take an action on a plan in this state; one it would refuse isn't offered (a control that can
// only refuse is worse than none). The rules are the server's (action_trials.py, action_plans.py). Before launch the plan
// fields are empty, so there is no trial to change and no plan to end or to size.
function fits(key, plan) {
  const { status, derived, payment_source: source } = plan;
  switch (key) {
    case 'extend_trial':
    case 'end_trial':
      return status === 'trial';
    case 'restart_trial':
      return !(PAID.includes(status) && !derived);
    case 'give_plan':
      return !(source === 'card' && PAID.includes(status));
    case 'end_plan':
      return Boolean(status) && !derived && !['trial', 'lapsed', 'ended'].includes(status) && source !== 'card';
    case 'set_seats':
      return Boolean(status) && !derived;
    default:
      return true;
  }
}

// The actions for an account of this kind, and, given its plan block, only those that fit the plan's state.
export function actionsFor(kind, plan) {
  const ofKind = ACTIONS.filter((action) => action.kinds.includes(kind));
  return plan ? ofKind.filter((action) => fits(action.key, plan)) : ofKind;
}
export const actionOf = (key) => ACTIONS.find((action) => action.key === key);

const UNIT_OPTIONS = UNITS.map(({ key, label }) => ({ value: key, label }));
const PERIOD_OPTIONS = OVERRIDE_PERIODS.map(({ key, label }) => ({ value: key, label }));
const memberOptions = (ctx) =>
  (ctx.members || []).map((member) => ({ value: member.user_id, label: member.name || member.email }));

// The plans an owner can give a space of this kind: not Teacher Free, which nobody is given.
const givable = (ctx) =>
  (ctx.plans || [])
    .filter((plan) => plan.kind === ctx.kind && plan.code !== 'teacher_free')
    .map((plan) => ({ value: plan.code, label: plan.name }));

// An organisation's members and waiting invitations, from its detail's `space` block (both are counts). Each one holds a seat.
const seatCounts = (space) => ({ members: space.members ?? 0, waiting: space.invites_waiting ?? 0 });
const noun = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Set seats' help: the rule, or, when the dialog knows the organisation, the least it can be and why (#342a).
function seatsHelp(space) {
  if (!space) return 'Not below the members plus the waiting invitations.';
  const { members, waiting } = seatCounts(space);
  return `At least ${members + waiting}: ${noun(members, 'member')} and ${noun(waiting, 'waiting invitation')}.`;
}

const END_DATE = { key: 'ends_on', type: 'date', label: 'Ends on', help: 'Optional. Blank means no end.' };
const unit = { key: 'unit', type: 'select', label: 'Unit', required: true, options: UNIT_OPTIONS };

// An invoice deal's three extra fields (SOT-21.6): the price a year, the PO number and who gets the invoices.
const INVOICE = [
  { key: 'price_year', type: 'money', label: 'Price a year', required: true },
  { key: 'po_number', type: 'text', label: 'PO number', required: true },
  { key: 'billing_contact_email', type: 'email', label: 'Billing contact email', required: true },
];

// The fields an action asks for, from what is typed so far and where it applies. In an organisation, a limit or a
// grant names a member (SOT-21.6, #168).
export function fieldsOf(action, values, ctx) {
  const org = ctx.kind === 'organization';
  const member = org
    ? [{ key: 'user_id', type: 'select', label: 'Member', required: true, options: memberOptions(ctx) }]
    : [];
  switch (action) {
    case 'extend_trial':
      return [
        { key: 'days', type: 'number', label: 'Days to add', help: '1 to 365.', required: true, min: 1, max: 365 },
      ];
    case 'give_plan':
      return [
        { key: 'plan_code', type: 'select', label: 'Plan', required: true, options: givable(ctx) },
        {
          key: 'source',
          type: 'radio',
          label: 'Payment',
          options: [
            { value: 'owner', label: 'Free of charge' },
            { value: 'invoice', label: 'On invoice' },
          ],
        },
        { key: 'ends_on', type: 'date', label: 'Ends on', required: true },
        ...(org ? [{ key: 'seats', type: 'number', label: 'Seats', required: true, min: 1 }] : []),
        ...(values.source === 'invoice' ? INVOICE : []),
      ];
    case 'set_limit':
      return [
        unit,
        { key: 'period', type: 'select', label: 'Which limit', required: true, options: PERIOD_OPTIONS },
        { key: 'value', type: 'number', label: 'New value', help: 'Blank means no limit.', min: 0 },
        END_DATE,
        ...member,
      ];
    case 'grant':
      return [
        unit,
        { key: 'quantity', type: 'number', label: 'Extra units', required: true, min: 1 },
        END_DATE,
        ...member,
      ];
    case 'set_seats':
      return [
        {
          key: 'seats',
          type: 'number',
          label: 'Seats',
          help: seatsHelp(ctx.space),
          required: true,
          min: 1,
        },
      ];
    default:
      return [];
  }
}

const START = {
  extend_trial: { days: '7' },
  give_plan: {
    plan_code: '',
    source: 'owner',
    ends_on: '',
    seats: '',
    price_year: '',
    po_number: '',
    billing_contact_email: '',
  },
  set_limit: { unit: 'script', period: 'month', value: '', ends_on: '', user_id: '' },
  grant: { unit: 'script', quantity: '', ends_on: '', user_id: '' },
  set_seats: { seats: '' },
};

// The fields' starting values, as text: a week's extension, a free plan, scripts by the month. When the dialog knows the
// organisation (`ctx.space`), Set seats starts at the plan's seats, or at the least it could have, since a trial stores none.
export function initialValues(action, ctx = {}) {
  const values = { ...(START[action] || {}) };
  if (action === 'set_seats' && ctx.space) {
    const { members, waiting } = seatCounts(ctx.space);
    values.seats = String(ctx.plan?.seats ?? members + waiting);
  }
  return values;
}

const blank = (value) => String(value ?? '').trim() === '';

// What is wrong with one field's text; an empty string when it is fine (or empty and optional).
function problemOf(field, value) {
  if (blank(value)) return field.required ? 'Fill this in.' : '';
  const text = String(value).trim();
  if (field.type === 'number') {
    const n = whole(text);
    if (n === undefined || n < (field.min ?? 0)) return 'Use a whole number.';
    return n > (field.max ?? Infinity) ? `Use ${field.min} to ${field.max}.` : '';
  }
  if (field.type === 'date') return DATE.test(text) ? '' : 'Pick a date.';
  if (field.type === 'email') return EMAIL.test(text) ? '' : 'Write an email address.';
  if (field.type === 'money') return poundsToPence(text) > 0 ? '' : 'Write a price such as 1200.';
  return '';
}

// What is wrong with the values, by field. The server checks the rest (an end date in the past, too few seats).
export function validateAction(action, values, ctx) {
  const errors = {};
  for (const field of fieldsOf(action, values, ctx)) {
    const problem = problemOf(field, values[field.key]);
    if (problem) errors[field.key] = problem;
  }
  return errors;
}

const text = (value) => (blank(value) ? undefined : String(value).trim());
const count = (value) => (blank(value) ? undefined : whole(value));

// The action and its params as the server takes them (`POST /spaces/{id}/actions`), without the reason. A blank
// optional value is left out; a blank limit is null, which means no limit.
export function actionBody(action, values) {
  switch (action) {
    case 'extend_trial':
      return { action, params: { days: whole(values.days) } };
    case 'give_plan': {
      const invoice = values.source === 'invoice';
      return {
        action,
        params: {
          plan_code: values.plan_code,
          ends_on: values.ends_on,
          source: values.source,
          seats: count(values.seats),
          price_year_pence: invoice ? poundsToPence(values.price_year) : undefined,
          po_number: invoice ? text(values.po_number) : undefined,
          billing_contact_email: invoice ? text(values.billing_contact_email) : undefined,
        },
      };
    }
    case 'set_limit':
      return {
        action,
        params: {
          unit: values.unit,
          period: values.period,
          value: whole(values.value),
          ends_on: text(values.ends_on),
          user_id: text(values.user_id),
        },
      };
    case 'grant':
      return {
        action,
        params: {
          unit: values.unit,
          quantity: whole(values.quantity),
          ends_on: text(values.ends_on),
          user_id: text(values.user_id),
        },
      };
    case 'set_seats':
      return { action, params: { seats: whole(values.seats) } };
    default:
      return { action, params: {} };
  }
}

// The link "Help back in" makes: the server's `url`, shown once, and when it stops working. A path
// ("/reset-password#token") is the address on the same site that serves these pages, until the app has its own
// public address setting.
export function resetLinkOf(reply, origin = '') {
  const url = reply?.url || '';
  return { url: url.startsWith('/') ? `${origin}${url}` : url, expiresAt: reply?.expires_at || null };
}
