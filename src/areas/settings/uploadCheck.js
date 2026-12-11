// The check before a marking upload (Phase 1.53, SOT-20.12 #78 and design §3.8): the wizard counts the answer sheets' pages in
// the browser and asks the server whether the scripts fit, so a refusal opens the dialog before anything is uploaded.
// Area: settings

import { queryClient } from '../../services/queryCache';
import { checkPlan, getPlanMe, planMeKey } from '../../services/plansService';
import { currentSpace, tokenSubject } from '../../services/spaces';
import { setPapers } from './fewerHint.js'; // with its extension: FewerHint.jsx sits beside it
import { isPlanLimit } from './planLimit';

const MINUTE = 60 * 1000;

// The plan read for the space this tab works in, from the shell's own cache when it is under a minute old. Null if it can't be read.
async function planNow() {
  try {
    const userId = tokenSubject(localStorage.getItem('authToken'));
    return await queryClient.fetchQuery({
      queryKey: planMeKey(userId, currentSpace().id),
      queryFn: ({ signal }) => getPlanMe({ signal }),
      staleTime: MINUTE,
    });
  } catch {
    return null;
  }
}

/**
 * Asks whether an upload fits the plan, holding nothing. `count(pagesPerScript)` says how many scripts it makes, by the
 * owner's pages-per-script setting, and `papers(pagesPerScript)` the scripts each paper makes, which the dialog's "Grade up
 * to N papers now" reads (published here, so the wizard's review step has them too: QA P1-C1). Before launch nothing is
 * counted, so nothing is asked. A refusal opens the dialog and throws the marked error, so the caller stops before it
 * uploads; any other failure lets the upload go on, because the server checks again when it makes the assessment.
 */
export async function checkUpload(count, flow, papers = () => []) {
  const me = await planNow();
  if (!me?.launched) return;
  setPapers(papers(me.pagesPerScript));
  const scripts = count(me.pagesPerScript);
  if (scripts < 1) return;
  try {
    // A marking upload also starts an assessment, which the hold takes too, so the check asks for the whole of it.
    await checkPlan('script', scripts, { flow, also: { assessment: 1 } });
  } catch (error) {
    if (isPlanLimit(error)) throw error;
  }
}
