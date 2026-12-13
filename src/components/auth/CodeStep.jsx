// Sign-up's code step (Phase 1.65, design.md §3.2, §4 and §5): the 6-digit code from the email, Send again after its
// countdown, and Use a different email. It replaces the form in the same card; the account is made only with the code.
// Area: identity

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Link, Stack, Typography } from '@mui/material';
import authService from '../../services/authService';
import AuthFrame from './AuthFrame';
import LabeledField from './LabeledField';
import { CODE } from './authWords';
import { cleanCode, clockLabel, registerRefusal, secondsLeft, sendRefusal, shortCode } from './codeRules';
import './codeStep.css';

// The seconds left before Send again, from `seconds`: read from the clock at each render, which a timer asks for once a
// second until 0. `restart(n)` counts down again.
function useCountdown(seconds) {
  const [deadline, setDeadline] = useState(() => Date.now() + seconds * 1000);
  const [, setTicks] = useState(0);
  const left = secondsLeft(deadline, Date.now());
  const done = left === 0;
  useEffect(() => {
    if (done) return undefined;
    const timer = setInterval(() => setTicks((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [deadline, done]);
  const restart = useCallback((next) => setDeadline(Date.now() + next * 1000), []);
  return [left, restart];
}

// The line under "Check your email": the address in bold, wrapping anywhere when it's long.
function SentTo({ email }) {
  return (
    <>
      {CODE.sentTo}
      <strong className="mst-code-email">{email}</strong>.
    </>
  );
}

/**
 * - `email`: where the code went; `resendAfterSeconds`: where the Send again countdown starts;
 * - `expiresInMinutes`: how long the code works, from the API's `expires_in_minutes` (D1's 10 when unsaid), said
 *   under the field until there's an error or a new code (trial finding 1);
 * - `banner`: the invitation's banner, as on the form; `signInTo`: Sign in's address, keeping the invitation;
 * - `footer`: under the bottom line, from an invitation only: the form's "Already have an account? Sign in" (Q3-13);
 * - `onCreate(code)`: makes the account and signs in, throwing the refusal; `onBack()`: Use a different email.
 */
export default function CodeStep({
  email,
  resendAfterSeconds,
  expiresInMinutes = 10,
  banner,
  signInTo,
  footer,
  onCreate,
  onBack,
}) {
  const [code, setCode] = useState('');
  const [checking, setChecking] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentAgain, setSentAgain] = useState(false);
  const [fieldProblem, setFieldProblem] = useState(null); // { words, lock }, on the field
  const [topProblem, setTopProblem] = useState(null); // { words, signIn, wait }, at the top
  const [focusAsks, setFocusAsks] = useState(0);
  const [left, restart] = useCountdown(resendAfterSeconds);
  const field = useRef(null);
  const lock = Boolean(fieldProblem?.lock);
  // The account was made meanwhile: Create account could only be refused again, so it's disabled (design §3.2, QD).
  const exists = Boolean(topProblem?.signIn);

  // After a wrong code or a new one, the cursor goes back to the field, once it's enabled again.
  useEffect(() => {
    if (focusAsks) field.current?.focus();
  }, [focusAsks]);

  async function create(event) {
    event.preventDefault();
    if (checking || lock || exists) return;
    // Fewer than 6 digits: the field says what it needs, the server isn't asked, and the cursor goes back (trial 2).
    const short = shortCode(code);
    if (short) {
      setFieldProblem(short);
      setFocusAsks((n) => n + 1);
      return;
    }
    setChecking(true);
    setFieldProblem(null);
    setTopProblem(null);
    try {
      await onCreate(code);
    } catch (error) {
      const refusal = registerRefusal(error, { sentAgain });
      if (refusal.place === 'field') setFieldProblem(refusal);
      else setTopProblem(refusal);
      if (refusal.place === 'field' && !refusal.lock) setFocusAsks((n) => n + 1);
      setChecking(false);
    }
  }

  async function sendAgain() {
    setSending(true);
    setTopProblem(null);
    try {
      const sent = await authService.sendSignupCode(email);
      setCode('');
      setFieldProblem(null);
      setSentAgain(true);
      restart(sent.resendAfterSeconds);
      setFocusAsks((n) => n + 1);
    } catch (error) {
      const refusal = sendRefusal(error);
      if (refusal.kind === 'countdown') restart(refusal.seconds);
      else setTopProblem({ words: refusal.words, signIn: false, wait: refusal.wait > 0 });
      // Too many codes: Send again stays muted until then, with no clock, as the alert says how long (design §4, QD).
      if (refusal.wait) restart(refusal.wait);
    } finally {
      setSending(false);
    }
  }

  const changeCode = (event) => {
    setCode(cleanCode(event.target.value));
    if (fieldProblem && !lock) setFieldProblem(null);
  };
  const signIn = (
    <Button color="inherit" component={RouterLink} size="small" to={signInTo}>
      {CODE.signIn}
    </Button>
  );

  return (
    <AuthFrame description={<SentTo email={email} />} title={CODE.title}>
      {banner}
      {topProblem ? (
        <Alert action={topProblem.signIn ? signIn : undefined} severity="error" sx={{ width: '100%', mb: 2 }}>
          {topProblem.words}
        </Alert>
      ) : null}
      <Box component="form" noValidate onSubmit={create} sx={{ width: '100%' }}>
        <Stack className="mst-auth-stack" spacing={2}>
          <LabeledField
            autoComplete="one-time-code"
            autoFocus
            className="mst-code-input"
            disabled={checking || lock}
            error={Boolean(fieldProblem)}
            helperText={fieldProblem?.words || (sentAgain ? CODE.sentAgain : CODE.lasts(expiresInMinutes))}
            id="signup-code"
            inputProps={{ inputMode: 'numeric' }}
            inputRef={field}
            label={CODE.field}
            name="code"
            onChange={changeCode}
            value={code}
          />
          {/* Enabled while the code is short: a press says what's missing (trial finding 2). */}
          <Button
            data-mst="create-with-code"
            disabled={checking || lock || exists}
            fullWidth
            sx={{ py: 1.5 }}
            type="submit"
            variant="contained"
          >
            {checking ? <CircularProgress color="inherit" size={24} /> : CODE.button}
          </Button>
        </Stack>
      </Box>
      <Typography
        align="center"
        className="mst-auth-signup mst-code-links"
        color="text.secondary"
        sx={{ mt: 2 }}
        variant="body2"
      >
        {left > 0 && !topProblem?.wait ? (
          <span className="mst-code-wait">{CODE.sendAgainIn(clockLabel(left))}</span>
        ) : (
          <Link
            component="button"
            data-mst="send-code-again"
            disabled={sending || left > 0}
            onClick={sendAgain}
            type="button"
            variant="body2"
          >
            {CODE.sendAgain}
          </Link>
        )}
        <span aria-hidden="true"> · </span>
        <Link component="button" data-mst="use-different-email" onClick={onBack} type="button" variant="body2">
          {CODE.differentEmail}
        </Link>
      </Typography>
      {/* The alert's own Sign in keeps the invitation, so the line under the bottom line hides (design §4, QD). */}
      {exists ? null : footer}
      {/* Screen readers hear the countdown once, when Send again is ready, not every tick (design §6). */}
      <span className="mst-visually-hidden" role="status">
        {left > 0 ? '' : CODE.sendAgain}
      </span>
    </AuthFrame>
  );
}
