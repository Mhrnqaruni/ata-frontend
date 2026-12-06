// A plan's facts in words, for an account's Plan section (design §3.12): when it ends, how the space pays and what.
// Dates are UK dates; the plan and payments blocks are the space detail's (`GET /spaces/{id}`).
// Area: owner

import { cardBrand } from '../../../utils/cardBrand.js';
import { planLabel, statusLabel } from './billingWords.js';
import { money } from './planRules.js';
import { ukDay } from './ukTime.js';

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'} left`;

// "31 Dec · 21 days left", or "No end".
export function endsWords(plan) {
  if (!plan.ends_on) return 'No end';
  const parts = [ukDay(plan.ends_on)];
  if (typeof plan.days_left === 'number') parts.push(days(plan.days_left));
  if (plan.cancel_at_period_end) parts.push('cancelled, so it ends then');
  return parts.join(' · ');
}

// "Renews" for a card plan that is paid up and will go on; "Ends" for everything that stops on its date.
export const endsLabel = (plan) =>
  plan.payment_source === 'card' && ['active', 'past_due'].includes(plan.status) && !plan.cancel_at_period_end
    ? 'Renews'
    : 'Ends';

// How the space pays, in a line: "Card · Visa •••• 4242 · expires 08/28", "Invoice · £1,200 a year".
export function paymentWords(payments) {
  switch (payments?.payment_source) {
    case 'card': {
      const month = String(payments.card_exp_month || '').padStart(2, '0');
      const card = payments.card_last4 ? `${cardBrand(payments.card_brand)} •••• ${payments.card_last4}` : null;
      const expiry = payments.card_exp_month ? `expires ${month}/${String(payments.card_exp_year).slice(-2)}` : null;
      return ['Card', card, expiry].filter(Boolean).join(' · ');
    }
    case 'invoice':
      return ['Invoice', payments.price_year_pence ? `${money(payments.price_year_pence)} a year` : null]
        .filter(Boolean)
        .join(' · ');
    case 'owner':
      return 'Given by the owner';
    default:
      return 'No payment';
  }
}

// One line of a plan's history: "Started as Trial on Teacher Pro", "Trial → Active · Teacher Pro → School".
export function historyWords(row) {
  if (!row.from_status) {
    return `Started as ${statusLabel(row.to_status)}${row.to_plan ? ` on ${planLabel(row.to_plan)}` : ''}`;
  }
  const status =
    row.from_status === row.to_status
      ? statusLabel(row.to_status)
      : `${statusLabel(row.from_status)} → ${statusLabel(row.to_status)}`;
  return row.from_plan === row.to_plan ? status : `${status} · ${planLabel(row.from_plan)} → ${planLabel(row.to_plan)}`;
}

// What the space pays each interval: "£79 a year", or a dash.
export const priceWords = (plan) =>
  plan.price_pence ? `${money(plan.price_pence)} a ${plan.interval || 'period'}` : '—';
