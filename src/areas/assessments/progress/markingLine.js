// What an assessment's card says while it's being marked (Phase 1.73, design 12.6): the step in words with the papers that are
// done. The server's `wait` knows the step, the time and how many of the AI's answers are back; WaitLine.jsx draws it.
// Area: assessments

const MOVES = { state: 'running' }; // no time: the bar only moves
const marked = (total, done) => {
  const papers = `Marking ${total} paper${total === 1 ? '' : 's'}`;
  return done ? `${papers}. ${done} ${done === 1 ? 'is' : 'are'} done.` : papers;
};

/**
 * The line in the card, { wait, what }, or null when nothing is being marked.
 * @param {{ status: string, progress?: { processed: number, total: number }, wait?: object|null }} job - the list's row; an
 *   older server sends no `wait`, so the status and the papers say what happens
 */
export function markingLine({ status, progress, wait }) {
  if (!['Queued', 'Processing', 'Summarizing'].includes(status)) return null;
  const total = progress?.total ?? 0;
  if (wait ? wait.state === 'waiting' : status === 'Queued') return { wait: wait ?? MOVES, what: 'Waiting its turn' };
  if (wait ? wait.step === 'finishing' : status === 'Summarizing')
    return { wait: MOVES, what: 'Finishing the results' };
  const reading = wait ? wait.step === 'sheets' : !total;
  return {
    wait: wait ?? MOVES,
    what: reading || !total ? 'Reading the answer sheets' : marked(total, progress.processed),
  };
}
