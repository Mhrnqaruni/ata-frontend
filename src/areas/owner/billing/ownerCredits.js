// The credits words of the owner's pages (design §3.8-3.13, SOT-9.1): what a teacher has left, the lines under "This
// period" and "Limits", and the one running-out colour. Pure, so the node tests prove every sentence.
// Area: owner

import { cost, count } from '../format.js';
import { countWords } from './changeWords.js';
import { ukDay } from './ukTime.js';

const none = (value) => value === null || value === undefined;
const join = (...parts) => parts.filter(Boolean).join(' · ');

// A count and its word, singular for one: "1 credit", "8,000 credits", "1 token" (lane B's `countWords`). Where the
// count is not known the line says "— credits", as `count` does for a dash.
const words = (n, word) => (none(n) ? `— ${word}s` : countWords(n, word));

// --- The running-out rule, one for every page (design §6): used up is bad, 80% to 99% is warn, below that is plain.
export const WARN_FROM = 80; // Users' "Usage over 80%" and Over fair use's line

// Used as a whole percentage of a limit, rounded down as the server does; none when there is no limit.
export function percentOf(used, limit) {
  return none(limit) || limit <= 0 ? null : Math.floor((used * 100) / limit);
}

// 'bad', 'warn' or null, from a share (a whole percent, or null) and what is left (null when it isn't known).
export function runningOut(pct, left = null) {
  if (left === 0 || pct >= 100) return 'bad';
  return pct >= WARN_FROM ? 'warn' : null;
}

// The class that paints a cell or a value in that colour (ownerCredits.css).
export const toneClass = (tone) => (tone ? `owner-run-${tone}` : undefined);

// --- A teacher's first tile (design §3.8.1): what is left, from the credits row the teacher's own Usage page shows.

// The extra the owner granted that can still be used. `left` holds the plan's room and the usable grants (SOT-9.1).
export function extraOf(row) {
  return none(row.limit) || none(row.left) ? 0 : Math.max(0, row.left + row.used - row.limit);
}

// A day in UK time with no year: a renewal or a trial's end is within weeks, so the tile says "renews 1 Jan", as the
// design does, even in December. (`ukDay` adds a year when the date isn't in `now`'s year; here `now` is the date.)
const dayOf = (value) => ukDay(value, new Date(value));

// A trial's last day in UK time, the day the Plan section prints from `ends_on` (QA-162-6). A credits row's `ends_at`
// is the instant the trial ends, the midnight after that day, so the day is the one a moment before. `now` sets the
// year as `ukDay`'s does; without it the day has no year, as the tile's.
export function trialEndDay(endsAt, now) {
  const last = new Date(new Date(endsAt).getTime() - 1).toISOString();
  return ukDay(last, now || new Date(last));
}

// When the credits renew, or when the trial ends: the tile's last words.
function whenWords(row) {
  if (row.period === 'total') return row.ends_at ? `the trial ends ${trialEndDay(row.ends_at)}` : '';
  return row.resets_at ? `renews ${dayOf(row.resets_at)}` : '';
}

// The tile: { label, value, context, tone }, or null while credits are off (the page then keeps "AI tasks").
export function creditTile(row) {
  if (!row) return null;
  const label = row.period === 'total' ? 'Trial credits' : 'Credits this month';
  if (none(row.limit) || none(row.left)) {
    return { label, value: 'No limit', context: join(`${count(row.used)} used`, whenWords(row)), tone: null };
  }
  const left = Math.max(0, row.left);
  const extra = extraOf(row);
  const used = `${count(row.used)} of ${count(row.limit)}${extra ? ` + ${count(extra)} extra` : ''} used`;
  return {
    label,
    value: `${count(left)} left`,
    context: left === 0 ? join("Can't start new AI work", used) : join(used, whenWords(row)),
    tone: runningOut(percentOf(row.used, row.used + left), left), // extras count: no red right after a grant (D-QD-1)
  };
}

// --- "This period" (design §3.8.2): the caption's lines. A teacher with credits gets the credit period's own words and
// every AI call on a second line (D12), because the tokens and cost count calls the credits don't. Others keep one line.
// The box is this UK month's ledger, so its Total is the table's own sum and, on a trial, it says "This month" too: the
// trial and its end day live in the tile (D-QD-2, D28; this replaces D27's Total from the credits row).
export function periodLines(usage, creditRow, now = new Date()) {
  const credits = words(usage.credits, 'credit');
  const calls = words(usage.tokens, 'token');
  if (!creditRow) {
    const reset = `This month, in UK time. It resets on ${ukDay(usage.resets_at, now)}.`;
    return [`${reset} Total: ${credits} · ${calls} · ${cost(usage.cost_usd)} estimated cost.`];
  }
  const lead =
    creditRow.period === 'total'
      ? 'This month, in UK time.'
      : `This month, in UK time. It resets on ${ukDay(usage.resets_at, now)}.`;
  return [
    `${lead} Total: ${credits}.`,
    `AI calls this month (every AI call, including any before credits started): ${calls} · ${cost(usage.cost_usd)}`,
  ];
}

