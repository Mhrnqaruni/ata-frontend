// What each usage meter shows (Phase 1.53, design §3.5, §0): a row per unit with its bar, what is left, soft limits and held units;
// Phase 1.61 adds the one "Your credits" meter and the Usage line in credits (SOT-7). Pure, so tested.
// Area: settings

import { CREDITS, creditDate, creditEnd } from './creditWords';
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

// ── Credits (Phase 1.61, SOT-7, design §3.4) ─────────────────────────────────────────────────────

/** The credits row of a plan read: the one allowance in credits, or null while credits are off (the unit view then stays). */
export const creditsRow = (me) => (me?.creditsOn ? (me.allowances.find((a) => a.unit === 'credits') ?? null) : null);

const planEnded = (me) => me.plan?.status === 'ended';

// "<space> · 8,000 credits a month", "<space> · Trial until 6 January", the space alone once an organisation's plan has ended.
function creditsHeader(me, row, { space, now }) {
  const part = planEnded(me)
    ? ''
    : row.period === 'total'
      ? CREDITS.headerTrial(creditEnd(row.endsAt, now))
      : CREDITS.headerMonth(row.limit);
  return [space, part].filter(Boolean).join(' · ');
}

// The words that say when waiting work can start again, while the teacher is running low or has none left.
function waiting({ none, trial, day }) {
  if (!day) return null;
  if (none) return trial ? CREDITS.noneTrial(day) : CREDITS.noneMonth(day);
  return trial ? CREDITS.waitsTrial(day) : CREDITS.waitsMonth(day);
}

// An organisation's trial: nothing follows it by itself, so these words stand where the renewal and the waiting lines would be.
function orgTrialNotes({ day, admin, orgName, admins }) {
  if (!day) return [];
  if (!admin) return [{ text: CREDITS.orgTrialMember(day, admins[0]) }];
  return [{ text: CREDITS.orgTrialAdmin(day, orgName), link: CREDITS.contactUs, after: '.' }];
}

// The small lines under the meter: the first class set and owner's grants still left, and credits held by work in progress.
function creditLines(me, row, now) {
  const lines = me.grants
    .filter((grant) => grant.unit === 'credits' && grant.left > 0)
    .map((grant, index) => ({
      id: `${grant.kind}-${index}`,
      icon: 'info',
      text:
        grant.kind === 'first_class_set'
          ? CREDITS.firstClass(grant.left)
          : CREDITS.extra(grant.left, creditEnd(grant.expiresAt, now)),
    }));
  if (row.held > 0) lines.push({ id: 'held', icon: 'hourglass', text: CREDITS.held(row.held) });
  return lines;
}

/**
 * "Your credits" as the page draws it (design §3.4): { mode, left, bar, name, value, renew, trial, chip, waits, lines, notes }.
 * `left` is the API's (extra credits in, held ones out), so the lines under it reconcile. The bar warns from 80% used, and
 * the chip says "Running low", or "None left" at 0, so the warning never rests on colour. Null while credits are off.
 * `mode` is month, trial (Personal), org-trial or ended; `organisation`, `admin` and `orgName` say whose credits these are.
 */
export function creditMeter(me, { organisation = false, admin = false, orgName = '', now = Date.now() } = {}) {
  const row = creditsRow(me);
  if (!row) return null;
  if (planEnded(me)) return { mode: 'ended', left: 0, bar: null, lines: [], notes: [{ text: CREDITS.ended }] };
  const trial = row.period === 'total';
  const orgTrial = trial && organisation;
  const day = trial ? creditEnd(row.endsAt, now) : creditDate(row.resetsAt, now);
  const left = Math.max(0, row.left ?? 0);
  const low = row.limit > 0 && row.used >= WARN_AT * row.limit;
  const none = left <= 0;
  const flagged = low || none;
  const value =
    row.limit === null
      ? CREDITS.usedOnly(row.used)
      : (trial ? CREDITS.usedTrial : CREDITS.usedMonth)(row.used, row.limit);
  return {
    mode: orgTrial ? 'org-trial' : trial ? 'trial' : 'month',
    left,
    used: row.used,
    limit: row.limit,
    bar: row.limit > 0 ? { fill: percent(row.used, row.limit), tone: flagged ? 'warn' : 'ok' } : null,
    name: trial ? CREDITS.meterTrial : CREDITS.meterMonth,
    value,
    renew: !trial && day ? CREDITS.renew(day) : null,
    trial:
      trial && !organisation
        ? { line: CREDITS.trial(row.limit, day, row.after), unused: day ? CREDITS.trialUnused(day) : null }
        : null,
    chip: none ? { id: 'none', label: CREDITS.noneLeft } : low ? { id: 'low', label: CREDITS.runningLow } : null,
    waits: flagged && !orgTrial ? waiting({ none, trial, day }) : null,
    lines: creditLines(me, row, now),
    notes: orgTrial ? orgTrialNotes({ day, admin, orgName, admins: me.admins ?? [] }) : [],
  };
}

/** The price list: [{ key, name, hint, cost }] from plans/me's costs, leaving out any action whose cost isn't known. */
export const costRows = (me) =>
  CREDITS.costRows
    .filter((row) => me.costs?.[row.key] !== null && me.costs?.[row.key] !== undefined)
    .map((row) => ({
      key: row.key,
      name: row.name,
      hint: row.hint ? row.hint(me.pagesPerScript ?? 4) : null,
      cost: me.costs[row.key],
    }));

/**
 * The line under the section title: "Teacher Free · resets on 1 Dec", or the trial's with its days left. With credits on, it
 * names the space whose credits Usage shows (`space`): "Oak Primary · 8,000 credits a month", "Personal · Trial until 6 January".
 */
export function usageHeader(me, { organisation = false, now = Date.now(), space = '' } = {}) {
  const credits = creditsRow(me);
  if (credits) return creditsHeader(me, credits, { space, now });
  const plan = organisation && me.plan.name ? `${me.plan.name} plan` : me.plan.name;
  const reset = ukDate(me.allowances.find((a) => a.period === 'month' && a.resetsAt)?.resetsAt, now);
  if (me.plan.status === 'trial') return USAGE.headerTrial(plan, reset, trialDays(me, now));
  if (me.plan.status === 'early_access') return USAGE.headerEarly(plan, reset);
  return USAGE.header(plan, reset);
}
