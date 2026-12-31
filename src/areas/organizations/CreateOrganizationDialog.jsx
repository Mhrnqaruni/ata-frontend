// The Create an organisation dialog (design §3.3): a name, and one line saying what comes next. Create waits for a name
// and for its own answer, then switches into the new organisation and opens its Home.
// Area: organizations

import { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import { codeOf, createOrganization, readOrganization, refreshSpaces } from '../../services/organizationService';
import { useSpace } from './SpaceProvider';
import { CREATE } from './words';

const NAME_MAX = 80;

/** Mounted afresh each time it opens; `onClose` closes it. */
export default function CreateOrganizationDialog({ onClose }) {
  const { switchSpace } = useSpace();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [nameError, setNameError] = useState('');
  const [error, setError] = useState('');
  const unsure = useRef(false); // a try ended with no answer from the server, so the organisation may exist already

  // Into the new organisation, to its Home. If the teacher declines the leave guard, they stay where they are, and the
  // menu still learns of the organisation.
  async function enter(organization) {
    const switched = await switchSpace(organization.id, {
      name: organization.name,
      to: '/',
      message: CREATE.ready(organization.name),
    });
    if (!switched) await refreshSpaces();
    onClose();
  }

  async function submit(event) {
    event.preventDefault();
    const trimmed = name.trim();
    if (busy || !trimmed) return;
    setBusy(true);
    setNameError('');
    setError('');
    try {
      await enter(await createOrganization(trimmed));
    } catch (failure) {
      const code = codeOf(failure);
      const existing = readOrganization(failure?.response?.data?.organization);
      if (code === 'ALREADY_IN_ORGANIZATION' && unsure.current && existing) {
        await enter(existing); // its own earlier try did go through: that counts as made (SOT-4, round 3 Q32)
        return;
      }
      unsure.current ||= !failure?.response || failure.response.status >= 500;
      if (code === 'NAME_INVALID') setNameError(CREATE.tooLong);
      else setError(code === 'ALREADY_IN_ORGANIZATION' ? CREATE.already : CREATE.failed);
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="create-organization"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', onSubmit: submit, 'data-mst': 'create-organization-dialog' }}
    >
      <DialogTitle id="create-organization">{CREATE.title}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2 }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        <TextField
          autoFocus
          disabled={busy}
          error={Boolean(nameError)}
          fullWidth
          helperText={nameError || undefined}
          inputProps={{ maxLength: NAME_MAX }}
          label={CREATE.label}
          onChange={(event) => setName(event.target.value)}
          placeholder={CREATE.placeholder}
          value={name}
        />
        <Typography sx={{ fontSize: 14, lineHeight: '20px', color: 'var(--mst-ink-2)' }}>{CREATE.note}</Typography>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {CREATE.cancel}
        </Button>
        <Button disabled={busy || !name.trim()} type="submit" variant="contained">
          {busy ? CREATE.creating : CREATE.create}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
