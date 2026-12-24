// The school's sign-up form (Phase 1.71, design A7): full name, email, the first class (may stay empty) and the terms; the
// code and the password come on the next page. From an invitation it names the school, and its link may skip the code.
// Area: identity

import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Link, Stack, Typography } from '@mui/material';
import { sendRefusal } from '../areas/identity/refusalsSchool';
import { typedPassword } from '../areas/identity/signUpDraft';
import useEntry from '../areas/identity/useEntry';
import useSignUp from '../areas/identity/useSignUp';
import useProblems from '../areas/family/ui/useProblems';
import { JOIN } from '../areas/organizations/orgWords';
import { JOIN_PATH } from '../areas/organizations/paths';
import useInviteSignUp from '../areas/organizations/useInviteSignUp';
import useJoinInvite from '../areas/organizations/useJoinInvite';
import { voucherLead } from '../areas/settings/plans/voucherLink';
import { SIGNUP_TERMS_VERSION } from '../areas/settings/terms';
import AuthFrame from '../components/auth/AuthFrame';
import { FORM } from '../components/auth/authWords';
import { isAccountExists } from '../components/auth/codeRules';
import EmailInput from '../components/auth/EmailInput';
import { isEmailAddress } from '../components/auth/forgotPassword';
import LabeledField from '../components/auth/LabeledField';
import PasswordInput from '../components/auth/PasswordInput';
import TermsTick from '../components/auth/TermsTick';
import { useAuth } from '../hooks/useAuth';
import { formPath, signInAs } from '../services/sides';

const FIELDS = ['name', 'email', 'password', 'terms'];

/** The line under the form: to the sign-in, and the way to the parents' side. An invitation is for the school's. */
function OtherWays({ search, invited }) {
  return (
    <Typography className="mst-auth-signup" variant="body2" color="text.secondary" align="center" sx={{ mt: 2 }}>
      {'Already have an account? '}
      <Link component={RouterLink} to={signInAs('teacher', search)} variant="body2">
        Sign in
      </Link>
      {invited ? null : (
        <Box component="span" sx={{ display: 'block', mt: 1 }}>
          <Link component={RouterLink} to={formPath('parent')} variant="body2" data-mst="i-am-a-parent">
            I’m a parent
          </Link>
        </Box>
      )}
    </Typography>
  );
}

export default function Register() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const join = useJoinInvite(); // opened from an invite link (Phase 1.51)
  const [busy, setBusy] = useState(false);
  const { ready, next, search } = useEntry({ hold: busy });
  const { answers, change, emails, sendCode } = useSignUp('teacher', { invited: next === JOIN_PATH });
  const [password, setPassword] = useState('');
  // From the email's link, the invited address is filled in, and it makes the account and joins with no code.
  const invite = useInviteSignUp({
    join,
    details: { email: answers.email.trim(), password },
    setDetails: (update) => change({ email: update(answers).email }),
    login,
  });
  const { wrong, refs, stop, clear } = useProblems(FIELDS, { start: ready });
  const [problem, setProblem] = useState(null); // { words, signIn } at the top

  const account = () => ({
    fullName: answers.name.trim(),
    email: answers.email.trim(),
    password,
    accountType: 'teacher',
    acceptedTermsVersion: SIGNUP_TERMS_VERSION, // the box is ticked: its acceptance is recorded (Phase 1.53)
  });
  const missing = () => ({
    name: answers.name.trim() ? '' : FORM.name,
    email: isEmailAddress(answers.email) ? '' : FORM.email,
    password: invite.skips && password.length < 8 ? FORM.password : '',
    terms: answers.terms ? '' : FORM.terms,
  });

  async function submit(event) {
    event.preventDefault();
    if (busy || stop(missing())) return;
    setBusy(true);
    setProblem(null);
    try {
      // The invited address makes the account and joins in one call; a proof that the server refuses goes on with a code.
      if (invite.skips && (await invite.createAndJoin(account()))) return;
      typedPassword.keep(password);
      if (emails.on || (await emails.refresh())) await sendCode();
      navigate({ pathname: `${formPath('teacher')}/code`, search });
      return;
    } catch (error) {
      if (isAccountExists(error)) setProblem({ words: JOIN.haveAccount, signIn: true });
      else {
        const refusal = sendRefusal(error);
        if (refusal.off) return void navigate({ pathname: `${formPath('teacher')}/code`, search });
        if (refusal.email) stop({ email: refusal.email });
        else setProblem({ words: refusal.top });
      }
    }
    setBusy(false);
  }

  if (!ready) return null;
  const answer = (field) => (event) => {
    change({ [field]: event.target.value });
    clear(field);
  };
  const signInInstead = (
    <Button color="inherit" component={RouterLink} size="small" to={signInAs('teacher', search)}>
      {JOIN.signInInstead}
    </Button>
  );
  return (
    <AuthFrame
      title={join.organizationName ? JOIN.joinTitle(join.organizationName) : 'Create your school account'}
      description={
        join.organizationName ? JOIN.createLead : voucherLead() || 'For teachers and anyone who works in a school.'
      }
    >
      {problem ? (
        <Alert action={problem.signIn ? signInInstead : undefined} severity="error" sx={{ width: '100%', mb: 2 }}>
          {problem.words}
        </Alert>
      ) : null}
      <Box component="form" onSubmit={submit} noValidate sx={{ width: '100%' }}>
        <Stack className="mst-auth-stack" spacing={2}>
          <LabeledField
            required
            id="fullName"
            label="Full name"
            name="fullName"
            autoComplete="name"
            inputProps={{ maxLength: 120 }}
            value={answers.name}
            onChange={answer('name')}
            disabled={busy}
            error={Boolean(wrong.name)}
            helperText={wrong.name}
            inputRef={refs.name}
          />
          <EmailInput
            id="email"
            name="email"
            autoComplete="email"
            value={answers.email}
            onChange={answer('email')}
            disabled={busy}
            error={Boolean(wrong.email)}
            helperText={wrong.email}
            inputRef={refs.email}
          />
          {invite.skips ? (
            <PasswordInput
              id="password"
              label="Password"
              name="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clear('password');
              }}
              disabled={busy}
              error={Boolean(wrong.password)}
              helperText={wrong.password || 'Use at least 8 characters.'}
              inputRef={refs.password}
            />
          ) : null}
          {next === JOIN_PATH ? null : (
            <LabeledField
              id="className"
              label="Your first class, like 7B Maths"
              name="className"
              autoComplete="off"
              inputProps={{ maxLength: 100 }}
              value={answers.className}
              onChange={answer('className')}
              disabled={busy}
              helperText="You can leave this empty."
            />
          )}
          <TermsTick
            checked={answers.terms}
            wrong={wrong.terms}
            inputRef={refs.terms}
            disabled={busy}
            onChange={(terms) => {
              change({ terms });
              clear('terms');
            }}
          />
          <Button type="submit" fullWidth variant="contained" disabled={busy} sx={{ py: 1.5 }} data-mst="sign-up-next">
            {busy ? <CircularProgress size={24} color="inherit" /> : invite.skips ? JOIN.createAndJoin : FORM.continue}
          </Button>
        </Stack>
      </Box>
      <OtherWays invited={next === JOIN_PATH} search={search} />
    </AuthFrame>
  );
}
