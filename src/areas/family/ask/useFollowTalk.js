// Where a talk stands on the screen (Phase 1.71, design B4): an old talk opens at its last question, a send goes to the
// bottom, and an answer that arrives shows its first line. Nothing else moves the page, and never while the parent reads.
// Area: family

import { useEffect, useLayoutEffect, useRef } from 'react';
import { isRunning } from '../familyWords';
import { useFamily } from '../useFamily';

/** { questionRef, answerRef }: for the newest question, and what stands under it. */
export default function useFollowTalk(turns, outgoing) {
  const { announce } = useFamily();
  const questionRef = useRef(null);
  const answerRef = useRef(null);
  const atEnd = useRef(true); // false once the parent has scrolled up to read something
  const shown = useRef('');

  useEffect(() => {
    const note = () => {
      atEnd.current = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 200;
    };
    window.addEventListener('scroll', note, { passive: true });
    return () => window.removeEventListener('scroll', note);
  }, []);

  const last = turns.at(-1);
  let state = '';
  if (outgoing && !turns.some((turn) => turn.id === outgoing.id)) state = `sent ${outgoing.id}`;
  else if (last) state = `${isRunning(last.activity) ? 'waiting' : 'done'} ${last.id}`;

  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = state;
    if (!state || state === before) return;
    const [now, id] = state.split(' ');
    if (now === 'sent') {
      atEnd.current = true;
      window.scrollTo(0, document.documentElement.scrollHeight);
    } else if (!before) questionRef.current?.scrollIntoView({ block: 'start' });
    else if (now === 'done' && before.endsWith(` ${id}`)) {
      announce('The answer is here.');
      if (atEnd.current) answerRef.current?.scrollIntoView({ block: 'start' });
    }
  }, [state, announce]);

  return { questionRef, answerRef };
}
