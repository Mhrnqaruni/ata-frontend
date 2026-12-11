// What Edit plan's save dialog says (design §3.5): every change in words, who the save reaches, and the plain sentences
// that stand in for that or add to it. Lane B's words table writes each line; this orders them and marks the idle ones.
// Area: owner

import { changeSentences } from './changeWords.js';
import { affectedLines, changedFields, saveMeaning } from './planRules.js';

export const IDLE = ' · no effect while credits are on';

// The lines of each changed field, in the form's order. A limit's line says it does nothing while credits are on.
function changeLinesFor(was, body, fields, limitsIdle) {
  return fields.flatMap((key) => {
    const lines = changeSentences({ [key]: was[key] }, { [key]: body[key] });
    return key === 'limits' && limitsIdle ? lines.map((line) => `${line}${IDLE}`) : lines;
  });
}

// { changes, reach, notes } for a save. `was` and `body` are the form's bodies before and after, `preview` is the
// server's reach (readPreview), and `creditsOn` says whether the plan's unit limits do anything now.
export function saveSummary({ plan, was, body, preview, creditsOn = false, now }) {
  const fields = changedFields(was, body);
  const meaning = saveMeaning(fields, creditsOn);
  return {
    changes: changeLinesFor(was, body, fields, meaning.limitsIdle),
    reach: meaning.reach ? affectedLines(plan, preview, now) : [],
    notes: meaning.notes,
  };
}
