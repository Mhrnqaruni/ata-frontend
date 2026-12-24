// What a parent reads when signing in or up didn't work (Phase 1.71, design A12): which field it's about, the words, and
// whether a new code helps. Plain rules, tested; the school's pages keep their own words (components/auth/codeRules.js).
// Area: identity

import { MIN_PASSWORD } from '../settings/resetRules.js';
import { NO_INTERNET, NOT_YOUR_FAULT } from './words.js';

const isAddress = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());

/** The words under an email field that isn't one, or ''. */
export const emailProblem = (value) => (isAddress(value) ? '' : 'Type your email, like name@example.com.');

/** The words under a new password that is too short, or ''. */
export const passwordProblem = (value) =>
  value.length < MIN_PASSWORD ? `Use at least ${MIN_PASSWORD} letters or numbers.` : '';

/** "Too many tries": the server's own waiting time, in whole minutes or hours. */
export function waitWords(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Too many tries. Try again in a few minutes.';
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `Too many tries. Try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
  const hours = Math.ceil(minutes / 60);
  return `Too many tries. Try again in ${hours} ${hours === 1 ? 'hour' : 'hours'}.`;
}

/** Whether a call got no answer at all, so nobody knows what the server did with it. */
export function noAnswer(error) {
  const call = error?.cause ?? error;
  return Boolean(call?.isAxiosError) && !call.response;
}

// What every call has in common: no answer, too many tries, or our fault.
function common(error) {
  if (noAnswer(error)) return NO_INTERNET;
  return error?.status === 429 ? waitWords(error.retryAfterSeconds) : NOT_YOUR_FAULT;
}

/** Whether a refused sign-in is about what was typed: its words stand at the password then, else over the fields. */
export const typedWrong = (error) => [400, 401, 422].includes(error?.status);

/** The words for a refused sign-in. */
export function signInRefusal(error) {
  if (typedWrong(error)) return 'That email or password isn’t right. Try again, or press “Forgot your password?”';
  return common(error);
}

/** A refused code or link: { email } under the email's field, or { top } over the button; `off`: the server sends none. */
export function sendRefusal(error) {
  if (error?.code === 'EMAIL_NOT_SUPPORTED')
    return { email: 'We can’t send emails to this address. Use one with English letters only.' };
  if (error?.status === 422) return { email: emailProblem('') };
  return { top: common(error), off: error?.status === 404 };
}

/**
 * A refused account: { code } under the code's field (`again`: only a new code helps), { exists } when the address has an
 * account, or { top } over the button.
 */
export function createRefusal(error) {
  if (error?.code === 'CODE_WRONG') {
    const left = error.triesLeft;
    const count = left > 0 && left <= 2 ? ` You have ${left} ${left === 1 ? 'try' : 'tries'} left.` : '';
    return { code: `That code isn’t right. Look at the email again.${count}` };
  }
  if (error?.code === 'CODE_LOCKED')
    return { code: 'That was the fifth try, so this code doesn’t work any more.', again: true };
  if (['CODE_EXPIRED', 'CODE_USED'].includes(error?.code)) return { code: 'This code has run out.', again: true };
  if (error?.code === 'ACCOUNT_EXISTS') return { exists: true };
  return { top: common(error) };
}
