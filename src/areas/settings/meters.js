// What each usage meter shows (Phase 1.53, design §3.5, §0): a row per unit with its bar, what is left, one-time allowances,
// soft limits with a tick and ceiling, a Today row for each daily limit, "34 of 30 used" and held units. Pure, so tested.
// Area: settings

import { trialDays, ukDate, ukEndDate } from './dates';
import { USAGE } from './usageWords';

const MONTH_UNITS = ['script', 'assessment', 'feedback_document', 'quiz_ai'];
const DAY_UNITS = [...MONTH_UNITS, 'other'];
const WARN_AT = 0.8; // the bar and its "left" line turn to the warning colour from 80%

/** A unit's name for teachers: the server's label, or ours. */
export const unitLabel = (unit, label) => label || USAGE.units[unit] || unit;

const percent = (part, whole) => (whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 100);
const heldLine = (held) => (held > 0 ? USAGE.held(held) : null);

// The tone of a hard limit: bad at the limit, warning from 80%.
const hardTone = (used, limit) => (used >= limit ? 'bad' : used >= WARN_AT * limit ? 'warn' : 'ok');

// A one-time allowance as a sub-row: the first class set, or extra units from MySmartTeach (with their end).
function subRow(grant, now, index) {
  const first = grant.kind === 'first_class_set';
  const until = ukEndDate(grant.expiresAt, now);
  return {
    key: `${grant.kind}-${index}`,
    label: first ? USAGE.firstSet : until ? USAGE.extraUntil(until) : USAGE.extra,
    // Text only, no bar: the text counts what is left, and a bar would fill with what is used.
    right: USAGE.grantLeft(grant.left, grant.total),
  };
}

// A limit that can be passed up to a ceiling (Pro and organisation seats): the included amount is a tick on the bar.
function softMeter(a, base) {
  const ceiling = a.ceiling ?? a.limit;
  const tone = a.used >= ceiling ? 'bad' : a.used >= WARN_AT * a.limit ? 'warn' : 'ok';
  let left = { text: USAGE.left(Math.max(0, a.limit - a.used)), tone };
  if (a.used >= ceiling)
    left = { text: USAGE.ceilingBefore, link: USAGE.getInTouch, after: USAGE.ceilingAfter, tone: 'bad' };
  else if (a.used >= a.limit) left = { text: USAGE.leftUntil(ceiling - a.used, ceiling), tone: 'warn' };
  return {
    ...base,
    right: USAGE.usedIncluded(a.used, a.limit),
    bar: { fill: percent(a.used, ceiling), tone, tick: percent(a.limit, ceiling) },
    left,
  };
}

function hardMeter(a, base, subs) {
  const left = a.left ?? Math.max(0, a.limit - a.used);
  const spare = subs.reduce((sum, grant) => sum + grant.left, 0); // one-time allowances still to use
  // It never warns while scripts are still available from a one-time allowance.
  const tone = spare > 0 ? 'ok' : hardTone(a.used, a.limit);
  const text = base.today
    ? USAGE.leftToday(left)
    : subs.length
      ? USAGE.leftMonth(left, left + spare)
      : USAGE.left(left);
  return {
    ...base,
    right: USAGE.used(a.used, a.limit), // "34 of 30 used" above the limit, never cut back to 30
    bar: { fill: percent(a.used, a.limit), tone, tick: null },
    left: { text, tone },
  };
}

/** One allowance as a meter row: { key, label, right, bar, left, note, held, subs }. */
export function meterRow(a, { grants = [], now = Date.now(), today = false } = {}) {
  const subs = grants.filter((grant) => grant.unit === a.unit);
  const base = {
    key: `${a.unit}-${a.period}`,
    label: a.period === 'total' ? USAGE.inAll(unitLabel(a.unit, a.label)) : unitLabel(a.unit, a.label),
    today,
    held: heldLine(a.held),
    note: null,
    subs: a.period === 'month' ? subs.map((grant, index) => subRow(grant, now, index)) : [],
  };
  if (a.limit === null) return { ...base, right: USAGE.usedOnly(a.used), bar: null, left: null, note: USAGE.noLimit };
  if (a.soft && !today) return softMeter(a, base);
  return hardMeter(a, base, a.period === 'month' ? subs : []);
}

const byUnit = (order) => (a, b) => order.indexOf(a.unit) - order.indexOf(b.unit);

/**
 * The rows of the Usage page: { month: [meter rows], today: [meter rows] }. "This month" has the four costly units, in the
 * order of design §3.5, and a "total" limit as its own row after them; "Today" has a row for each unit with a daily limit,
 * the shared cap for AI tools and the Assistant included.
 */
export function usageRows(me, now = Date.now()) {
  const grants = me.grants ?? [];
  const month = me.allowances
    .filter((a) => a.period !== 'day' && MONTH_UNITS.includes(a.unit))
    .sort((a, b) => byUnit(MONTH_UNITS)(a, b) || (a.period === 'month' ? -1 : 1))
    .map((a) => meterRow(a, { grants, now }));
  const today = me.allowances
    .filter((a) => a.period === 'day' && DAY_UNITS.includes(a.unit))
    .sort(byUnit(DAY_UNITS))
    .map((a) => meterRow(a, { now, today: true }));
  return { month, today };
}

/** The line under the section title: "Teacher Free · resets on 1 Dec", or the trial's with its days left. */
export function usageHeader(me, { organisation = false, now = Date.now() } = {}) {
  const plan = organisation && me.plan.name ? `${me.plan.name} plan` : me.plan.name;
  const reset = ukDate(me.allowances.find((a) => a.period === 'month' && a.resetsAt)?.resetsAt, now);
  if (me.plan.status === 'trial') return USAGE.headerTrial(plan, reset, trialDays(me, now));
  if (me.plan.status === 'early_access') return USAGE.headerEarly(plan, reset);
  return USAGE.header(plan, reset);
}
