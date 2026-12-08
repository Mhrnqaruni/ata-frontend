// Form fields for the England school year, and the qualification and exam board lists, that set an AI tool's level.
// Area: ai_tools

import React, { useEffect, useRef, useState } from 'react';
import { Box, TextField, MenuItem } from '@mui/material';
import { BOARDS, OTHER, QUALIFICATIONS, educationLabel, pickFor } from './educationOptions';

export { educationLabel }; // the three tool pages import it from here

// A list with None first and Other last. Other opens a box below it, with the focus in it, for any other words (up to
// 80 characters): what is typed there is the value, and Other with nothing typed sends none. The list is read from the
// value once, when the form opens, and never on each keystroke, so typing "aqa" in the box doesn't flip the list.
function OptionField({ label, otherLabel, options, value, onChange, disabled }) {
  const [choice, setChoice] = useState(() => pickFor(value, options));
  const box = useRef(null);
  const justPicked = useRef(false);
  // The menu hands the focus back to its list as it closes, so the box takes it after that, not on mounting.
  useEffect(() => {
    if (choice === OTHER && justPicked.current) box.current?.focus();
    justPicked.current = false;
  }, [choice]);
  const pick = (next) => {
    justPicked.current = next === OTHER;
    setChoice(next);
    onChange(next === OTHER ? '' : next);
  };
  return (
    <>
      <TextField select label={label} value={choice} disabled={disabled} onChange={(e) => pick(e.target.value)}>
        <MenuItem value="">None</MenuItem>
        {options.map((option) => (
          <MenuItem key={option} value={option}>
            {option}
          </MenuItem>
        ))}
        <MenuItem value={OTHER}>Other</MenuItem>
      </TextField>
      {choice === OTHER && (
        <TextField
          label={otherLabel}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          inputProps={{ maxLength: 80 }}
          inputRef={box}
        />
      )}
    </>
  );
}

export default function EducationSelector({ value, onChange, legacy, disabled }) {
  const context = value || { year: '', qualification: '', board: '' };
  const change = (key, v) => onChange({ ...context, [key]: v });
  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      {!value && legacy && <small>Previous level: {legacy}. Choose a year to update it.</small>}
      <TextField
        select
        label="School year — England"
        value={context.year}
        disabled={disabled}
        onChange={(e) => change('year', e.target.value)}
      >
        <MenuItem value="">Not specified</MenuItem>
        <MenuItem value="reception">Reception</MenuItem>
        {Array.from({ length: 13 }, (_, i) => (
          <MenuItem key={i} value={`year_${i + 1}`}>
            Year {i + 1}
          </MenuItem>
        ))}
      </TextField>
      <OptionField
        label="Qualification / exam (optional)"
        otherLabel="Other qualification"
        options={QUALIFICATIONS}
        value={context.qualification}
        onChange={(words) => change('qualification', words)}
        disabled={disabled}
      />
      <OptionField
        label="Exam board (optional)"
        otherLabel="Other exam board"
        options={BOARDS}
        value={context.board}
        onChange={(words) => change('board', words)}
        disabled={disabled}
      />
    </Box>
  );
}
