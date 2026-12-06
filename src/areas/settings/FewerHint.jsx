// "Remove 20 scripts to start grading": the line above the wizard's buttons after the teacher chose "Grade 10 now" in the limit
// dialog (Phase 1.53, design §3.8). It counts down as scripts are removed, and goes when the rest fit.
// Area: settings

import { useEffect, useSyncExternalStore } from 'react';
import { scriptsOf } from '../../utils/pageCount';
import { clearFewer, currentFewer, fewerToRemove, subscribeFewer } from './fewerHint';
import { FEWER } from './limitWords';
import { usePlanMe } from './queries';
import './limit.css';

/** `files` are the answer sheets chosen so far. */
export default function FewerHint({ files }) {
  const left = useSyncExternalStore(subscribeFewer, currentFewer);
  useEffect(() => clearFewer, []); // leaving the step ends it
  const { me } = usePlanMe(); // the owner sets how many pages make a script
  const remove = fewerToRemove(scriptsOf(files, me?.pagesPerScript), left);
  if (!remove) return null;
  return (
    <p className="mst-fewer" data-mst="fewer-hint" role="status">
      {FEWER.hint(remove)}
    </p>
  );
}
