// End access and Restore early access (Phase 1.67, design §3.10, SOT-6.1–6.2): the two actions on a teacher's page, and
// the End access dialog's rules: the pasted addresses, each row in words, the voucher, the typed count and the body.
// Area: owner

import { count } from '../format.js';
import { STATUS_WORDS, humanise } from '../billing/billingWords.js';
import { whole } from '../billing/planRules.js';
import { cleanReason, reasonProblem } from '../billing/reasonRule.js';
import { toLondonField, ukDay } from '../billing/ukTime.js';

// For a teacher's Personal space, End access replaces End trial (design §3.10): it ends any free access, early access too.
// Restore early access shows only while it would help (D19), which the server says in the plan block.
export const END_ACCESS = {
  key: 'end_access',
  label: 'End access',
  kinds: ['personal'],
  needsLaunch: true,
  danger: true,
  note: 'Ends all their free access, early access too.', // the plain lines say where they go (F9)
};
export const RESTORE_ACCESS = {
  key: 'restore_access',
  label: 'Restore early access',
  kinds: ['personal'],
  needsLaunch: true,
};

// The derived plans End access ends, as the server's ENDABLE: a trial, early access or a plan from MySmartTeach.
const ENDABLE = ['trial', 'early_access', 'owner_given'];

// Whether the server would take one of the two actions on a space with this plan block.
export function accessFits(key, plan) {
  if (key === END_ACCESS.key) return ENDABLE.includes(plan.status);
  return key === RESTORE_ACCESS.key && plan.restore_early_access === true;
}

// Restore's line: until when early access comes back, from Plan settings' end of early access.
export const restoreLine = (endsOn) =>
  endsOn ? `Their early access comes back now, until ${ukDay(endsOn)}.` : 'Their early access comes back now.';

