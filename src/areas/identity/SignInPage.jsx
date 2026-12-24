// The one sign-in, for parents and teachers (design C1 of Phase 1.71's follow-up): the school's glass card, built from the
// parents' parts, which say what's wrong at its field and in plain words. After it: useEntry.js and sides.js, landing().
// Area: identity

import { useCallback, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import AuthFrame from '../../components/auth/AuthFrame';
import { askedByLink, withoutForgot } from '../../components/auth/forgotPassword';
import useAccountEmails from '../../components/auth/useAccountEmails';
import { useAuth } from '../../hooks/useAuth';
import { WIZARD_PATH } from '../assessments/wizardDraft';
import { safeFamilyReturn } from '../family/familyPaths';
import { EmailField, FieldFrame, Tick } from '../family/ui/fields';
import { Button, Message, Quiet, Title } from '../family/ui/parts';
import useProblems, { enterGoesOn } from '../family/ui/useProblems';
import { signInAddress } from '../organizations/joinRules';
import { JOIN } from '../organizations/orgWords';
import { JOIN_PATH } from '../organizations/paths';
import useInvitedEmail from '../organizations/useInvitedEmail';
import useJoinInvite from '../organizations/useJoinInvite';
import { voucherLead } from '../settings/plans/voucherLink';
import ForgotWindow from './ForgotWindow';
import { emailProblem, signInRefusal, typedWrong } from './refusals';
import { readDraft } from './signUpDraft';
import useEntry from './useEntry';
import useRetryOnline from './useRetryOnline';
import { NO_INTERNET, SIGN_UP } from './words';

const REMEMBERED = 'rememberedEmail';

// Storage is optional: without it the email is typed again.
function rememberedEmail() {
  try {
    return localStorage.getItem(REMEMBERED) || '';
  } catch {
    return '';
  }
}
function keepEmail(email, keep) {
  try {
    if (keep) localStorage.setItem(REMEMBERED, email);
    else localStorage.removeItem(REMEMBERED);
  } catch {
    /* see above */
  }
}

/** Why they have to sign in, when a sign-in ran out on a page; '' for whoever opens the app or an invitation. */
function whySignIn(next, from) {
  if (next === WIZARD_PATH || from?.pathname === WIZARD_PATH)
    return 'Your sign-in ran out. Sign in again to carry on where you left off.';
  return next !== JOIN_PATH && safeFamilyReturn(next) ? 'You were signed out. Sign in to go on.' : '';
}

/** "Forgot your password?": open by a press, or by `?forgot=1` in an email of ours, which closing takes out again. */
function useForgot() {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const byLink = askedByLink(search);
  return {
    open: asking || byLink,
    ask: () => setAsking(true),
    close() {
      setAsking(false);
      if (byLink) navigate({ pathname, search: withoutForgot(search), hash }, { replace: true, state });
    },
  };
}

function PasswordWithEye({ wrong, inputRef, ...input }) {
  const [shown, setShown] = useState(false);
  const Eye = shown ? VisibilityOffOutlined : VisibilityOutlined;
  return (
    <FieldFrame label="Password" wrong={wrong}>
      {(attributes) => (
        <span className="pa-with">
          <input
            ref={inputRef}
            type={shown ? 'text' : 'password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            {...attributes}
            {...input}
          />
          <button
            type="button"
            className="pa-show"
            aria-label={shown ? 'Hide the password' : 'Show the password'}
            onMouseDown={(event) => event.preventDefault()} // the cursor stays in the field
            onClick={() => setShown((now) => !now)}
          >
            <Eye aria-hidden />
          </button>
        </span>
      )}
    </FieldFrame>
  );
}

export default function SignInPage() {
  const { login } = useAuth();
  const { state } = useLocation();
  const form = useRef(null);
  const [busy, setBusy] = useState(false);
  const { ready, next, search, go } = useEntry({ hold: busy });
  const join = useJoinInvite(); // from an invitation: the title names the school, and its address is filled in
  const emails = useAccountEmails();
  const forgot = useForgot();
  const [email, setEmail] = useState(() => readDraft().email || rememberedEmail()); // a sign-up's or a reset's, else the kept one
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(() => rememberedEmail() !== '');
  const [problem, setProblem] = useState('');
  const { wrong, refs, stop, clear } = useProblems(['email', 'password'], { start: ready });

  const fillInvited = useCallback((address) => {
    setEmail(address);
    form.current?.elements.password.focus();
  }, []);
  useInvitedEmail(signInAddress(join), email, fillInvited);

  // What stands in the fields counts: a browser can fill them in without a word to the page.
  function typed() {
    const { username, password: secret } = form.current.elements;
    return { email: username.value.trim(), password: secret.value };
  }

  async function signIn(event) {
    event?.preventDefault();
    if (busy) return;
    const now = typed();
    if (stop({ email: emailProblem(now.email), password: now.password ? '' : 'Type your password.' })) return;
    setBusy(true);
    setProblem('');
    try {
      const account = await login(now.email, now.password);
      keepEmail(now.email, remember);
      go(account);
    } catch (error) {
      if (typedWrong(error)) stop({ password: signInRefusal(error) });
      else setProblem(signInRefusal(error));
      setBusy(false);
    }
  }
  useRetryOnline(problem === NO_INTERNET, signIn);

  if (!ready) return null;
  const said = whySignIn(next, state?.from);
  return (
    <>
      <AuthFrame
        shared
        title={<Title tab="Sign in">{join.organizationName ? JOIN.joinTitle(join.organizationName) : 'Sign in'}</Title>}
        description={
          join.organizationName
            ? JOIN.signInLead
            : voucherLead() || (
                <span className="mst-auth-both">
                  Homework help for parents.
                  <br />
                  Marking for teachers.
                </span>
              )
        }
      >
        <form ref={form} className="pa pa-form" noValidate onSubmit={signIn} onKeyDown={enterGoesOn}>
          {problem ? <Message>{problem}</Message> : said ? <Message kind="say">{said}</Message> : null}
          <EmailField
            label="Your email"
            name="username"
            autoComplete="username"
            value={email}
            wrong={wrong.email}
            inputRef={refs.email}
            onChange={(event) => {
              setEmail(event.target.value);
              clear('email');
              if (password) clear('password'); // "that email or password isn't right" stands there
            }}
          />
          <PasswordWithEye
            name="password"
            autoComplete="current-password"
            value={password}
            wrong={wrong.password}
            inputRef={refs.password}
            onChange={(event) => {
              setPassword(event.target.value);
              clear('password');
            }}
          />
          <div className="mst-auth-more">
            <Tick name="remember" checked={remember} onChange={(event) => setRemember(event.target.checked)}>
              Remember my email
            </Tick>
            <Quiet
              onClick={() => {
                setEmail(typed().email);
                forgot.ask();
              }}
              data-mst="forgot-password"
            >
              Forgot your password?
            </Quiet>
          </div>
          <Button type="submit" busy={busy} busyWords="Signing in…" data-mst="sign-in">
            Sign in
          </Button>
        </form>
        <div className="mst-auth-new">
          <p>New here?</p>
          <Link className="mst-auth-second" to={{ pathname: '/register', search }} data-mst="sign-up">
            {SIGN_UP}
          </Link>
        </div>
      </AuthFrame>
      {emails.loaded && forgot.open ? <ForgotWindow email={email} on={emails.on} onClose={forgot.close} /> : null}
    </>
  );
}
