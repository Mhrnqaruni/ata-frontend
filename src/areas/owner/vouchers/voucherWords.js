// The Vouchers tab's words (Phase 1.67, design.md §3.6–3.8, §5.3): the list, New voucher, a voucher's page, Edit and
// Switch off, and the ready message to copy. A voucher's facts become words here, so a test can read them.
// Area: owner

import { count, fullDay } from '../format.js';

export const VOUCHERS = {
  title: 'Vouchers',
  subtitle: 'Codes that give a teacher or an organisation a plan for a set time.',
  make: 'New voucher',
  search: 'Code or note',
  showEndAccess: 'Show vouchers from End access', // T1
  emptyTitle: 'No vouchers yet',
  emptyText: 'Make one to give a teacher or an organisation a plan for a set time.',
  none: 'No vouchers yet.',
  noMatch: 'No voucher matches.',
  columns: { code: 'Code', gives: 'Gives', used: 'Used', useBy: 'Use by', state: 'State', made: 'Made' },
};

// A voucher's state, decided by the server's clock (design.md §8.3). Only "Can be used" has a colour.
export const STATE_WORDS = {
  usable: 'Can be used',
  off: 'Switched off',
  used_up: 'Used up',
  expired: 'Past its date',
};

// "1 day", "30 days", "1,000 uses".
const plural = (n, one) => `${count(n)} ${n === 1 ? one : `${one}s`}`;
export const daysWords = (days) => plural(days, 'day');

// The list's Gives cell: "Teacher Pro · 30 days", then "Personal" or "Organisation · 5 seats" under it.
export const givesLine = (voucher) => `${voucher.plan_name} · ${daysWords(voucher.days)}`;
export const forLine = (voucher) =>
  voucher.kind === 'organization' ? `Organisation · ${plural(voucher.seats, 'seat')}` : 'Personal';
// "3 of 10".
export const usedWords = (voucher) => `${count(voucher.uses)} of ${count(voucher.max_uses)}`;
// "31 Dec 2026", always with its year, or "No end date".
export const endDateWords = (useBy) => (useBy ? fullDay(useBy) : 'No end date');

// A code anywhere outside the page itself, such as the browser tab's title: "AB******", as the server masks it (SOT-5.2).
export const maskCode = (code) => `${String(code ?? '').slice(0, 2)}******`;

// A voucher's page: Gives carries the seats too, for an organisation.
export const givesFact = (voucher) =>
  voucher.kind === 'organization' ? `${givesLine(voucher)} · ${plural(voucher.seats, 'seat')}` : givesLine(voucher);
export const forFact = (voucher) => (voucher.kind === 'organization' ? 'Organisation' : 'Personal');

export const PAGE = {
  title: 'Voucher',
  copyCode: 'Copy code',
  copyMessage: 'Copy message',
  send: 'Send by email',
  edit: 'Edit',
  switchOff: 'Switch off',
  switchOn: 'Switch on',
  copied: 'Copied',
  copyFailed: "Couldn't copy it. Select it and copy it by hand.",
  facts: {
    gives: 'Gives',
    for: 'For',
    used: 'Used',
    useBy: 'Use by',
    made: 'Made',
    note: 'Note',
  },
  uses: 'Uses',
  noUses: 'No one has used this voucher yet.',
  deleted: 'Deleted account',
  personal: 'Personal',
  columns: { teacher: 'Teacher', where: 'Where', usedOn: 'Used on', givenUntil: 'Given until' },
};

export const SWITCH_OFF = {
  title: (code) => `Switch off ${code}?`,
  // People who used it keep their plan; End access is the way to end it (SOT-5.1, QA Q32). Its unsent emails go (Q84).
  body: (waiting) =>
    "Nobody can use it until you switch it on again. People who already used it keep their access until it ends. To end someone's access, use End access." +
    (waiting ? ' Emails not sent yet are cancelled.' : ''),
  confirm: 'Switch off',
  busy: 'Switching off…',
};

// The message the owner pastes into their own email (SOT-5.3): the code, its link and its use-by date.
export function readyMessage(voucher, app) {
  const by = voucher.use_by ? ` by ${fullDay(voucher.use_by)}` : '';
  return `Here's your MySmartTeach voucher: ${voucher.code}. Use it at ${app}/plans#voucher=${voucher.code}${by}.`;
}

// New voucher (design.md §3.7): labels, hints, buttons and each field's problem.
export const FORM = {
  title: 'New voucher',
  gives: 'Gives',
  givesPro: 'Teacher Pro, for one teacher',
  givesDepartment: 'Department plan, for an organisation',
  givesSchool: 'School plan, for an organisation',
  seats: 'Seats',
  seatsHint: 'Only an admin of the organisation can use it. Seats never go below the people already in it.',
  period: 'For how long',
  oneDayHint: 'Until the end of tomorrow, UK time.',
  days: 'Days',
  daysHint: 'From 1 to 730.',
  uses: 'How many uses',
  usesHint: 'Each teacher or organisation can use it once.',
  useBy: 'Use by',
  useByHint: 'After this date the code stops working. Leave it empty for no end date.',
  code: 'Code',
  length: 'Code length', // T7
  lengthHint: '8 is the safest. Choose 6 only for a few uses and a short use-by date.',
  start: 'Code starts with (optional)', // U4: not a start date
  // The example fits the length chosen: up to 3 characters for 8, 2 for 7 and 1 for 6.
  startHint: (most) => `For example ${'MPS'.slice(0, most)}. The rest is random.`,
  note: 'Note (optional)',
  noteHint: 'Only you see this.',
  cancel: 'Cancel',
  make: 'Make voucher',
  making: 'Making…',
  made: 'Voucher made',
  daysProblem: 'Choose how many days, from 1 to 730.',
  usesProblem: 'Uses must be 1 or more.',
  endDateProblem: 'Choose today or a later date, or leave it empty.',
  seatsProblem: 'Seats must be 1 or more.',
  startLong: (most) => `Use up to ${most} ${most === 1 ? 'letter or digit' : 'letters or digits'}.`,
  startMisread: "Codes don't use 0, O, 1, I, L or U, so they can't be misread.",
};

// The box above the buttons: "Gives Teacher Pro for 30 days · 1 use · use by 13 Jan 2027".
export function summaryLine({ plan, organisation, seats, days, uses, useBy }) {
  const what = organisation
    ? `the ${plan} plan for ${daysWords(days)}, with ${plural(seats, 'seat')}`
    : `${plan} for ${daysWords(days)}`;
  return `Gives ${what} · ${plural(uses, 'use')} · ${useBy ? `use by ${fullDay(useBy)}` : 'no end date'}`;
}

// Edit (design.md §3.8): uses never go below the uses so far, as the server words it.
export const EDIT = {
  title: (code) => `Edit ${code}`,
  save: 'Save',
  saving: 'Saving…',
  saved: 'Voucher saved',
  fewer: (uses) =>
    `It's been used ${uses === 1 ? 'once' : `${count(uses)} times`}, so it can't be fewer than ${count(uses)}.`,
};
