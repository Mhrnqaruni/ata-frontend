// How an assessment's draft stands (Phase 1.73, W2): the server's one word for it, and our words for that on the draft's
// card, in the wizard and on Home. Plain functions.
// Area: assessments

// A server from before Phase 1.73 sends no such word: then it follows from what it does send.
const BY_STATUS = { queued: 'waiting', running: 'reading', failed: 'failed', interrupted: 'failed' };

/**
 * A draft's state, from its card or from its reading: 'named' (no question paper yet), 'waiting' (for its turn),
 * 'reading', 'drafting' (AI writes the model answers), 'failed' or 'read'. A card may also be 'sending': its paper is
 * still on the way from this tab, and nobody else knows it (sendingPapers.js).
 */
export function stateOf(draft) {
  if (draft.state) return draft.state;
  return draft.stage === 'preparing_reference' ? 'drafting' : BY_STATUS[draft.status] || 'read';
}

/** Whether something is under way, so the draft can't be changed now and the page looks again soon. */
export const isUnderWay = (state) => ['sending', 'waiting', 'reading', 'drafting'].includes(state);

/** What is happening, in words (design 3.2), or ''. `again`: it has questions already, and its paper is read once more. */
export function doing(state, again = false) {
  if (state === 'sending') return 'Sending the question paper';
  if (state === 'waiting') return 'Waiting its turn';
  if (state === 'reading') return again ? 'Reading the paper again' : 'Reading the paper';
  return state === 'drafting' ? 'Writing the model answers' : '';
}

/** A draft in one short line, as on Home (design 3.5): "Draft", or "Draft, reading the paper". */
export function shortly(draft) {
  const state = stateOf(draft);
  const what = state === 'failed' ? 'The paper couldn’t be read' : doing(state, draft.questions > 0);
  return what ? `Draft, ${what[0].toLowerCase()}${what.slice(1)}` : 'Draft';
}

/**
 * The files that can't be used, from a failed reading's reason (design 12.1): `{ title, text }` each, such as
 * "locked.pdf has a password" and what helps. The server writes the two on two lines, with an empty line between files.
 * Any other reason has no line break and gives none: there the same files may work the next time.
 */
export function faultsOf(reason) {
  if (!reason?.includes('\n')) return [];
  return reason.split('\n\n').map((fault) => {
    const [title, ...text] = fault.split('\n');
    return { title, text: text.join(' ') };
  });
}
