// One usage meter (Phase 1.53, design §3.5): the unit's name and "24 of 30 used", an 8 px bar, what is left, and the one-time
// allowances as sub-rows. A soft limit has its included amount as a tick on the bar; a unit with no limit has no bar.
// Area: settings

import { Link } from '@mui/material';
import './usage.css';

function Bar({ bar }) {
  return (
    <div aria-hidden="true" className="mst-bar">
      <b className="mst-bar-fill" data-tone={bar.tone} style={{ width: `${bar.fill}%` }} />
      {bar.tick !== null && bar.tick !== undefined ? (
        <i className="mst-bar-tick" style={{ left: `${bar.tick}%` }} />
      ) : null}
    </div>
  );
}

/** `row` is meters.js's meter row; `contact` is the support link for "Get in touch", or '' when there is none. */
export default function UsageMeter({ row, contact = '' }) {
  const { left } = row;
  return (
    <div className="mst-meter" data-mst={`meter-${row.key}`}>
      <div className="mst-meter-top">
        <span className="mst-meter-name">{row.label}</span>
        <span className="mst-meter-num">{row.right}</span>
      </div>
      {row.bar ? <Bar bar={row.bar} /> : null}
      {left ? (
        <div className="mst-meter-left" data-tone={left.tone}>
          {left.text}
          {left.link ? contact ? <Link href={contact}>{left.link}</Link> : left.link : null}
          {left.after}
          {row.held ? <span className="mst-meter-held"> · {row.held}</span> : null}
        </div>
      ) : null}
      {row.note ? <div className="mst-meter-help">{row.note}</div> : null}
      {row.subs.map((sub) => (
        <div className="mst-meter-sub" key={sub.key}>
          <div className="mst-meter-top">
            <span className="mst-meter-subname">{sub.label}</span>
            <span className="mst-meter-num">{sub.right}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
