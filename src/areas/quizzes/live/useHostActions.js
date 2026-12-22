// The teacher's live buttons (SOT-9): Start quiz, Show answers, Next question and Finish, one at a time, each with its
// own failure in words beside it. The socket shows what each one changed.
// Area: quizzes

import { useCallback, useEffect, useRef, useState } from 'react';
import { finishQuiz, nextQuestion, showAnswers, startQuiz } from './api';
import { actionError } from './words';

const CALLS = { start: startQuiz, reveal: showAnswers, next: nextQuestion, finish: finishQuiz };

// { press(action), busy, error, lastClosed, clearError }: busy is the action running. Show answers on the last
// question answers 422 "No more questions remaining" once it's closed (Q13); lastClosed then turns true, so the page
// offers Finish. moment: the room's open question; when it changes, the step happened, so a failure's words go.
export function useHostActions(sessionId, { onFinished, moment = null } = {}) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [lastClosed, setLastClosed] = useState(false);
  const running = useRef(false);
  // A step waiting for the stopped background helper happens by itself when it's back, and the room moves on: its words
  // go then (Phase 1.69 design.md §3.5).
  useEffect(() => {
    setError(null);
  }, [moment]);
  const press = useCallback(
    async (action, { last = false } = {}) => {
      const call = CALLS[action];
      if (!call || running.current) return;
      running.current = true;
      setBusy(action);
      setError(null);
      try {
        await call(sessionId);
        if (action === 'finish') onFinished?.();
      } catch (failure) {
        if (action === 'reveal' && last && failure.status === 422) setLastClosed(true);
        else setError(actionError(failure));
      } finally {
        running.current = false;
        setBusy(null);
      }
    },
    [sessionId, onFinished]
  );
  const clearError = useCallback(() => setError(null), []);
  return { press, busy, error, lastClosed, clearError };
}
