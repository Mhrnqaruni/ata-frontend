// The results page while a live run's last typed answers are still with the AI (Phase 1.68 design.md §3.4): it reads
// again every 5 s for up to 5 minutes, the extras whose count the notice shows and the summary whose scores they change.
// Area: quizzes

import { useMarkingWatch } from '../play/useMarkingWatch';

export const LANDING_FOR_MS = 5 * 60 * 1000;

// summary and extras are the page's two queries. The reading ends when the count is 0 (the notice goes then), or after
// 5 minutes, by which time the server has handed what is left to the teacher. A failed read is silent: the page keeps
// what it has, and the next one tries again.
export default function useMarksLanding({ summary, extras }) {
  useMarkingWatch({
    active: (extras.data?.marking ?? 0) > 0,
    ask: async () => (await Promise.all([summary.refetch(), extras.refetch()]))[1].data,
    isDone: (reply) => !(reply?.marking > 0),
    limit: LANDING_FOR_MS,
  });
}
