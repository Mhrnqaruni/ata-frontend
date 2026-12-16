// Send by email (Phase 1.67, S5.2; design.md §3.9, §5.3; SOT-5.3): its words, the addresses read from the field, the
// room under the daily cap, and why a voucher can't be emailed now. The server checks each address and says why it skips.
// Area: owner

import { count } from '../format.js';

export const MOST_PER_SEND = 100; // one send takes 1 to 100 addresses (SOT-5.1)

const people = (n) => `${count(n)} ${n === 1 ? 'person' : 'people'}`;

export const SEND = {
  title: (code) => `Email voucher ${code}`,
  field: 'Email addresses',
  hint: (room) => `One per line, or separated by commas. Up to ${count(room)} now.`,
  what: "They'll get an email with the code and a button to use it.",
  // Who to send to (SOT-5.3, QA Q29).
  who: 'Send only to people who asked for a voucher, or whom you already work with.',
  moreThanLeft: (left, n) =>
    left === 1
      ? `1 use is left, and you're sending to ${people(n)}. The first to use it gets the plan.`
      : `${count(left)} uses are left, and you're sending to ${people(n)}. The first ${count(left)} to use it get the plan.`,
  send: (n) => (n ? `Send to ${people(n)}` : 'Send'),
  sending: 'Sending…',
  empty: 'Add at least one email address.',
  // The box takes at most as many addresses as can go now (QA Q86).
  tooMany: (n, room) => `That's ${count(n)} addresses. Up to ${count(room)} can go now.`,
  sent: (n) => `Sent to ${people(n)}.`,
  // The heading over the skipped addresses, so they don't read as the recipients (T4).
  notSent: (n) => `Not sent to ${people(n)}:`,
  skipped: {
    invalid: 'Not an email address',
    already_used: 'Already used this voucher',
    sent_recently: 'Already emailed this voucher in the last hour',
    daily_limit: "Over today's email limit. Try again later.",
  },
  // A voucher that's off, past its date or used up can't be emailed (409 VOUCHER_NOT_SENDABLE).
  blocked: {
    off: 'Switch it on first.',
    expired: 'Its use-by date has passed.',
    used_up: 'It has no uses left.',
  },
  // Typed entries that aren't email addresses, before Send (T3).
  notEmails: (list) => `Not an email address, so it won't be sent: ${list.join(', ')}`,
  noRoom: "Today's voucher emails are used up. Try again later, or copy the message instead.",
  failed: "Couldn't send them. Try again.",
  cancel: 'Cancel',
  close: 'Close',
  done: 'Done',
};

// "{email}: {why}" for each address the server skipped.
export const skippedLine = ({ email, why }) => `${email}: ${SEND.skipped[why] || why}`;

// The field's addresses, one per line or separated by commas (semicolons and spaces too, as pasted lists have them):
// trimmed, lower-cased and each once, as the server reads them (SOT-5.3).
export function readEmails(text) {
  const seen = new Set();
  for (const part of String(text ?? '').split(/[\s,;]+/)) {
    const email = part.trim().toLowerCase();
    if (email) seen.add(email);
  }
  return [...seen];
}

// The entries that don't look like an email address (something@something.something), so Send's count leaves them out
// and the field names them before anything goes (T3). The server still checks every address.
const LOOKS_LIKE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const notEmails = (emails) => emails.filter((email) => !LOOKS_LIKE.test(email));

// How many can go in this send: the smaller of 100 and the voucher emails that can go now (design §3.9).
export const roomOf = (canGoNow) => Math.max(0, Math.min(MOST_PER_SEND, canGoNow ?? MOST_PER_SEND));

export const usesLeft = (voucher) => Math.max(0, voucher.max_uses - voucher.uses);

// Why nothing can be sent now: the voucher's state ('off', 'expired' or 'used_up'), 'no_room' when today's voucher
// emails are used up, or '' when it can be sent.
export function blockedBy(voucher, room) {
  if (voucher.state !== 'usable') return SEND.blocked[voucher.state] ? voucher.state : 'off';
  return room > 0 ? '' : 'no_room';
}

// The field's problem: none while it's being filled, "Add at least one…" once Send is pressed with it empty, and too
// many addresses as soon as there are.
export function sendProblem(emails, room, pressed) {
  if (emails.length > room) return SEND.tooMany(emails.length, room);
  return pressed && !emails.length ? SEND.empty : '';
}

// The warning when more people get the code than it has uses left.
export function sendWarning(emails, voucher) {
  const left = usesLeft(voucher);
  return emails.length > left ? SEND.moreThanLeft(left, emails.length) : '';
}

// A 409 VOUCHER_NOT_SENDABLE's state, when the voucher changed while the dialog was open; '' for any other failure.
export function notSendable(error) {
  const data = error?.response?.data;
  return data?.code === 'VOUCHER_NOT_SENDABLE' ? (SEND.blocked[data.state] ? data.state : 'off') : '';
}
