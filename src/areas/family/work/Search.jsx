// The search field over a child's work, and under it the filters (Phase 1.71, design C4, K17).
// Area: family

import { useRef } from 'react';
import SearchRounded from '@mui/icons-material/SearchRounded';
import { theirs } from '../familyWords';
import Filter from './Filter';
import { filtersFor, MOST_LETTERS } from './findRules';
import { isolated } from './workWords';

/**
 * `choice` as useChoice() gives it; `counts`: how many things are behind each choice of the filters. `looking`: it takes
 * longer than a moment, and the field says so.
 */
export default function Search({ name, choice, counts, looking }) {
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
      <div className="pa-filters" role="group" aria-label="Show only">
        {filtersFor(name, counts, choice.chosen).map((filter) => (
          <Filter
            key={filter.name}
            {...filter}
            value={choice.chosen[filter.name] ?? ''}
            onChoose={(value) => choice.choose(filter.name, value)}
          />
        ))}
      </div>
    </>
  );
}
