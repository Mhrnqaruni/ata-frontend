// Which plan notice shows (Phase 1.53, design §3.9, SOT-21.6): one at a time. The server sends them most pressing first (money, a
// paused organisation, a limit reached, a trial or pilot ending, early access, 80%), so the first one not put away shows. Pure.
// Area: settings

/** The notice to show: the first of those the plan read holds that isn't in `hidden` (a Set of ids), or null. */
export function pickNotice(notices, hidden = new Set()) {
  return (notices ?? []).find((notice) => !hidden.has(notice.id)) ?? null;
}

/** The kind of the notice that the organisation has no plan, and the pages that say so themselves (Phase 1.58). */
export const NO_PLAN = 'org_plan_ended';
export const SAY_NO_PLAN = ['/plans', '/settings/usage', '/settings/organisation', '/settings/plan'];

/**
 * Where a notice's button goes: a page in the app ({ to }), the Personal space ({ space: 'personal' }, from "space:personal"), or a
 * secure or mail link ({ link }); anything else goes nowhere (null).
 */
export function noticeTarget(href) {
  const text = String(href ?? '');
  if (text === 'space:personal') return { space: 'personal' };
  if (text.startsWith('/') && !text.startsWith('//')) return { to: text };
  if (/^(https:\/\/|mailto:)\S+$/i.test(text)) return { link: text };
  return null;
}
