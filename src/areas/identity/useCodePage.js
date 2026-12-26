// What "Check your email" does, for both sides' looks (Phase 1.71, design A6): the code and a password make the account,
// and what goes wrong says so in the side's own words. A reload keeps everything but the password.
// Area: identity

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cleanCode, CODE_LENGTH } from '../../components/auth/codeRules';
import { formPath } from '../../services/sides';
import useProblems from '../family/ui/useProblems';
import { codeIsOut, typedPassword } from './signUpDraft';
import useCountdown from './useCountdown';
import useEntry from './useEntry';
import useRetryOnline from './useRetryOnline';
import useSignUp from './useSignUp';

/**
 * - `words`: { short, password, noInternet, sent } are the side's sentences; `createRefusal(error)` and
 *   `sendRefusal(error)` sort a refusal (refusals.js);
 * - `finish(user, answers)` leads on, once the account is there and signed in.
 * Answers with `show`: 'wait', 'form' (nothing to do here: back to the form), 'code' or 'password' (the server sends no
 * emails, or the password is all that's missing), and what the page draws.
 */
export default function useCodePage(side, { words, createRefusal, sendRefusal, finish }) {
  const navigate = useNavigate();
  const { answers, emails, sendCode, create } = useSignUp(side);
  const [busy, setBusy] = useState(false);
  const { ready, go, search } = useEntry({ hold: busy });
  const [byCode] = useState(() => codeIsOut(answers));
  const [known] = useState(typedPassword.take); // typed on an invitation's form already
  const [code, setCode] = useState('');
  const [password, setPassword] = useState(known);
  const [again, setAgain] = useState(false); // only a new code helps
  const [resent, setResent] = useState(false);
  const [exists, setExists] = useState(false);
  const [problem, setProblem] = useState('');
  const [said, setSaid] = useState('');
  const { wrong, refs, stop, clear } = useProblems(['code', 'password'], { start: ready });
  const wait = useCountdown(answers.sentAt, answers.again);
  const toForm = { pathname: formPath(side), search };

  async function submit(event) {
    event?.preventDefault();
    if (busy) return;
    const missing = byCode && code.length < CODE_LENGTH ? words.short : '';
    if (stop({ code: (again && wrong.code) || missing, password: password.length < 8 ? words.password : '' })) return;
    setBusy(true);
    setProblem('');
    setSaid('');
    let user;
    try {
      user = await create({ password, code });
    } catch (error) {
      if (error.code === 'CODE_REQUIRED') return void navigate(toForm, { replace: true }); // it emails, after all
      const refusal = createRefusal(error, { sentAgain: resent });
      if (refusal.code) stop({ code: refusal.code });
      setAgain(Boolean(refusal.again));
      setExists(Boolean(refusal.exists));
      setProblem(refusal.top ?? '');
      setBusy(false);
      return;
    }
    await finish(user, answers, go);
  }
  useRetryOnline(problem === words.noInternet, submit);

  async function sendAgain() {
    setProblem('');
    setSaid('');
    try {
      await sendCode();
      setCode('');
      setAgain(false);
      setResent(true);
      clear('code');
      setSaid(words.sent);
    } catch (error) {
      const refusal = sendRefusal(error);
      setProblem(refusal.top ?? refusal.email);
    }
  }

  let show = byCode ? 'code' : 'password';
  if (!ready) show = 'wait';
  else if (!answers.email || !answers.terms) show = 'form';
  else if (!byCode && !emails.loaded) show = 'wait';
  else if (!byCode && emails.on) show = 'form';
  return {
    ...{
      show,
      email: answers.email.trim(),
      lasts: answers.lasts ?? 10,
      known: Boolean(known),
      busy,
      code,
      password,
      wrong,
      refs,
    },
    ...{ problem, said, exists, again, wait, submit, sendAgain, toForm },
    changeEmail: () => navigate(toForm),
    changeCode(event) {
      setCode(cleanCode(event.target.value));
      if (!again) clear('code');
    },
    changePassword(event) {
      setPassword(event.target.value);
      clear('password');
    },
  };
}
