// The try that's under way (Phase 1.71's follow-up, C7): each change is on this phone at once, in localStorage, and goes to
// the server when the typing stops, when the page opens or closes, and again and again while it doesn't get through.
// Area: family

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sessionGeneration } from '../../../services/queryCache';
import { testApi } from './testApi';
import { answered } from './testRules';
import { answersOf, toSend, tryNow, withAnswer } from './tryRules';
import { goesAgain, trySender } from './trySender';

const AFTER_TYPING = 800; // ms
const NEXT_TRY = 10_000; // ms, after no answer or a fault of the server

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};

function keep(key, kept) {
  const { begun, way, handIn, answers } = kept;
  try {
    if (begun || way || handIn || Object.keys(answers).length) localStorage.setItem(key, JSON.stringify(kept));
    else localStorage.removeItem(key);
  } catch {
    /* Storage is blocked or full: this visit still has it. */
  }
}

/** `state` is the test as the server has it, and `take(state)` shows the one that a change gives back. */
export default function useTry({ childId, testId, userId, state, take }) {
  const key = `mst.family.test.${userId}.${childId}.${testId}`;
  const [kept, setKept] = useState(() => read(key));
  const [failure, setFailure] = useState(null); // why the last sending didn't get through
  const latest = useRef(kept);
  const known = useRef(state);
  known.current = state;
  const now = useMemo(() => tryNow(kept, state), [kept, state]);

  const store = useCallback(
    (next) => {
      latest.current = next;
      keep(key, next);
    },
    [key]
  );
  const send = useMemo(() => {
    const generation = sessionGeneration();
    return trySender({
      read: () => tryNow(latest.current, known.current),
      write: (next) => {
        store(next);
        // The page hears what the server gave back in a timer of its own. Without this one it would have neither for a
        // moment, think that nothing was chosen yet, and close what's open over it.
        setTimeout(() => setKept(latest.current));
      },
      api: {
        answer: (body) => testApi.answer(childId, testId, body),
        handIn: ({ id, ...what }) => testApi.handIn(childId, testId, id, what),
      },
      take: (given) => {
        known.current = given;
        take(given);
      },
      live: () => generation === sessionGeneration(),
    });
  }, [childId, testId, take, store]);
  const flush = useCallback(async () => setFailure(await send()), [send]);

  function write(next) {
    store(next);
    setKept(next);
  }
  const timer = useRef(null);
  /** `next(kept)` is the try after a change. */
  function change(next) {
    write(next(tryNow(latest.current, known.current)));
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, AFTER_TYPING);
  }

  // What was left from before goes at once, and so does what still waits when the page closes.
  useEffect(() => {
    const waits = () => {
      const left = tryNow(latest.current, known.current);
      return toSend(left) || left.handIn;
    };
    if (waits()) void flush();
    return () => {
      clearTimeout(timer.current);
      if (waits()) void send();
    };
  }, [flush, send]);
  const later = Boolean(failure) && goesAgain(failure);
  useEffect(() => {
    if (!later) return undefined;
    const again = setInterval(flush, NEXT_TRY);
    window.addEventListener('online', flush);
    return () => {
      clearInterval(again);
      window.removeEventListener('online', flush);
    };
  }, [later, flush]);

  const answers = useMemo(() => answersOf(now, state), [now, state]);
  const given = answered({ answers });
  const way = now.way || state.way;
  const further = Math.max(now.index ?? 0, state.index ?? 0); // the other phone may have gone on
  return {
    answers,
    given,
    /** On the screen, also before the first answer: from then on the right answers stay closed. */
    begun: now.begun || given > 0,
    way,
    index: now.index ?? state.index ?? 0,
    handing: Boolean(now.handIn),
    photos: now.handIn?.photos?.length ?? 0,
    failure, // or null
    answer: (name, value) => change((mine) => withAnswer(mine, known.current, name, value, new Date().toISOString())),
    go: (index) => change((mine) => ({ ...mine, index })),
    onScreen: () =>
      change((mine) => ({ ...mine, begun: true, index: further, way: way === 'paper' ? 'screen' : mine.way })),
    onPaper: () => change((mine) => ({ ...mine, begun: given > 0, way: 'paper' })),
    /** Ended without an answer: nothing is left of it, also on the server. */
    forget: () => change((mine) => ({ ...mine, begun: false, index: null, way: state.way ? 'screen' : '' })),
    /** One press, one id. `what`: { photos, thatsAll, anyway }; without photos the server takes the last ones. */
    handIn(what = {}) {
      setFailure(null);
      write({ ...tryNow(latest.current, known.current), handIn: { id: crypto.randomUUID(), ...what } });
      void flush();
    },
    /** Other photos instead of the ones the server didn't take: back to where they're taken. */
    takeBack() {
      setFailure(null);
      write({ ...tryNow(latest.current, known.current), handIn: null });
    },
    again: flush,
  };
}
