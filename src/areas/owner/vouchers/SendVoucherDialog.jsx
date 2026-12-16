// Send by email (design.md §3.9): addresses in, up to the emails that can go now, then who it went to and why any were
// skipped. A voucher that can't be emailed, or a day with no room left, says so and offers only Close.
// Area: owner

import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { ownerError } from '../ownerApi';
import { useSendVoucher } from '../ownerQueries';
import {
  SEND,
  blockedBy,
  notEmails,
  notSendable,
  readEmails,
  roomOf,
  sendProblem,
  sendWarning,
  skippedLine,
} from './voucherSend';
import './vouchers.css';

// What the dialog says in place of the field when nothing can be sent.
function Blocked({ why }) {
  if (why === 'no_room') return <p className="owner-voucher-line">{SEND.noRoom}</p>;
  return <Alert severity="info">{SEND.blocked[why]}</Alert>;
}

// Who it went to, then "Not sent to {n}:" over one line for each address skipped, with why (T4).
function Result({ result }) {
  const skipped = result.skipped || [];
  return (
    <>
      <p className="owner-voucher-line" role="status">
        {SEND.sent(result.sent)}
      </p>
      {skipped.length ? (
        <>
          <p className="owner-voucher-line">{SEND.notSent(skipped.length)}</p>
          <ul className="owner-voucher-skips">
            {skipped.map((skip) => (
              <li key={skip.email}>{skippedLine(skip)}</li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

export default function SendVoucherDialog({ voucher, emailsCanGo, onClose }) {
  const send = useSendVoucher();
  const [text, setText] = useState('');
  const [pressed, setPressed] = useState(false); // Send was pressed with the field empty
  const [result, setResult] = useState(null);
  const [refused, setRefused] = useState(''); // the voucher's state, when the server says it can't be sent
  const [error, setError] = useState('');
  const busy = send.isPending;
  const emails = readEmails(text);
  const bad = notEmails(emails); // named under the field, and left out of Send's count (T3)
  const room = roomOf(emailsCanGo);
  const blocked = refused || blockedBy(voucher, room);
  const problem = sendProblem(emails, room, pressed);
  const warning = sendWarning(emails, voucher);
  const close = busy ? undefined : onClose; // a send in flight finishes before the dialog goes

  // Send is never disabled (design §7): pressed with a problem, it shows the problem under the field.
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setPressed(true);
    if (!emails.length || sendProblem(emails, room, true)) return;
    setError('');
    try {
      setResult(await send.mutateAsync({ id: voucher.id, body: { emails } }));
    } catch (failure) {
      const state = notSendable(failure);
      if (state) setRefused(state);
      else setError(ownerError(failure, SEND.failed));
    }
  }

  const finished = Boolean(result || blocked);
  return (
    <Dialog
      aria-labelledby="owner-voucher-send-title"
      fullWidth
      maxWidth="sm"
      onClose={close}
      open
      PaperProps={{ component: 'form', noValidate: true, onSubmit: submit, 'data-mst': 'owner-send-voucher' }}
    >
      <DialogTitle id="owner-voucher-send-title">{SEND.title(voucher.code)}</DialogTitle>
      <DialogContent className="owner-dialog-body">
        {result ? <Result result={result} /> : null}
        {!result && blocked ? <Blocked why={blocked} /> : null}
        {finished ? null : (
          <>
            <TextField
              error={Boolean(problem)}
              fullWidth
              helperText={problem || (bad.length ? SEND.notEmails(bad) : SEND.hint(room))}
              inputProps={{ autoComplete: 'off', name: 'voucher-emails', spellCheck: false }}
              label={SEND.field}
              maxRows={10}
              minRows={4}
              multiline
              onChange={(event) => {
                setText(event.target.value);
                setPressed(false);
              }}
              value={text}
            />
            <div className="owner-voucher-notes">
              <p>{SEND.what}</p>
              <p>{SEND.who}</p>
            </div>
            {warning ? <Alert severity="warning">{warning}</Alert> : null}
            {error ? <Alert severity="error">{error}</Alert> : null}
          </>
        )}
      </DialogContent>
      <DialogActions>
        {finished ? (
          <Button onClick={onClose} variant="outlined">
            {result ? SEND.done : SEND.close}
          </Button>
        ) : (
          <>
            <Button onClick={close}>{SEND.cancel}</Button>
            <Button data-mst="owner-voucher-send" type="submit" variant="contained">
              {busy ? SEND.sending : SEND.send(emails.length - bad.length)}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
