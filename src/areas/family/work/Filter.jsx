// One filter over a child's work (Phase 1.71, design K17): a small button, and lying on it unseen a real list. So the phone
// shows its own list, and a keyboard and a screen reader have what they know.
// Area: family

import { useRef } from 'react';
import CloseRounded from '@mui/icons-material/CloseRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import './filters.css';

/** `words` and `choices` as filtersFor() has them; `value` is what's chosen, '' for nothing. */
export default function Filter({ name, words, choices, value, onChoose }) {
  const list = useRef(null);
  const chosen = value && choices.find((one) => one.value === value).words;
  const off = () => {
    onChoose('');
    list.current.focus(); // the cross is gone
  };
  return (
    <span className="pa-chip" data-on={chosen ? '' : undefined}>
      <span aria-hidden>{chosen || words}</span>
      {chosen ? null : <KeyboardArrowDownRounded aria-hidden />}
      <select
        ref={list}
        aria-label={words}
        value={value}
        onChange={(event) => onChoose(event.target.value)}
        data-mst={`work-${name}`}
      >
        {choices.map((one) => (
          <option key={one.value} value={one.value} disabled={one.count === 0 && one.value !== value}>
            {one.words} {one.count === undefined ? null : <i>({one.count})</i>}
          </option>
        ))}
      </select>
      {chosen ? (
        <button type="button" aria-label={`Take “${chosen}” away`} onClick={off} data-mst={`work-${name}-off`}>
          <CloseRounded aria-hidden />
        </button>
      ) : null}
    </span>
  );
}
