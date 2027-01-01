// How an assessment's feedback stands: one call and one copy of its answer for everything that shows it (Phase 1.73), so one
// clock. It asks every 5 s while something waits or runs, else when a page opens, after a press and after a saved mark.
// Area: assessments

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import realisticService, { feedbackKey } from '../realisticService';
import { allReadyWords, WORDS } from './feedbackRules';
import { isRunning } from './waitRules';

const CLOCK_MS = 5000;

/** The call as React Query takes it. An answer counts for 5 s, so whoever looks in between asks nobody. */
export const feedbackQuery = (jobId) => ({
  queryKey: feedbackKey(jobId),
  queryFn: ({ signal }) => realisticService.progress(jobId, { signal }),
  staleTime: CLOCK_MS,
  refetchInterval: (query) => (isRunning(query.state.data?.wait) ? CLOCK_MS : false),
});

/**
 * What a place needs of the answer: `pick(answer)` takes it out (feedbackRules.js, readProgress, says what's in it). The
 * place is drawn again only when that changes, not every 5 s. Nobody waits for it: until it's there, `data` is undefined.
 */
export const useFeedback = (jobId, pick) => useQuery({ ...feedbackQuery(jobId), select: pick });

/** Whether this page can't reach the server just now: what the answer said then still stands. */
export const isLost = (query) => query.isError || query.isPaused;

/** Whether something has run since the page was opened. Then "ready" is news. */
export function useRan(running) {
  const [ran, setRan] = useState(running);
  if (running && !ran) setRan(true);
  return ran || running;
}

/** "Feedback ready", for the line under a student's name, or ''. In the visit that saw it written, the box says it. */
export function usePaperReady(jobId, entityId) {
  const { data: state } = useFeedback(jobId, (all) => all.students[entityId]?.state ?? '');
  const ran = useRan(isRunning({ state }));
  return state === 'ready' && !ran ? WORDS.readyBefore : '';
}

/** "Feedback ready for all 30 students", for the line under the assessment's name, or ''. `rows`: the page's students. */
export function useClassReady(jobId, rows) {
  const { data } = useFeedback(jobId, (all) => ({ runs: Boolean(all.wait), words: allReadyWords(all, rows) }));
  const ran = useRan(Boolean(data?.runs));
  return ran ? '' : (data?.words ?? '');
}
