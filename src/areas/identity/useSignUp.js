// A sign-up, for both sides (Phase 1.71, design A5 to A7; SOT A-2): the form's answers, kept for a reload; the code by
// email; then the account, the sign-in, and the child or the first class.
// Area: identity

import { useState } from 'react';
import useAccountEmails from '../../components/auth/useAccountEmails';
import { useAuth } from '../../hooks/useAuth';
import authService from '../../services/authService';
import classService from '../../services/classService';
import { enterUser } from '../../services/spaces';
import { saveChildDetails } from '../family/child/childRules';
import { SIGNUP_TERMS_VERSION } from '../settings/terms';
import { noAnswer } from './refusals';
import { clearDraft, keepDraft, readDraft } from './signUpDraft';

const EMPTY = { name: '', email: '', childName: '', year: '', className: '', terms: false };

/** Saves the child of the kept answers for `user`, always under the same id, so a second try makes no second child. */
export async function saveDraftChild(user, { childId, childName, year }) {
  const id = childId || crypto.randomUUID();
  keepDraft({ childId: id, childName, year });
  await saveChildDetails({ id, name: childName, year }, { userId: user.id });
  clearDraft();
  return id;
}

/** Makes the first class, only for an account that has none yet. */
export async function saveFirstClass(user, className) {
  const name = className.trim();
  enterUser(user.id);
  if (name && !(await classService.getAllClasses()).length) await classService.createClass({ name });
  clearDraft();
}

/**
 * `side`: 'parent' or 'teacher'; `invited`: an invitation's form, whose own address comes first. { answers, change, emails, sendCode, create }:
 * - `answers` are the form's, `change({ name })` keeps one;
 * - `emails`: { on, loaded, refresh }, whether the server sends a code at all;
 * - `sendCode()` sends it and notes when; it throws the refusal;
 * - `create({ password, code })` makes the account and signs in: the signed-in person, or the refusal, thrown.
 */
export default function useSignUp(side, { invited } = {}) {
  const { register, login } = useAuth();
  const emails = useAccountEmails();
  const [answers, setAnswers] = useState(() => {
    const kept = readDraft();
    return { ...EMPTY, ...kept, ...(invited && !kept.invited ? { email: '' } : {}) };
  });

  function change(part) {
    keepDraft(invited === undefined ? part : { ...part, invited });
    setAnswers((now) => ({ ...now, ...part }));
  }

  async function sendCode() {
    try {
      const sent = await authService.sendSignupCode(answers.email.trim(), side);
      change({ sentAt: Date.now(), again: sent.resendAfterSeconds, lasts: sent.expiresInMinutes });
    } catch (error) {
      // A minute isn't over since the last one: that code still works, so the page goes on with it.
      if (error.code !== 'TOO_MANY_CODES' || !(error.retryAfterSeconds <= 60)) throw error;
      change({ sentAt: Date.now(), again: error.retryAfterSeconds });
    }
  }

  async function create({ password, code }) {
    const email = answers.email.trim();
    try {
      await register({
        fullName: answers.name.trim(),
        email,
        password,
        accountType: side,
        acceptedTermsVersion: SIGNUP_TERMS_VERSION,
        emailCode: code,
      });
    } catch (error) {
      // The answer got lost on the way, or an earlier press did go through: then signing in works (QA A-8).
      if (!noAnswer(error) && !(error.status >= 500) && error.code !== 'CODE_USED') throw error;
      const user = await login(email, password).catch(() => null);
      if (!user) throw error;
      return user;
    }
    return login(email, password);
  }

  return { answers, change, emails, sendCode, create };
}
