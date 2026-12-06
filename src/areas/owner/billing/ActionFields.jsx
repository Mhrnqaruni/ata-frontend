// The fields of an action's dialog, drawn from its field list (actionRules.fieldsOf): numbers, dates, choices from a
// list, a choice of two, a price and plain text. A field's problem shows once the owner has touched it.
// Area: owner

import { useState } from 'react';
import {
  FormControl,
  FormControlLabel,
  FormLabel,
  InputAdornment,
  MenuItem,
  Radio,
  RadioGroup,
  TextField,
} from '@mui/material';

const INPUT_MODES = { number: 'numeric', money: 'decimal' };

function Choice({ field, value, onChange }) {
  return (
    <FormControl>
      <FormLabel id={`action-${field.key}`}>{field.label}</FormLabel>
      <RadioGroup
        aria-labelledby={`action-${field.key}`}
        onChange={(event) => onChange(event.target.value)}
        row
        value={value}
      >
        {field.options.map((option) => (
          <FormControlLabel control={<Radio />} key={option.value} label={option.label} value={option.value} />
        ))}
      </RadioGroup>
    </FormControl>
  );
}

function Field({ field, value, problem, onChange, onTouch }) {
  if (field.type === 'radio') return <Choice field={field} onChange={onChange} value={value} />;
  const select = field.type === 'select';
  return (
    <TextField
      error={Boolean(problem)}
      fullWidth
      helperText={problem || field.help}
      InputLabelProps={field.type === 'date' ? { shrink: true } : undefined}
      InputProps={
        field.type === 'money' ? { startAdornment: <InputAdornment position="start">£</InputAdornment> } : undefined
      }
      inputProps={INPUT_MODES[field.type] ? { inputMode: INPUT_MODES[field.type] } : undefined}
      label={field.label}
      onBlur={onTouch}
      onChange={(event) => {
        onTouch();
        onChange(event.target.value);
      }}
      required={field.required}
      select={select}
      type={field.type === 'date' ? 'date' : 'text'}
      value={value}
    >
      {select
        ? field.options.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))
        : null}
    </TextField>
  );
}

export default function ActionFields({ fields, values, errors, onChange }) {
  const [touched, setTouched] = useState({});
  return fields.map((field) => (
    <Field
      field={field}
      key={field.key}
      onChange={(value) => onChange(field.key, value)}
      onTouch={() => setTouched((current) => ({ ...current, [field.key]: true }))}
      problem={touched[field.key] ? errors[field.key] : ''}
      value={values[field.key] ?? ''}
    />
  ));
}
