// The line above the wizard's buttons after the teacher chose "Grade up to N papers now" in the limit dialog (design §3.8):
// "Remove 20 scripts to start grading", or with credits the dialog row's own words. It goes when the rest fit.
// Area: settings

import { useEffect, useSyncExternalStore } from 'react';
import { scriptsOf } from '../../utils/pageCount';
import { CREDITS } from './creditWords';
import { clearFewer, currentFewer, fewerToRemove, subscribeFewer } from './fewerHint.js';
import { FEWER } from './limitWords';
import { creditsRow } from './meters';
import { usePlanMe } from './queries';
import './limit.css';

/** `files` are the answer sheets chosen so far. Each paper's scripts, for the dialog, come from the upload check itself. */
export default function FewerHint({ files }) {
  const left = useSyncExternalStore(subscribeFewer, currentFewer);
  useEffect(() => clearFewer, []); // leaving the step ends it
  const { me } = usePlanMe(); // the owner sets how many pages make a script
  const remove = fewerToRemove(scriptsOf(files, me?.pagesPerScript), left);
  if (!remove) return null;
  // With credits, papers, as the dialog said: a script is only the price unit, and the cost line shows when they fit (QD F4).
  const words = me && creditsRow(me) ? CREDITS.fewerLine : FEWER.hint(remove);
  return (
    <p className="mst-fewer" data-mst="fewer-hint" role="status">
      {words}
    </p>
  );
}
