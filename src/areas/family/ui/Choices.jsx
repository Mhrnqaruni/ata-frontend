// Choices in a form (follow-up, design C6): a question with answers in a row, to pick one of, or with boxes to tick. They
// are real radio buttons and checkboxes, so a phone that reads the page out says "10, chosen".
// Area: family

import { useId } from 'react';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import './choices.css';

/** A question over its answers. A `small` line stands under them, or what's `wrong` once the page's button was pressed. */
export function Question({ ask, small, wrong, children }) {
  const id = useId();
  return (
    <fieldset className="pa-ask" data-wrong={wrong ? '' : undefined} aria-describedby={wrong || small ? id : undefined}>
      <legend>{ask}</legend>
      {children}
      {wrong ? (
        <span className="pa-wrong" id={id} role="alert">
          <ErrorRounded aria-hidden />
          <span>{wrong}</span>
        </span>
      ) : null}
      {small && !wrong ? (
        <span className="pa-small" id={id} aria-live="polite">
          {small}
        </span>
      ) : null}
    </fieldset>
  );
}

/**
 * A row to pick one of. `options`: [{ value, words, field }]; `field` takes the place of the picked answer, such as a
 * number to type. `onPick(value, event)`. In our log an answer is called `mst` and its value.
 */
export function PickOne({ options, value, onPick, mst }) {
  const group = useId();
  return (
    <div className="pa-one-of">
      {options.map(({ value: own, words = own, field }) => {
        const picked = own === value;
        return (
          <span key={own} data-typed={picked && field ? '' : undefined}>
            <label>
              <input
                type="radio"
                name={group}
                checked={picked}
                onChange={(event) => onPick(own, event)}
                data-mst={`${mst}-${own}`.toLowerCase()}
              />
              <span>{words}</span>
            </label>
            {picked ? field : null}
          </span>
        );
      })}
    </div>
  );
}

/** Boxes to tick. `options`: [{ value, words, small }]; `ticked`: their values; `firstRef`: the first box. */
export function PickSome({ options, ticked, onChange, firstRef, mst }) {
  const turn = (own) => onChange(ticked.includes(own) ? ticked.filter((one) => one !== own) : [...ticked, own]);
  return (
    <div className="pa-ticks">
      {options.map(({ value: own, words, small }, n) => (
        <label key={own} className="pa-tick">
          <input
            ref={n ? undefined : firstRef}
            type="checkbox"
            checked={ticked.includes(own)}
            onChange={() => turn(own)}
            data-mst={`${mst}-${own}`}
          />
          <span>
            <b>{words}</b>
            <span className="pa-small">{small}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
