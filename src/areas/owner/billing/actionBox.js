// What a dialog says will change, for the box above Reason (Phase 1.62, R3; design §2, §3.14–3.17; SOT-4 point 5): one
// line in the change log's words, "Trial ends: 17 Dec → 31 Dec", and, where credits change, the result worked out here.
// Area: owner

import { allowanceOf, extraOf, limitPeriod } from './actionCredits.js';
import { CREDITS_UNIT, unitLabel } from './billingWords.js';
import { limitLabel } from './changeLabels.js';
import { changeItems, numberWords } from './changeWords.js';
import { whole } from './planRules.js';
import { ukDay } from './ukTime.js';

const CREDITS = CREDITS_UNIT.key;
const MIN_SEATS = 5; // the server's floor for an organisation trial that stored no seats (action_trials.trial_fields)
const DAY_MS = 86_400_000;

const missing = (value) => value === null || value === undefined || String(value).trim() === '';
const memberOf = (ctx, values) => (ctx.members || []).find((member) => member.user_id === values.user_id);
// The member an organisation's form names, as a name; empty on a teacher's page or while none is chosen.
const whoOf = (ctx, values) => {
  const member = ctx.kind === 'organization' ? memberOf(ctx, values) : null;
  return member ? member.name || member.email : '';
};
// The credits the result starts from: a teacher's own row, or the chosen member's.
const rowOf = (ctx, values) =>
  ctx.kind === 'organization' ? (memberOf(ctx, values)?.credits ?? null) : (ctx.credit?.row ?? null);
// Whether the dialog has read the credits yet (the teacher's row, or the plan's amount), so a missing one isn't "no limit".
const knowsCredits = (ctx) => Boolean(ctx.credit?.row) || (ctx.credit?.planAmount ?? null) !== null;

// "Left this month: 760 → 2,760"; for a member of an organisation, "Leah Reed's credits left this month: 50 → 2,050".
function leftLine(ctx, who, from, to) {
  const when = ctx.credit?.period === 'total' ? 'this trial' : 'this month';
  const range = `${missing(from) ? 'no limit' : numberWords(from)} → ${numberWords(to)}`;
  return who ? `${who}'s credits left ${when}: ${range}` : `Left ${when}: ${range}`;
}

// A UK day ("2026-12-17") some days on: the trial's new last day.
function addDays(day, n) {
  const date = new Date(`${String(day).slice(0, 10)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

// Grant extra: "Extra credits: +2,000, until they're used up" (or "…, until 31 Dec", and " · for Leah Reed"), then the room.
function grantBox(values, ctx) {
  const quantity = whole(values.quantity);
  const who = whoOf(ctx, values);
  if (!quantity || (ctx.kind === 'organization' && !who)) return null;
  const credits = values.unit === CREDITS;
  const label = credits ? 'Extra credits' : `Extra ${unitLabel(values.unit).toLowerCase()}`;
  const lasts = values.ends_on ? `until ${ukDay(values.ends_on)}` : credits ? "until they're used up" : 'no end';
  const box = { line: `${label}: +${numberWords(quantity)}, ${lasts}${who ? ` · for ${who}` : ''}` };
  const row = credits ? rowOf(ctx, values) : null;
  if (row && !missing(row.left)) box.result = leftLine(ctx, who, row.left, row.left + quantity);
  return box;
}

// A unit's limit in force now (day, month, total or the ceiling); undefined when the space's limits aren't known.
function unitLimit(ctx, unit, period) {
  const row = (ctx.limits || []).find((item) => item.unit === unit);
  if (!row) return undefined;
  return period === 'ceiling' ? (row.soft ? row.ceiling : null) : row[period];
}

// A blank limit's second line: what no limit means, and for how long.
function noLimitLine(who, ends) {
  const lasts = ends ? 'until the end date' : 'with no end date';
  return who ? `${who} has no limit on AI work ${lasts}.` : `No limit on AI work ${lasts}.`;
}

// Change limits: "Credits a month: 2,000 → 2,500, no end", then what they'd have left. A blank is no limit, in the warn colour.
function limitBox(values, ctx) {
  const typed = whole(values.value); // null is blank (no limit); undefined isn't a number
  const who = whoOf(ctx, values);
  if (typed === undefined || (ctx.kind === 'organization' && !who)) return null;
  const credits = values.unit === CREDITS;
  const period = credits ? limitPeriod(ctx) : values.period;
  let was = unitLimit(ctx, values.unit, period);
  if (credits) was = knowsCredits(ctx) ? allowanceOf(ctx, values) : undefined;
  const from = was === undefined ? '' : `${missing(was) ? 'No limit' : numberWords(was)} → `;
  const head = `${limitLabel(values.unit, period)}: ${from}`;
  const forWho = who ? ` · for ${who}` : '';
  if (typed === null) {
    const until = values.ends_on ? `, until ${ukDay(values.ends_on)}` : '';
    const box = { line: `${head}No limit${until}${forWho}`, tone: 'warn' };
    if (credits) box.result = noLimitLine(who, values.ends_on);
    return box;
  }
  const until = values.ends_on ? `, until ${ukDay(values.ends_on)}` : ', no end';
  const box = { line: `${head}${numberWords(typed)}${until}${forWho}` };
  const row = credits ? rowOf(ctx, values) : null;
  if (row && !missing(row.used)) {
    box.result = leftLine(ctx, who, row.left, Math.max(0, typed - row.used) + extraOf(row));
  }
  return box;
}

// Extend trial: the last day moves on by the days added; a trial's credits cover its whole window, so they stay.
function extendBox(values, ctx) {
  const days = whole(values.days);
  const ends = ctx.plan?.ends_on;
  if (!days || !ends) return null;
  const box = { line: `Trial ends: ${ukDay(ends)} → ${ukDay(addDays(ends, days))}` };
  const row = ctx.credit?.row;
  if (row && ctx.credit.period === 'total' && !missing(row.limit) && !missing(row.left)) {
    box.result = `The trial's credits stay at ${numberWords(row.limit)}: ${numberWords(row.left)} left.`;
  }
  return box;
}