export const MAX_ADDRESSES = 100;
const ADDRESS = /[^\s,;<>()"']+@[^\s,;<>()"']+/g;

// The addresses in pasted text, each once, in lower case as the server matches them. They may be one per line or
// separated by commas, and "Ana Diaz <ana@oak.org>", as a mail app copies it, gives ana@oak.org.
export function addressesIn(text) {
  const found = String(text ?? '').match(ADDRESS) || [];
  return [...new Set(found.map((address) => address.replace(/\.+$/, '').toLowerCase()))];
}

// What is wrong with the list, in words for the field; an empty string when it can be checked.
export function addressesProblem(list) {
  if (!list.length) return 'Add at least one email address.';
  return list.length > MAX_ADDRESSES ? `That's ${list.length} addresses. Check up to ${MAX_ADDRESSES} at a time.` : '';
}

export const teachers = (n) => `${n} ${n === 1 ? 'teacher' : 'teachers'}`;

// The plan a row's teacher is on now, and its end: "Early access until 31 Aug 2027", "Teacher Pro trial until 12 Jan".
export function planNow(row) {
  if (!row.status) return '—';
  const names = {
    early_access: 'Early access',
    trial: row.plan_name ? `${row.plan_name} trial` : 'Trial',
    owner_given: `${row.plan_name || 'A plan'} from MySmartTeach`,
  };
  const name = names[row.status] || row.plan_name || STATUS_WORDS[row.status] || humanise(row.status);
  return row.ends_on ? `${name} until ${ukDay(row.ends_on)}` : name;
}

const OUTCOMES = {
  will_end: 'Ends now',
  no_account: 'No account with this email',
  paid: 'Paid plan: not changed',
};

// What End access does to a row's teacher. Nothing to end is Teacher Free, or, with no plan read (no Personal space, or
// plans not launched yet), just that.
export function outcomeWords(row) {
  if (row.outcome === 'nothing_to_end') return row.status === 'free' ? 'Already on Teacher Free' : 'Nothing to end';
  return OUTCOMES[row.outcome] || humanise(row.outcome);
}

// A row's second line under what happens: a flagged account can't use a voucher (QA Q76).
export const flaggedWords = (row) =>
  row.outcome === 'will_end' && row.no_voucher ? 'No voucher: account flagged' : '';

const RESULTS = {
  ended: 'Ended',
  ended_voucher_emailed: 'Ended · voucher emailed',
  not_ended_email_limit: 'Not ended: email limit',
};
// Why a teacher's access didn't end, from the refusal's code: mostly a plan that changed since the check.
const NOT_ENDED = {
  WRONG_STATE: 'Not ended: their plan changed',
  NOT_LAUNCHED: "Not ended: plans aren't launched",
};

// What happened to one address after the end. `checked` is its row from the check, which words the ones left as they were.
export function resultWords(row, checked) {
  if (row.result === 'not_ended') return NOT_ENDED[row.code] || 'Not ended';
  return RESULTS[row.result] || outcomeWords(checked || { outcome: row.result });
}

// Step 3's line above the results (design §3.10, F9 G9): how many ended, and how many didn't, who are listed first.
export function doneLine(rows) {
  const ended = rows.filter((row) => row.result.startsWith('ended')).length;
  const notEnded = rows.filter((row) => row.result.startsWith('not_ended')).length;
  const rest = notEnded ? ` Not ended for ${teachers(notEnded)}, listed first.` : '';
  return `Ended for ${teachers(ended)}.${rest}`;
}

// "For how long" each teacher's voucher lasts (design §3.10): a week, a month (the default) or other days.
export const VOUCHER_LENGTHS = [
  { value: '7', label: '1 week' },
  { value: '30', label: '1 month' },
  { value: 'other', label: 'Other' },
];
export const MAX_DAYS = 730;
export const START_REASON = 'Access ended by MySmartTeach';
const DATE = /^\d{4}-\d\d-\d\d$/;

// Today in the UK, as "2026-12-14", and the day some days after one.
export const ukToday = (now = new Date()) => toLondonField(now).slice(0, 10);
export function daysAfter(day, days) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// The dialog's starting values: no voucher, or a month's one to use within 30 days, and the reason filled in (SOT-6.4).
export const startValues = (today) => ({
  voucher: false,
  length: '30',
  days: '',
  useBy: daysAfter(today, 30),
  count: '',
  reason: START_REASON,
});

const voucherDays = (values) => (values.length === 'other' ? whole(values.days) : Number(values.length));

// How many voucher emails the end would send: one for each teacher whose access ends, but none to a flagged account.
export const vouchersNeeded = (rows) => rows.filter((row) => row.outcome === 'will_end' && !row.no_voucher).length;

// The line under "Give each a voucher": how many voucher emails can go now (SOT-5.3), and, in red, when the list needs
// more. Nothing when the check didn't say.
export function emailsLine(canGo, needed) {
  if (!Number.isInteger(canGo)) return null;
  const line = `${count(canGo)} voucher ${canGo === 1 ? 'email' : 'emails'} can go now.`;
  if (needed <= canGo) return { text: line, over: false };
  return {
    text: `${line} This list needs ${count(needed)}: end access without vouchers, or split the list.`,
    over: true,
  };
}

export const countProblem = (typed, n) =>
  whole(typed) === n ? '' : `Type ${n}, the number of teachers whose access ends.`;

// What is wrong with the values, by field, given the check's answer; empty when End access can go. `voucher` is set
// when the list needs more voucher emails than can go now: its line says so.
export function endProblems(values, preview, today) {
  const problems = {};
  if (values.voucher) {
    const days = voucherDays(values);
    if (!(days >= 1 && days <= MAX_DAYS)) problems.days = `Choose how many days, from 1 to ${MAX_DAYS}.`;
    if (!DATE.test(values.useBy) || values.useBy < today) problems.useBy = 'Choose today or a later date.';
    if (emailsLine(preview.emails_can_go_now, vouchersNeeded(preview.rows))?.over) problems.voucher = 'over';
  }
  const typed = countProblem(values.count, preview.will_end);
  if (typed) problems.count = typed;
  const reason = reasonProblem(values.reason);
  if (reason) problems.reason = reason;
  return problems;
}

// The end's body for the addresses checked (SOT-6.2): the typed count, each teacher's voucher or none, and the reason.
export const endBody = (emails, values) => ({
  emails,
  confirm_count: whole(values.count),
  voucher: values.voucher ? { days: voucherDays(values), use_by: values.useBy } : null,
  reason: cleanReason(values.reason),
});

// What happens, in plain lines (design §3.10; QA Q38, Q71). The credits line needs Teacher Free's credits, which are
// null while credits are off.
export function happensLines(freeCredits, voucher) {
  const credits = Number.isInteger(freeCredits)
    ? `This month's AI use so far counts against Teacher Free's ${count(freeCredits)} credits, so some may have to wait until the 1st.`
    : '';
  const untold = voucher ? '' : "They won't be told. Give each a voucher to email them.";
  return ['Their access ends now and they move to Teacher Free. Their work stays.', credits, untold].filter(Boolean);
}
