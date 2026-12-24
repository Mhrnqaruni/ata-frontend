// The search field over a child's work and the buttons for each kind (Phase 1.71's follow-up, C4).
// Area: family

import { useRef } from 'react';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { theirs } from '../familyWords';
import { KINDS, MOST_LETTERS } from './findRules';
import { isolated } from './workWords';

/** `choice` as useChoice() gives it. `looking`: it takes longer than a moment, and the field says so. */
export default function Search({ name, choice, looking }) {
  const field = useRef(null);
  const words = `Search ${theirs(isolated(name))} work`;
  const submit = (event) => {
    event.preventDefault();
    choice.lookNow();
    if (window.matchMedia('(pointer: coarse)').matches) field.current.blur(); // the phone's keyboard makes room
  };
  const clear = () => {
    choice.clear();
    field.current.focus();
  };
  return (
    <>
      <form className="pa-search" role="search" onSubmit={submit}>
        <label>
          <SearchRounded aria-hidden />
          <input
            ref={field}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label={words}
            placeholder={words}
            maxLength={MOST_LETTERS}
            value={choice.typed}
            onChange={(event) => choice.type(event.target.value.slice(0, MOST_LETTERS))}
            data-mst="work-search"
          />
        </label>
        {looking ? <span>Looking…</span> : null}
        {choice.typed && !looking ? (
          <button type="button" onClick={clear} data-mst="work-clear">
            Clear
          </button>
        ) : null}
      </form>
      <div className="pa-pick" role="group" aria-label="Show">
        {KINDS.map(({ value, words: kind }) => (
          <button
            key={value}
            type="button"
            aria-pressed={choice.kind === value}
            onClick={() => choice.press(value)}
            data-mst={`work-${value}`}
          >
            {kind}
          </button>
        ))}
      </div>
    </>
  );
}