// Restart trial: a new trial from now, for the trial length in Plan settings (`ctx.settings`), keeping an organisation's seats.
function restartBox(ctx, now) {
  const plan = ctx.plan || {};
  const org = ctx.kind === 'organization';
  const days = ctx.settings?.[org ? 'trial_days_org' : 'trial_days_personal'];
  let before = 'none';
  if (plan.status === 'trial') before = `ends ${ukDay(plan.ends_on)}`;
  else if (['ended', 'lapsed'].includes(plan.status)) before = 'ended';
  const after = days > 0 ? `ends ${ukDay(new Date(now.getTime() + days * DAY_MS), now)}` : 'starts now';
  const seats = org ? ` · Seats: ${numberWords(plan.seats || MIN_SEATS)}` : '';
  return { line: `Trial: ${before} → ${after}${seats}` };
}

// Give a plan: "Plan: Department trial → School, ends 31 Aug 2027 · Seats: 30".
function giveBox(values, ctx) {
  const next = (ctx.plans || []).find((plan) => plan.code === values.plan_code);
  if (!next) return null;
  const now = ctx.plan || {};
  const state = { trial: ' trial', early_access: ' early access' }[now.status] || '';
  const ends = values.ends_on ? `, ends ${ukDay(values.ends_on)}` : '';
  const seats =
    ctx.kind === 'organization' && whole(values.seats) ? ` · Seats: ${numberWords(whole(values.seats))}` : '';
  return { line: `Plan: ${now.name ? `${now.name}${state}` : '—'} → ${next.name}${ends}${seats}` };
}

// A line the change log would write for these values: End trial's status and Set seats' count, in its own words.
const logLine = (before, after) => {
  const [line] = changeItems(before, after);
  return line ? { line: line.text } : null;
};

// The box for an action's dialog, or null while there is nothing to say yet (a number not typed, a plan not chosen).
// `ctx` is the dialog's: the account's plan, plans, members, credits and limits, and the plan settings (trial length).
export function boxOf(action, values, ctx, now = new Date()) {
  switch (action) {
    case 'grant':
      return grantBox(values, ctx);
    case 'set_limit':
      return limitBox(values, ctx);
    case 'extend_trial':
      return extendBox(values, ctx);
    case 'restart_trial':
      return restartBox(ctx, now);
    case 'end_trial': {
      // the server ends a teacher's trial as "lapsed" (they are on Teacher Free) and an organisation's as "ended";
      // both read "ended" (D26), through the status words
      const after = ctx.kind === 'organization' ? 'ended' : 'lapsed';
      return ctx.plan?.status ? logLine({ status: ctx.plan.status }, { status: after }) : null;
    }
    case 'give_plan':
      return giveBox(values, ctx);
    case 'end_plan':
      return ctx.plan?.name ? { line: `Plan: ${ctx.plan.name} → ends now` } : null;
    case 'set_seats':
      return whole(values.seats) ? logLine({ seats: ctx.plan?.seats ?? null }, { seats: whole(values.seats) }) : null;
    default:
      return null;
  }
}
