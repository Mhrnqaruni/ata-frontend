// The one dialog for an owner change: its fields, a required Reason and the verb as the button (design §3.12). The verb
// waits for a reason long enough to send; a refusal shows inside the dialog, and the parent closes it when onSubmit resolves.
// Area: owner

import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { ownerError } from '../ownerApi';
import { REASON, SAVE_FAILED } from './billingWords';
import { cleanReason, reasonLongEnough, reasonProblem } from './reasonRule';

export default function ReasonDialog({
  title,
  verb,
  intro,
  children,
  ready = true,
  danger = false,
  onSubmit,
  onClose,
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const problem = reasonProblem(reason);
  const showProblem = touched && Boolean(problem);

  async function submit(event) {
    event.preventDefault();
    setTouched(true);
    if (busy || problem || !ready) return;
    setBusy(true);
    setError('');
    try {
      await onSubmit(cleanReason(reason));
    } catch (failure) {
      setError(ownerError(failure, SAVE_FAILED));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="owner-reason-title"
      fullWidth
      maxWidth="sm"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', noValidate: true, onSubmit: submit, 'data-mst': 'owner-reason-dialog' }}
    >
      <DialogTitle id="owner-reason-title">{title}</DialogTitle>
      <DialogContent className="owner-dialog-body">
        {intro}
        {children}
        <TextField
          disabled={busy}
          error={showProblem}
          fullWidth
          helperText={showProblem ? problem : REASON.help}
          inputProps={{ maxLength: 2000 }}
          label={REASON.label}
          minRows={3}
          multiline
          onBlur={() => setTouched(true)}
          onChange={(event) => setReason(event.target.value)}
          required
          value={reason}
        />
        {error ? <Alert severity="error">{error}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button
          color={danger ? 'error' : 'primary'}
          data-mst="owner-reason-submit"
          disabled={busy || !ready || !reasonLongEnough(reason)}
          type="submit"
          variant="contained"
        >
          {busy ? 'Saving…' : verb}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
