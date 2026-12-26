// What the chat's buttons on the page say while it's closed and an answer is on its way (follow-up 2, QA 27): the button that she
// asked with, and no other. Plain functions, tested in tests/familyChat.test.mjs.
// Area: family

const isComing = ({ state }) => state === 'waiting' || state === 'next';

/** The questions without an answer yet, by their ids: those that she leaves alone when she closes the chat. */
export const comingOf = (messages) => messages.filter(isComing).map(({ id }) => id);

/**
 * How far they are, for one button and `its` questions of these: { is: 'waits' or 'here', words, id }, with the first answer's
 * `id`, or null.
 */
export function closedState(its) {
  const here = its.filter(({ state }) => state === 'answer');
  if (here.length) {
    const words = here.length === 1 ? 'Your answer is here' : `${here.length} answers are here`;
    return { is: 'here', words, id: here[0].id };
  }
  return its.some(isComing) ? { is: 'waits', words: 'Thinking about it…', id: '' } : null;
}
