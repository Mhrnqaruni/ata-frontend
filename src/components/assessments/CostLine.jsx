// A marking upload's cost line (Phase 1.61, design §3.7): the wizard's "About …" (D21) and Quick's "At least …" (D25), beside Start
// grading, 14 px ink-2 with the numbers heavier; warn-coloured with its icon when it is more than the credits left.
// Area: assessments

import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import usePageCounts from '../../hooks/usePageCounts';
import { scriptsOf, uploadScriptsOf } from '../../utils/pageCount';
import { creditsRow } from '../../areas/settings/meters';
import { usePlanMe } from '../../areas/settings/queries';
import { costLine, markingCost } from './costLine';
import './cost-line.css';

/**
 * `files` are the answer sheets chosen so far; the line shows nothing while credits are off or no file is chosen. `kind` is
 * 'about' (the wizard: each file is a paper) or 'atLeast' (Quick: all the pages together, before its exact count).
 */
export default function CostLine({ files, kind = 'about' }) {
  usePageCounts(files); // counts the pages as the wizard does, and draws the line again once they are known
  const { me } = usePlanMe();
  const row = me ? creditsRow(me) : null;
  const scripts = row ? (kind === 'atLeast' ? uploadScriptsOf : scriptsOf)(files, me.pagesPerScript) : 0;
  const line = row ? costLine(kind, { cost: markingCost(me, scripts), left: row.left }) : null;
  if (!line) return null;
  return (
    <p className="mst-cost-line" data-mst="cost-line" data-warn={line.warn ? 'true' : undefined} role="status">
      {line.warn ? <WarningAmberRounded aria-hidden="true" /> : null}
      <span>
        {line.parts.map((part, index) => (part.strong ? <strong key={index}>{part.text}</strong> : part.text))}
      </span>
    </p>
  );
}
