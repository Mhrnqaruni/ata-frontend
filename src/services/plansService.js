// Every call about plans and usage (Phase 1.53, SOT-8 and SOT-20.12): the space's plan, allowances and notices in one read,
// the usage history, the check before a big upload, and dismissing a notice. Each answer is read into the app's own shapes here.
// Area: settings

import { cardBrand } from '../utils/cardBrand';
import api from './api';
import { invalidateTeacher, sessionGeneration } from './queryCache';

const num = (value) => (Number.isFinite(value) ? value : null);
const count = (value) => (Number.isFinite(value) ? value : 0);
const text = (value) => (typeof value === 'string' && value ? value : null);
const list = (value) => (Array.isArray(value) ? value : []);

/** The units a plan counts, in the order the Usage page lists them (`other` is the shared daily cap). */
export const UNITS = ['script', 'assessment', 'feedback_document', 'quiz_ai', 'other'];

// ── The plan, allowances and notices (GET /api/plans/me) ─────────────────────────────────────────

function readPlan(row) {
  if (!row || typeof row !== 'object') return null;
  return {
    code: text(row.code) ?? '',
    name: text(row.name) ?? '',
    // trial, early_access, free, active, past_due, owner_given, lapsed, or (an organisation's) ended
    status: text(row.status) ?? 'free',
    source: text(row.payment_source ?? row.source), // none, card, invoice or owner
    interval: row.interval === 'month' || row.interval === 'year' ? row.interval : null,
    pricePence: num(row.price_pence),
    periodEnd: text(row.period_end),
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
    cancelledAt: text(row.cancelled_at),
    refundEligible: Boolean(row.refund_eligible ?? row.within_14_days), // the cancel dialog's "ask us" line
    nextChange: row.next_change ? { plan: text(row.next_change.plan), at: text(row.next_change.at) } : null,
  };
}

// What a trial turns into when it ends: { plan, limit, period }, or null (an organisation's trial has nothing after it).
const readAfter = (row) =>
  row && typeof row === 'object' && text(row.plan)
    ? { plan: text(row.plan), limit: num(row.limit), period: row.period === 'total' ? 'total' : 'month' }
    : null;

/**
 * One allowance, one unit over one period (month, day or total). `left` counts to the included amount for a soft one.
 * The credits row (Phase 1.61, unit "credits") also says when a trial ends (`endsAt`) and what follows it (`after`).
 */
export function readAllowance(row) {
  const limit = num(row?.limit);
  const used = count(row?.used);
  const soft = Boolean(row?.soft);
  return {
    unit: String(row?.unit ?? ''),
    label: text(row?.label),
    period: ['day', 'month', 'total'].includes(row?.period) ? row.period : 'month',
    limit,
    used,
    left: num(row?.left) ?? (limit === null ? null : Math.max(0, limit - used)),
    soft,
    ceiling: soft ? num(row?.ceiling) : null,
    resetsAt: text(row?.resets_at),
    endsAt: text(row?.ends_at),
    after: readAfter(row?.after),
    held: count(row?.held), // units held by work in progress, already part of `used`
  };
}

/** What each action costs in credits, from plans/me's `costs`: { script, feedback_document, quiz_ai, assessment, other }. */
export const readCosts = (row) => Object.fromEntries(UNITS.map((unit) => [unit, num(row?.[unit])]));

/** A one-time allowance: the first class set, or extra units from MySmartTeach. */
export const readGrant = (row) => ({
  unit: String(row?.unit ?? ''),
  kind: text(row?.kind) ?? 'extra',
  left: count(row?.left),
  total: num(row?.total ?? row?.quantity),
  expiresAt: text(row?.expires_at),
});

const SEVERITIES = {
  error: 'error',
  critical: 'error',
  bad: 'error',
  warning: 'warning',
  warn: 'warning',
  success: 'success',
};

/** A notice for the bar: { id, kind, severity, title, body, action: { label, href } | null, dismissible }. */
export const readNotice = (row) => ({
  id: String(row?.id ?? ''),
  kind: String(row?.kind ?? ''),
  severity: SEVERITIES[row?.severity] ?? 'info',
  title: text(row?.title),
  body: text(row?.body ?? row?.message),
  action: text(row?.action?.label) ? { label: row.action.label, href: text(row.action.href) } : null,
  dismissible: row?.dismissible !== false,
});

const readCard = (row) => {
  if (!row?.last4) return null;
  const month = String(row.exp_month ?? '').padStart(2, '0');
  const exp = text(row.exp) ?? (row.exp_month && row.exp_year ? `${month}/${String(row.exp_year).slice(-2)}` : null);
  return { brand: cardBrand(row.brand), last4: String(row.last4), exp };
};

