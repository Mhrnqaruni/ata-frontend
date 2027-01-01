// What the plans page shows (Phase 1.67, design §3.1, §4 and §5.1): the sentence under the title, then the three cards in
// the space's order, each with its number, its one action and its note, and which card is yours. Pure, so tested.
// Area: settings

import { figure } from '../creditWords';
import { earlyEnd, ukEndDateYear } from '../dates';
import { CARDS, PLANS } from './plansWords';

const FREE = ['free', 'lapsed']; // a Personal plan that has ended is Teacher Free again
const PAID = ['active', 'past_due'];

/** "Enough to mark about 800 scripts": the credits over one script's cost, down to a multiple of 10; 0 when unknown. */
export function scriptsFor(credits, cost) {
  if (!Number.isFinite(credits) || !Number.isFinite(cost) || cost <= 0) return 0;
  return Math.floor(credits / cost / 10) * 10;
}

// "8,000", or "8,000 to 10,000" when the plans differ (design §3.1: Department and School).
function spread(values) {
  const low = Math.min(...values);
  const high = Math.max(...values);
  return low === high ? figure(low) : CARDS.range(figure(low), figure(high));
}

// A card's big number: credits a month, or the marked-scripts limit while credits are off; null when neither is known.
function allowance(plans, creditsUnit) {
  const credits = plans.map((plan) => plan.credits).filter(Number.isFinite);
  if (credits.length) return { value: spread(credits), unit: creditsUnit, credits: Math.min(...credits) };
  const scripts = plans.map((plan) => plan.scripts).filter(Number.isFinite);
  return scripts.length ? { value: spread(scripts), unit: CARDS.scriptsMonth, credits: null } : null;
}

// "Not included: …" when a plan of the card leaves a feature out; every plan has every tool today.
function offLine(plans) {
  const off = [...new Set(plans.flatMap((plan) => plan.featuresOff))].map((code) => code.replace(/_/g, ' '));
  return off.length ? CARDS.notIncluded(off.join(', ')) : null;
}

// One of the Personal kind's cards: Free (`teacher_free`) or Personal (`teacher_pro`), from the catalogue's plan.
function personalTile(id, plan, costs) {
  const plans = plan ? [plan] : [];
  const number = allowance(plans, CARDS.credits);
  const scripts = scriptsFor(number?.credits, costs?.script);
  return {
    id,
    ...CARDS[id],
    number,
    gets: scripts > 0 ? CARDS.scripts(figure(scripts)) : null,
    action: id === 'free' ? 'freeForGood' : 'contact',
    note: id === 'free' ? null : { text: CARDS.personalNote },
    off: offLine(plans),
    chip: null,
    current: false,
  };
}

function organizationTile(plans) {
  const seats = plans.map((plan) => plan.seatsIncluded).filter(Number.isFinite);
  return {
    id: 'organization',
    ...CARDS.organization,
    number: allowance(plans, CARDS.creditsEach),
    gets: seats.length ? CARDS.seats(Math.min(...seats)) : null,
    action: 'quote',
    note: { ...CARDS.pilot, to: 'pilot' },
    off: offLine(plans),
    chip: null,
    current: false,
  };
}

const yours = (tile, note) => ({ ...tile, chip: { label: CARDS.yours, tone: 'accent' }, current: true, note });

// A Personal plan's state: Free when it is Teacher Free or has ended, otherwise its status (trial, early_access, …).
const personalState = (plan) => (FREE.includes(plan.status) || plan.code === 'teacher_free' ? 'free' : plan.status);

// The current Personal card's note: what its button, Contact us, is for, with the plan's end (design §3.1). Paid by
// invoice, it's to renew; with no end, there's no note.
function keepNote(state, me) {
  const { plan } = me;
  if (PAID.includes(state) && !plan.cancelAtPeriodEnd) return CARDS.renew;
  const end = ukEndDateYear(state === 'early_access' ? earlyEnd(me) : plan.periodEnd);
  return end ? CARDS.keep(end) : null;
}

function personalSentence(me, state) {
  const { plan } = me;
  const name = plan.name || CARDS.personal.name;
  const end = ukEndDateYear(plan.periodEnd);
  if (state === 'free') return PLANS.free(plan.name || CARDS.free.name);
  if (state === 'trial') return PLANS.trial(name, end);
  if (state === 'early_access') return PLANS.early(name, ukEndDateYear(earlyEnd(me)));
  if (PAID.includes(state) && !plan.cancelAtPeriodEnd) return PLANS.paid(name, end);
  return PLANS.given(name, end); // from MySmartTeach (given or a voucher), or a paid plan that won't renew
}