// --- "Limits" (design §3.8.3): with credits on, one line, the plan's amount and then any change from it.

// The space's own credits change, which applies to everyone in it (a member's own change is in the Members table).
const spaceChange = (overrides) => overrides.find((override) => override.unit === 'credits' && !override.user_id);

// "2,500 with a change until 31 Dec": the limit now in force, and when the space's own credits change ends.
function ownChange(limit, own, now) {
  const until = own?.expires_at ? ` until ${ukDay(own.expires_at, now)}` : '';
  return `${none(limit) ? 'No limit' : count(limit)} with a change${until}`;
}

// { lead, rest }: the bold part ("Credits a month: 2,000") and what follows ("from the plan · 2,500 with a change ...").
// `plan` is `credit_plan` ({ month: n } or { total: n }), `row` the teacher's credits row, `overrides` the space's changes.
// An organisation has no row: its amount is each teacher's ("8,000 for each teacher"), and a change is the space's own.
export function creditLimit({ plan, row, overrides = [], organization = false }, now = new Date()) {
  const trial = !none(plan.total);
  const amount = trial ? plan.total : plan.month;
  const own = spaceChange(overrides);
  let inForce = amount; // what each teacher has now: the credits row says, else the space's own change, else the plan's
  if (row) inForce = row.limit;
  else if (own) inForce = own.value;
  const parts = ['from the plan'];
  if ((row || own) && inForce !== amount) parts.push(ownChange(inForce, own, now));
  const each = organization ? ' for each teacher' : '';
  return {
    lead: `${trial ? 'Credits for the trial' : 'Credits a month'}: ${count(amount)}${each}`,
    rest: join(...parts),
  };
}

// --- An organisation (design §3.9): the credits line on top of "This period". Credits are each teacher's own, so there
// is never a school total: the title counts what its teachers used, and the line says what each one gets.

// How many teachers used credits this month: the API counts them all, past the 100 the list keeps (SOT-9.1).
const membersTotal = (usage) => (none(usage.members_total) ? usage.members.length : usage.members_total);

// { title, line, noneLeft }: "Credits this month: 61,200 used by 33 teachers", "8,000 a month for each teacher", and
// "2 have none left" (null at 0), which the page links to Members.
export function orgCredits(usage, plan) {
  const total = membersTotal(usage);
  const each = none(plan.total)
    ? `${count(plan.month)} a month for each teacher`
    : `${count(plan.total)} for the trial for each teacher`;
  const used = `Credits this month: ${count(usage.credits)} used`;
  const out = usage.none_left || 0;
  return {
    title: total ? `${used} by ${words(total, 'teacher')}` : used,
    line: each,
    noneLeft: out ? `${count(out)} ${out === 1 ? 'has' : 'have'} none left` : null,
  };
}

// --- An organisation's Members (design §3.10): each teacher's credits used with their own share, and what is left.
export const SHOWN_MEMBERS = 10; // then "Show all 33"
export const MEMBERS_ID = 'members'; // the table's heading, where "2 have none left" scrolls to

export const membersTitle = (usage) => `Members (${count(membersTotal(usage))})`;

// The table's last line when the list is capped: the API keeps the members with the fewest credits left (SOT-9.1).
export function membersNote(usage) {
  return membersTotal(usage) > usage.members.length
    ? `The ${count(usage.members.length)} with the fewest credits left are shown.`
    : null;
}

// Fewest left first. A member with no credits row, or no limit, has no number to rank and comes after those who do.
const byLeft = (a, b) => {
  const [x, y] = [a, b].map((member) => (none(member.credits?.left) ? Infinity : member.credits.left));
  return x === y ? 0 : x < y ? -1 : 1;
};

