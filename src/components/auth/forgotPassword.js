// The Forgot password dialog's words and rules (Phase 1.65, SOT-5.2; design.md §3.3, §3.7, §4, §5): today's words while
// email is off, the new ones while it's on, and what a refused send means. Pure, so each is tested.
// Area: identity

import { CODE } from './authWords.js';

export const FORGOT = {
  // While email is off, or the server's answer hasn't come: today's dialog (design §3.7).
  offTitle: 'Password recovery',
  offLine: 'Password recovery is not available yet. Your account has not been changed.',
  offButton: 'Not available yet',
  // While it's on.
  title: 'Reset your password',
  line: "We'll email you a link to choose a new password.",
  field: 'Email address',
  cancel: 'Cancel',
  send: 'Send link',
  sending: 'Sending…',
  badAddress: 'Please enter a valid email address.',
  network: CODE.network,
  failed: "Couldn't send the link. Try again.",
  sentTitle: 'Check your email',
  sentBefore: 'If an account uses ', // then the address in bold
  sentAfter: ", we've sent it a link to choose a new password. The link works for 1 hour.",
  spam: "Check spam if it doesn't arrive.",
  done: 'Done',
};

/** An address worth sending to, after trimming: the sign-up form's own test. */
export const isEmailAddress = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value ?? '').trim());

/**
 * A refused send: `off` (404, the server stopped emailing: today's dialog), `badAddress` (422, the server's address
 * check refused it: said under the field), else the words for the dialog's alert.
 */
export function forgotRefusal(error) {
  if (error?.status === 404) return { off: true, words: '' };
  if (error?.status === 422) return { off: false, badAddress: true, words: '' };
  return { off: false, words: error?.status === 429 ? FORGOT.network : FORGOT.failed };
}

/** `/login?forgot=1` (the new-password page and the "changed" email) opens the dialog. */
export const askedByLink = (search) => new URLSearchParams(search ?? '').get('forgot') === '1';

/** The address's query without `forgot`, every other parameter kept: closing the dialog takes it out (design §3.3). */
export function withoutForgot(search) {
  const params = new URLSearchParams(search ?? '');
  params.delete('forgot');
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}
