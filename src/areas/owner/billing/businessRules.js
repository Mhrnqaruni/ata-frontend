// Words for the Business page (R40, R7): the paying accounts by type, trials converted against trials started, and the
// rows of "AI cost against revenue". Revenue is in pounds; AI cost is an estimate in US dollars, and the page says so.
// Area: owner

import { cost, count } from '../format.js';
import { money } from './planRules.js';

// "12 Teacher Pro · 3 Department": the plans that have a payer, or "None yet".
export function payingWords(paying) {
  const shown = (paying || []).filter((plan) => plan.count > 0).map((plan) => `${count(plan.count)} ${plan.name}`);
  return shown.length ? shown.join(' · ') : 'None yet';
}

// "40% of those started": trials converted as a share of trials started.
export function conversionWords(started, converted) {
  if (!started) return 'No trials started';
  return `${Math.round((converted / started) * 100)}% of those started`;
}

// One plan's row of "AI cost against revenue": paying, revenue a month, AI cost and cost per paying teacher.
export const economicsRow = (row) => ({
  paying: row.paying,
  revenue: row.revenue_pence ? money(row.revenue_pence) : '—',
  cost: cost(row.ai_cost_usd),
  perPayer: row.paying ? cost(row.cost_per_paying_usd) : '—',
});

// What "Not paying" counts, under its name: "1,846 accounts. Trials, early access, Free, plans you gave, and ended
// organizations." (design §3.7). Empty when the count isn't known.
export const notPayingWords = (spaces) =>
  Number.isInteger(spaces)
    ? `${count(spaces)} ${spaces === 1 ? 'account' : 'accounts'}. Trials, early access, Free, plans you gave, and ended organizations.`
    : '';

const NOT_PLANS = { paying: '—', revenue: '—', perPayer: '—' }; // AI cost only: no payer, no revenue
const BLANK = { paying: '', revenue: '', perPayer: '' };

function planRow(plan) {
  const words = economicsRow(plan);
  return {
    key: plan.code,
    kind: 'plan',
    name: plan.name,
    paying: count(words.paying),
    revenue: words.revenue,
    cost: words.cost,
    perPayer: words.perPayer,
  };
}

// The "Paying plans" subtotal: the paying count, revenue and AI cost of the rows above it, side by side.
function subtotalRow(plans) {
  const sum = (key) => plans.reduce((total, plan) => total + Number(plan[key] || 0), 0);
  const revenue = sum('revenue_pence');
  return {
    key: 'subtotal',
    kind: 'subtotal',
    name: 'Paying plans',
    paying: count(sum('paying')),
    revenue: revenue ? money(revenue) : '—',
    cost: cost(sum('ai_cost_usd')),
    perPayer: '',
  };
}

// The table's rows, in order (design §3.7, SOT-8): the paying plans and their subtotal, or "No paying plans yet." in their
// place; "Not paying"; "Parent mode and other AI work" (left out at $0); and "Total AI cost", which the three above it add
// up to. Each row's cells are words, and a row without an answer from the server (an older one) is left out.
export function costRows(data) {
  const plans = data.by_plan || [];
  const rows = plans.length
    ? [...plans.map(planRow), subtotalRow(plans)]
    : [{ key: 'none', kind: 'none', name: 'No paying plans yet.', ...BLANK, cost: '' }];
  if (data.not_paying) {
    rows.push({
      key: 'not_paying',
      kind: 'not_paying',
      name: 'Not paying',
      note: notPayingWords(data.not_paying.spaces),
      ...NOT_PLANS,
      cost: cost(data.not_paying.ai_cost_usd),
    });
  }
  if (Number(data.other_ai_cost_usd) > 0) {
    rows.push({
      key: 'other',
      kind: 'other',
      name: 'Parent mode and other AI work',
      ...NOT_PLANS,
      cost: cost(data.other_ai_cost_usd),
    });
  }
  if (data.ai_cost_total_usd !== null && data.ai_cost_total_usd !== undefined) {
    rows.push({ key: 'total', kind: 'total', name: 'Total AI cost', ...BLANK, cost: cost(data.ai_cost_total_usd) });
  }
  return rows;
}

export const COST_CAPTION =
  'Every AI cost this month, paying or not. Revenue is in pounds; AI cost is an estimate in US dollars.';
