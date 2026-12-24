// "Check your email" in the parents' look (Phase 1.71, design A6): the code and a password make the account, then the
// child, then the child's Home. While the server sends no emails it's the password alone.
// Area: identity

import { Navigate, useNavigate } from 'react-router-dom';
import { clockLabel } from '../../components/auth/codeRules';
import { signInAs } from '../../services/sides';
import { afterAdding } from '../family/child/subjectRules';
import { OpenPage } from '../family/ui/Frame';
import { Field, PasswordField } from '../family/ui/fields';
import { Button, Message, Quiet, QuietLinks, Title } from '../family/ui/parts';
import { enterGoesOn } from '../family/ui/useProblems';
import { createRefusal, sendRefusal } from './refusals';
import useCodePage from './useCodePage';
import { saveDraftChild } from './useSignUp';
import { NO_INTERNET } from './words';

const SIGN_IN = signInAs('parent'); // whoever filled in the parents' form has chosen the parents' side
const WORDS = {
  short: 'Type the 6 numbers from the email.',
  password: 'Use 8 or more letters or numbers.',
  noInternet: NO_INTERNET,
  sent: 'We sent a new code. Use the newest one.',
};

const SentTo = ({ email, onChange }) => (
  <p className="pa-lead">
    We sent a code with 6 numbers to{' '}
    <b className="pa-any" style={{ color: 'var(--pa-ink)' }}>
      {email}
    </b>
    .{' '}
    <Quiet onClick={onChange} data-mst="change-email">
      Change it
    </Quiet>
  </p>
);

function CodeField({ page }) {
  const sendNew = (
    <Quiet onClick={page.sendAgain} data-mst="send-new-code">
      Send a new one
    </Quiet>
  );
  return (
    <Field
      label="The code"
      hint="Look at your emails and come back. This page waits for you. No email? Look in the folder “Spam” or “Junk”."
      name="code"
      data-code=""
      inputMode="numeric"
      autoComplete="one-time-code"
      value={page.code}
      wrong={
        page.wrong.code && page.again ? (
          <>
            {page.wrong.code} {sendNew}
          </>
        ) : (
          page.wrong.code
        )
      }
      inputRef={page.refs.code}
      onChange={page.changeCode}
    />
  );
}

export default function ParentCodePage() {
  const navigate = useNavigate();
  const page = useCodePage('parent', {
    words: WORDS,
    createRefusal,
    sendRefusal,
    // The account is there. If only the child can't be saved, "Add your child" opens, already filled in.
    async finish(user, answers) {
      const id = await saveDraftChild(user, answers).catch(() => '');
      navigate(id ? afterAdding(id, answers.year) : '/family/add-child', { replace: true });
    },
  });
  if (page.show === 'wait') return null;
  if (page.show === 'form') return <Navigate to={page.toForm} replace />;
  const byCode = page.show === 'code';
  return (
    <OpenPage>
      <form className="pa-form" noValidate onSubmit={page.submit} onKeyDown={enterGoesOn}>
        <Title>{byCode ? 'Check your email' : 'Make a password'}</Title>
        {byCode ? <SentTo email={page.email} onChange={page.changeEmail} /> : null}
        {byCode ? <CodeField page={page} /> : null}
        {/* the address next to the new password, so that the phone keeps both */}
        <input type="email" name="email" autoComplete="username" value={page.email} readOnly hidden />
        <PasswordField
          label={byCode ? 'Make a password' : 'Your password'}
          hint="8 or more letters or numbers"
          name="new-password"
          autoComplete="new-password"
          value={page.password}
          wrong={page.wrong.password}
          inputRef={page.refs.password}
          onChange={page.changePassword}
        />
        {page.problem ? <Message>{page.problem}</Message> : null}
        {page.said ? <Message kind="good">{page.said}</Message> : null}
        {page.exists ? (
          <>
            <Message>You already have an account. Sign in with your password.</Message>
            <Button to={SIGN_IN} data-mst="sign-in-instead">
              Sign in
            </Button>
          </>
        ) : (
          <Button type="submit" busy={page.busy} data-mst="create-with-code">
            Create my account
          </Button>
        )}
      </form>
      {byCode && !page.exists ? (
        <QuietLinks>
          {page.wait > 0 ? (
            <span className="pa-small">Send again in {clockLabel(page.wait)}</span>
          ) : (
            <Quiet onClick={page.sendAgain} data-mst="send-code-again">
              Send the code again
            </Quiet>
          )}
          <Quiet to={SIGN_IN} data-mst="sign-in-instead">
            I have an account
          </Quiet>
        </QuietLinks>
      ) : null}
    </OpenPage>
  );
}
