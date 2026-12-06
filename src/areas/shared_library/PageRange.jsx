// The pages of a long PDF to import (design §3.4): "From [1] to [20]" and a live line under it, "20 pages chosen · up to
// 20", which turns to the error colour when the range is over 20 or outside the file. The window disables Import then.
// Area: shared_library

import { TextField } from '@mui/material';
import { PICK } from './importWords';
import { PAGE_CAP, rangeLine, rangeState } from './pageRules';
import './library.css';

// pageCount: the file's pages, or null; value: { from, to } as typed; onChange({ from, to }); disabled: while AI reads.
export default function PageRange({ pageCount, value, onChange, disabled }) {
  const line = rangeLine(rangeState(value, pageCount), pageCount);
  const box = (key, label, placeholder) => (
    <TextField
      value={value[key]}
      placeholder={placeholder}
      disabled={disabled}
      onChange={(event) => onChange({ ...value, [key]: event.target.value })}
      inputProps={{ inputMode: 'numeric', maxLength: 6, 'aria-label': label }}
      error={line.bad}
    />
  );
  return (
    <div className="mst-lib-pages" role="group" aria-label={PICK.pagesHead}>
      <div className="mst-lib-pages-head">{PICK.pagesHead}</div>
      <div className="mst-lib-pages-row">
        <span aria-hidden="true">{PICK.from}</span>
        {box('from', PICK.fromLabel, '1')}
        <span aria-hidden="true">{PICK.to}</span>
        {box('to', PICK.toLabel, String(PAGE_CAP))}
      </div>
      <p className="mst-lib-note" role="status" data-bad={line.bad ? 'true' : undefined}>
        {line.text}
      </p>
    </div>
  );
}
