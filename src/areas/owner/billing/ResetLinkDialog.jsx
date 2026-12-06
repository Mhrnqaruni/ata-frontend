// "Help back in" (design §3.12, SOT-10.5): the owner confirms the teacher controls the account's email, gives a reason,
// and gets a one-time reset link, shown once here, never kept in a cache, to send from the support mailbox.
// Area: owner

import { useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  TextField,
} from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { useResetLink } from '../ownerQueries';
import ReasonDialog from './ReasonDialog';
import { resetLinkOf } from './actionRules';
import { ukTime } from './ukTime';

function LinkShown({ link, onClose }) {
  const { showSnackbar } = useSnackbar();
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
    } catch {
      showSnackbar("Couldn't copy the link. Select it and copy it by hand.", 'error');
    }
  }
  return (
    <Dialog aria-labelledby="owner-reset-link-title" fullWidth maxWidth="sm" onClose={onClose} open>
      <DialogTitle id="owner-reset-link-title">Reset link</DialogTitle>
      <DialogContent className="owner-dialog-body">
        <TextField
          fullWidth
          inputProps={{ readOnly: true, 'aria-label': 'Reset link' }}
          onFocus={(event) => event.target.select()}
          value={link.url}
        />
        <Button onClick={copy} startIcon={copied ? <CheckRounded /> : <ContentCopyRounded />} variant="contained">
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        <Alert severity="warning">
          Shown only now. It works once
          {link.expiresAt ? ` and stops working on ${ukTime(link.expiresAt)} (UK time)` : ''}. Send it from the support
          mailbox.
        </Alert>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="outlined">
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function ResetLinkDialog({ user, onClose }) {
  const [checked, setChecked] = useState(false);
  const [link, setLink] = useState(null);
  const make = useResetLink();
  if (link) return <LinkShown link={link} onClose={onClose} />;
  return (
    <ReasonDialog
      intro={
        <Alert severity="info">
          This makes a one-time link to set a new password. Using it signs the teacher out everywhere.
        </Alert>
      }
      onClose={onClose}
      onSubmit={async (reason) => {
        const reply = await make.mutateAsync({ id: user.user_id, body: { reason } });
        setLink(resetLinkOf(reply, window.location.origin));
      }}
      ready={checked}
      title="Help back in"
      verb="Help back in"
    >
      <FormControlLabel
        control={<Checkbox checked={checked} onChange={(event) => setChecked(event.target.checked)} />}
        label={`I've confirmed this teacher controls ${user.email}`}
      />
    </ReasonDialog>
  );
}
