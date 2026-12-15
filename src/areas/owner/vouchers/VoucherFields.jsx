// The voucher dialogs' fields, in the owner action dialogs' look (ActionFields, design.md §2): radios with a label
// above and a hint under, and a text, number or date field showing its problem once touched, otherwise its hint.
// Area: owner

import { FormControl, FormControlLabel, FormHelperText, FormLabel, Radio, RadioGroup, TextField } from '@mui/material';

export function Choice({ id, label, options, value, onChange, hint, row = true }) {
  return (
    <FormControl>
      <FormLabel id={id}>{label}</FormLabel>
      <RadioGroup aria-labelledby={id} onChange={(event) => onChange(event.target.value)} row={row} value={value}>
        {options.map((option) => (
          <FormControlLabel control={<Radio />} key={option.value} label={option.label} value={option.value} />
        ))}
      </RadioGroup>
      {hint ? <FormHelperText>{hint}</FormHelperText> : null}
    </FormControl>
  );
}

// `name` names the field in the UI log, which never records a field's value.
export function Field({ name, label, hint, problem, value, onChange, onBlur, type = 'text', inputProps, className }) {
  return (
    <TextField
      className={className}
      error={Boolean(problem)}
      fullWidth
      helperText={problem || hint}
      InputLabelProps={type === 'date' ? { shrink: true } : undefined}
      inputProps={{ ...inputProps, name }}
      label={label}
      onBlur={onBlur}
      onChange={(event) => onChange(event.target.value)}
      type={type}
      value={value}
    />
  );
}

// The props a dialog's text field takes from its form: its value and problem, and what a change or a blur does.
export const bindField = (key, { values, problemOf, change, touch }) => ({
  name: `voucher-${key}`,
  onBlur: () => touch(key),
  onChange: (value) => change(key, value),
  problem: problemOf(key),
  value: values[key],
});
