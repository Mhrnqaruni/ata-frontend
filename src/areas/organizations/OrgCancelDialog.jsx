// The short dialog before Stripe's cancel page for an organisation's plan (Phase 1.53, design §3.11 and design §0, DA2): when the
// plan runs to, that AI work then pauses for every teacher, and that nothing is deleted. Continue to cancel opens Stripe's page.
// Area: organizations

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { ukEndDate } from '../settings/dates';
import { ORG_CANCEL } from './planWords';

/** `plan` is the plan as plansService reads it; `onContinue()` opens Stripe's cancel page. */
export default function OrgCancelDialog({ plan, busy, onClose, onContinue }) {
  return (
    <Dialog
      aria-labelledby="org-cancel-title"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ 'data-mst': 'org-cancel-dialog' }}
    >
      <DialogTitle id="org-cancel-title">{ORG_CANCEL.title(plan.name)}</DialogTitle>
      <DialogContent>
        <DialogContentText>{ORG_CANCEL.line(ukEndDate(plan.periodEnd))}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {ORG_CANCEL.keep}
        </Button>
        <Button data-mst="continue-to-cancel" disabled={busy} onClick={onContinue} variant="contained">
          {ORG_CANCEL.go}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
