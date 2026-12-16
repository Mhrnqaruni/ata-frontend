// The owner's actions on an account (SOT-9, SOT-21.6, R39): which apply to a Personal space or an organisation, the
// fields each asks for, what is wrong with them, and the body the server takes. The dialog adds the reason.
// Area: owner

import { END_ACCESS, RESTORE_ACCESS, accessFits } from '../access/accessRules.js';
import {
  GRANT_END_HELP,
  grantHelp,
  limitEndHelp,
  limitHelp,
  limitInForce,
  limitPeriod,
  memberWords,
  standingLine,
} from './actionCredits.js';
import { CREDITS_UNIT, OVERRIDE_PERIODS, UNITS } from './billingWords.js';
import { limitLabel } from './changeLabels.js';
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
    kinds: ['organization'], // a teacher's is End access (Phase 1.67)
    needsLaunch: true,
    danger: true,
    note: 'The trial ends now, and AI work pauses here until an admin chooses a plan.',
  },
  END_ACCESS,
  RESTORE_ACCESS,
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
      personal: 'Ends this given plan. If they had early access, it comes back.',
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

// An action dialog's title names the account it is for, "Grant extra: Priya Farah" (Phase 1.62; #342j did the endings).
export const titleFor = (spec, label) => (label ? `${spec.label}: ${label}` : spec.label);

// The line under a teacher's title for the three actions that work with credits: where the account stands.
const STANDING = ['grant', 'set_limit', 'extend_trial'];
export const standingFor = (spec, ctx) =>
  STANDING.includes(spec.key) && ctx.kind === 'personal' ? standingLine(ctx.credit) : '';

// The button's words: the action's name, or "Remove the limit" while Change limits' amount is blank (blank means no limit).
export const verbFor = (spec, values) =>
  spec.key === 'set_limit' && String(values.value ?? '').trim() === '' ? 'Remove the limit' : spec.label;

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
    case 'end_access':
    case 'restore_access':
      return accessFits(key, plan);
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

// The buttons by use (design §3.19, B6): the everyday ones in a row, and the rare and risky ones behind "More": Restart
// trial, Restore early access, the endings and Help back in. `actions` is actionsFor's answer; what it left out stays out.
const BY_USE = ['grant', 'set_limit', 'extend_trial', 'set_seats', 'give_plan'];
const IN_MORE = ['restart_trial', 'restore_access', 'end_trial', 'end_access', 'end_plan', 'reset_link'];
export function actionRows(actions) {
  const pick = (keys) => keys.map((key) => actions.find((action) => action.key === key)).filter(Boolean);
  return { main: pick(BY_USE), more: pick(IN_MORE) };
}

const UNIT_OPTIONS = UNITS.map(({ key, label }) => ({ value: key, label }));
const CREDIT_OPTION = { value: CREDITS_UNIT.key, label: CREDITS_UNIT.label };
const PERIOD_OPTIONS = OVERRIDE_PERIODS.map(({ key, label }) => ({ value: key, label }));
const isCredits = (values) => values.unit === CREDITS_UNIT.key;
// With credits on (`ctx.credits`: the space's limits name credits), a grant gives credits, because the server refuses a unit
// grant, and a limit can be on the credits as well as on one unit (Phase 1.61, A7).
const unitOptions = (action, ctx) => {
  if (!ctx.credits) return UNIT_OPTIONS;
  return action === 'grant' ? [CREDIT_OPTION] : [CREDIT_OPTION, ...UNIT_OPTIONS];
};
// Each member with what they've used while credits are on: "Leah Reed · 7,950 of 8,000 used" (design §3.16).
const memberOptions = (ctx) =>
  (ctx.members || []).map((member) => ({ value: member.user_id, label: memberWords(member, ctx.credits) }));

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
const unitField = (action, ctx) => ({
  key: 'unit',
  type: 'select',
  label: 'Unit',
  required: true,
  options: unitOptions(action, ctx),
});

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
    case 'set_limit': {
      // Credits are one amount a month (design §3.9), so a credits limit asks for no period; the body sends `month`.
      // The member comes first (design §3.16). On a trial the amount is the trial's own, so it is named that way.
      const credits = isCredits(values);
      const period = { key: 'period', type: 'select', label: 'Which limit', required: true, options: PERIOD_OPTIONS };
      const value = credits
        ? { label: limitLabel(CREDITS_UNIT.key, limitPeriod(ctx)), help: limitHelp(ctx) }
        : { label: 'New value', help: 'Blank means no limit.' };
      return [
        ...member,
        unitField(action, ctx),
        ...(credits ? [] : [period]),
        { key: 'value', type: 'number', ...value, min: 0 },
        credits ? { ...END_DATE, help: limitEndHelp(ctx) } : END_DATE,
      ];
    }
    case 'grant': {
      // While the plan counts credits the helpers say how long extra credits last and what they sit on (SOT-9 need 16).
      const credits = isCredits(values);
      const amount = { key: 'quantity', type: 'number', required: true, min: 1 };
      return [
        ...member,
        unitField(action, ctx),
        credits
          ? { ...amount, label: 'Extra credits', help: grantHelp(ctx, values) }
          : { ...amount, label: 'Extra units' },
        credits ? { ...END_DATE, help: GRANT_END_HELP } : END_DATE,
      ];
    }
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
// `initial` lays values over these when the dialog opens, such as a member chosen from a Members row (lane C3), and Change
// limits starts at the amount in force for that member (design §3.15).
export function initialValues(action, ctx = {}, initial = {}) {
  const values = { ...(START[action] || {}) };
  if (ctx.credits && (action === 'set_limit' || action === 'grant')) values.unit = CREDITS_UNIT.key;
  if (action === 'set_seats' && ctx.space) {
    const { members, waiting } = seatCounts(ctx.space);
    values.seats = String(ctx.plan?.seats ?? members + waiting);
  }
  Object.assign(values, initial);
  if (action === 'set_limit' && isCredits(values) && !('value' in initial)) values.value = limitInForce(values, ctx);
  return values;
}

// The values after one field changes. In Change limits the amount follows what it is an amount of: another member brings
// that member's amount in force (unless the owner has typed a different one), and another unit starts again, at the amount
// in force for credits and blank for a unit.
export function changedValues(action, values, key, value, ctx) {
  const next = { ...values, [key]: value };
  if (action !== 'set_limit') return next;
  if (key === 'unit') next.value = value === CREDITS_UNIT.key ? limitInForce(next, ctx) : '';
  if (key === 'user_id' && isCredits(values) && values.value === limitInForce(values, ctx)) {
    next.value = limitInForce(next, ctx);
  }
  return next;
}

// A select with one choice has nothing to choose (R4). It holds that choice without being asked: the form's values
// get it even when the options arrive after the dialog opens.
const single = (field) => field.type === 'select' && field.options?.length === 1;
export const fillSingles = (fields, values) => ({
  ...values,
  ...Object.fromEntries(fields.filter(single).map((field) => [field.key, field.options[0].value])),
});

// The fields as the dialog draws them: the Unit row goes when it has one choice, because the amount's own label says
// "Extra credits" (design §3.14); any other one-choice select reads as plain text, "Member: Leah Reed · 7,950 of 8,000 used".
export const drawnFields = (fields) =>
  fields
    .filter((field) => !(single(field) && field.key === 'unit'))
    .map((field) => (single(field) ? { ...field, type: 'fixed', text: field.options[0].label } : field));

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
          period: isCredits(values) ? 'month' : values.period,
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
