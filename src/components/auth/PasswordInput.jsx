// A password with an eye to show it, on the school's sign-in and sign-up pages (Phase 1.71: one field for all of them).
// Area: identity

import { useState } from 'react';
import { IconButton, InputAdornment } from '@mui/material';
import Visibility from '@mui/icons-material/VisibilityOutlined';
import VisibilityOff from '@mui/icons-material/VisibilityOffOutlined';
import LabeledField from './LabeledField';

/** Every prop goes to LabeledField (label, name, value, onChange, error, helperText, inputRef…). */
export default function PasswordInput(props) {
  const [shown, setShown] = useState(false);
  return (
    <LabeledField
      required
      type={shown ? 'text' : 'password'}
      endAdornment={
        <InputAdornment position="end">
          <IconButton
            aria-label={shown ? 'Hide password' : 'Show password'}
            aria-pressed={shown}
            onClick={() => setShown((now) => !now)}
            onMouseDown={(event) => event.preventDefault()}
            edge="end"
          >
            {shown ? <VisibilityOff /> : <Visibility />}
          </IconButton>
        </InputAdornment>
      }
      {...props}
    />
  );
}
