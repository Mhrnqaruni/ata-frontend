// The page the one-time reset link opens (Phase 1.53, SOT-10.5): "/reset-password#token", signed out. A new password twice, then
// Go to sign in. A link that is wrong, old or used says so; the token leaves the address bar as soon as it is read.
// Area: settings

import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Button, Stack } from '@mui/material';
import AuthFrame from '../../components/auth/AuthFrame';
import LabeledField from '../../components/auth/LabeledField';
import useAccountEmails from '../../components/auth/useAccountEmails';
import authService from '../../services/authService';
import { MIN_PASSWORD, passwordProblem, resetRefusal, tokenFromHash } from './resetRules';
import { RESET } from './termsWords';

const SIGN_IN = (
  <Button component={RouterLink} fullWidth to="/login" variant="contained">
    {RESET.signIn}
  </Button>
);
// While email is on, a link that doesn't work offers a new one: the sign-in page with Forgot password open (SOT-5.2).
const NEW_LINK = (
  <Button component={RouterLink} data-mst="send-new-link" fullWidth to="/login?forgot=1" variant="contained">
    {RESET.newLink}
  </Button>
);

export default function ResetPasswordPage() {
  const emails = useAccountEmails(); // while it loads or fails, today's words (Phase 1.65)
  const [token] = useState(() => tokenFromHash(window.location.hash));
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [state, setState] = useState(token ? 'form' : 'invalid'); // form, done or invalid
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const problem = passwordProblem(password, again);
  async function submit(event) {
    event.preventDefault();
    if (busy || problem) return;
    setBusy(true);
    setError('');
    try {
      await authService.resetPassword(token, password);
      setState('done');
    } catch (failure) {
      const why = resetRefusal(failure.response?.status);
      if (why === 'invalid') setState('invalid');
      else
        setError(
          why === 'too_many'
            ? RESET.tooMany
            : why === 'weak'
              ? failure.response?.data?.detail || RESET.failed
              : RESET.failed
        );
      setBusy(false);
    }
  }

  if (state === 'done') {
    return (
      <AuthFrame shared description={RESET.doneDescription} title={RESET.doneTitle}>
        {SIGN_IN}
      </AuthFrame>
    );
  }
  if (state === 'invalid') {
    const [bad, noLink] = emails.on ? [RESET.badEmailed, RESET.noLinkEmailed] : [RESET.badDescription, RESET.noLink];
    return (
      <AuthFrame shared description={token ? bad : noLink} title={RESET.badTitle}>
        {emails.on ? NEW_LINK : SIGN_IN}
      </AuthFrame>
    );
  }
  return (
    <AuthFrame shared description={RESET.description} title={RESET.title}>
      <form noValidate onSubmit={submit}>
        <Stack spacing={2}>
          {error ? <Alert severity="error">{error}</Alert> : null}
          <LabeledField
            autoComplete="new-password"
            autoFocus
            disabled={busy}
            helperText={RESET.help}
            id="reset-password"
            label={RESET.next}
            name="password"
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            value={password}
          />
          <LabeledField
            autoComplete="new-password"
            disabled={busy}
            error={Boolean(again) && problem === 'mismatch'}
            helperText={again && problem === 'mismatch' ? RESET.mismatch : undefined}
            id="reset-password-again"
            label={RESET.again}
            name="password-again"
            onChange={(event) => setAgain(event.target.value)}
            type="password"
            value={again}
          />
          <Button
            data-mst="reset-password"
            disabled={busy || Boolean(problem) || password.length < MIN_PASSWORD}
            fullWidth
            sx={{ py: 1.5 }}
            type="submit"
            variant="contained"
          >
            {busy ? RESET.working : RESET.button}
          </Button>
        </Stack>
      </form>
    </AuthFrame>
  );
}
