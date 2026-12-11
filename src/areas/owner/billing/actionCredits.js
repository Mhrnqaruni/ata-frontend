// What the action dialogs say about an account's credits (Phase 1.62, design §3.14–3.17): where it stands, what the plan
// gives, the amount a limit starts at, and how a member reads in a list. Everything comes from the space's detail.
// Area: owner

import { count } from '../format.js';
import { CREDITS_UNIT } from './billingWords.js';

// Whether the space's limits name credits, which is how the panel knows its plan counts them (SOT-5).
export const creditsOn = (detail) => (detail?.limits || []).some((row) => row.unit === CREDITS_UNIT.key);

// What a dialog needs of the detail: a teacher's credits row (null for an organisation), the plan's own amount before any
// change (`credit_plan`: {"month": n} or {"total": n}), and the period, "total" being a trial's whole window.
export function creditContext(detail) {
  const row = detail?.credit_row || null;
  const plan = detail?.credit_plan || null;
  const planPeriod = plan ? Object.keys(plan)[0] : null;
  return {
    row,
    planAmount: plan ? (plan[planPeriod] ?? null) : null,
    period: row?.period || planPeriod || 'month',
  };
}

const missing = (value) => value === null || value === undefined;
const credits = (n) => (n === 1 ? 'credit' : 'credits');

// The credits on top of the limit: `left` is the plan's room plus the usable grants, so what's above `limit - used` is extra.
export const extraOf = (row) =>
  row && !missing(row.limit) && !missing(row.left) ? Math.max(0, row.left + row.used - row.limit) : 0;

// The line under the title of a teacher's dialog: "This month: 1,240 of 2,000 credits used." With extra, "… of 2,000 + 500
// extra credits used."; on a trial, "This trial: …". Empty when there is no row (credits off, or an organisation).
export function standingLine(credit) {
  const row = credit?.row;
  if (!row) return '';
  const when = row.period === 'total' ? 'This trial' : 'This month';
  if (missing(row.limit)) return `${when}: ${count(row.used)} ${credits(row.used)} used, with no limit.`;
  const extra = extraOf(row);
  const room = extra ? `${count(row.limit)} + ${count(extra)} extra` : count(row.limit);
  return `${when}: ${count(row.used)} of ${room} ${credits(extra || row.limit)} used.`;
}

// The member a form names, from the organisation's members (each carries `credits` while credits are on).
const memberOf = (ctx, values) => (ctx.members || []).find((member) => member.user_id === values.user_id);

// The amount in force for the teacher, or for the member named in an organisation, else the plan's own.
export function allowanceOf(ctx, values) {
  const credit = ctx.credit;
  if (!credit) return null;
  if (ctx.kind === 'organization') {
    const member = memberOf(ctx, values);
    return member?.credits ? member.credits.limit : credit.planAmount;
  }
  return credit.row ? credit.row.limit : credit.planAmount;
}

const isTrial = (ctx) => ctx.credit?.period === 'total';
// Change limits' period for credits: a month, or a trial's whole window.
export const limitPeriod = (ctx) => (isTrial(ctx) ? 'total' : 'month');
// "2,000 a month", or "2,000 for the trial".
const amountWords = (amount, trial) => `${count(amount)} ${trial ? 'for the trial' : 'a month'}`;

// Change limits' amount field: it starts at the amount in force; blank means no limit (so a blank start is no limit).
export function limitInForce(values, ctx) {
  if (!ctx.credits) return '';
  const amount = allowanceOf(ctx, values);
  return missing(amount) ? '' : String(amount);
}

// Change limits' helper: what it replaces. Without the plan's amount (older answers), today's short words.
export function limitHelp(ctx) {
  const plan = ctx.credit?.planAmount;
  if (missing(plan)) return 'Blank means no limit.';
  return `Replaces the plan's ${amountWords(plan, isTrial(ctx))} until the end date. Blank means no limit.`;
}

// Change limits' end date on a trial: with no end it carries on into the plan after the trial (derive.merge_limits, D23).
export const limitEndHelp = (ctx) =>
  isTrial(ctx) ? 'Optional. Blank means no end, so it carries on after the trial.' : 'Optional. Blank means no end.';

// Grant extra's amount helper, and the end date's: how long extra credits last (SOT-9 need 16).
export function grantHelp(ctx, values) {
  const amount = allowanceOf(ctx, values);
  if (missing(amount)) return 'Adds credits on top of their allowance.';
  return `Adds credits on top of their ${amountWords(amount, isTrial(ctx))}.`;
}
export const GRANT_END_HELP = "Optional. Without a date, they last until they're used up.";

// A member in Member's list, with what they've used: "Leah Reed · 7,950 of 8,000 used" (design §3.16). Without a credits
// row (credits off), just the name.
export function memberWords(member, withCredits = false) {
  const name = member.name || member.email;
  const row = member.credits;
  if (!withCredits || !row) return name;
  return missing(row.limit)
    ? `${name} · ${count(row.used)} used`
    : `${name} · ${count(row.used)} of ${count(row.limit)} used`;
}
