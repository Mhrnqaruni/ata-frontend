// The words of the organisation page's plan, seats and billing cards, the invite helpers and each member's usage (Phase 1.53,
// design §3.11 and §5 with design §0). One place, so the copy is read and changed together.
// Area: organizations

export const SEATS = {
  title: 'Seats',
  used: (used, total) => `${used} of ${total} seats used`,
  joined: (n) => `Joined ${n}`,
  invited: (n) => `Invited ${n}`,
  free: (n) => `Free ${n}`,
  // The tooltip on Invite a teacher while no seat is free.
  full: 'All seats are in use',
  // Under the meter when it is full: the owner changes seats and plans this phase, so the way is to talk to us.
  talkBefore: 'To add seats or change plan, ',
  talk: 'talk to us',
  customBefore: 'For more teachers, ',
  custom: 'talk to us about a custom plan',
  end: '.',
  holds: (date) => `Holds a seat · expires ${date}`,
};

// The invite dialog's helpers: the seat count as the admin goes, and every link made in this dialog at once.
export const INVITE_SEATS = {
  line: (used, total) => `${used} of ${total} seats used`,
  copyAll: (n) => (n === 2 ? 'Copy both links' : `Copy all ${n} links`),
  copiedAll: 'All links copied',
  copiedAllToast: 'Links copied',
  allLine: (label, link) => `${label}: ${link}`,
};

export const ORG_BILLING = {
  title: 'Billing',
  payment: 'Payment method',
  invoice: 'Invoice · 30 days',
  change: 'Change',
  receipts: 'Receipts and invoices',
  receiptsValue: "On Stripe's secure page",
  open: 'Open',
  contact: 'Billing contact',
  contactLabel: 'Billing contact email',
  contactHelp: "Gets invoices and payment notices. Doesn't need a seat.",
  po: 'PO number',
  poLabel: 'PO number (optional)',
  vat: 'VAT number',
  vatLabel: 'VAT number (optional)',
  notSet: 'Not set',
  edit: 'Edit',
  save: 'Save',
  saving: 'Saving…',
  cancel: 'Cancel',
  saved: 'Billing details saved',
  failed: "Couldn't save. Try again.",
  badEmail: 'Enter an email address.',
  cancelPlan: 'Cancel plan',
};

export const ORG_CANCEL = {
  title: (plan) => `Cancel the ${plan} plan?`,
  line: (date) =>
    `It runs until ${date}. Then AI work pauses for every teacher here until an admin chooses a plan. Nothing is deleted.`,
  keep: 'Keep plan',
  go: 'Continue to cancel',
};

// With a paid plan the delete dialog says, as its second line, what happens to the payment (design §3.11, R24).
export const DELETE_PAID = "Your plan won't renew. There's no automatic refund.";

// One member's use this month, the extra stat in the teacher pop-up's Overview: the number, and "of ⟨limit⟩" under it.
export const MEMBER_USAGE = {
  label: 'Scripts this month',
  of: (limit) => `of ${limit}`,
};
