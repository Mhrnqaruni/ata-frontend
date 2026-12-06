// The words of the plan card, the portal rows and the cancel dialog (Phase 1.53, design §3.4, §3.11 and §5, with design §0's
// changes: no refund choice, receipts through Stripe's page, payments off). One place, so the copy is read and changed together.
// Area: settings

export const PLAN = {
  chips: {
    trial: 'Free trial',
    early: 'Early access',
    failed: 'Payment failed',
    given: 'From MySmartTeach',
    paused: 'Paused',
  },
  ends: (date) => `Ends ${date}`,
  // `days` is null when neither the server nor the plan's end says: then there is no line, never "0 days".
  trialDays: (days, date) =>
    days === null ? '' : days === 0 ? 'Ends today' : `${days} ${days === 1 ? 'day' : 'days'} left · ends ${date}`,
  trialThen: "Then you'll move to Teacher Free. Nothing is charged.",
  early: (date) => `Free until ${date}. Nothing is charged automatically.`,
  free: 'Free for good.',
  freeResets: (date) => `Free for good. Allowances reset on ${date}.`,
  // A price and its unit stay together (non-breaking spaces), so a narrow card never leaves "year" on a line of its own.
  perYear: (price, date) => `${price}\u00a0a\u00a0year · renews ${date}`,
  perMonth: (price, date) => `${price}\u00a0a\u00a0month · renews ${date}`,
  invoice: 'Paid by invoice',
  invoiceYear: (price, date) => `Paid by invoice · ${price}\u00a0a\u00a0year · renews ${date}`,
  cancelledOn: (date) => `You cancelled on ${date}. Then you'll move to Teacher Free.`,
  cancelled: "You cancelled this plan. Then you'll move to Teacher Free.",
  failed: (price) => `We couldn't take ${price}. We'll try again for 2 weeks; update your card to keep Pro.`,
  failedNoPrice: "We couldn't take your payment. We'll try again for 2 weeks; update your card to keep Pro.",
  givenUntil: (date) => `Until ${date}.`,
  givenNoEnd: 'No end date.',
  // With payments off nothing can be bought, changed or cancelled, so no button shows and this says why (S12).
  paymentsOff: "Paid plans aren't available yet.",
  actions: {
    choose: 'Choose a plan',
    seePlans: 'See plans',
    change: 'Change plan',
    cancel: 'Cancel plan',
    keepPro: 'Keep Pro',
    keepPlan: 'Keep plan',
    updateCard: 'Update card',
    updatePayment: 'Update payment',
    manage: 'Manage billing',
    openOrg: 'Open organisation settings',
  },
  // In an organisation's space, Plan and billing shows the teacher's seat, not their own billing.
  seat: (org) => `Your seat in ${org}. Your marking here uses the school's allowance; your Personal plan is separate.`,
  orgPlan: (name) => `${name} plan`,
};

// An organisation's plan card (design §3.11), for its page.
export const ORG_PLAN = {
  trial: (days, seats) => {
    const left = days === 0 ? 'Ends today' : `${days} ${days === 1 ? 'day' : 'days'} left`;
    return days === null ? `${seats} seats` : `${left} · ${seats} seats`;
  },
  trialThen: 'Then AI work pauses here until an admin chooses a plan.',
  byCard: (seats, date, price) => `${seats} seats · renews on ${date} · ${price}\u00a0a\u00a0year`,
  byInvoice: (po, date) =>
    ['Paid by invoice', po ? `PO ${po}` : null, date ? `next invoice ${date}` : null].filter(Boolean).join(' · '),
  cancelled: 'Every admin was told. Nothing is deleted.',
  paused: 'AI work is paused for every teacher here.',
  given: (seats, date) => `Pilot, ${seats} seats, until ${date}`,
  failed: "We couldn't take the payment. Update the payment method to keep the plan.",
};

// The rows that open Stripe's own pages (design §0, DA1 and DA7), shown for a paid plan once payments are on.
export const BILLING = {
  card: 'Card',
  cardValue: (brand, last4, exp) => `${brand} •••• ${last4}${exp ? ` · expires ${exp}` : ''}`,
  changeCard: 'Change card',
  details: 'Billing details',
  detailsValue: "Kept on Stripe's secure page",
  edit: 'Edit',
  receipts: 'Receipts and invoices',
  receiptsValue: "On Stripe's secure page",
  open: 'Open',
  couldNotOpen: "Couldn't open that page. Try again.",
  paymentsOff: "Paid plans aren't available yet.",
  noAccount: "There's nothing to manage here: this plan wasn't paid for by card.",
  unavailable: "Stripe isn't answering just now. Try again in a minute.",
  // What the portal call's refusal says, by its code (PAYMENTS_OFF, NO_BILLING_ACCOUNT or STRIPE_UNAVAILABLE).
  failure: (code) =>
    ({
      PAYMENTS_OFF: BILLING.paymentsOff,
      NO_BILLING_ACCOUNT: BILLING.noAccount,
      STRIPE_UNAVAILABLE: BILLING.unavailable,
    })[code] ?? BILLING.couldNotOpen,
};

// The short MST dialog before Stripe's cancel page (design §0, DA2).
export const CANCEL = {
  title: (plan) => `Cancel ${plan}?`,
  line: (short, date) => `${short} runs until ${date}, then you'll move to Teacher Free. Nothing is deleted.`,
  refundBefore: 'Changed your mind within 14 days of paying? ',
  askUs: 'Ask us',
  refundAfter: ' for a refund of the unused days.',
  keep: (short) => `Keep ${short}`,
  go: 'Continue to cancel',
};
