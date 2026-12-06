// A student's full name and ID fields, shared by the Edit student window and the Add students window's one-student
// tab, where the ID may be left blank and MST makes one (Phase 1.42, D1).
// Area: academics

import { useState } from 'react';
import { TextField } from '@mui/material';

/**
 * @param {object} props
 * @param {{name: string, studentId: string}} props.value
 * @param {(value: {name: string, studentId: string}) => void} props.onChange
 * @param {boolean} [props.optionalId] - the ID may be blank: the app makes an MST- one
 * @param {boolean} [props.disabled]
 * @param {(event: KeyboardEvent) => void} [props.onKeyDown]
 */
export default function StudentFields({ value, onChange, optionalId = false, disabled = false, onKeyDown }) {
  const change = (event) => onChange({ ...value, [event.target.name]: event.target.value });
  // The server wants 2 or more characters. A one-letter name is flagged once the field has been left, so the hint
  // doesn't flash red after the first keypress of a new name; an empty field gets none.
  const [nameLeft, setNameLeft] = useState(false);
  const tooShort = nameLeft && value.name.trim().length === 1;
  return (
    <>
      <TextField
        autoFocus
        disabled={disabled}
        error={tooShort}
        fullWidth
        helperText={tooShort ? 'Use at least 2 characters.' : undefined}
        id="name"
        inputProps={{ maxLength: 120 }}
        label="Full name"
        name="name"
        onBlur={() => setNameLeft(true)}
        onChange={change}
        onKeyDown={onKeyDown}
        required
        value={value.name}
      />
      <TextField
        disabled={disabled}
        fullWidth
        helperText={optionalId ? 'Leave it blank and MST will make one. It starts with MST-.' : undefined}
        id="studentId"
        inputProps={{ maxLength: 128 }}
        label={optionalId ? 'Student ID (optional)' : 'Student ID'}
        name="studentId"
        onChange={change}
        onKeyDown={onKeyDown}
        required={!optionalId}
        value={value.studentId}
      />
    </>
  );
}
