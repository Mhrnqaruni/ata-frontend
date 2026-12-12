// The code step's rules (Phase 1.65, SOT-4.2, SOT-4.5; design.md §3.2, §4): the code field's cleaning, the Send again
// countdown, what each refusal says and where, and the half-finished sign-up kept for the tab. Pure, so each is tested.
// Area: identity

import { CODE } from './authWords.js';

export const CODE_LENGTH = 6;
const DRAFT_KEY = 'mst-signup-draft';
const ACCOUNT_TYPES = ['teacher', 'parent'];
// Refusals that need a new code: the field and Create account stay disabled until one is sent (design §4).
const NEEDS_NEW_CODE = { CODE_LOCKED: CODE.locked, CODE_EXPIRED: CODE.expired, CODE_USED: CODE.used };

/** Digits only, and the first six: a pasted " 123456", "123456\n" or "123 456" is "123456" (the field has no maxlength). */
export const cleanCode = (value) =>
  String(value ?? '')
    .replace(/\D/g, '')
    .slice(0, CODE_LENGTH);

/**
 * Create account pressed with fewer than 6 digits (trial finding 2): the field's own words, so the server isn't asked.
 * Null once the code is whole.
 */
export const shortCode = (code) =>
  cleanCode(code).length === CODE_LENGTH ? null : { place: 'field', words: CODE.short, lock: false, signIn: false };

/** Whole seconds left until `deadline` (in ms), rounded up and never below 0. */
export const secondsLeft = (deadline, now) => Math.max(0, Math.ceil((deadline - now) / 1000));

/** The countdown as the bottom line shows it: "0:42" and "1:00", then "1:02:05" from an hour. */
export function clockLabel(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const pad = (n) => String(n).padStart(2, '0');
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor((whole % 3600) / 60), whole % 60];
  return hours ? `${hours}:${pad(minutes)}:${pad(rest)}` : `${minutes}:${pad(rest)}`;
}

/**
 * How long Too many codes asks to wait: "30 minutes", then "2 hours" from 60 minutes; rounded up, so never too early.
 * A no-break space (\u00a0) keeps the number with its word on a phone (design §6, QD).
 */
export function waitWords(seconds) {
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  if (minutes < 60) return `${minutes}\u00a0${minutes === 1 ? 'minute' : 'minutes'}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours}\u00a0${hours === 1 ? 'hour' : 'hours'}`;
}

/**
 * What a refused register says in the code step, sorted by the server's code (design §4, §5):
 * { place: 'field' | 'top', words, lock, signIn }. `lock` keeps the field and Create account disabled until a new code
 * is sent; `signIn` adds the Sign in action. `sentAgain` adds "Use the newest code." to a wrong code (D19).
 */
export function registerRefusal(error, { sentAgain = false } = {}) {
  const code = error?.code;
  const field = (words, lock) => ({ place: 'field', words, lock, signIn: false });
  const top = (words, signIn = false) => ({ place: 'top', words, lock: false, signIn });
  if (code === 'CODE_WRONG') return field(CODE.wrong(error.triesLeft, sentAgain), false);
  if (NEEDS_NEW_CODE[code]) return field(NEEDS_NEW_CODE[code], true);
  if (code === 'ACCOUNT_EXISTS') return top(CODE.accountExists, true);
  // Any other 429 has no code of ours: failure_limit's wrong codes from this network (D26).
  if (error?.status === 429) return top(CODE.network);
  return top(CODE.createFailed);
}

/**
 * What a refused code send means (correction 3; design §4, §8.7), as { kind, ... }:
 * - 'countdown' { seconds }: TOO_MANY_CODES for 60 s or less, so Send again counts down again, with no words;
 * - 'top' { words, wait, off }: an error at the top; `wait` (TOO_MANY_CODES) keeps Send again muted that long, and `off`
 *   (a 404) means the server has stopped emailing;
 * - 'email' { words }: an address the server can't email (EMAIL_NOT_SUPPORTED), or one its address check refuses
 *   (422), said under Email.
 * Any other 429, with no retryAfterSeconds, is slowapi's per network.
 */
export function sendRefusal(error) {
  const seconds = error?.retryAfterSeconds;
  if (error?.code === 'TOO_MANY_CODES' && Number.isFinite(seconds)) {
    if (seconds <= 60) return { kind: 'countdown', seconds: Math.max(0, seconds) };
    return { kind: 'top', words: CODE.tooManyCodes(waitWords(seconds)), wait: seconds, off: false };
  }
  if (notSupported(error)) return { kind: 'email', words: CODE.notSupported };
  if (error?.status === 422) return { kind: 'email', words: CODE.badAddress };
  if (error?.status === 429) return { kind: 'top', words: CODE.network, wait: 0, off: false };
  return { kind: 'top', words: CODE.sendFailed, wait: 0, off: error?.status === 404 };
}

/** The server is on, but the page asked without a code (SOT-4.5): send a code, then show the code step. */
export const needsCode = (error) => error?.code === 'CODE_REQUIRED';

/** An address with a character outside ASCII, which the server can't email (SOT-4.2): said under Email. */
export const notSupported = (error) => error?.code === 'EMAIL_NOT_SUPPORTED';

/** "Sign in instead" follows the server's ACCOUNT_EXISTS only, whatever the status (SOT-4.2). */
export const isAccountExists = (error) => error?.code === 'ACCOUNT_EXISTS';

// sessionStorage, read inside each function's `try`: some browsers refuse to give it at all.
const storeOf = (storage) => storage ?? globalThis.sessionStorage;

/** Keeps the half-finished sign-up for this tab (SOT-4.2): the name, email and account type, never the password. */
export function keepSignupDraft({ fullName, email, accountType }, storage) {
  try {
    storeOf(storage).setItem(DRAFT_KEY, JSON.stringify({ fullName, email, accountType }));
  } catch {
    /* a reload then shows an empty form, as before */
  }
}

/** The kept sign-up as form fields, so a reload fills the form in again ({} when there's none or it can't be read). */
export function readSignupDraft(storage) {
  try {
    const kept = JSON.parse(storeOf(storage).getItem(DRAFT_KEY) || 'null');
    const draft = {};
    if (typeof kept?.fullName === 'string') draft.fullName = kept.fullName;
    if (typeof kept?.email === 'string') draft.email = kept.email;
    if (ACCOUNT_TYPES.includes(kept?.accountType)) draft.accountType = kept.accountType;
    return draft;
  } catch {
    return {};
  }
}

/** Forgets the kept sign-up, once the account is made. */
export function clearSignupDraft(storage) {
  try {
    storeOf(storage).removeItem(DRAFT_KEY);
  } catch {
    /* storage is optional */
  }
}
