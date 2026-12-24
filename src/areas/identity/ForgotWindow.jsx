// "Forgot your password?" for parents and teachers (Phase 1.71, design A4): an address, then a link by email; the answer is
// the same for every address, so it tells a stranger nothing (Phase 1.65). It wears the look it stands in (signIn.css).
// Area: identity

import { useState } from 'react';
import authService from '../../services/authService';
import useSupportContact from '../family/settings/useSupportContact';
import { Window } from '../family/ui/Ask';
import { EmailField } from '../family/ui/fields';
import { Button, Message } from '../family/ui/parts';
import useProblems from '../family/ui/useProblems';
import { emailProblem, sendRefusal } from './refusals';
import { keepDraft } from './signUpDraft';

// The server sends no emails: a person helps.
function WriteToUs({ onClose }) {
  const contact = useSupportContact();
  return (
    <Window open title="Forgot your password?" onClose={onClose}>
      <p>
        Write to us, and we help you: <a href={contact.href}>{contact.words}</a>
      </p>
      <Button onClick={onClose}>Go back</Button>
    </Window>
  );
}

/** `email`: the address typed so far; `on`: whether the server sends emails. */
export default function ForgotWindow({ email, on, onClose }) {
  const [address, setAddress] = useState(email);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [off, setOff] = useState(!on);
  const [sentTo, setSentTo] = useState('');
  const { wrong, refs, stop, clear } = useProblems(['email']);

  async function send(event) {
    event.preventDefault();
    if (busy || stop({ email: emailProblem(address) })) return;
    setBusy(true);
    setProblem('');
    try {
      await authService.forgotPassword(address.trim()); // no side: the server opens the page of the side used last
      keepDraft({ email: address.trim() }); // the sign-in after the new password knows it
      setSentTo(address.trim());
    } catch (error) {
      const refusal = sendRefusal(error);
      if (refusal.off) setOff(true);
      else if (refusal.email) stop({ email: refusal.email });
      else setProblem(refusal.top);
    }
    setBusy(false);
  }

  if (off) return <WriteToUs onClose={onClose} />;
  if (sentTo)
    return (
      <Window open title="Look at your emails" onClose={onClose}>
        <p>
          If <b className="pa-any">{sentTo}</b> has an account, we sent it a link to make a new password. The link works
          for one hour.
        </p>
        <p className="pa-small">No email? Look in the folder “Spam” or “Junk”.</p>
        <Button autoFocus onClick={onClose} data-mst="forgot-done">
          OK
        </Button>
      </Window>
    );
  return (
    <Window open title="Forgot your password?" onClose={busy ? undefined : onClose}>
      <form className="pa-form" noValidate onSubmit={send}>
        <p>Type your email. We’ll send you a link to make a new password.</p>
        <EmailField
          label="Your email"
          name="email"
          autoComplete="email"
          value={address}
          wrong={wrong.email}
          inputRef={refs.email}
          onChange={(event) => {
            setAddress(event.target.value);
            clear('email');
          }}
        />
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" busy={busy} data-mst="send-reset-link">
          Send the link
        </Button>
        <Button second onClick={onClose}>
          Go back
        </Button>
      </form>
    </Window>
  );
}
