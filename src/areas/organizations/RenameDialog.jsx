// The Rename organisation dialog (design §3.4): the name, selected, with Cancel and Save. Admins only; the new name
// reaches the switcher and the page through the spaces read again after it.
// Area: organizations

import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { useSnackbar } from '../../hooks/useSnackbar';
import { codeOf, refreshOrganization, renameOrganization } from '../../services/organizationService';
import { RENAME, codeWords } from './orgWords';

const NAME_MAX = 80;

/** Mounted afresh each time it opens, from the organisation as it is now. */
export default function RenameDialog({ organization, onClose }) {
  const { showSnackbar } = useSnackbar();
  const [name, setName] = useState(organization.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const trimmed = name.trim();
    if (busy || !trimmed) return;
    if (trimmed === organization.name) return onClose();
    setBusy(true);
    setError('');
    try {
      const renamed = await renameOrganization(organization.id, trimmed);
      await refreshOrganization();
      showSnackbar(RENAME.saved(renamed.name), 'success');
      onClose();
    } catch (failure) {
      setError(codeWords(codeOf(failure), organization.name, RENAME.failed));
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="rename-organization"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', onSubmit: submit, 'data-mst': 'rename-organization-dialog' }}
    >
      <DialogTitle id="rename-organization">{RENAME.title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          disabled={busy}
          error={Boolean(error)}
          fullWidth
          helperText={error || undefined}
          inputProps={{ maxLength: NAME_MAX }}
          label={RENAME.label}
          onChange={(event) => setName(event.target.value)}
          onFocus={(event) => event.target.select()}
          value={name}
        />
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {RENAME.cancel}
        </Button>
        <Button disabled={busy || !name.trim()} type="submit" variant="contained">
          {busy ? RENAME.saving : RENAME.save}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
