// The create-account page's code step (Phase 1.65, SOT-4.2, SOT-4.5; design.md §3.2): whether the server emails, the
// code send that opens the step, and the form's details kept for a reload, never the password.
// Area: identity

import { useState } from 'react';
import authService from '../../services/authService';
import { CODE } from './authWords';
import { keepSignupDraft, needsCode, notSupported, sendRefusal } from './codeRules';
import useAccountEmails from './useAccountEmails';

/**
 * { on, step, backToEmail, start, answers, leave }, for the form's `details` (name, email and account type):
 * - `start()` sends the code and shows the step; a refusal keeps the form, with its words under Email
 *   (`onEmailProblem`) or at the top (`onProblem`);
 * - `answers(error)` takes a refusal of the form's own sign-up that this step answers, and says whether it was one;
 * - `leave()` is Use a different email: back to the form, with the cursor in Email (`backToEmail`).
 */
export default function useSignupCode({ details, onEmailProblem, onProblem }) {
  const emails = useAccountEmails();
  const [step, setStep] = useState(null); // { resendAfterSeconds, expiresInMinutes } while the code step shows
  const [backToEmail, setBackToEmail] = useState(false);

  function show(resendAfterSeconds, expiresInMinutes) {
    keepSignupDraft(details);
    setStep({ resendAfterSeconds, expiresInMinutes });
  }

  // Every address gets the same answer (SOT-4.2). Too many codes for 60 s or less opens the step all the same, counting
  // those seconds down, because the code sent before may still work.
  async function start() {
    try {
      const sent = await authService.sendSignupCode(details.email);
      show(sent.resendAfterSeconds, sent.expiresInMinutes);
    } catch (error) {
      const refusal = sendRefusal(error);
      if (refusal.kind === 'countdown') return show(refusal.seconds);
      if (refusal.kind === 'email') return onEmailProblem(refusal.words);
      if (refusal.off) void emails.refresh(); // the server stopped emailing: the next try is today's sign-up
      onProblem(refusal.words);
    }
  }

  // CODE_REQUIRED: the server emails, though this page didn't know yet, so a code, then the step (SOT-4.5). An address
  // it can't email is said under Email, as on the code send.
  async function answers(error) {
    if (needsCode(error)) {
      await emails.refresh();
      await start();
      return true;
    }
    if (!notSupported(error)) return false;
    onEmailProblem(CODE.notSupported);
    return true;
  }

  function leave() {
    setStep(null);
    setBackToEmail(true);
  }

  return { on: emails.on, step, backToEmail, start, answers, leave };
}
