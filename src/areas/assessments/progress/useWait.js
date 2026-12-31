// A wait that moves on by itself between two of the server's answers (Phase 1.73, design part 2). The rules are
// waitRules.js's; this only adds the clock and remembers how far the bar was.
// Area: assessments

import { useEffect, useMemo, useRef, useState } from 'react';
import { isRunning, RECONNECTING, waitNow } from './waitRules';

const NEW_RUN = 5; // seconds: the time only falls back by more than this when the same thing was started again

/**
 * @param {object|null|undefined} wait - the server's values for what runs (see waitNow)
 * @param {number} [at] - when that answer came (ms), such as a query's `dataUpdatedAt`; without it, when it was first seen
 * @param {boolean} [lost] - this page can't reach the server just now: the bar stands still, and the words say why
 * @returns {{ runs: boolean, part: number|null, left: string }} how far the bar is filled (null: it only moves), and the
 *   words for the time that's left
 */
export default function useWait(wait, at, lost = false) {
  const seen = useMemo(() => Date.now(), [wait]); // eslint-disable-line react-hooks/exhaustive-deps -- a new answer
  const [now, setNow] = useState(seen);
  const runs = isRunning(wait);
  useEffect(() => {
    if (!runs || lost) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [runs, lost]);

  const last = useRef({ since: 0, share: 0 });
  const again = !runs || wait.since < last.current.since - NEW_RUN;
  const stands = waitNow(wait, Math.max(0, now - (at || seen)) / 1000, again ? 0 : last.current.share);
  last.current = { since: runs ? wait.since : 0, share: stands.share };
  return runs && lost ? { ...stands, left: RECONNECTING } : stands;
}
