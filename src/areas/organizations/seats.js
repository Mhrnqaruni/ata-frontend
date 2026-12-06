// The seat meter's numbers (Phase 1.53, design §3.11, SOT-7 and SOT-20.8): seats in use are the joined members plus the
// invitations still waiting, worked out from the page's own lists, so an invite made or cancelled shows at once. Pure, so tested.
// Area: organizations

import { daysLeft } from './orgRules';

const TOP_PLAN = 'school'; // the plan nothing bigger follows

/** How many of the invites hold a seat: those still waiting, not expired. */
export const waitingInvites = (invites, now = Date.now()) =>
  (invites ?? []).filter((invite) => invite.state === 'waiting' && daysLeft(invite.expiresAt, now) > 0).length;

/**
 * The seat counts: { total, joined, invited, free, used, full, atMax }. `total` is the plan's seats and `max` the most it can
 * have (40 for School), or null. `full` says no seat is free. `atMax` says this is the School plan at its top size, where the
 * way on is a custom plan; any other full plan moves up a plan, so it is told only to talk to us (design §3.11, merge 5).
 */
export function seatCounts({ total, max = null, planCode = null, joined, invited }) {
  const used = joined + invited;
  return {
    total,
    joined,
    invited,
    free: Math.max(0, total - used),
    used,
    full: used >= total,
    atMax: planCode === TOP_PLAN && max !== null && total >= max,
  };
}

/** The bar's three parts as percentages of the plan's seats: joined, invited (together never over 100). */
export function seatBar(counts) {
  const part = (n) => (counts.total > 0 ? Math.min(100, (n / counts.total) * 100) : 0);
  const joined = part(counts.joined);
  return { joined, invited: Math.min(part(counts.invited), 100 - joined) };
}
