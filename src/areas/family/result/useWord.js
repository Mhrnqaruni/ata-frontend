// Sends the parent's word on one question (Phase 1.71's follow-up, D43), one at a time, and keeps the question where it
// is on the screen while the number and the cards above it change.
// Area: family

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { problemWords } from '../problemWords';
import { STILL_MS } from '../quiz/quizRules';

const topOf = (element) => element.getBoundingClientRect().top;

/**
 * `send(id, word)` gives a promise of the newer state, and `take(state)` shows it; `result` is what the page draws of it.
 */
export default function useWord(send, take, result) {
  const [sending, setSending] = useState(null); // the question whose word is on its way
  const [problem, setProblem] = useState({});
  const locked = useRef(false);
  const held = useRef(null);

  // Safari doesn't keep the place by itself; where the browser does, its way would be added to ours. It has to stand on
  // <body>: Chrome doesn't heed it on <html>.
  useEffect(() => {
    const { style } = document.body;
    style.overflowAnchor = 'none';
    return () => {
      style.overflowAnchor = '';
    };
  }, []);
  useLayoutEffect(() => {
    const { row, top } = held.current ?? {};
    held.current = null;
    if (row?.isConnected) window.scrollBy(0, topOf(row) - top);
  }, [result]);

  /** `row` is the element that stays where it is, when there's one. Gives whether the word arrived. */
  async function say(id, word, row = null) {
    if (locked.current) return false;
    locked.current = true;
    let arrived = true;
    setSending(id);
    setProblem({});
    try {
      const state = await send(id, word);
      held.current = row && { row, top: topOf(row) }; // only now: meanwhile somebody may have scrolled
      take(state);
    } catch (error) {
      arrived = false;
      setProblem({ id, words: problemWords(error) });
    }
    setSending(null);
    // Another button stands there now, and a double tap mustn't press it.
    setTimeout(() => (locked.current = false), STILL_MS);
    return arrived;
  }

  /** What a question shows of it: any word on its way, its own, and what went wrong with it. */
  const wordOf = (id) => ({
    busy: sending !== null,
    sending: sending === id,
    problem: problem.id === id ? problem.words : '',
  });
  return { say, wordOf };
}
