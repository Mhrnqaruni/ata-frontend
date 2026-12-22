// The open system problems as rows that open System health (Phase 1.69, design.md §3.3): the part's chip, the problem
// line and since when. They lead the Overview's Needs attention card, and sit in a card above Needs attention's table.
// Area: owner

import { Link } from 'react-router-dom';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { PartChip } from '../components/Chips';
import { problemRow } from './healthWords';

// The rows as list items, for a list that holds other rows too (the Overview's card). `chevron`: each row ends with the
// table's chevron, as Needs attention's task rows below do; the Overview's card has none on any row.
export function SystemProblemItems({ problems, chevron = false }) {
  return (problems || []).map((problem) => {
    const row = problemRow(problem);
    return (
      <li key={row.key}>
        <Link
          className="owner-problem-row"
          data-chevron={chevron ? 'true' : undefined}
          data-mst="system-problem"
          to="/owner/health"
        >
          <span className="owner-problem-reason">{row.line}</span>
          <PartChip state={row.state} />
          <span className="owner-problem-when">{row.since}</span>
          {chevron ? <ChevronRightRounded aria-hidden="true" className="owner-problem-chevron" /> : null}
        </Link>
      </li>
    );
  });
}

// Needs attention's card above the kind switch; nothing while the system is healthy, so the page looks as before.
export function SystemProblemsCard({ problems }) {
  if (!problems?.length) return null;
  return (
    <section className="owner-card owner-section" data-mst="system-problems">
      <header className="mst-panel-head">
        <h2 className="owner-card-title">Open system problems</h2>
      </header>
      <ul className="owner-problems-mini">
        <SystemProblemItems chevron problems={problems} />
      </ul>
    </section>
  );
}