// One member as the table shows them: the name with the email under it, "7,950 (99%)", what is left, and the one
// running-out colour for both numbers. The share is the server's `pct`, of the member's own credits.
function memberRow(member) {
  const { credits } = member;
  const pct = none(member.pct) ? percentOf(credits?.used, credits?.limit) : member.pct;
  const left = credits && !none(credits.left) ? Math.max(0, credits.left) : null;
  const nothing = credits ? 'No limit' : '—';
  return {
    user_id: member.user_id,
    to: `/owner/users/${encodeURIComponent(member.user_id)}`, // the name opens the member's own page
    name: member.name || member.email,
    email: member.name ? member.email : null,
    used: credits ? `${count(credits.used)}${none(pct) ? '' : ` (${pct}%)`}` : '—',
    left: left === null ? nothing : count(left),
    tone: credits ? runningOut(left === null ? pct : percentOf(credits.used, credits.used + left), left) : null, // D-QD-1
  };
}

// The rows, fewest credits left first (the header says "Left ↑"). Ties keep the server's order.
export const memberRows = (members) => [...members].sort(byLeft).map(memberRow);

// --- The lists (design §3.11, §3.12): the "Credits used" column of Users and Organizations. A row has two numbers, the
// credits used this month and `usage_pct`, the fullest member's share. Where there is no credits number (a parent, or
// credits off) the cell is null, and the page puts a dash.

// A teacher's: "1,240 (62%)", the share of their own credits, in the running-out colours.
export function userCreditsUsed(plan) {
  if (!plan || none(plan.credits_used)) return null;
  const pct = plan.usage_pct;
  return { text: `${count(plan.credits_used)}${none(pct) ? '' : ` (${pct}%)`}`, tone: runningOut(pct) };
}

// An organisation's: "61,200 used · fullest teacher 99%", or "0 used". Credits are each teacher's own, so there is no
// school share: the percent is the fullest teacher's, and it is the part that takes the colours.
export function orgCreditsUsed(row) {
  if (none(row.credits_used)) return null;
  const used = `${count(row.credits_used)} used`;
  if (!row.credits_used || none(row.usage_pct)) return { used, fullest: null, tone: null };
  return { used, fullest: `fullest teacher ${row.usage_pct}%`, tone: runningOut(row.usage_pct) };
}

// --- Low on credits (design §3.13, §3.19): the teachers at 80% or more of their credits, the fullest first. It was
// "Over fair use", but running low isn't abuse; the address stays /owner/over-fair-use, so old links work.
export const FAIR_USE_TITLE = 'Low on credits';
export const FAIR_USE_SUBTITLE = 'Teachers who have used 80% or more of their credits.';
export const FAIR_USE_EMPTY = 'Nobody has used 80% of their credits.';

// Credits are on while the plan settings hold amounts; an empty map is the technical rollback to units. Until the
// settings are known the panel takes them as on, which is how it runs.
export const creditsOn = (settings) => !settings || Object.keys(settings.credit_amounts || {}).length > 0;

// The month the page asks for. With credits on its rows are worked out for now (QA-162-4), so it is this UK month,
// whatever the address says, and "Now" stands where the month stepper was; with credits off, the address's month.
export const FAIR_USE_NOW = 'Now';
export const fairUseMonth = (credits, asked, current) => (credits ? current : asked);

// "Leah Reed · Oak Primary School": a teacher in an organisation, with it; a teacher in their own space reads once.
const accountWords = ({ user_label: who, label: where }) =>
  who && where && who !== where ? `${who} · ${where}` : who || where;

// "Teacher Pro · trial": the plan's name, and "trial" while it is one.
const planWords = (row) => (row.plan_name ? join(row.plan_name, row.status === 'trial' ? 'trial' : '') : '—');

// One row as the credits table shows it. Left and "Of allowance" take the running-out colours.
export function fairUseRow(row) {
  const pct = none(row.pct) ? percentOf(row.used, row.limit) : row.pct;
  const left = none(row.left) ? null : Math.max(0, row.left);
  return {
    account: accountWords(row),
    plan: planWords(row),
    used: count(row.used),
    allowance: none(row.limit) ? 'No limit' : count(row.limit),
    left: left === null ? '—' : count(left),
    share: none(pct) ? '—' : `${pct}%`,
    tone: runningOut(pct, left),
  };
}

// A row's "Grant extra" (design §3.19): the dialog for the row's space, titled with the account as its own page reads
// it, and in an organisation with the row's teacher chosen, as the Members rows open it (PlanSection).
export function fairUseGrant(row) {
  const org = row.kind === 'organization';
  return {
    spaceId: row.space_id,
    kind: row.kind,
    label: org ? row.label : row.user_label || row.label,
    initial: org && row.user_id ? { user_id: row.user_id } : undefined,
  };
}
