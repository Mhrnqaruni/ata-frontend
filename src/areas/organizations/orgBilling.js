// What the organisation's Billing card shows (Phase 1.53, design §3.11, §0, DA1, DA7, DA8): the payment method, Stripe's receipts, and the
// contact, PO and VAT kept in MST. With payments off only what exists, no buttons; an unpaid plan has none. Pure, so tested.
// Area: organizations

import { BILLING } from '../settings/planWords';
import { ORG_BILLING } from './planWords';

const PAID = ['card', 'invoice'];

/**
 * The card's rows and whether Cancel plan shows: { rows: [{ id, label, value, help, flow, edit }], cancel }. A row with a
 * `flow` opens Stripe's page ('card', or null for the portal's home) and one with `edit` opens the field's dialog.
 */
export function billingView(me) {
  const { plan } = me;
  if (!PAID.includes(plan.source)) return { rows: [], cancel: false };
  const on = me.payments !== 'off'; // buttons only once payments are on
  const card = plan.source === 'card';
  const rows = [];
  if (card && me.card) {
    const { brand, last4, exp } = me.card;
    rows.push({
      id: 'payment',
      label: ORG_BILLING.payment,
      value: BILLING.cardValue(brand, last4, exp),
      flow: on ? 'card' : undefined,
      action: ORG_BILLING.change,
    });
  } else if (!card) {
    rows.push({ id: 'payment', label: ORG_BILLING.payment, value: ORG_BILLING.invoice });
  }
  if (card && on) {
    rows.push({
      id: 'receipts',
      label: ORG_BILLING.receipts,
      value: ORG_BILLING.receiptsValue,
      flow: null,
      action: ORG_BILLING.open,
    });
  }
  const billing = me.billing ?? {};
  const fields = [
    ['contact', ORG_BILLING.contact, billing.contactEmail, ORG_BILLING.contactHelp],
    ['po', ORG_BILLING.po, billing.po, undefined],
    ['vat', ORG_BILLING.vat, billing.vat, undefined],
  ];
  for (const [id, label, value, help] of fields) {
    if (value || on) rows.push({ id, label, value: value || ORG_BILLING.notSet, help, edit: on });
  }
  return { rows, cancel: on && card && plan.status === 'active' && !plan.cancelAtPeriodEnd };
}

/** Whether an organisation's plan is paid by card, which changes what deleting it says (design §3.11, R24). */
export const paidByCard = (me) => me?.plan?.source === 'card' && ['active', 'past_due'].includes(me.plan.status);
