// The dialog that deletes an organisation (Phase 1.52 S4.4; design §3.8): what happens to everyone, said in four lines
// and one reassurance, and the organisation's name to type before Delete organisation can be pressed.
// Area: organizations

import { useId, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  useMediaQuery,
} from '@mui/material';
import BlockRounded from '@mui/icons-material/BlockRounded';
import CreditCardOffOutlined from '@mui/icons-material/CreditCardOffOutlined';
import FolderOffOutlined from '@mui/icons-material/FolderOffOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import PlayDisabledOutlined from '@mui/icons-material/PlayDisabledOutlined';
import { codeOf, deleteOrganization } from '../../services/organizationService';
import { nameMatches } from './orgRules';
import { DELETE, codeWords } from './orgWords';
import { DELETE_PAID } from './planWords';
import useBackToPersonal from './useBackToPersonal';
import './organization.css';

/** `organization` is { id, name }; `teachers` is how many teachers lose access (the members list's count). */
export default function DeleteOrganizationDialog({ organization, teachers, onClose, paidPlan = false }) {
  const id = useId();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const backToPersonal = useBackToPersonal();
  const phone = useMediaQuery('(max-width:599px)');
  const matches = nameMatches(typed, organization.name);
  const lines = [
    [PeopleAltOutlined, DELETE.lose(teachers, organization.name)],
    ...(paidPlan ? [[CreditCardOffOutlined, DELETE_PAID]] : []), // a paid plan: what happens to the payment
    [PlayDisabledOutlined, DELETE.ends],
    [FolderOffOutlined, DELETE.nobody],
    [BlockRounded, DELETE.undo],
  ];

  async function remove(event) {
    event.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    setError('');
    try {
      await deleteOrganization(organization.id, typed);
    } catch (failure) {
      setError(codeWords(codeOf(failure), organization.name, DELETE.failed));
      setBusy(false);
      return;
    }
    onClose();
    await backToPersonal(DELETE.deleted(organization.name)); // the admin lands in Personal's Home, with the message
  }

  return (
    <Dialog
      aria-labelledby={`${id}-title`}
      className="mst-org-sheet"
      fullScreen={phone}
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', onSubmit: remove, 'data-mst': 'delete-organisation-dialog' }}
    >
      <DialogTitle id={`${id}-title`} sx={{ overflowWrap: 'anywhere' }}>
        {DELETE.title(organization.name)}
      </DialogTitle>
      <DialogContent>
        <ul className="mst-org-delete-lines">
          {lines.map(([Icon, text]) => (
            <li key={text}>
              <Icon aria-hidden="true" />
              <span>{text}</span>
            </li>
          ))}
        </ul>
        <p className="mst-org-delete-keeps">
          <PersonOutlineRounded aria-hidden="true" />
          <span>{DELETE.personal}</span>
        </p>
        <label className="mst-org-delete-label" htmlFor={`${id}-name`}>
          {DELETE.confirmBefore}
          <strong>{organization.name}</strong>
          {DELETE.confirmAfter}
        </label>
        <TextField
          autoComplete="off"
          autoFocus
          disabled={busy}
          fullWidth
          id={`${id}-name`}
          inputProps={{ 'data-mst': 'delete-organisation-name' }}
          onChange={(event) => setTyped(event.target.value)}
          value={typed}
        />
        {error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose} variant="outlined">
          {DELETE.cancel}
        </Button>
        <Button color="error" data-mst="confirm" disabled={!matches || busy} type="submit" variant="contained">
          {busy ? DELETE.deleting : DELETE.button}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
