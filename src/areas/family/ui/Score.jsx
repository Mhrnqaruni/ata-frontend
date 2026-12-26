// How much was right, as a circle (Phase 1.71, C5, C7): small on Home's card, where the kind's picture stands otherwise, and
// `big` over a result. The words beside it say the same, so a screen reader skips it. A row in a list begins with Sign.jsx.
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
