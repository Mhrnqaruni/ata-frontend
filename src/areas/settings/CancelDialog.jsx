// The short dialog before Stripe's cancel page (Phase 1.53, design §0, DA2): when the plan runs to, that nothing is deleted
// and, within the first 14 days, how to ask for a refund of the unused days. Continue to cancel opens Stripe's page.
// Area: settings

import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Link } from '@mui/material';
import { contactHref } from './contact';
import { ukEndDate } from './dates';
import { refundWindow, shortName } from './planCard';
import { CANCEL } from './planWords';

/** `plan` is the plan as plansService reads it; `contact` the owner's support contact; `onContinue()` opens Stripe's page. */
export default function CancelDialog({ plan, contact, busy, onClose, onContinue }) {
  const short = shortName(plan.name);
  const href = contactHref(contact);
  return (
    <Dialog
      aria-labelledby="cancel-plan-title"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ 'data-mst': 'cancel-plan-dialog' }}
    >
      <DialogTitle id="cancel-plan-title">{CANCEL.title(plan.name)}</DialogTitle>
      <DialogContent>
        <DialogContentText>{CANCEL.line(short, ukEndDate(plan.periodEnd))}</DialogContentText>
        {refundWindow(plan) ? (
          <DialogContentText sx={{ mt: 1.5 }}>
            {CANCEL.refundBefore}
            {href ? <Link href={href}>{CANCEL.askUs}</Link> : CANCEL.askUs}
            {CANCEL.refundAfter}
          </DialogContentText>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {CANCEL.keep(short)}
        </Button>
        <Button data-mst="continue-to-cancel" disabled={busy} onClick={onContinue} variant="contained">
          {CANCEL.go}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
