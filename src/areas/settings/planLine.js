// The one quiet line under the name in the account menu (Phase 1.53, design §3.1): "Free trial · 23 days left", "Early
// access · free until 31 Aug 2027", "Teacher Free", "Teacher Pro", or an organisation's "School plan". Null before launch.
// Area: settings

import { earlyEnd, trialDays, ukEndDateYear } from './dates';
import { MENU, ORGANISATION } from './words';

/** `me` is plansService.readPlanMe's answer; `organisation` is true while the tab works in an organisation. */
export function planLine(me, { organisation = false, now = Date.now() } = {}) {
  if (!me?.launched || !me.plan) return null;
  const { plan } = me;
  if (plan.status === 'trial') {
    const days = trialDays(me, now);
    return days === null ? MENU.trial : days === 0 ? MENU.trialToday : MENU.trialDays(days);
  }
  if (plan.status === 'early_access') return MENU.earlyAccess(ukEndDateYear(earlyEnd(me)));
  if (plan.status === 'ended') return MENU.ended;
  if (!plan.name) return null;
  return organisation ? MENU.planOf(plan.name) : plan.name;
}

/** Settings → Organisation's line, "School plan · you have a seat", for an organisation's plan (null before launch). */
export function orgSeatLine(me) {
  if (!me?.launched || !me.plan?.name) return null;
  if (me.plan.status === 'ended') return MENU.ended;
  if (me.plan.status === 'trial') return ORGANISATION.trialSeat;
  return ORGANISATION.seatLine(me.plan.name);
}
