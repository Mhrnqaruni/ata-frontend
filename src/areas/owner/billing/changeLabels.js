// The owner panel's one words table (SOT-4, R3): every key a save can send or the record can hold, by the server's own
// names, with the label its form shows and the kind of value it holds, so a confirmation, a form and the record agree.
// Area: owner

import { CREDIT_ROWS, humanise, unitLabel } from './billingWords.js';

// The words after a number of each kind: "1 credit", "8,000 credits a month". `both` repeats them on each side of a
// change ("30 days → 21 days"); otherwise they follow the last number only ("8,000 → 5,000 credits a month").
export const KIND_UNITS = {
  credits: { one: 'credit' },
  credits_month: { one: 'credit', tail: ' a month' },
  credits_month_each: { one: 'credit', tail: ' a month for each teacher' },
  credits_trial: { one: 'credit', tail: ' for the trial' },
  credits_trial_each: { one: 'credit', tail: ' for the trial, for each teacher' },
  credits_once: { one: 'credit', tail: ', once' },
  days: { one: 'day', both: true },
  seats: { one: 'seat' },
  pages: { one: 'page' },
  scripts: { one: 'script' },
  ceiling: { one: 'script' },
};

// What a blank value reads as, by kind; any other kind reads "not set".
export const BLANK_WORDS = {
  limit: 'No limit',
  ceiling: 'No limit',
  paid_by: 'not paid',
  ends: 'no end',
  list: 'none',
  features: 'none',
  raw: '—',
};

// The settings (settings_edit.ACTION, and the new one), as Plan settings names them.
export const SETTING_LABELS = {
  plans_launch_at: { label: 'Plans launch', kind: 'time' },
  early_access_cutoff: { label: 'Early access sign-ups close', kind: 'time' },
  early_access_end: { label: 'Early access ends', kind: 'day' },
  trial_auto: { label: 'Automatic trials', kind: 'flag' }, // Phase 1.67: "On → Off"
  trial_days_personal: { label: 'Teacher trial', kind: 'days' },
  trial_days_org: { label: 'Organization trial', kind: 'days' },
  org_trial_seats: { label: 'Organization trial seats', kind: 'seats' },
  pages_per_script: { label: 'Pages per script', kind: 'pages' },
  first_class_set_scripts: { label: 'First class set (scripts)', kind: 'scripts' },
  blocked_domains: { label: 'No trial for these email domains', kind: 'list' },
  terms_version: { label: 'Terms version', kind: 'text' },
  org_terms_version: { label: 'Organization terms version', kind: 'text' },
  support_contact: { label: 'Support contact', kind: 'text' },
  claude: { label: 'Claude', kind: 'flag' }, // Phase 1.70: AI models' switch
};

// The credit amounts (`credit_amounts.<key>`, SOT-2's fields), in the form's order, with their full words.
export const AMOUNT_LABELS = {
  teacher_free: { label: 'Teacher Free', kind: 'credits_month' },
  teacher_pro: { label: 'Teacher Pro', kind: 'credits_month' },
  early_access: { label: 'Early access', kind: 'credits_month' },
  trial: { label: 'Teacher trial', kind: 'credits_trial' },
  first_class_set: { label: 'First class set', kind: 'credits_once' },
  department: { label: 'Department', kind: 'credits_month_each' },
  school: { label: 'School', kind: 'credits_month_each' },
  custom: { label: 'Custom', kind: 'credits_month_each' },
  org_trial: { label: 'Organization trial', kind: 'credits_trial_each' },
};
export const AMOUNT_KEYS = Object.keys(AMOUNT_LABELS);

// A plan version's fields (catalogue.EDITABLE), as Edit plan names them, and the version an edit made.
export const PLAN_LABELS = {
  name: { label: 'Name', kind: 'text' },
  price_month_pence: { label: 'Price a month', kind: 'money' },
  price_year_pence: { label: 'Price a year', kind: 'money' },
  extra_seat_year_pence: { label: 'Price for each extra seat a year', kind: 'money' },
  seats_included: { label: 'Seats included', kind: 'seats' },
  seats_max: { label: 'Most seats', kind: 'seats' },
  features_off: { label: 'Features off', kind: 'features' },
  version: { label: 'Version', kind: 'count' },
  // the server's own name for what kind of edit it was: the lines above already say it
  change: { label: 'Kind of change', kind: 'text', hidden: true },
};

// A plan action's before and after (plan_block.snapshot), and a reset link's expiry.
export const ACTION_LABELS = {
  status: { label: 'Status', kind: 'status' },
  plan_code: { label: 'Plan', kind: 'plan' },
  ends_on: { label: 'Ends', kind: 'ends' },
  seats: { label: 'Seats', kind: 'seats' },
  payment_source: { label: 'Paid by', kind: 'paid_by' },
  price_pence: { label: 'Price', kind: 'money' },
  expires_at: { label: 'Link expires', kind: 'time' },
};

const PERIOD_WORDS = { day: 'a day', month: 'a month', total: 'in total' };
const CEILING_WORDS = { day: 'Trial daily limit', month: 'Trial monthly limit', total: 'Trial limit in total' };

// A limit's words for a unit and a period: "Marked scripts a month", "Credits a month", "Credits for the trial".
export function limitLabel(unit, period) {
  if (period === 'ceiling') return 'Fair-use ceiling';
  if (unit === 'credits')
    return period === 'total' ? 'Credits for the trial' : `Credits ${PERIOD_WORDS[period] || period}`;
  return `${unitLabel(unit)} ${PERIOD_WORDS[period] || humanise(String(period))}`;
}

// A job's change on AI models (Phase 1.70): the record holds the job's words, so its path is "ai_model.Mark students' work".
const AI_WORDS = { ai_model: 'AI model', ai_fallback: 'AI fallback' };

const creditRowLabel = (unit) => CREDIT_ROWS.find((row) => row.key === unit)?.label || humanise(unit);
const TABLES = [SETTING_LABELS, PLAN_LABELS, ACTION_LABELS];

// The label and kind of a stored value's path ("credit_amounts.teacher_pro", "limits.script.month"). A key the table
// doesn't know reads in today's words ("Some new field"), so a new field never breaks the record.
export function labelOf(path) {
  const parts = String(path).split('.');
  const [head, inner, last] = parts;
  if (parts.length === 1) {
    const known = TABLES.find((table) => head in table);
    if (known) return known[head];
  }
  if (AI_WORDS[head]) return { label: `${AI_WORDS[head]}: ${parts.slice(1).join('.')}`, kind: 'text' };
  if (head === 'credit_amounts' && parts.length === 2) {
    return AMOUNT_LABELS[inner] || { label: humanise(inner), kind: 'credits' };
  }
  if (head === 'credits_per_unit' && parts.length === 2) {
    return { label: `Credits per action · ${creditRowLabel(inner)}`, kind: 'credits' };
  }
  if (head === 'trial_ceilings' && parts.length === 3 && last in CEILING_WORDS) {
    return { label: `${CEILING_WORDS[last]} · ${unitLabel(inner)}`, kind: 'limit' };
  }
  if (head === 'limits' && parts.length === 3) {
    if (last === 'ceiling') return { label: 'Fair-use ceiling', kind: 'ceiling' };
    if (last === 'soft') return { label: 'Fair-use ceiling', kind: 'flag', hidden: true }; // the ceiling's line says it
    if (last in PERIOD_WORDS) return { label: limitLabel(inner, last), kind: 'limit' };
  }
  return { label: parts.map(humanise).join(' · '), kind: 'raw' };
}
