// One usage meter (Phase 1.53, design §3.5): a unit's name and "24 of 30 used", a bar, what is left, one-time sub-rows. Phase 1.61
// adds CreditsCard, the one "Your credits" meter of credit mode (design §3.4).
// Area: settings

import { Link } from '@mui/material';
import HourglassTopRounded from '@mui/icons-material/HourglassTopRounded';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { CREDITS, figure } from './creditWords';
import './credits.css';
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

const LINE_ICONS = { info: InfoOutlined, hourglass: HourglassTopRounded };

// A line of words that may end in a link ("… until it has a plan. Contact us."); the link shows as plain words with no contact.
function Words({ note, contact }) {
  return (
    <>
      {note.text}
      {note.link ? contact ? <Link href={contact}>{note.link}</Link> : note.link : null}
      {note.after}
    </>
  );
}

/**
 * "Your credits" (design §3.4): the balance, the named 10 px meter with its value text, what renews or ends, the lines that
 * explain the balance, and in words what happens near the limit. `meter` is meters.js's creditMeter; `contact` the support link.
 */
export function CreditsCard({ meter, contact = '' }) {
  const ended = meter.mode === 'ended';
  return (
    <section className="mst-g1 mst-rim mst-usage-card mst-credits" data-mode={meter.mode} data-mst="usage-credits">
      <div className="mst-credits-head">
        <h3 className="mst-card-title">{CREDITS.title}</h3>
        {meter.chip ? (
          <span className="mst-credits-chip" data-chip={meter.chip.id} data-mst="credits-chip">
            <WarningAmberRounded aria-hidden="true" />
            {meter.chip.label}
          </span>
        ) : null}
      </div>
      {ended ? null : (
        <p className="mst-credits-big" data-mst="credits-left">
          <strong>{figure(meter.left)}</strong> <span>{CREDITS.leftWord}</span>
        </p>
      )}
      {meter.bar ? (
        <div
          aria-label={meter.name}
          aria-valuemax={meter.limit}
          aria-valuemin={0}
          aria-valuenow={Math.min(meter.used, meter.limit)}
          aria-valuetext={meter.value}
          className="mst-credits-bar"
          role="meter"
        >
          <b className="mst-bar-fill" data-tone={meter.bar.tone} style={{ width: `${meter.bar.fill}%` }} />
        </div>
      ) : null}
      {ended ? null : (
        <div className="mst-credits-under">
          <span data-mst="credits-used">{meter.value}</span>
          {meter.renew ? <span data-mst="credits-renew">{meter.renew}</span> : null}
          {meter.trial ? <span data-mst="credits-trial">{meter.trial.line}</span> : null}
        </div>
      )}
      {meter.trial?.unused ? <p className="mst-credits-line">{meter.trial.unused}</p> : null}
      {meter.lines.map((line) => {
        const Icon = LINE_ICONS[line.icon];
        return (
          <p className="mst-credits-line mst-credits-icon" data-mst={`credits-line-${line.id}`} key={line.id}>
            <Icon aria-hidden="true" />
            {line.text}
          </p>
        );
      })}
      {meter.waits ? (
        <p className="mst-credits-line" data-mst="credits-waits">
          {meter.waits}
        </p>
      ) : null}
      {meter.notes.map((note) => (
        <p className="mst-credits-line" data-mst="credits-note" key={note.text}>
          <Words contact={contact} note={note} />
        </p>
      ))}
    </section>
  );
}
