// The one dialog for an owner change: its fields, a required Reason and the verb as the button (design §3.12). The verb
// waits for a reason long enough to send; a refusal shows inside the dialog, and the parent closes it when onSubmit resolves.
// Area: owner

import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { ownerError } from '../ownerApi';
import { REASON, SAVE_FAILED } from './billingWords';
import { cleanReason, reasonLongEnough, reasonProblem } from './reasonRule';
import './actionBox.css';

// `width` is for a dialog with a table (Phase 1.70): that many pixels, and a little taller on a low window. `startRefusal`:
// it comes back after another dialog had its place, and says at once what was refused there.
export default function ReasonDialog({
  title,
  verb,
  intro,
  children,
  ready = true,
  danger = false,
  width,
  startReason = '',
  startRefusal = '',
  reasonRows = 3,
  busyWords = 'Saving…',
  onSubmit,
  onClose,
}) {
  const [reason, setReason] = useState(startReason);
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(startRefusal);
  const [scrolls, setScrolls] = useState(false);
  const middle = useRef(null);
  const refusal = useRef(null);
  const problem = reasonProblem(reason);
  const showProblem = touched && Boolean(problem);

  // A refusal is always in view: on a low window it may be below the part that scrolls.
  useEffect(() => {
    if (error) refusal.current?.scrollIntoView({ block: 'nearest' });
  }, [error]);

  // A wide dialog draws a line above its buttons while its middle part scrolls under them. What's in it may change at any
  // render, so it's measured after each one.
  useEffect(() => {
    if (!width) return undefined;
    const measure = () => setScrolls(middle.current?.scrollHeight > middle.current?.clientHeight + 1);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });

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
      maxWidth={width ? false : 'sm'}
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{
        className: width ? 'owner-dialog-wide' : undefined,
        component: 'form',
        noValidate: true,
        onSubmit: submit,
        style: width ? { maxWidth: width } : undefined,
        'data-mst': 'owner-reason-dialog',
      }}
      transitionDuration={startRefusal ? 0 : undefined}
    >
      <DialogTitle id="owner-reason-title">{title}</DialogTitle>
      <DialogContent className="owner-dialog-body" ref={middle}>
        {intro}
        {children}
        <TextField
          disabled={busy}
          error={showProblem}
          fullWidth
          helperText={showProblem ? problem : REASON.help}
          inputProps={{ maxLength: 2000 }}
          label={REASON.label}
          minRows={reasonRows}
          multiline
          onBlur={() => setTouched(true)}
          onChange={(event) => setReason(event.target.value)}
          required
          value={reason}
        />
        {error ? (
          <Alert className="owner-dialog-refusal" ref={refusal} severity="error">
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions className={scrolls ? 'owner-dialog-line' : undefined}>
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
          {busy ? busyWords : verb}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