const readSeats = (row) =>
  row ? { total: num(row.total), used: num(row.used), waiting: num(row.waiting), max: num(row.max) } : null;

const readBilling = (row) =>
  row
    ? {
        contactEmail: text(row.contact_email ?? row.billing_contact_email),
        po: text(row.po_number),
        vat: text(row.vat_number),
      }
    : null;

// The units held by work in progress, as a map of unit to quantity, from a list of { unit, quantity } or a map.
function readHeld(held) {
  if (Array.isArray(held)) return Object.fromEntries(held.map((row) => [row?.unit, count(row?.quantity ?? row?.held)]));
  return held && typeof held === 'object' ? held : {};
}

/**
 * The space's plan as the app holds it. Before launch the server says { launched: false } and nothing else is read, so
 * no plan shows anywhere. `payments` is 'off' unless the server says test or live, so a button that could only refuse never
 * shows by mistake. { launched, plan, trialDaysLeft, earlyAccessUntil, payments, creditsOn, costs, pagesPerScript, seats,
 * card, billing, allowances, grants, notices, contact, admins, warnings }. With `creditsOn` the allowances hold one "credits" row.
 */
export function readPlanMe(data) {
  const contact = text(data?.contact);
  const plan = readPlan(data?.plan);
  if (!data || data.launched === false || !plan) return { launched: false, contact };
  const held = readHeld(data.held);
  return {
    launched: true,
    plan,
    trialDaysLeft: num(data.trial_days_left),
    earlyAccessUntil: text(data.early_access_until),
    payments: ['test', 'live'].includes(data.payments) ? data.payments : 'off',
    creditsOn: data.credits_on === true, // this space counts credits (one allowance) instead of units
    costs: readCosts(data.costs),
    pagesPerScript: num(data.pages_per_script), // the owner's setting, 4 to begin with; null until the server sends it
    seats: readSeats(data.seats),
    card: readCard(data.card),
    billing: readBilling(data.billing),
    allowances: list(data.allowances).map((row) => {
      const allowance = readAllowance(row);
      return allowance.held ? allowance : { ...allowance, held: count(held[allowance.unit]) };
    }),
    grants: list(data.grants).map(readGrant),
    notices: list(data.notices)
      .map(readNotice)
      .filter((notice) => notice.id),
    contact,
    admins: list(data.admins).map(String),
    warnings: list(data.warnings).map(String),
  };
}

export const planMeKey = (userId, spaceId) => ['teacher', sessionGeneration(), userId, 'plans', spaceId ?? 'personal'];

/**
 * GET /api/plans/me: for the space this tab works in (the header says which). `spaceId` asks about the teacher's
 * organisation while the tab is in Personal, for the Organisation section's plan line.
 */
export async function getPlanMe({ signal, spaceId } = {}) {
  const { data } = await api.get('/api/plans/me', {
    signal,
    headers: spaceId ? { 'X-MST-Space': spaceId } : undefined,
  });
  return readPlanMe(data);
}

/**
 * Reads the plan, usage and notices again, after something that changes them (a voucher, a dismissal, coming back from
 * Stripe), and with them the offer to bring one's work, which says whether there's a plan.
 */
export const refreshPlan = () => invalidateTeacher(['plans', 'spaceMoves'], false);

// ── The plans page's catalogue (GET /api/plans/catalogue?kind=…, Phase 1.67, SOT-7.3) ─────────────

// One plan: its credits a month (null while credits are off), its marked-scripts limit a month (shown while they're off),
// the seats it includes and the features it leaves out. Prices are never read: the page shows none (D2, D10).
function readCataloguePlan(row) {
  const scripts = list(row?.allowances).find((limit) => limit?.unit === 'script' && limit?.period === 'month');
  return {
    code: text(row?.code) ?? '',
    name: text(row?.name) ?? '',
    credits: num(row?.credits),
    scripts: num(scripts?.limit),
    seatsIncluded: num(row?.seats_included),
    featuresOff: list(row?.features_off).map(String),
  };
}

/** The plans of one kind: [{ code, name, credits, scripts, seatsIncluded, featuresOff }], in the server's order. */
export const readCatalogue = (data) =>
  list(data?.plans)
    .map(readCataloguePlan)
    .filter((plan) => plan.code);

export const catalogueKey = (userId, kind) => ['teacher', sessionGeneration(), userId, 'plans', 'catalogue', kind];

/** GET /api/plans/catalogue?kind=personal|organization: that kind's plans, whichever space this tab works in. */
export async function getCatalogue(kind, { signal } = {}) {
  const { data } = await api.get('/api/plans/catalogue', { params: { kind }, signal });
  return readCatalogue(data);
}

