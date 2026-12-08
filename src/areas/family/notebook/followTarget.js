// Where the parent's chat goes when something lands at its end (Phase 1.59, SOT-2): the rule in one place, so node can test it.
// Area: family

/**
 * `first` is the chat's first view. `nearBottom` is whether the parent is at the bottom (sending sets it). `sending` is a
 * run that belongs to a send (see `isSendRun`). `answerTall` is the newest answer taller than 60% of the log.
 * Returns 'start' (open the answer at its top), 'bottom', or null: the parent scrolled up to read, so stay.
 */
export function followTarget({ first, nearBottom, sending, answerTall }) {
  if (!first && !nearBottom) return null;
  return answerTall && !sending ? 'start' : 'bottom';
}

/**
 * Whether the chat's tail changed because of a send: its question is on the way (`out:`), or it's the first change after
 * that, when the answer is queued or the send failed and the last answer is the tail again. Neither jumps to an answer.
 */
export function isSendRun(tail, before) {
  return tail.startsWith('out:') || !!before?.startsWith('out:');
}
