// New voucher (design.md §3.7, SOT-5.1): every field starts with its default, so one press of "Make voucher" makes one,
// and the server draws the code. It keeps the owner dialogs' rule, waiting only while a field shows its problem.
// Area: owner

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { SAVE_FAILED } from '../billing/billingWords';
import { ownerError } from '../ownerApi';
import { useMakeVoucher, usePlans } from '../ownerQueries';
import { Choice, Field, bindField } from './VoucherFields';
import {
  CODE_LENGTHS,
  GIVES,
  PERIODS,
  changedVoucher,
  codeShape,
  forOrganisation,
  makeBody,
  makeSummary,
  newVoucherValues,
  refusalOf,
  startMost,
  ukToday,
  voucherProblems,
} from './voucherRules';
import { FORM } from './voucherWords';
import '../billing/actionBox.css';
import './vouchers.css';

// A press of "Make voucher" shows every field's problem.
const EVERY_FIELD = { days: true, uses: true, seats: true, useBy: true, start: true };
const LENGTH_OPTIONS = CODE_LENGTHS.map((length) => ({ value: length, label: length }));
const NUMBER = { inputMode: 'numeric' };

export default function NewVoucherDialog({ onClose }) {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const plans = usePlans().data?.plans; // each plan's included seats: Seats' starting value
  const make = useMakeVoucher();
  const [today] = useState(() => ukToday());
  const [values, setValues] = useState(() => newVoucherValues());
  const [touched, setTouched] = useState({});
  const [refused, setRefused] = useState(null); // the server's problem with one field, until the next change
  const [error, setError] = useState('');
  const busy = make.isPending;
  const checked = voucherProblems(values, today);
  const problems = refused ? { ...checked, [refused.field]: refused.text } : checked;
  const waiting = Object.keys(problems).some((key) => touched[key]);
  const includedSeats = (code) => plans?.find((plan) => plan.code === code)?.seats_included ?? null;

  const touch = (key) => setTouched((current) => ({ ...current, [key]: true }));
  function change(key, value) {
    setValues((current) => changedVoucher(current, key, value, includedSeats));
    touch(key);
    setRefused(null);
  }
  const form = { values, change, touch, problemOf: (key) => (touched[key] ? problems[key] || '' : '') };
  const bind = (key) => bindField(key, form);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setTouched(EVERY_FIELD);
    if (Object.keys(problems).length) return;
    setError('');
    try {
      const made = await make.mutateAsync({ body: makeBody(values) });
      showSnackbar(FORM.made, 'success');
      onClose();
      navigate(`/owner/vouchers/${encodeURIComponent(made.id)}`);
    } catch (failure) {
      const refusal = refusalOf(failure, values);
      if (refusal) {
        setRefused(refusal);
        touch(refusal.field);
      } else setError(ownerError(failure, SAVE_FAILED));
    }
  }

  const most = startMost(values.codeLength);
  const summary = makeSummary(values, today);
  return (
    <Dialog
      aria-labelledby="owner-voucher-title"
      fullWidth
      maxWidth="sm"
      onClose={busy ? undefined : onClose}
      open
      PaperProps={{ component: 'form', noValidate: true, onSubmit: submit, 'data-mst': 'owner-new-voucher' }}
    >
      <DialogTitle id="owner-voucher-title">{FORM.title}</DialogTitle>
      <DialogContent className="owner-dialog-body" dividers>
        <Choice
          id="voucher-gives"
          label={FORM.gives}
          onChange={(value) => change('gives', value)}
          options={GIVES}
          row={false}
          value={values.gives}
        />
        {forOrganisation(values) ? (
          <Field {...bind('seats')} hint={FORM.seatsHint} inputProps={NUMBER} label={FORM.seats} />
        ) : null}
        <Choice
          hint={values.period === '1' ? FORM.oneDayHint : ''}
          id="voucher-period"
          label={FORM.period}
          onChange={(value) => change('period', value)}
          options={PERIODS}
          value={values.period}
        />
        {values.period === 'other' ? (
          <Field {...bind('days')} hint={FORM.daysHint} inputProps={NUMBER} label={FORM.days} />
        ) : null}
        <Field {...bind('uses')} hint={FORM.usesHint} inputProps={NUMBER} label={FORM.uses} />
        <Field {...bind('useBy')} hint={FORM.useByHint} inputProps={{ min: today }} label={FORM.useBy} type="date" />
        {/* The one check of what it gives, in view when the dialog opens, above the code's options (G14). */}
        {summary ? (
          <div aria-label={FORM.title} className="owner-box" role="group">
            <p className="owner-box-line">{summary}</p>
          </div>
        ) : null}
        <div aria-label={FORM.code} className="owner-voucher-code-group" role="group">
          <Choice
            hint={FORM.lengthHint}
            id="voucher-length"
            label={FORM.length}
            onChange={(value) => change('codeLength', value)}
            options={LENGTH_OPTIONS}
            value={values.codeLength}
          />
          <Field
            {...bind('start')}
            className="owner-voucher-start"
            hint={FORM.startHint(most)}
            inputProps={{ autoCapitalize: 'characters', autoComplete: 'off', maxLength: most, spellCheck: false }}
            label={FORM.start}
          />
          {/* The shape shows only while a start is typed, so "••••••••" never reads as a password (U11). */}
          {values.start ? (
            <p aria-hidden="true" className="owner-voucher-shape">
              {codeShape(values.start, values.codeLength)}
            </p>
          ) : null}
        </div>
        <Field {...bind('note')} hint={FORM.noteHint} inputProps={{ maxLength: 200 }} label={FORM.note} />
        {error ? <Alert severity="error">{error}</Alert> : null}
      </DialogContent>
      <DialogActions>
        <Button disabled={busy} onClick={onClose}>
          {FORM.cancel}
        </Button>
        <Button data-mst="owner-voucher-make" disabled={busy || waiting} type="submit" variant="contained">
          {busy ? FORM.making : FORM.make}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
