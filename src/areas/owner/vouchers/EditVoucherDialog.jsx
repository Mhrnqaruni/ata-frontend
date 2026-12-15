// Edit (design.md §3.8, SOT-5.1): a voucher's uses and its use-by date, in New voucher's look. Uses never go below the
// uses so far; only what changed is sent, and "Voucher saved" says it's done.
// Area: owner

import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { SAVE_FAILED } from '../billing/billingWords';
import { ownerError } from '../ownerApi';
import { useEditVoucher } from '../ownerQueries';
import { Field, bindField } from './VoucherFields';
import { editBody, editProblems, editValues, refusalOf, ukToday } from './voucherRules';
import { EDIT, FORM } from './voucherWords';

export default function EditVoucherDialog({ voucher, onClose }) {
  const { showSnackbar } = useSnackbar();
  const edit = useEditVoucher();
  const [today] = useState(() => ukToday());
  const [values, setValues] = useState(() => editValues(voucher));
  const [touched, setTouched] = useState({});
  const [refused, setRefused] = useState(null); // the server's problem with one field, until the next change
  const [error, setError] = useState('');
  const busy = edit.isPending;
  const checked = editProblems(values, voucher, today);
  const problems = refused ? { ...checked, [refused.field]: refused.text } : checked;
  const waiting = Object.keys(problems).some((key) => touched[key]);

  const touch = (key) => setTouched((current) => ({ ...current, [key]: true }));
  function change(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    touch(key);
    setRefused(null);
  }
  const form = { values, change, touch, problemOf: (key) => (touched[key] ? problems[key] || '' : '') };

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setTouched({ uses: true, useBy: true });
    if (Object.keys(problems).length) return;
    const body = editBody(values, voucher);
    if (!Object.keys(body).length) {
      onClose(); // nothing changed, so there's nothing to save or record
      return;
    }
    setError('');
    try {
      await edit.mutateAsync({ id: voucher.id, body });
      showSnackbar(EDIT.saved, 'success');
      onClose();
    } catch (failure) {
      const refusal = refusalOf(failure, values);
      if (refusal) {
        setRefused(refusal);
        touch(refusal.field);
      } else setError(ownerError(failure, SAVE_FAILED));
    }
  }

  return (
    <Dialog
      aria-labelledby="owner-voucher-edit-title"
      fullWidth
      maxWidth="sm"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', noValidate: true, onSubmit: submit, 'data-mst': 'owner-edit-voucher' }}
    >
      <DialogTitle id="owner-voucher-edit-title">{EDIT.title(voucher.code)}</DialogTitle>
      <DialogContent className="owner-dialog-body">
        <Field
          {...bindField('uses', form)}
          hint={FORM.usesHint}
          inputProps={{ inputMode: 'numeric' }}
          label={FORM.uses}
        />
        <Field
          {...bindField('useBy', form)}
          hint={FORM.useByHint}
          inputProps={{ min: today }}
          label={FORM.useBy}
          type="date"
        />
        {error ? <Alert severity="error">{error}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {FORM.cancel}
        </Button>
        <Button data-mst="owner-voucher-save" disabled={busy || waiting} type="submit" variant="contained">
          {busy ? EDIT.saving : EDIT.save}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
