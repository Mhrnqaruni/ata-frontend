// Plan settings' credit amounts (R1, #469; design §3.1): two groups of rows of a label, a whole-number field and a
// suffix, at the values in force, each error under its field; or, while credits are off, the one line that says so.
// Area: owner

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { FormHelperText, OutlinedInput } from '@mui/material';
import { AMOUNT_LABELS } from './changeLabels';
import { CREDIT_WORDS } from './settingsRules';
import './creditSettings.css';

const NUMERIC = { inputMode: 'numeric' };

// The two groups, in the form's order, with each row's suffix: the sub-head carries "for each teacher" (design §5).
const MONTH = 'credits a month';
const TRIAL = 'credits for the trial';
const GROUPS = [
  {
    title: 'Teachers',
    rows: [
      ['teacher_free', MONTH],
      ['teacher_pro', MONTH],
      ['early_access', MONTH],
      ['trial', TRIAL],
      ['first_class_set', 'credits, once, for a new teacher on Free'],
    ],
  },
  {
    title: 'Organizations, for each teacher',
    rows: [
      ['department', MONTH],
      ['school', MONTH],
      ['custom', MONTH],
      ['org_trial', TRIAL],
    ],
  },
];

// One row: the label, the field (148 px) and its suffix, and the error under the field. The costs use it too.
export function CreditRow({ id, label, suffix, value, error, onChange }) {
  return (
    <div className="owner-credit-row">
      <label className="owner-credit-label" htmlFor={id}>
        {label}
      </label>
      <OutlinedInput
        className="owner-credit-field"
        error={Boolean(error)}
        id={id}
        inputProps={NUMERIC}
        onChange={(event) => onChange(event.target.value)}
        size="small"
        value={value}
      />
      <span className="owner-credit-suffix">{suffix}</span>
      {error ? (
        <FormHelperText className="owner-credit-error" error>
          {error}
        </FormHelperText>
      ) : null}
    </div>
  );
}

// Edit plan's "Change it in Plan settings" link names a field (#credit-teacher_pro) or the card (#credits): once per
// visit, it's scrolled into view and, for a field, focused. The page draws the form only after the settings load.
let focusedFor = null;
function useHashFocus() {
  const { hash, key } = useLocation();
  useEffect(() => {
    if (!hash.startsWith('#credit') || focusedFor === key) return;
    focusedFor = key;
    const target = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (!target) return;
    target.scrollIntoView({ block: 'center' });
    if (target.tagName === 'INPUT') target.focus({ preventScroll: true });
  }, [hash, key]);
}

export default function CreditAmountsFields({ on, amounts, errors, onChange }) {
  useHashFocus();
  if (!on) return <p className="owner-credit-off">{CREDIT_WORDS.off}</p>;
  return (
    <>
      {GROUPS.map((group) => (
        <div className="owner-credit-group" key={group.title}>
          <h3 className="owner-credit-subhead">{group.title}</h3>
          {group.rows.map(([key, suffix]) => (
            <CreditRow
              error={errors[`amount.${key}`]}
              id={`credit-${key}`}
              key={key}
              label={AMOUNT_LABELS[key].label}
              onChange={(value) => onChange(key, value)}
              suffix={suffix}
              value={amounts[key]}
            />
          ))}
        </div>
      ))}
      <p className="owner-form-hint">{CREDIT_WORDS.note}</p>
    </>
  );
}
