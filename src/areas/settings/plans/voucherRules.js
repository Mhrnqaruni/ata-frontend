// What the voucher box says (Phase 1.67, design §3.2 and §5.2): the hint, the words under the field for each refusal,
// what a voucher gives (the check's answer), and the done step's title and line. Pure, so every message is tested.
// Area: settings

import { ukDateYear, ukEndDateYear } from '../dates';
import { REFUSED, VOUCHER } from './voucherWords';

// "14 Jan 2027". The server sends UK days ("2027-01-14"), which are that day; an instant would close the day before it.
const endDay = (value) => (value ? ukEndDateYear(value) : '');
const onDay = (value) => (value ? ukDateYear(value) : '');

// The values beside a refusal's code are lane 1's (S2.3): space_name, plan_name, until, use_by and usable_from are UK
// days or names; ALREADY_USED says `by` "you" or "organization". A personal voucher's own repeat is a 200, not a refusal.

// D17: keep the voucher for after early access, or say it isn't needed when its use-by day comes first (UK days compare
// as text).
function earlyAccess(values) {
  const { until, use_by: useBy } = values;
  if (until && useBy && useBy <= until) return REFUSED.earlyNotNeeded(endDay(until), endDay(useBy));
  return REFUSED.earlyKeep(endDay(until), endDay(useBy));
}

// "{space} already has a paid plan": the Personal space has no name of its own, so it's "Your Personal space".
function paidSpace(values, context) {
  if (context.personalId && values.space_id === context.personalId) return VOUCHER.personalSpace;
  return values.space_name || VOUCHER.thisSpace;
}

// 429 says its window in Retry-After (60 or 3600), which the browser hides from another host's API (CORS doesn't expose
// it), so the server's own sentence decides then.
const inAnHour = (refusal) =>
  refusal.retryAfter != null ? refusal.retryAfter > 60 : /hour/i.test(refusal.detail ?? '');

const MESSAGES = {
  VOUCHER_INVALID: () => REFUSED.invalid,
  VOUCHER_EXPIRED: (values) => REFUSED.expired(endDay(values.use_by || values.valid_until)),
  VOUCHER_OFF: () => REFUSED.off,
  VOUCHER_USED_UP: () => REFUSED.usedUp,
  VOUCHER_ALREADY_USED: (values) =>
    values.by === 'organization' ? REFUSED.usedByOrg(values.space_name) : REFUSED.usedByYou(values.space_name),
  // Sent with a chosen space, it's that space that can't take it now (SOT-4.5, B1's rule)
  VOUCHER_WRONG_SPACE: (values, context) => (context.sentSpace ? REFUSED.notThatSpace : REFUSED.wrongSpace),
  ADMIN_ONLY: (values, context) => REFUSED.adminOnly(values.space_name || context.org),
  VOUCHER_NO_PERSONAL_SPACE: () => REFUSED.noPersonal,
  SPACE_ACCESS_ENDED: () => REFUSED.noPersonal,
  VOUCHER_ACCOUNT_CHECK: () => REFUSED.accountCheck,
  VOUCHER_EARLY_ACCESS: earlyAccess,
  VOUCHER_PAID_PLAN: (values, context) => REFUSED.paidPlan(paidSpace(values, context)),
  VOUCHER_PLAN_DIFFERS: (values, context) =>
    REFUSED.planDiffers(values.space_name || context.org, values.plan_name, endDay(values.until)),
  VOUCHER_TOO_FAR: (values) => REFUSED.tooFar(values.plan_name, endDay(values.until), onDay(values.usable_from)),
  VOUCHER_BUSY: () => REFUSED.busy,
  VOUCHER_NOT_YET: () => REFUSED.notYet,
  // 60 seconds for the minute's limit, 3600 for the hour's (SOT-4.6)
  TOO_MANY: (values, context, refusal) => (inAnHour(refusal) ? REFUSED.tooManyHour : REFUSED.tooManyMinute),
};

/**
 * The words under the field for a refused check or use (design §5.2): { tone: 'error' | 'neutral', text }, or
 * { tone, before, link, after } where the link is Contact us. `refusal` is vouchersService.readRefusal's; `context` is
 * { org: the tab's organisation's name ('' in Personal), personalId: the Personal space's id, sentSpace: whether a
 * chosen space was sent }. A code the box doesn't know shows the server's own sentence; no answer at all shows "We
 * couldn't check your code."
 */
export function refusalMessage(refusal, { org = '', personalId = null, sentSpace = false } = {}) {
  const words = MESSAGES[refusal?.code];
  if (words) return words(refusal.values ?? {}, { org, personalId, sentSpace }, refusal);
  if (refusal?.detail && refusal.code !== 'FAILED') return { tone: 'error', text: refusal.detail };
  return REFUSED.failed;
}

/** An empty press (design §3.2): nothing but spaces and dashes, so nothing is sent. */
export const blankCode = (code) => String(code ?? '').replace(/[^A-Za-z0-9]/g, '') === '';

/**
 * The hint under "Have a voucher?", or null: in an organisation's space where a voucher goes (design §5.1), in Personal that
 * a plan there doesn't count where the classes are. `classes`: the organisation that has them all (classesIn), or ''.
 */
export function hintFor(space, classes = '') {
  if (!space?.id) return VOUCHER.hintPersonal(classes) || null;
  return space.admin ? VOUCHER.hintAdmin(space.name, classes) : VOUCHER.hintMember(classes);
}

/**
 * What a voucher gives (design §3.2 step 2): { title, lines, choices }. The lines say where and until when, then the days
 * kept or the seats, and last whose account. `choices` lists the organisations it can go to when there's more than one.
 */
export function answerView(answer) {
  const organisation = answer.kind === 'organization';
  const until = endDay(answer.endsOn);
  const lines = [organisation ? VOUCHER.toOrg(answer.spaceName, until) : VOUCHER.toPersonal(until)];
  if (answer.keptDays > 0) {
    lines.push(answer.replaces === 'trial' ? VOUCHER.keptTrial(answer.keptDays) : VOUCHER.keptGiven(answer.keptDays));
  }
  if (Number.isFinite(answer.seats) && Number.isFinite(answer.seatsFree)) {
    lines.push(answer.seatsFree > 0 ? VOUCHER.seats(answer.seats, answer.seatsFree) : VOUCHER.seatsFull(answer.seats));
  }
  if (answer.account.name || answer.account.email) {
    lines.push(VOUCHER.signedInAs(answer.account.name, answer.account.email));
  }
  const choices = organisation ? answer.targets.filter((target) => !target.personal && target.spaceId) : [];
  return {
    title: VOUCHER.offer(answer.planName, answer.days, organisation),
    lines,
    choices: choices.length > 1 ? choices : [],
  };
}

/**
 * Done (design §3.2 step 3, §5.2): { title, line }. The title is the result, never "Voucher used". `inOrganisation` says
 * the tab is in an organisation's space, where a personal voucher still goes to the Personal space.
 */
export function doneView(result, { inOrganisation = false } = {}) {
  const until = endDay(result.endsOn);
  let title = VOUCHER.doneNew(result.planName, until);
  if (result.kind === 'organization') title = VOUCHER.doneOrg(result.spaceName, result.planName, until);
  else if (inOrganisation) title = VOUCHER.doneFromOrg(result.planName, until);
  else if (result.keptDays > 0) title = VOUCHER.doneLonger(result.planName, until);
  let line = null;
  if (result.repeat) line = result.usedOn ? VOUCHER.usedOn(onDay(result.usedOn)) : null;
  else if (result.keptDays > 0 && result.days > 0) line = VOUCHER.added(result.days);
  return { title, line };
}
