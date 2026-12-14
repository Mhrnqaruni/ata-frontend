// The invite dialog's and Invites table's email rules (Phase 1.66, SOT-3; Phase 1.65 design §3.6, §4 and §5): the line
// under an invite's name, the buttons a row has, and where each refusal is said, in design's words. Pure, so each is tested.
// Area: organizations

import { waitWords } from '../../components/auth/codeRules';
import { codeOf } from '../../services/organizationService';
import { INVITE, INVITES, codeWords } from './orgWords';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// Refusals that mean the admin's role or the organisation changed: said in the page's own words (`codeWords`).
const ROLE_CODES = ['ADMIN_ONLY', 'ORG_NOT_FOUND', 'ORGANIZATION_DELETED'];

/**
 * When an invite was emailed, as "14 Dec, 12:52" in the admin's own time ('' when it can't be read). No-break spaces keep
 * the date and time on one line. `timeZone` is for the tests; the page leaves it out.
 */
export function emailedWhen(value, timeZone) {
  const date = new Date(value ?? NaN);
  if (Number.isNaN(date.getTime())) return '';
  const options = { timeZone, month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  const parts = new Intl.DateTimeFormat('en-GB', options).formatToParts(date);
  const pick = (type) => parts.find((part) => part.type === type)?.value ?? '';
  return `${Number(pick('day'))}\u00a0${MONTHS[Number(pick('month')) - 1]},\u00a0${pick('hour')}:${pick('minute')}`;
}

/**
 * The muted line under an invite's name (design §3.6): its email and how that went, "{email} · sending…", "{email} ·
 * emailed 14 Dec, 12:52" or "{email} · not delivered. Check the address.". A used, expired or cancelled invite has no
 * email state, so it shows its email alone. '' with no email.
 */
export function emailLine(invite, timeZone) {
  const email = invite?.email;
  if (!email) return '';
  if (invite.emailState === 'waiting') return INVITES.sending(email);
  if (invite.emailState === 'failed') return INVITES.notDelivered(email);
  const when = invite.emailState === 'sent' ? emailedWhen(invite.emailedAt, timeZone) : '';
  return when ? INVITES.emailed(email, when) : email;
}

/**
 * A row's buttons (design §3.6, §3.7): Send again on a waiting invite with an email, but not on one that wasn't delivered
 * (another try only adds a bounce) or while account emails are off; Cancel invite on every waiting one; Invite again on an
 * expired or cancelled one.
 */
export function rowActions(invite, emailsOn) {
  const waiting = invite.state === 'waiting';
  return {
    sendAgain: waiting && Boolean(emailsOn && invite.email) && invite.emailState !== 'failed',
    cancel: waiting,
    inviteAgain: invite.state === 'expired' || invite.state === 'cancelled',
  };
}

/** Whether any invite's email is still waiting to leave, so the list is read again until it has (the outbox's pace). */
export const anySending = (invites) =>
  Array.isArray(invites) && invites.some((invite) => invite?.emailState === 'waiting');

/** Too many invitation emails (D30), with how long to wait: minutes, then hours from 60 minutes, rounded up. */
export const capWords = (seconds) => INVITE.tooMany(waitWords(seconds));

// The cap's words from its refusal. The API always gives `retry_after_seconds`; without it, the hour the cap counts.
function capRefusal(error) {
  const seconds = error?.response?.data?.retry_after_seconds;
  return capWords(Number.isFinite(seconds) ? seconds : 3600);
}

/**
 * Where the dialog says a refused create that's about the email (design §4, §5; PC-5), as { place, words }, or null for
 * any other refusal, which is said under Who is it for? as before. 'email' is under Their email: an address the server
 * can't email (EMAIL_NOT_SUPPORTED), or a malformed one (a 422 with no code, when an address was sent). 'alert' is an
 * alert in the dialog: too many invitation emails.
 */
export function emailRefusal(error, sentEmail) {
  const code = codeOf(error);
  if (code === 'EMAIL_NOT_SUPPORTED') return { place: 'email', words: INVITE.notSupported };
  if (sentEmail && !code && error?.response?.status === 422) return { place: 'email', words: INVITE.badEmail };
  if (code === 'TOO_MANY_INVITE_EMAILS') return { place: 'alert', words: capRefusal(error) };
  return null;
}

/**
 * What a refused Send again says, in a snackbar (design §4): { words, emailsOff }. `emailsOff` means the server has
 * stopped emailing, so the page asks again and Send again goes. The list is read again after any refusal.
 */
export function sendAgainRefusal(error) {
  const code = codeOf(error);
  const said = (words, emailsOff = false) => ({ words, emailsOff });
  if (code === 'SEND_AGAIN_TOO_SOON') return said(INVITES.tooSoon);
  if (code === 'TOO_MANY_INVITE_EMAILS') return said(capRefusal(error));
  if (code === 'INVITE_NOT_WAITING' || code === 'INVITE_NOT_FOUND') return said(INVITES.notWaiting);
  if (ROLE_CODES.includes(code)) return said(codeWords(code));
  return said(INVITES.sendFailed, code === 'EMAILS_OFF');
}
