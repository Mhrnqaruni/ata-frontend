// Words for the Business page (R40): the paying plans by type, trials converted against trials started, and a row of
// the cost table. Revenue is in pounds; AI cost is the panel's estimate in US dollars, and the page says so.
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
