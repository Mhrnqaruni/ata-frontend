// What the plan card shows for each state (Phase 1.53, design §3.4, §3.11, §0): the title, a chip for a state that isn't normal,
// lines and buttons. With payments off no button shows and the card says why; Choose a plan is next phase (S12). Pure, so tested.
// Area: settings

import { CREDITS, creditDate, creditEnd } from './creditWords';
import { earlyEnd, trialDays, ukDate, ukEndDate } from './dates';
import { creditsRow } from './meters';
import { ORG_PLAN, PLAN } from './planWords';
import { MENU } from './words';

/** £79.00, or £1,745 with `trim` for a whole number of pounds. */
export function money(pence, { trim = false } = {}) {
  const pounds = pence / 100;
  const digits = trim && Number.isInteger(pounds) ? 0 : 2;
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: digits,
    maximumFractionDigits: 2,
  }).format(pounds);
}

/** "Teacher Pro" is "Pro" in a sentence. */
export const shortName = (name) => String(name ?? '').replace(/^Teacher /, '') || 'this plan';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Whether the 14-day refund window is open (design §0, DA2). The server may say so (`refundEligible`); without it, a yearly
 * plan's window is the first 14 days of its period, which a purchase and each yearly renewal start. A monthly plan has no
 * window the app can see.
 */
export function refundWindow(plan, now = Date.now()) {
  if (plan.refundEligible) return true;
  const end = new Date(plan.periodEnd ?? NaN);
  if (plan.interval !== 'year' || Number.isNaN(end.getTime())) return false;
  const start = new Date(end);
  start.setUTCFullYear(end.getUTCFullYear() - 1);
  return now >= start.getTime() && now - start.getTime() <= 14 * DAY;
}

// The actions each state would have, by id. Only these can be built now; "choose" waits for card payments.
const BUILT = new Set(['change', 'cancel', 'keep', 'updateCard', 'manage']);
const PAID = ['active', 'past_due'];

const act = (id, label, variant = 'contained') => ({ id, label, variant });

/**
 * The plan's own buttons while payments are on, then the two ways to the plans page (Phase 1.67, SOT-7.1, design §3.3
 * and §3.4): "See plans", and "Use a voucher", which a paid plan hides because it could only refuse (QA Q90). A paused
 * organisation leads with the voucher. "See plans" is contained only when the card has no button of its own.
 */
function withWaysIn(card, me) {
  const own = me.payments === 'off' ? [] : card.actions.filter((action) => BUILT.has(action.id));
  const status = me.plan.status;
  const paused = status === 'ended';
  const lead = paused || own.length ? 'outlined' : 'contained';
  const see = act('seePlans', PLAN.actions.seePlans, lead);
  const voucher = act('voucher', PLAN.actions.voucher, paused ? 'contained' : 'outlined');
  let ways = [see, voucher];
  if (PAID.includes(status)) ways = [see];
  else if (paused) ways = [voucher, see];
  return { ...card, actions: [...own, ...ways], note: null };
}

// The first month allowance's reset date: when "Allowances reset on 1 Dec" is.
const resetDate = (me, now) => ukDate(me.allowances.find((a) => a.period === 'month' && a.resetsAt)?.resetsAt, now);

// The words and buttons for a Personal plan, before the payments filter.
function personal(me, now) {
  const { plan } = me;
  const name = plan.name || 'Teacher Free';
  const price = plan.pricePence === null ? null : money(plan.pricePence);
  const end = ukEndDate(plan.periodEnd, now); // the day it closes: a plan that ends at 00:00 on 25 Dec ends on 24 Dec
  const renews = ukDate(plan.periodEnd, now); // a renewal happens at that instant, so it is that day's
  if (plan.status === 'trial') {
    return {
      title: name,
      chip: { label: PLAN.chips.trial, tone: 'accent' },
      lines: [PLAN.trialDays(trialDays(me, now), end), PLAN.trialThen].filter(Boolean),
      actions: [act('choose', PLAN.actions.choose)],
    };
  }
  if (plan.status === 'early_access') {
    const until = ukEndDate(earlyEnd(me), now);
    return {
      title: name,
      chip: { label: PLAN.chips.early, tone: 'accent' },
      lines: [PLAN.early(until)],
      actions: [],
    };
  }
  if (plan.status === 'owner_given') {
    return {
      title: name,
      chip: { label: PLAN.chips.given, tone: 'neutral' },
      lines: [end ? PLAN.givenUntil(end) : PLAN.givenNoEnd],
      actions: [],
    };
  }
  if (plan.status === 'past_due') {
    return {
      title: name,
      chip: { label: PLAN.chips.failed, tone: 'warn' },
      lines: [price ? PLAN.failed(price) : PLAN.failedNoPrice],
      actions: [act('updateCard', PLAN.actions.updateCard)],
    };
  }
  if (plan.status === 'active') {
    if (plan.cancelAtPeriodEnd) {
      const cancelled = ukDate(plan.cancelledAt, now);
      return {
        title: name,
        chip: { label: PLAN.ends(end), tone: 'neutral' },
        lines: [cancelled ? PLAN.cancelledOn(cancelled) : PLAN.cancelled],
        actions: [act('keep', PLAN.actions.keepPro)],
      };
    }
    const invoice = plan.source === 'invoice'; // set up by the owner, so there is nothing to change here
    const line =
      price === null ? '' : plan.interval === 'month' ? PLAN.perMonth(price, renews) : PLAN.perYear(price, renews);
    return {
      title: name,
      chip: null,
      lines: [invoice ? (price === null ? PLAN.invoice : PLAN.invoiceYear(price, renews)) : line].filter(Boolean),
      actions: invoice
        ? []
        : [act('change', PLAN.actions.change, 'outlined'), act('cancel', PLAN.actions.cancel, 'text')],
    };
  }
  const reset = resetDate(me, now);
  return {
    title: name,
    chip: null,
    lines: [reset ? PLAN.freeResets(reset) : PLAN.free],
    actions: [act('choose', PLAN.actions.choose)],
  };
}

