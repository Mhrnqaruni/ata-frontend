// How the owner connects Claude (Phase 1.70, the follow-up's design.md §3.4): the command for their own computer, the steps,
// and "Check again". It asks for nothing secret, and learns only whether Claude answers.
// Area: owner

import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import useCopy from '../vouchers/useCopy';
import { BELOW, connectWords, needOf, OWN_WINDOW, RUN, stillWords } from './signInWords';

const Sentence = ({ text }) => text.split('**').map((part, n) => (n % 2 ? <b key={part}>{part}</b> : part));

// What is wrong. It gets the focus, so it's read first, and again when it says something else. It is a part of its own
// because the dialog puts its content on the page after its own effects.
function Why({ what, more }) {
  const box = useRef(null);
  useEffect(() => {
    box.current?.focus();
  }, [what]);
  return (
    <div className="owner-box" data-tone="warn" ref={box} tabIndex={-1}>
      <p className="owner-model-warn">
        <WarningAmberRounded aria-hidden="true" />
        <span>{what}</span>
      </p>
      {more ? <p className="owner-box-result">{more}</p> : null}
    </div>
  );
}

// Text in a box and not a field, so nobody takes it for a place to type something in.
function Command({ text }) {
  const { copied, copy } = useCopy();
  return (
    <div className="owner-command">
      <code>{text}</code>
      <Button onClick={() => copy('command', text)} size="small">
        {copied ? 'Copied' : 'Copy'}
      </Button>
    </div>
  );
}

// `need` is why it opened, and `again` that Claude was on. `onCheck` asks the server once more, and closes this when Claude
// answers. Another need brings its own title and box; `onOther` gets a refusal that no step here can mend.
export default function SignInDialog({ again, data, need: first, onCheck, onClose, onOther }) {
  const [need, setNeed] = useState(first);
  const [still, setStill] = useState('');
  const [busy, setBusy] = useState(false);
  const button = useRef(null);
  const { title, what, more, steps } = connectWords(need, again, data.gemini);

  // After "Still …" the keyboard is where it was.
  useEffect(() => {
    if (still) button.current?.focus();
  }, [still]);

  async function check() {
    setBusy(true);
    setStill('');
    try {
      await onCheck();
      return;
    } catch (failure) {
      const now = needOf(failure);
      if (!now && failure?.response) {
        onOther(failure);
        return;
      }
      if (now && now !== need) setNeed(now);
      else setStill(stillWords(now));
    }
    setBusy(false);
  }

  return (
    <Dialog
      aria-labelledby="owner-sign-in-title"
      fullWidth
      maxWidth={false}
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ 'data-mst': 'owner-sign-in-dialog', style: { maxWidth: 720 } }} // most steps stand on one line
      transitionDuration={again ? undefined : 0} // it takes the question's place, so the page behind stays dark
    >
      <DialogTitle id="owner-sign-in-title">{title}</DialogTitle>
      <DialogContent className="owner-dialog-body">
        <Why more={more} what={what} />
        <ol className="owner-steps">
          <li>
            {RUN}
            <Command text={data.claude.sign_in} />
            <p className="owner-model-basis">{OWN_WINDOW}</p>
          </li>
          {steps.map((step) => (
            <li key={step}>
              <Sentence text={step} />
            </li>
          ))}
        </ol>
        <p className="owner-model-basis">{BELOW}</p>
      </DialogContent>
      <DialogActions>
        <p className="owner-sign-in-still" role="status">
          {still}
        </p>
        <Button disabled={busy} onClick={onClose}>
          {again ? 'Close' : 'Cancel'}
        </Button>
        <Button data-mst="owner-sign-in-check" disabled={busy} onClick={check} ref={button} variant="contained">
          {busy ? 'Checking…' : 'Check again'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
