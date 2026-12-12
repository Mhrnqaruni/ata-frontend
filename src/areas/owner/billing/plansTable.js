// Plans' cells for what a plan gives and who is on it (R7, D19; design §3.6): "Credits a month", "Accounts" on two lines
// and the "Not on sale" test, and the credit amount Edit plan shows. Pure words, so they are proven without a screen.
// Area: owner

import { valueWords } from './changeWords.js';

const number = (n) => n.toLocaleString('en-GB');
const isCount = (n) => typeof n === 'number' && Number.isFinite(n);

// Credits are on when any amount is set. The server drops a lone first-class-set amount, so a map is never only that.
export const creditsOn = (settings) => Object.keys(settings?.credit_amounts || {}).length > 0;

// A plan's credits from Plan settings, or null while credits are off, or the settings aren't known. The plan codes are
// the amounts' keys.
export function creditAmount(settings, code) {
  const amount = creditsOn(settings) ? settings.credit_amounts[code] : null;
  return isCount(amount) ? amount : null;
}

// "500", or "8,000 for each teacher" on an organization plan; a dash while credits are off.
export function creditsMonth(plan, settings) {
  const amount = creditAmount(settings, plan.code);
  if (amount === null) return '—';
  return plan.kind === 'organization' ? `${number(amount)} for each teacher` : number(amount);
}

// Edit plan's read-only amount, in lane B's words so it matches Plan settings and the log: "8,000 credits a month",
// "1 credit a month", "8,000 credits a month for each teacher". Null when credits are off or the plan has no amount.
export function creditsLine(plan, settings) {
  const amount = creditAmount(settings, plan.code);
  return amount === null ? null : valueWords(`credit_amounts.${plan.code}`, amount);
}

// Where "Change it in Plan settings" goes: that plan's own amount field, which Plan settings scrolls to and focuses.
export const creditsLink = (plan) => `/owner/plan-settings#credit-${plan.code}`;

// A plan with a price that can't be bought now gets the muted "Not on sale" chip. A plan with no price isn't sold at all.
export const offSale = (plan) => Boolean(plan.price_month_pence || plan.price_year_pence) && !plan.on_sale;

const isPaid = (plan) => plan.code !== 'teacher_free';
// The groups of accounts the API counts, in the order they read.
const GROUPS = [
  ['paying', 'paying'],
  ['early_access', 'early access'],
  ['trial', 'on trial'],
  ['owner_given', 'given by you'],
];

// "214 accounts", then who they are: "0 paying · 190 early access · 23 on trial · 1 given by you". "0 paying" always
// shows on a paid plan and any other empty group is left out. What's left over reads "N other", so the parts add up
// (QA Q27); Teacher Free's accounts are simply free ones, so it names only the groups it has. An answer with no groups
// (an older server) gives the count alone.
export function accountsWords(plan) {
  const total = plan.customers;
  const first = isCount(total) ? `${number(total)} ${total === 1 ? 'account' : 'accounts'}` : '—';
  if (!isCount(plan.paying)) return { total: first, groups: '' };
  const held = (key) => (isCount(plan[key]) ? plan[key] : 0);
  const parts = GROUPS.filter(([key]) => held(key) > 0 || (key === 'paying' && isPaid(plan))).map(
    ([key, label]) => `${number(held(key))} ${label}`
  );
  const rest = isCount(total) ? total - GROUPS.reduce((sum, [key]) => sum + held(key), 0) : 0;
  if (isPaid(plan) && rest > 0) parts.push(`${number(rest)} other`);
  return { total: first, groups: parts.join(' · ') };
}
