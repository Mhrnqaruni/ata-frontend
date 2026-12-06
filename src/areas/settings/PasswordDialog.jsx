// The Change password dialog on Settings → Account (design §3.3): the current and the new password. A change signs every
// session out, this one included, so the teacher signs in again with the new password.
// Area: settings

import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, TextField } from '@mui/material';
import { useAuth } from '../../hooks/useAuth';
import authService from '../../services/authService';
import { PASSWORD } from './words';

const MIN_LENGTH = 8;

/** Mounted afresh each time it opens. */
export default function PasswordDialog({ onClose }) {
  const { logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy || !current || next.length < MIN_LENGTH) return;
    setBusy(true);
    setError('');
    try {
      await authService.changePassword(current, next);
      logout();
      onClose();
    } catch (failure) {
      const detail = failure.response?.data?.detail;
      setError(typeof detail === 'string' && detail ? detail : PASSWORD.interrupted);
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="settings-password-title"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', onSubmit: submit, 'data-mst': 'change-password-dialog' }}
    >
      <DialogTitle id="settings-password-title">{PASSWORD.title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2 }}>
        <TextField
          autoComplete="current-password"
          autoFocus
          disabled={busy}
          fullWidth
          label={PASSWORD.current}
          onChange={(event) => setCurrent(event.target.value)}
          type="password"
          value={current}
        />
        <TextField
          autoComplete="new-password"
          disabled={busy}
          error={Boolean(error)}
          fullWidth
          helperText={error || undefined}
          label={PASSWORD.next}
          onChange={(event) => setNext(event.target.value)}
          type="password"
          value={next}
        />
        <DialogContentText sx={{ fontSize: 14, lineHeight: '20px' }}>{PASSWORD.help}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {PASSWORD.cancel}
        </Button>
        <Button
          data-mst="change-password"
          disabled={busy || !current || next.length < MIN_LENGTH}
          type="submit"
          variant="contained"
        >
          {busy ? PASSWORD.changing : PASSWORD.change}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
