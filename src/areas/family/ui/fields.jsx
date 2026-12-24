// The parent side's fields (Phase 1.71, design A11, A12): name above, help under the name, what's wrong under the field.
// A field says what's wrong only after the page's button was pressed, so nothing moves while a finger is on its way.
// Area: family

import { useId, useState } from 'react';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import { YEARS, yearWithAge } from '../familyWords';

/** What a form's field needs around its input: `children(attributes)` draws the input itself. */
export function FieldFrame({ label, hint, wrong, children }) {
  const id = useId();
  const described = [hint && `${id}-hint`, wrong && `${id}-wrong`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="pa-field" data-wrong={wrong ? '' : undefined}>
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <span className="pa-small" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
      {children({ id, 'aria-invalid': wrong ? true : undefined, 'aria-describedby': described })}
      {wrong ? (
        <span className="pa-wrong" id={`${id}-wrong`} role="alert">
          <ErrorRounded aria-hidden />
          <span>{wrong}</span>
        </span>
      ) : null}
    </div>
  );
}

/** One line to type in. Anything else goes to the input itself (value, onChange, autoComplete, inputRef…). */
export function Field({ label, hint, wrong, inputRef, ...input }) {
  return (
    <FieldFrame label={label} hint={hint} wrong={wrong}>
      {(attributes) => <input ref={inputRef} dir="auto" {...attributes} {...input} />}
    </FieldFrame>
  );
}

/** An email address: the right keyboard, no capital first letter, no correcting (fault 0.8). */
export const EmailField = (props) => (
  <Field type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} {...props} />
);

/** A password with "Show" and "Hide" in words. */
export function PasswordField({ label, hint, wrong, inputRef, ...input }) {
  const [shown, setShown] = useState(false);
  return (
    <FieldFrame label={label} hint={hint} wrong={wrong}>
      {(attributes) => (
        <span className="pa-with">
          <input
            ref={inputRef}
            type={shown ? 'text' : 'password'}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            {...attributes}
            {...input}
          />
          <button
            type="button"
            className="pa-show"
            aria-label={shown ? 'Hide the password' : 'Show the password'}
            onClick={() => setShown((now) => !now)}
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        </span>
      )}
    </FieldFrame>
  );
}

/** The school year, with the ages, because people know ages (design A5). The value stays "Year 4" or "Reception". */
export function YearField({ label = 'School year', hint, wrong, inputRef, value, ...input }) {
  // An old child's year that isn't in the list stays there to choose, so nothing is lost by opening the page.
  const years = value && !YEARS.includes(value) ? [value, ...YEARS] : YEARS;
  return (
    <FieldFrame label={label} hint={hint} wrong={wrong}>
      {(attributes) => (
        <select ref={inputRef} value={value} {...attributes} {...input}>
          <option value="">Choose</option>
          {years.map((year) => (
            <option key={year} value={year}>
              {yearWithAge(year)}
            </option>
          ))}
        </select>
      )}
    </FieldFrame>
  );
}

/** A box to tick with its words, such as the terms. */
export function Tick({ children, wrong, inputRef, ...input }) {
  const id = useId();
  return (
    <div className="pa-field" data-wrong={wrong ? '' : undefined}>
      <label className="pa-tick">
        <input ref={inputRef} type="checkbox" aria-describedby={wrong ? `${id}-wrong` : undefined} {...input} />
        <span>{children}</span>
      </label>
      {wrong ? (
        <span className="pa-wrong" id={`${id}-wrong`} role="alert">
          <ErrorRounded aria-hidden />
          <span>{wrong}</span>
        </span>
      ) : null}
    </div>
  );
}
