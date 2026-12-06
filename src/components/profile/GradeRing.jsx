// The overall grade ring on a student's profile: a circle filled to the percentage, or a dash when there is none.
// Moved out of the profile page (Phase 1.51), which can't grow, when its grade note was added.
// Area: academics

export default function GradeRing({ value }) {
  const pct = value === null || value === undefined ? null : Math.max(0, Math.min(100, value));
  return (
    <div
      className="mst-ring"
      role="img"
      aria-label={pct === null ? 'Overall grade not available' : `Overall grade ${pct.toFixed(0)} percent`}
    >
      <svg viewBox="0 0 96 96" aria-hidden="true">
        <circle className="mst-ring-track" cx="48" cy="48" r="40" />
        {pct !== null ? (
          <circle className="mst-ring-value" cx="48" cy="48" pathLength="100" r="40" strokeDasharray={`${pct} 100`} />
        ) : null}
      </svg>
      <span className="mst-ring-text">{pct === null ? '—' : `${pct.toFixed(0)}%`}</span>
    </div>
  );
}
