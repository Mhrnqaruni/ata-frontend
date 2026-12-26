// Where a talk from Home stands on the screen (Phase 1.71, design B4): an old one opens at its last question, a send goes to
// the bottom, and an answer that arrives shows its first line. Nothing else moves the page, and never while the parent reads.
// Area: family

import { useEffect, useLayoutEffect, useRef } from 'react';

/** `messages` are useTalk()'s. { questionRef, answerRef }: for the newest question, and what stands under it. */
export default function useFollowTalk(messages) {
  const questionRef = useRef(null);
  const answerRef = useRef(null);
  const atEnd = useRef(true); // false once the parent has scrolled up to read something
  const shown = useRef(null);

  useEffect(() => {
    const note = () => {
      atEnd.current = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 200;
    };
    window.addEventListener('scroll', note, { passive: true });
    return () => window.removeEventListener('scroll', note);
  }, []);

  const { id = '', state = '' } = messages.at(-1) ?? {};
  const { length } = messages; // one question alone stays under its name and labels, at the page's top
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = id && { id, state };
    if (!id) return;
    if (before?.id !== id && ['waiting', 'next'].includes(state)) {
      atEnd.current = true;
      window.scrollTo(0, document.documentElement.scrollHeight);
    } else if (!before && length > 1) questionRef.current?.scrollIntoView({ block: 'start' });
    else if (before?.id === id && before.state !== state && atEnd.current)
      answerRef.current?.scrollIntoView({ block: 'start' });
  }, [id, state, length]);

  return { questionRef, answerRef };
}
