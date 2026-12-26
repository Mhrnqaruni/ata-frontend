// The page that a parent's emailed link opens (Phase 1.71): one new password, then the sign-in, with the email filled in.
// The link's token leaves the address as soon as it's read, as on the school's page.
// Area: identity

import { useEffect, useState } from 'react';
import authService from '../../services/authService';
import { OpenPage } from '../family/ui/Frame';
import { PasswordField } from '../family/ui/fields';
import { Button, Message, Title } from '../family/ui/parts';
import useProblems, { enterGoesOn } from '../family/ui/useProblems';
import { MIN_PASSWORD, resetRefusal, tokenFromHash } from '../settings/resetRules';
import { passwordProblem } from './refusals';
import useRetryOnline from './useRetryOnline';
import { NO_INTERNET, NOT_YOUR_FAULT } from './words';

const PROBLEMS = {
  offline: NO_INTERNET,
  too_many: 'Too many tries. Wait a minute, then try again.',
  failed: NOT_YOUR_FAULT,
};

export default function NewPasswordPage() {
  const [token] = useState(() => tokenFromHash(window.location.hash));
  const [state, setState] = useState(token ? 'form' : 'bad'); // form, done or bad (no link, or one that is used up)
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const { wrong, refs, stop, clear } = useProblems(['password'], { start: state === 'form' });
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  async function save(event) {
    event?.preventDefault();
    if (busy || stop({ password: passwordProblem(password) })) return;
    setBusy(true);
    setProblem('');
    try {
      await authService.resetPassword(token, password);
      setState('done');
    } catch (error) {
      const why = resetRefusal(error.response?.status);
      if (why === 'invalid') setState('bad');
      else if (why === 'weak') stop({ password: 'Choose another password.' });
      else setProblem(PROBLEMS[error.response ? why : 'offline']);
    }
    setBusy(false);
  }
  useRetryOnline(problem === NO_INTERNET, save);

  if (state === 'done')
    return (
      <OpenPage>
        <Title>Your new password is saved</Title>
        <p className="pa-lead">Now sign in with it.</p>
        <Button to="/login" data-mst="go-to-sign-in">
          Sign in
        </Button>
      </OpenPage>
    );
  if (state === 'bad')
    return (
      <OpenPage>
        <Title>This link doesn’t work any more</Title>
        <p className="pa-lead">A link works only once, and only for a short time. We can send you a new one.</p>
        <Button to="/login?forgot=1" data-mst="send-new-link">
          Send a new link
        </Button>
      </OpenPage>
    );
  return (
    <OpenPage>
      <form className="pa-form" noValidate onSubmit={save} onKeyDown={enterGoesOn}>
        <Title>Choose a new password</Title>
        <PasswordField
          label="New password"
          hint={`At least ${MIN_PASSWORD} letters or numbers.`}
          name="password"
          autoComplete="new-password"
          value={password}
          wrong={wrong.password}
          inputRef={refs.password}
          onChange={(event) => {
            setPassword(event.target.value);
            clear('password');
          }}
        />
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" busy={busy} busyWords="Saving…" data-mst="reset-password">
          Save
        </Button>
      </form>
    </OpenPage>
  );
}
