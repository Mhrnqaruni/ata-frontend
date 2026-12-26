// What stands beside the pages that parents and teachers share, on a computer (design C1 of Phase 1.71's follow-up):
// MySmartTeach at home and at school. Two cards that never touch: home and school don't see each other's things.
// Area: identity

import HomeRounded from '@mui/icons-material/HomeRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import './bothSides.css';

const PAPER = { className: 'gl-sheet-paper', x: -33, y: -44, width: 66, height: 88, rx: 6 };
const WRITING =
  'M-20 -24 q5 -6 10 0 t10 0 t10 0 t8 0 M-20 -4 q5 -6 10 0 t10 0 t10 0 M-20 16 q5 -6 10 0 t10 0 t10 0 t8 0';
const STAR =
  'M12 1.5C12.9 8.2 15.8 11.1 22.5 12C15.8 12.9 12.9 15.8 12 22.5C11.1 15.8 8.2 12.9 1.5 12C8.2 11.1 11.1 8.2 12 1.5Z';

// Homework goes into MySmartTeach, the tile with the star, and something comes out of it (`children`). The groups bs-in,
// bs-tile and bs-out are what the change of the left half moves (leftChange.js); their place is the group's round them.
const Way = ({ pile = false, children }) => (
  <svg className="bs-pic" viewBox="0 0 440 116" aria-hidden="true">
    <g transform="translate(62 58)">
      <g className="bs-in">
        {pile
          ? [9, 2].map((turn) => (
              <rect key={turn} {...PAPER} className="gl-sheet-paper bs-under" transform={`rotate(${turn})`} />
            ))
          : null}
        <g transform="rotate(-5)">
          <rect {...PAPER} />
          <path className="gl-sheet-pen" d={WRITING} />
        </g>
      </g>
    </g>
    <path className="bs-way" d="M116 58 H164 M156 50 l8 8 -8 8" />
    <g transform="translate(212 58)">
      <g className="bs-tile">
        <rect className="gl-tile-box" x="-32" y="-32" width="64" height="64" rx="18" />
        <path className="bs-star" transform="translate(-21.6 -21.6) scale(1.8)" d={STAR} />
      </g>
    </g>
    <path className="bs-way" d="M260 58 H300 M292 50 l8 8 -8 8" />
    <g className="bs-out">{children}</g>
  </svg>
);

const WellDone = () => (
  <g className="bs-say">
    <path d="M326 20 h88 a14 14 0 0 1 14 14 v38 a14 14 0 0 1 -14 14 h-62 l-18 18 v-18 h-8 a14 14 0 0 1 -14 -14 v-38 a14 14 0 0 1 14 -14 z" />
    <text x="370" y="59" textAnchor="middle">
      “Well done!”
    </text>
  </g>
);

const MarkedPaper = () => (
  <g transform="translate(370 58)">
    <rect className="gl-sheet-paper" x="-34" y="-46" width="68" height="92" rx="6" />
    <rect className="bs-mark" x="-34" y="-46" width="68" height="24" rx="6" />
    <text className="bs-marks" x="0" y="-29" textAnchor="middle">
      14/18
    </text>
    <path className="gl-sheet-pen" d="M-8 -6 q4 -5 8 0 t8 0 t8 0 M-8 13 q4 -5 8 0 t8 0 M-8 32 q4 -5 8 0 t8 0 t8 0" />
    <path className="bs-ticks" d="M-24 -7 l4 4 7 -8 M-24 12 l4 4 7 -8 M-24 31 l4 4 7 -8" />
  </g>
);

export default function BothSides() {
  return (
    <ul className="bs">
      <li>
        <h2>
          <HomeRounded aria-hidden />
          At home
        </h2>
        <Way>
          <WellDone />
        </Way>
        <p>Take a photo of homework. See what to say to your child.</p>
      </li>
      <li>
        <h2>
          <SchoolRounded aria-hidden />
          At school
        </h2>
        <Way pile>
          <MarkedPaper />
        </Way>
        <p>Photograph a pile of papers. MySmartTeach marks them.</p>
      </li>
    </ul>
  );
}
