// The parent side's small window (Phase 1.71): one question with two buttons, or a short form. The safe answer is the blue
// one and has the focus; the phone's Back button and Escape close it.
// Area: family

import { useState } from 'react';
import { Dialog } from '@mui/material';
import { problemWords } from '../problemWords';
import { Button, Message } from './parts';

/** A window over the page, in the parents' look. `title` names it. */
export const Window = ({ open, title, onClose, children }) => (
  <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="pa-window-title">
    <div className="pa pa-window">
      <h2 className="pa-h2" id="pa-window-title">
        {title}
      </h2>
      {children}
    </div>
  </Dialog>
);

/** "Remove Kai?": `stay` and `go` are the words on the buttons; `onGo` may take its time, and may fail. */
export default function Ask({ open, title, stay, go, onStay, onGo, children }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function press() {
    setBusy(true);
    setProblem('');
    try {
      await onGo();
    } catch (error) {
      setProblem(problemWords(error));
      setBusy(false);
    }
  }
  return (
    <Window open={open} title={title} onClose={busy ? undefined : onStay}>
      <p>{children}</p>
      {problem ? <Message>{problem}</Message> : null}
      <Button autoFocus onClick={onStay}>
        {stay}
      </Button>
      <Button second busy={busy} onClick={press}>
        {go}
      </Button>
    </Window>
  );
}
