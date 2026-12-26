// Sends a small window's form (Phase 1.71): busy while it's on its way, and what went wrong in words.
// Area: family

import { useState } from 'react';
import { problemWords } from '../problemWords';

/** { busy, problem, send }. `work` does it; what it throws becomes words. */
export default function useSending(work) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  async function send(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      await work();
    } catch (error) {
      setProblem(problemWords(error));
    }
    setBusy(false);
  }
  return { busy, problem, send };
}
