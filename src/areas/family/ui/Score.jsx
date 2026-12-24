// How much of a piece of work was right, as a circle (Phase 1.71's follow-up, C5, C7): small in a list, where the kind's
// picture stands otherwise, and `big` at the head of a result. The words beside it say the same, so a screen reader skips it.
// Area: family

import './score.css';

const RADIUS = 17.5;
const ROUND = 2 * Math.PI * RADIUS; // the circle's whole length

const flag = (on) => (on ? '' : undefined);

/** `percent`: 0 to 100, from percentOf(). Green only when all is right; nothing here is red. */
export const Score = ({ percent, big }) => (
  <span className="pa-ring" data-all={flag(percent === 100)} data-big={flag(big)} aria-hidden>
    <svg viewBox="0 0 40 40">
      <circle cx="20" cy="20" r={RADIUS} />
      {percent > 0 && <circle cx="20" cy="20" r={RADIUS} strokeDasharray={`${(percent / 100) * ROUND} ${ROUND}`} />}
    </svg>
    <b>{percent}%</b>
  </span>
);

/** The picture of a kind on a round ground as big as the circle, so that nothing moves when the circle comes. */
export const Kind = ({ icon: Icon, big }) => (
  <span className="pa-kind" data-big={flag(big)} aria-hidden>
    <Icon />
  </span>
);
