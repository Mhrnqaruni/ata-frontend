// Which of her questions stand in the chat when it opens (follow-up 2, D101): those of her newest day, also when that was last
// week; what's before it is folded away. Plain functions, tested in tests/familyChat.test.mjs.
// Area: family

import { byDay } from '../work/workWords.js';

const timeOf = ({ at }) => new Date(at).getTime();

/** The beginning of the day of her newest question, by this phone's calendar. */
export function newestDay(messages) {
  const day = new Date(messages.at(-1).at);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
}

/** { shown, earlier }: what stands there from `start` on, and what's before it. */
export const foldAt = (messages, start) => ({
  shown: messages.filter((one) => !(timeOf(one) < start)),
  earlier: messages.filter((one) => timeOf(one) < start),
});

/**
 * The words of the button that opens what's before, or '' when there's nothing. While not all of it is loaded (`hasOlder`), the
 * server's number of those with an answer (`answered`) says how many they are.
 */
export function earlierWords({ shown, earlier }, { hasOlder, answered }) {
  const unseen = answered - [...shown, ...earlier].filter(({ state }) => state === 'answer').length;
  const count = earlier.length + (hasOlder ? Math.max(unseen, 1) : 0);
  if (!count) return '';
  return count === 1 ? 'Show your earlier question' : `Show your ${count} earlier questions`;
}

/** The days that are shown: [{ day, items }]. `day` is '' where only today stands there: it needs no name. */
export function shownDays(shown, now = new Date()) {
  const days = byDay(shown, now);
  return days.length === 1 && days[0].day === 'Today' ? [{ ...days[0], day: '' }] : days;
}
