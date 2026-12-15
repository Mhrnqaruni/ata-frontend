// The limit dialog's way to the plans page (Phase 1.67, SOT-7.1, design §3.5): "See plans" just before "Contact us" (or last)
// while payments are off, in Personal or for an admin; members keep "Ask an admin". Added after limitCopy's rows. Pure.
// Area: settings

import { LIMIT } from './limitWords';

export const PLANS_ROW = { id: 'plans', title: LIMIT.plansTitle, line: LIMIT.plansLine };

/** `view` is limitCopy.limitView's; `payments` the plan read's ('off', 'test' or 'live'); `member` an organisation's member. */
export function withPlansRow(view, { payments = 'off', member = false } = {}) {
  if (['test', 'live'].includes(payments) || member) return view;
  const rows = [...view.rows];
  const contact = rows.findIndex((row) => row.id === 'contact');
  rows.splice(contact < 0 ? rows.length : contact, 0, PLANS_ROW);
  return { ...view, rows };
}
