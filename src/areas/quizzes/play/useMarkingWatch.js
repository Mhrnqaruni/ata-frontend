// The watch on a mark that is still to come (Phase 1.68 design.md §3.1, §3.3, §3.4): asks while the screen says to,
// hands each reply to it, and says when the time is up with the mark still not there. A pupil's is 4 minutes.
// Area: quizzes

import { useEffect, useRef, useState } from 'react';
import { watchMarking } from './markingWatch';

// active: whether to ask now; ask() reads again and returns the reply; onReply(reply) takes it; isDone(reply) ends the
// asking; immediate asks at once, not after 5 s (a pupil coming back, whose marks the screen doesn't know yet); limit:
// how long to ask, in ms (4 minutes when left out; the teacher's results page asks for 5).
// Returns true once the time is up with the mark still to come, and stays true.
export function useMarkingWatch({ active, ask, onReply, isDone, immediate = false, limit }) {
  const [expired, setExpired] = useState(false);
  const latest = useRef({});
  useEffect(() => {
    latest.current = { ask, onReply, isDone, immediate, limit };
  });
  useEffect(() => {
    if (!active) return undefined;
    return watchMarking({
      ask: () => latest.current.ask(),
      onReply: (reply) => latest.current.onReply?.(reply),
      isDone: (reply) => latest.current.isDone?.(reply),
      onExpire: () => setExpired(true),
      firstAfter: latest.current.immediate ? 0 : undefined,
      limit: latest.current.limit,
    });
  }, [active]);
  return expired;
}
