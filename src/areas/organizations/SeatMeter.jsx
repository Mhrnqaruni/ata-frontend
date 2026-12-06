// The seat meter on the organisation page (Phase 1.53, design §3.11): "5 of 5 seats used", a 10 px outlined bar of joined, invited
// (striped, so it isn't colour alone) and free seats, and a legend. When no seat is free it says how to get more.
// Area: organizations

import { Link } from '@mui/material';
import { SEATS } from './planWords';
import { seatBar } from './seats';
import './plan-cards.css';

/** `counts` is seats.js's seatCounts; `contact` the support link (or ''): the line about more seats hides without one. */
export default function SeatMeter({ counts, contact }) {
  const bar = seatBar(counts);
  const talk = counts.atMax ? [SEATS.customBefore, SEATS.custom] : [SEATS.talkBefore, SEATS.talk];
  return (
    <section className="mst-g1 mst-rim mst-seats" data-mst="seat-meter">
      <h3 className="mst-card-title">{SEATS.title}</h3>
      <p className="mst-seats-line">{SEATS.used(counts.used, counts.total)}</p>
      <div aria-hidden="true" className="mst-seat-bar">
        <span className="mst-seat-joined" style={{ width: `${bar.joined}%` }} />
        <span className="mst-seat-invited" style={{ width: `${bar.invited}%` }} />
      </div>
      <ul className="mst-seat-legend">
        <li>
          <i aria-hidden="true" className="mst-seat-swatch" data-kind="joined" />
          {SEATS.joined(counts.joined)}
        </li>
        <li>
          <i aria-hidden="true" className="mst-seat-swatch" data-kind="invited" />
          {SEATS.invited(counts.invited)}
        </li>
        <li>
          <i aria-hidden="true" className="mst-seat-swatch" data-kind="free" />
          {SEATS.free(counts.free)}
        </li>
      </ul>
      {counts.full && contact ? (
        <p className="mst-seats-talk" data-mst="seats-talk">
          {talk[0]}
          <Link href={contact} rel="noopener noreferrer" target={contact.startsWith('https:') ? '_blank' : undefined}>
            {talk[1]}
          </Link>
          {SEATS.end}
        </p>
      ) : null}
    </section>
  );
}
