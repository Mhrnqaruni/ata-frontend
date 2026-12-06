// The reason every owner change must carry (SOT-9: 5 to 500 characters). The dialogs ask for it, and nothing is sent
// without it. The rule is the server's, kept here so a short reason is caught before the call.
// Area: owner

import { REASON } from './billingWords.js';

export const REASON_MIN = 5;
export const REASON_MAX = 500;

// The reason as it is sent: trimmed.
export const cleanReason = (text) => String(text ?? '').trim();

// What is wrong with a reason, in words for the field's helper text; an empty string when it is fine.
export function reasonProblem(text) {
  const reason = cleanReason(text);
  if (reason.length < REASON_MIN) return REASON.tooShort;
  if (reason.length > REASON_MAX) return REASON.tooLong;
  return '';
}

export const reasonOk = (text) => reasonProblem(text) === '';

// Whether a reason is long enough to send. The dialogs' verb waits for this (#342d), so a short reason is never sent. One
// that is too long isn't waited on: the field says so once it's left, and reasonProblem refuses the send.
export const reasonLongEnough = (text) => cleanReason(text).length >= REASON_MIN;
