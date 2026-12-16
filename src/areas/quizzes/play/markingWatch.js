// Asking again for a mark that is still to come (Phase 1.68 design.md §3.1, D13): every 5 seconds, for up to 4
// minutes, the longest a mark lives. No screen in here, so the timing is tested with fake timers.
// Area: quizzes

export const ASK_EVERY_MS = 5000;
export const ASK_FOR_MS = 4 * 60 * 1000;

// Calls ask() and hands each reply to onReply, until isDone(reply) says nothing waits any more, or the 4 minutes are up
// (then onExpire runs once). The first ask comes after `firstAfter` ms, and each next one `every` ms after the one
// before finished, so a slow answer never piles asks up. A failed ask is silent: the hand-in is already safe, so an
// error would only worry the pupil, and the next ask tries again. Returns stop(), which ends it at once.
export function watchMarking({
  ask,
  onReply,
  isDone,
  onExpire,
  firstAfter = ASK_EVERY_MS,
  every = ASK_EVERY_MS,
  limit = ASK_FOR_MS,
}) {
  const began = Date.now();
  let timer = null;
  let stopped = false;

  const stop = () => {
    stopped = true;
    clearTimeout(timer);
  };

  async function round() {
    let reply = null;
    try {
      reply = await ask();
    } catch {
      // Silent: the row stays as it was.
    }
    if (stopped) return;
    if (reply !== null && reply !== undefined) {
      onReply?.(reply);
      if (isDone?.(reply)) {
        stop();
        return;
      }
    }
    if (Date.now() - began >= limit) {
      stop();
      onExpire?.();
      return;
    }
    timer = setTimeout(round, every);
  }

  timer = setTimeout(round, firstAfter);
  return stop;
}
