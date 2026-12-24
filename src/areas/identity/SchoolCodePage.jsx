// "Check your email" in the school's look (Phase 1.71, design A6, A7): the code and a password make the account, then the
// first class, or the invitation's school. While the server sends no emails it's the password alone.
// Area: identity

import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Link, Stack, Typography } from '@mui/material';
import AuthFrame from '../../components/auth/AuthFrame';
import { CODE, FORM } from '../../components/auth/authWords';
import { clockLabel } from '../../components/auth/codeRules';
import LabeledField from '../../components/auth/LabeledField';
import PasswordInput from '../../components/auth/PasswordInput';
import '../../components/auth/codeStep.css';
import { signInAs } from '../../services/sides';
import useJoinActions from '../organizations/joinActions';
import { JOIN_PATH } from '../organizations/paths';
import useJoinInvite from '../organizations/useJoinInvite';
import { createRefusal, sendRefusal } from './refusalsSchool';
import useCodePage from './useCodePage';
import { saveFirstClass } from './useSignUp';

const WORDS = { short: CODE.short, password: FORM.password, noInternet: null, sent: CODE.sentAgain };

const SentTo = ({ email }) => (
  <>
    {CODE.sentTo}
    <strong className="mst-code-email">{email}</strong>.
  </>
);

/** Send again after its countdown, another address, and the way for whoever has an account already (D14). */
function Links({ page, signIn }) {
  return (
    <Typography
      align="center"
      className="mst-auth-signup mst-code-links"
      color="text.secondary"
      component="div"
      sx={{ mt: 2 }}
      variant="body2"
    >
      {page.wait > 0 ? (
        <span className="mst-code-wait">{CODE.sendAgainIn(clockLabel(page.wait))}</span>
      ) : (
        <Link component="button" data-mst="send-code-again" onClick={page.sendAgain} type="button" variant="body2">
          {CODE.sendAgain}
        </Link>
      )}
      <span aria-hidden="true"> · </span>
      <Link component="button" data-mst="use-different-email" onClick={page.changeEmail} type="button" variant="body2">
        {CODE.differentEmail}
      </Link>
      {page.exists ? null : (
        <p className="mst-code-none">
          Already have an account?{' '}
          <Link component={RouterLink} to={signIn} variant="body2" data-mst="sign-in-instead">
            {CODE.signIn}
          </Link>
        </p>
      )}
    </Typography>
  );
}

export default function SchoolCodePage() {
  const navigate = useNavigate();
  const join = useJoinInvite();
  const { join: joinOrganization } = useJoinActions();
  const page = useCodePage('teacher', {
    words: WORDS,
    createRefusal,
    sendRefusal,
    async finish(user, answers, go) {
      if (join.active) {
        // Signed in: join at once; if that fails, the invitation's page says why (Phase 1.51).
        await joinOrganization(join.token, user).catch(() => navigate(JOIN_PATH, { replace: true }));
        return;
      }
      await saveFirstClass(user, answers.className).catch(() => {}); // it can be made on Home just as well
      go(user);
    },
  });
  if (page.show === 'wait') return null;
  if (page.show === 'form') return <Navigate to={page.toForm} replace />;
  const byCode = page.show === 'code';
  const locked = Boolean(page.again && page.wrong.code);
  const signIn = signInAs('teacher', page.toForm.search);
  const signInButton = (
    <Button color="inherit" component={RouterLink} size="small" to={signIn}>
      {CODE.signIn}
    </Button>
  );
  return (
    <AuthFrame
      description={byCode ? <SentTo email={page.email} /> : `For ${page.email}.`}
      title={byCode ? CODE.title : 'Make a password'}
    >
      {page.exists || page.problem ? (
        <Alert action={page.exists ? signInButton : undefined} severity="error" sx={{ width: '100%', mb: 2 }}>
          {page.exists ? CODE.accountExists : page.problem}
        </Alert>
      ) : null}
      <Box component="form" noValidate onSubmit={page.submit} sx={{ width: '100%' }}>
        <Stack className="mst-auth-stack" spacing={2}>
          {byCode ? (
            <LabeledField
              autoComplete="one-time-code"
              className="mst-code-input"
              disabled={page.busy || locked}
              error={Boolean(page.wrong.code)}
              helperText={page.wrong.code || page.said || CODE.lasts(page.lasts)}
              id="signup-code"
              inputProps={{ inputMode: 'numeric' }}
              inputRef={page.refs.code}
              label={CODE.field}
              name="code"
              onChange={page.changeCode}
              value={page.code}
            />
          ) : null}
          <input type="email" name="email" autoComplete="username" value={page.email} readOnly hidden />
          {page.known ? null : (
            <PasswordInput
              autoComplete="new-password"
              disabled={page.busy}
              error={Boolean(page.wrong.password)}
              helperText={page.wrong.password || 'Use at least 8 characters.'}
              id="password"
              inputRef={page.refs.password}
              label="Password"
              name="new-password"
              onChange={page.changePassword}
              value={page.password}
            />
          )}
          <Button
            data-mst="create-with-code"
            disabled={page.busy || locked || page.exists}
            fullWidth
            sx={{ py: 1.5 }}
            type="submit"
            variant="contained"
          >
            {page.busy ? <CircularProgress color="inherit" size={24} /> : CODE.button}
          </Button>
        </Stack>
      </Box>
      {byCode ? <Links page={page} signIn={signIn} /> : null}
    </AuthFrame>
  );
}