// With credits on (Phase 1.61, design §3.8) only the allowance line changes: "8,000 credits a month · credits renew on 1 January",
// or "2,000 credits for your trial · ends 6 January". Today's other lines stay, the free plan's "Allowances reset on" goes (the credits
// line says when they renew), and the card links to Usage.
function withCredits(card, me, now) {
  const row = creditsRow(me);
  if (!row) return card;
  const allowance =
    row.period === 'total'
      ? CREDITS.planTrial(row.limit, creditEnd(row.endsAt, now))
      : CREDITS.planMonth(row.limit, creditDate(row.resetsAt, now));
  const reset = resetDate(me, now);
  const kept = reset ? card.lines.filter((line) => line !== PLAN.freeResets(reset)) : card.lines;
  const lines = [...(kept.length ? kept : [PLAN.free]), allowance];
  return { ...card, lines, link: { label: CREDITS.seeUsage, to: '/settings/usage' } };
}

/**
 * The Personal plan card: { title, chip: { label, tone } | null, lines, actions: [{ id, label, variant }], note }.
 * `me` is plansService.readPlanMe's answer after launch. While payments are off, its buttons are the ways to the plans
 * page (withWaysIn).
 */
export function personalCard(me, now = Date.now()) {
  return withWaysIn(withCredits(personal(me, now), me, now), me);
}

/**
 * The card in an organisation's space on Settings → Plan and billing: the teacher's seat, not their own billing.
 * An admin also gets Open organisation settings.
 */
export function seatCard(me, { organisation, admin }) {
  const chips = { trial: PLAN.chips.trial, ended: PLAN.chips.paused, owner_given: PLAN.chips.given };
  const tones = { trial: 'accent', ended: 'bad', owner_given: 'neutral' };
  const status = me.plan.status;
  return {
    title: PLAN.orgPlan(me.plan.name),
    chip: chips[status] ? { label: chips[status], tone: tones[status] } : null,
    lines: [PLAN.seat(organisation)],
    actions: admin ? [act('openOrg', PLAN.actions.openOrg, 'outlined')] : [],
    note: null,
  };
}

// An organisation's own page card (design §3.11), before the payments filter.
function organisation(me, now) {
  const { plan, seats } = me;
  const total = seats?.total ?? 0;
  const end = ukEndDate(plan.periodEnd, now);
  const renews = ukDate(plan.periodEnd, now);
  const title = plan.name ? PLAN.orgPlan(plan.name) : 'Plan'; // "School plan": the page's own title is the school's name
  if (plan.status === 'trial') {
    return {
      title,
      chip: { label: PLAN.chips.trial, tone: 'accent' },
      lines: [ORG_PLAN.trial(trialDays(me, now), total), ORG_PLAN.trialThen],
      actions: [act('choose', PLAN.actions.choose)],
    };
  }
  if (plan.status === 'ended') {
    return {
      title: MENU.ended,
      chip: null,
      lines: [ORG_PLAN.paused],
      actions: [act('choose', PLAN.actions.choose)],
    };
  }
  if (plan.status === 'owner_given') {
    return {
      title,
      chip: { label: PLAN.chips.given, tone: 'neutral' },
      lines: [ORG_PLAN.given(total, end)],
      actions: [],
    };
  }
  if (plan.status === 'past_due') {
    return {
      title,
      chip: { label: PLAN.chips.failed, tone: 'warn' },
      lines: [ORG_PLAN.failed],
      actions: [act('updateCard', PLAN.actions.updatePayment)],
    };
  }
  if (plan.cancelAtPeriodEnd) {
    return {
      title,
      chip: { label: PLAN.ends(end), tone: 'neutral' },
      lines: [ORG_PLAN.cancelled],
      actions: [act('keep', PLAN.actions.keepPlan)],
    };
  }
  if (plan.source === 'invoice') {
    return { title, chip: null, lines: [ORG_PLAN.byInvoice(me.billing?.po, renews)], actions: [] };
  }
  const price = plan.pricePence === null ? null : money(plan.pricePence, { trim: true });
  return {
    title,
    chip: null,
    lines: [price ? ORG_PLAN.byCard(total, renews, price) : `${total} seats`],
    actions: [act('manage', PLAN.actions.manage, 'outlined')],
  };
}

/** An organisation's plan card for its admins (design §3.11); the same shape as personalCard's. */
export function organisationCard(me, now = Date.now()) {
  const card = organisation(me, now);
  const credits = creditsRow(me);
  // "8,000 credits a month for each teacher" (design §3.3, SOT-9): the school's plan, for a plan that is running
  if (credits?.period === 'month' && credits.limit > 0 && me.plan.status !== 'ended') {
    card.lines = [...card.lines, CREDITS.perTeacher(credits.limit)];
  }
  return withWaysIn(card, me);
}

/** Where a way to the plans page goes: See plans to /plans, Use a voucher to its box; null for any other action. */
export const plansPathFor = (id) => ({ seePlans: '/plans', voucher: '/plans#voucher' })[id] ?? null;

/** Which Stripe page an action opens: the card's own flow, or the portal's home for everything else. */
export const portalFlowFor = (id) => (id === 'updateCard' ? 'card' : null);
