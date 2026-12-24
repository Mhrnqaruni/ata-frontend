// The two fields every child needs, first name and school year with the ages (Phase 1.71, design A5).
// Area: family

import { Field, YearField } from '../ui/fields';

/** `refs`: { name, year } for the first field with a mistake; `wrong`: childProblems(); `onChange({ name | year })`. */
export default function ChildFields({
  name,
  year,
  wrong = {},
  refs = {},
  onChange,
  label = 'Child’s first name',
  yearLabel,
  hint,
}) {
  return (
    <>
      <Field
        label={label}
        name="childName"
        autoComplete="off"
        value={name}
        wrong={wrong.name}
        inputRef={refs.name}
        onChange={(event) => onChange({ name: event.target.value })}
      />
      <YearField
        label={yearLabel}
        name="childYear"
        value={year}
        hint={hint}
        wrong={wrong.year}
        inputRef={refs.year}
        onChange={(event) => onChange({ year: event.target.value })}
      />
    </>
  );
}
