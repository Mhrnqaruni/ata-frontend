// The two small windows of the parents' Settings (Phase 1.71, design A9): the name and the password, in the parents' look.
// A new password signs every device out, and the page says so before the press.
// Area: family

import { useState } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import authService from '../../../services/authService';
import { problemWords } from '../problemWords';
import { Window } from '../ui/Ask';
import { Field, PasswordField } from '../ui/fields';
import { Button, Message } from '../ui/parts';
import useProblems from '../ui/useProblems';

const MIN_LENGTH = 8;

/** Sends a window's form: { busy, problem, send }. `work` does it; what it throws becomes words. */
function useSending(work) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem(problemWords(error));
    }
    setBusy(false);
  }
  return { busy, problem, send };
}

/** `onClose(true)` when the name was saved. */
export function NameWindow({ onClose }) {
  const { user } = useAuth();
  const [name, setName] = useState(user?.fullName ?? '');
  const { wrong, refs, stop, clear } = useProblems(['name']);
  const { busy, problem, send } = useSending(async () => {
    if (stop(name.trim() ? {} : { name: 'Type your name.' })) return;
    await authService.updateName(name.trim());
    onClose(true);
  });
  return (
    <Window open title="Your name" onClose={busy ? undefined : onClose}>
      <form className="pa-form" noValidate onSubmit={send}>
        <Field
          label="Name"
          name="name"
          autoComplete="name"
          maxLength={120}
          value={name}
          wrong={wrong.name}
          inputRef={refs.name}
          onChange={(event) => {
            setName(event.target.value);
            clear('name');
          }}
        />
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" busy={busy} data-mst="save-name">
          Save
        </Button>
        <Button second onClick={() => onClose(false)}>
          Go back
        </Button>
      </form>
    </Window>
  );
}

export function PasswordWindow({ onClose }) {
  const { user, logout } = useAuth();
  const [old, setOld] = useState('');
  const [fresh, setFresh] = useState('');
  const { wrong, refs, stop, clear } = useProblems(['old', 'fresh']);
  const { busy, problem, send } = useSending(async () => {
    const problems = {
      ...(old ? {} : { old: 'Type the password you use now.' }),
      ...(fresh.length >= MIN_LENGTH ? {} : { fresh: 'Use 8 or more letters or numbers.' }),
    };
    if (stop(problems)) return;
    try {
      await authService.changePassword(old, fresh);
    } catch (error) {
      if (error.status !== 400) throw error;
      return void stop({ old: 'That isn’t the password you use now. Try again.' });
    }
    logout(); // the server signed every device out, this one too
  });
  return (
    <Window open title="Your password" onClose={busy ? undefined : onClose}>
      <form className="pa-form" noValidate onSubmit={send}>
        <p>After this you sign in again with the new password.</p>
        <input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden />
        <PasswordField
          label="The password you use now"
          name="current-password"
          autoComplete="current-password"
          value={old}
          wrong={wrong.old}
          inputRef={refs.old}
          onChange={(event) => {
            setOld(event.target.value);
            clear('old');
          }}
        />
        <PasswordField
          label="A new password"
          hint="8 or more letters or numbers"
          name="new-password"
          autoComplete="new-password"
          value={fresh}
          wrong={wrong.fresh}
          inputRef={refs.fresh}
          onChange={(event) => {
            setFresh(event.target.value);
            clear('fresh');
          }}
        />
        {problem ? <Message>{problem}</Message> : null}
        <Button type="submit" busy={busy} data-mst="change-password">
          Save the new password
        </Button>
        <Button second onClick={onClose}>
          Go back
        </Button>
      </form>
    </Window>
  );
}
