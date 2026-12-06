// The fields of the Import with AI window (R6): what the file is, text to paste or to focus on, year, how many questions,
// their types and how hard. The worksheet import and the shared library's both use them, so both ask the same things.
// Area: quizzes

import { Checkbox, ListItemText, MenuItem, TextField } from '@mui/material';
import NumberField from '../../../components/common/NumberField';
import { WRITABLE } from './importChoice';
import { IMPORT, TYPE_WORDS } from './words';

// choice: the form's state ({ kind, text, grade, count, types, level }, importChoice.js's importDefaults); set(patch)
// changes it; disabled: while AI reads. `children` come after the first field: the worksheet's drop area, or AI's progress.
export default function ImportFields({ choice, set, disabled, children }) {
  const material = choice.kind === 'lecture_material';
  return (
    <>
      <TextField
        select
        label={IMPORT.startFrom}
        value={choice.kind}
        disabled={disabled}
        onChange={(e) => set({ kind: e.target.value })}
      >
        {Object.entries(IMPORT.kinds).map(([value, label]) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
      {children}
      <TextField
        multiline
        minRows={2}
        maxRows={4}
        label={IMPORT.pasted}
        placeholder={IMPORT.pastedPlaceholder}
        value={choice.text}
        disabled={disabled}
        onChange={(e) => set({ text: e.target.value })}
      />
      <div className="mst-qe-import-row">
        <TextField
          label={IMPORT.grade}
          placeholder={IMPORT.gradePlaceholder}
          value={choice.grade}
          disabled={disabled}
          onChange={(e) => set({ grade: e.target.value })}
        />
        {material ? (
          <NumberField
            label={IMPORT.howMany}
            value={choice.count}
            disabled={disabled}
            inputProps={{ min: 1, max: 50 }}
            onChange={(e) => set({ count: Number(e.target.value) })}
          />
        ) : null}
      </div>
      {material ? (
        <div className="mst-qe-import-row">
          <TextField
            select
            label={IMPORT.types}
            value={choice.types}
            disabled={disabled}
            SelectProps={{
              multiple: true,
              renderValue: (values) => values.map((value) => TYPE_WORDS[value].label).join(', '),
            }}
            onChange={(e) => set({ types: e.target.value })}
          >
            {WRITABLE.map((value) => (
              <MenuItem key={value} value={value}>
                <Checkbox checked={choice.types.includes(value)} size="small" />
                <ListItemText primary={TYPE_WORDS[value].label} />
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label={IMPORT.difficulty}
            value={choice.level}
            disabled={disabled}
            onChange={(e) => set({ level: e.target.value })}
          >
            {Object.entries(IMPORT.levels).map(([value, label]) => (
              <MenuItem key={value} value={value}>
                {label}
              </MenuItem>
            ))}
          </TextField>
        </div>
      ) : null}
    </>
  );
}
