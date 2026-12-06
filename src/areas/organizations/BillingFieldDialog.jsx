// The dialog that edits one billing detail of an organisation (Phase 1.53, design §3.11 and design §0, DA8): the billing contact's
// email, the PO number or the VAT number. They are kept in MST for the invoices; the other two are sent as they are.
// Area: organizations

import { useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { useSnackbar } from '../../hooks/useSnackbar';
import { saveBillingDetails } from '../../services/billingService';
import { refreshPlan } from '../../services/plansService';
import { ORG_BILLING } from './planWords';

const FIELDS = {
  contact: {
    key: 'contactEmail',
    title: ORG_BILLING.contact,
    label: ORG_BILLING.contactLabel,
    help: ORG_BILLING.contactHelp,
    type: 'email',
  },
  po: { key: 'po', title: ORG_BILLING.po, label: ORG_BILLING.poLabel, help: undefined, type: 'text' },
  vat: { key: 'vat', title: ORG_BILLING.vat, label: ORG_BILLING.vatLabel, help: undefined, type: 'text' },
};
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** `field` is 'contact', 'po' or 'vat'; `billing` is { contactEmail, po, vat } as the plan read has them. */
export default function BillingFieldDialog({ organization, field, billing, onClose }) {
  const { showSnackbar } = useSnackbar();
  const spec = FIELDS[field];
  const current = billing ?? {};
  const [value, setValue] = useState(current[spec.key] ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    const text = value.trim();
    if (busy) return;
    if (field === 'contact' && !EMAIL.test(text)) return setError(ORG_BILLING.badEmail);
    setBusy(true);
    setError('');
    try {
      await saveBillingDetails(organization.id, {
        contactEmail: current.contactEmail,
        po: current.po,
        vat: current.vat,
        [spec.key]: text,
      });
      await refreshPlan();
      showSnackbar(ORG_BILLING.saved, 'success');
      onClose();
    } catch {
      setError(ORG_BILLING.failed);
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="billing-field-title"
      fullWidth
      maxWidth="xs"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', onSubmit: submit, 'data-mst': `billing-${field}-dialog` }}
    >
      <DialogTitle id="billing-field-title">{spec.title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          disabled={busy}
          error={Boolean(error)}
          fullWidth
          helperText={error || spec.help}
          inputProps={{ maxLength: 120 }}
          label={spec.label}
          onChange={(event) => setValue(event.target.value)}
          onFocus={(event) => event.target.select()}
          type={spec.type}
          value={value}
        />
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {ORG_BILLING.cancel}
        </Button>
        <Button disabled={busy} type="submit" variant="contained">
          {busy ? ORG_BILLING.saving : ORG_BILLING.save}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