// ── Usage history (GET /api/plans/usage) ─────────────────────────────────────────────────────────

const readUnits = (units) => {
  if (Array.isArray(units))
    return Object.fromEntries(units.map((row) => [row?.unit, count(row?.used ?? row?.quantity)]));
  return Object.fromEntries(
    Object.entries(units && typeof units === 'object' ? units : {}).map(([k, v]) => [k, count(v)])
  );
};

// A month's credits: { total, units: { script: 900, … } }, or null while credits are off and for months before they began.
const readMonthCredits = (row) =>
  row && typeof row === 'object' ? { total: count(row.total), units: readUnits(row.units) } : null;

/**
 * The usage history: { months: [{ month: '2026-11', units: { script: 24, … }, credits: { total, units } | null, days: [{
 * day, scripts }], assessments: [{ id, title, date, scripts }] }] }, newest month first. A month's days and assessments are
 * those of that month; `units` stays the count of each action, `credits` what they cost.
 */
export function readUsage(data) {
  const months = list(data?.months).map((row) => ({
    month: String(row?.month ?? ''),
    units: readUnits(row?.units),
    credits: readMonthCredits(row?.credits),
    days: list(row?.days).map((day) => ({
      day: String(day?.day ?? day?.date ?? ''),
      scripts: count(day?.scripts ?? day?.count),
    })),
    assessments: list(row?.assessments).map((item) => ({
      id: String(item?.id ?? ''),
      title: String(item?.title ?? item?.name ?? ''),
      date: text(item?.date ?? item?.created_at),
      scripts: count(item?.scripts ?? item?.units),
    })),
  }));
  return { months: months.filter((row) => row.month).sort((a, b) => (a.month < b.month ? 1 : -1)) };
}

export const usageKey = (userId, spaceId, months) => [...planMeKey(userId, spaceId), 'usage', months];

/** GET /api/plans/usage?months=12: totals per unit and month, with the days and assessments of each month. */
export async function getUsage({ months = 12 } = {}, { signal } = {}) {
  const { data } = await api.get('/api/plans/usage', { params: { months }, signal });
  return readUsage(data);
}

// A member's credits: { period: 'month' | 'total', used, limit }; the limit is null for a past month. Null while credits are off.
const readMemberCredits = (row) =>
  row && typeof row === 'object'
    ? { period: row.period === 'total' ? 'total' : 'month', used: count(row.used), limit: num(row.limit) }
    : null;

/**
 * Each member's use of one month in an organisation, for its admins: { month, members: [{ id, name, former, units,
 * credits, limits }] }. A former member's past use stays.
 */
export function readOrgUsage(data) {
  return {
    month: String(data?.month ?? ''),
    members: list(data?.members).map((row) => ({
      id: String(row?.user_id ?? row?.id ?? ''),
      name: String(row?.name ?? ''),
      former: Boolean(row?.former ?? (row?.status && row.status !== 'active')),
      units: readUnits(row?.units),
      credits: readMemberCredits(row?.credits),
      // A month limit by unit; null means that unit has no limit, and stays null.
      limits: Object.fromEntries(Object.entries(row?.limits ?? {}).map(([unit, limit]) => [unit, num(limit)])),
    })),
  };
}

/** GET /api/organizations/{id}/usage?month=YYYY-MM (admins only): this month's units for each member. */
export async function getOrgUsage(orgId, month, { signal } = {}) {
  const { data } = await api.get(`/api/organizations/${encodeURIComponent(orgId)}/usage`, {
    params: month ? { month } : {},
    signal,
  });
  return readOrgUsage(data);
}

// ── The check before a big upload, and notices ───────────────────────────────────────────────────

/**
 * POST /api/plans/check: asks whether `quantity` of `unit` fits, without holding anything. It answers 402 PLAN_LIMIT when
 * it doesn't, and api.js opens the limit dialog for that, so the caller only has to stop (error.isPlanLimit). `flow` says
 * which upload asks ('batch', 'manual'), so the dialog can offer to remove scripts. `also` is the ask's other parts, such as
 * { assessment: 1 } for the assessment a marking upload starts, so the server checks the whole ask as the hold will.
 */
export const checkPlan = (unit, quantity, { flow = null, also = null } = {}) =>
  api.post('/api/plans/check', { unit, quantity, ...(also ? { also } : {}) }, { mstPlanFlow: flow }).then(() => true);

/** The notice stays hidden for its period, for this teacher. */
export async function dismissNotice(id) {
  await api.post(`/api/notices/${encodeURIComponent(id)}/dismiss`);
  await refreshPlan();
}