function organizationSentence(me, org, admin) {
  const { plan } = me;
  const end = ukEndDateYear(plan.periodEnd);
  if (plan.status === 'ended') return admin ? PLANS.pausedAdmin(org) : PLANS.pausedMember(org);
  if (plan.status === 'trial') return PLANS.orgTrial(org, plan.name, end);
  return PLANS.org(org, plan.name, end);
}

// The organisation's note for its admins, by the Personal card's rule (design §3.1, L5): paid by invoice, to add teachers
// or renew; on a trial, from MySmartTeach or a voucher, to keep the plan after its end; with no end, to add teachers.
function orgNote(plan) {
  if (PAID.includes(plan.status) && !plan.cancelAtPeriodEnd) return CARDS.orgRenew;
  const end = ukEndDateYear(plan.periodEnd);
  return end ? CARDS.orgKeep(plan.name || CARDS.organization.name, end) : CARDS.orgAdd;
}

// The organisation's own card in its space: yours, or paused (D18); a member sees who looks after it in the button's place.
function organizationYours(tile, me, admin) {
  const member = admin ? {} : { action: 'admins', note: null };
  if (me.plan.status === 'ended') {
    return {
      ...tile,
      chip: { label: CARDS.paused, tone: 'bad' },
      note: { ...CARDS.voucher, to: 'voucher' },
      ...member,
    };
  }
  return { ...yours(tile, { text: orgNote(me.plan) }), ...member };
}

// The header's "Use a voucher" (design §3.1): hidden (null) on a paid plan, where a voucher could only be refused
// (SOT-7.1); contained for a paused organisation's admins, where it's the fast way to get going (K2); else outlined.
function voucherAction(plan, admin) {
  if (PAID.includes(plan.status)) return null;
  return admin && plan.status === 'ended' ? 'contained' : 'outlined';
}

/**
 * The page's view: { subtitle, cards: [{ id, title, name, who, number: { value, unit } | null, gets, action, note, off,
 * chip, current }], box }. `me` is plansService.readPlanMe's answer ({ launched: false } before launch), `personal` and
 * `organization` the catalogue's plans of each kind, and `space` { id, name, admin } for the tab's space (id null in
 * Personal). In an organisation's space its card comes first. `box` says whether the voucher box shows: not before launch.
 * `voucherAction` is the header's "Use a voucher" button's variant, 'contained' or 'outlined', or null when it's hidden:
 * before launch and on a paid plan.
 * `action` is 'freeForGood', 'contact', 'quote' or 'admins'; a note is { text } or a link's { before, link, after, to }.
 * `classes`, the organisation that has all their classes, or '': the page says once that a plan for Personal doesn't count there.
 */
export function plansView({ me, personal = [], organization = [], space = {}, classes = '' }) {
  const byCode = (code, index) => personal.find((plan) => plan.code === code) ?? personal[index];
  const costs = me?.launched ? me.costs : null;
  let free = personalTile('free', byCode('teacher_free', 0), costs);
  let pro = personalTile('personal', byCode('teacher_pro', 1), costs);
  let org = organizationTile(organization);
  if (!me?.launched) return { subtitle: PLANS.soon, cards: [free, pro, org], box: false, voucherAction: null };

  if (space.id) {
    const admin = Boolean(space.admin);
    org = organizationYours(org, me, admin);
    // Free and Personal say whose they are, so a teacher here doesn't read them as the school's plans (design §3.1, K3).
    const own = CARDS.ownSpace;
    const proNote = classes ? `${own} ${CARDS.notHere(classes)}` : own;
    const cards = [org, { ...free, note: { text: own } }, { ...pro, note: { text: proNote } }];
    const subtitle = organizationSentence(me, space.name, admin);
    // The header's action is for admins only: a member's voucher goes to their Personal space, so it wouldn't unpause
    // the school (S4, design §3.1). The box stays at the page's end, and the email's link still fills it.
    return { subtitle, cards, box: true, voucherAction: admin ? voucherAction(me.plan, admin) : null };
  }
  const state = personalState(me.plan);
  if (state === 'free') free = yours(free, null);
  else {
    // Only while the plan is Teacher Pro does the Free card say what happens when it ends (design §3.1, Review E2).
    free = { ...free, note: { text: CARDS.freeNote } };
    const note = keepNote(state, me);
    pro = yours(pro, note ? { text: note } : null);
  }
  const sentence = personalSentence(me, state);
  return {
    subtitle: classes ? `${sentence} ${PLANS.notThere(classes)}` : sentence,
    cards: [free, pro, org],
    box: true,
    voucherAction: voucherAction(me.plan),
  };
}
