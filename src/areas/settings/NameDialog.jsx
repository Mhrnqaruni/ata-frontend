// The Change name dialog on Settings → Account (design §3.3): the display name, with Cancel and Save name. The menu and
// other tabs read the account again after a save.
// Area: settings

import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { useAuth } from '../../hooks/useAuth';
import { useSnackbar } from '../../hooks/useSnackbar';
import authService from '../../services/authService';
import { NAME } from './words';

const NAME_MAX = 120;

/** Mounted afresh each time it opens, from the name as it is now. */
export default function NameDialog({ onClose }) {
  const { user } = useAuth();
  const { showSnackbar } = useSnackbar();
  const [name, setName] = useState(user?.fullName || user?.full_name || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const trimmed = name.trim();
    if (busy || !trimmed) return;
    setBusy(true);
    setError('');
    try {
      await authService.updateName(trimmed);
      showSnackbar(NAME.saved, 'success');
      onClose();
    } catch (failure) {
      const detail = failure.response?.data?.detail;
      setError(typeof detail === 'string' && detail ? detail : NAME.failed);
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="settings-name-title"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', onSubmit: submit, 'data-mst': 'change-name-dialog' }}
    >
      <DialogTitle id="settings-name-title">{NAME.title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          disabled={busy}
          error={Boolean(error)}
          fullWidth
          helperText={error || undefined}
          inputProps={{ maxLength: NAME_MAX }}
          label={NAME.label}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
          value={name}
        />
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {NAME.cancel}
        </Button>
        <Button data-mst="save-name" disabled={busy || !name.trim()} type="submit" variant="contained">
          {busy ? NAME.saving : NAME.save}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
