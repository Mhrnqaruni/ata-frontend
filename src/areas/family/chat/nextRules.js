// What stands under an answer in the chat beside a result (follow-up 2, K14; D98), and which question comes next. Plain
// functions, tested in tests/familyChat.test.mjs.
// Area: family

/** The button's name, which an answer calls it by in every language. */
export const COUNT_IT = 'Count it as right';

/** What "More like question 3(b)" sends. The server knows these words, letter for letter. */
export const moreLike = (number) => `More like question ${number}.`;

/**
 * The question of the page that an answer is about, { place, number, state }: the one she pressed, else the one whose number the
 * answer gives, also when she only typed "why?". Null without one. A homework that was checked again may have it elsewhere.
 */
export function askedIn({ asked, parts }, rows) {
  const number = asked?.number ?? parts?.number;
  const isIt = (row) => Boolean(number) && String(row?.number) === number;
  const place = isIt(rows[asked?.place]) ? asked.place : rows.findIndex(isIt);
  return place < 0 ? null : { place, number, state: rows[place].state };
}

/** Whether a message about a card comes right after another one about it: there the card stands already. */
export const isSameCard = ({ asked }, before) => Boolean(asked) && before?.asked?.place === asked.place;

/** It names the button and nobody can say for which question: then a line says that it stands at the question on the page. */
export const isOnPage = ({ asked, parts }) => !asked && !parts.serious && parts.text.includes(COUNT_IT);

/**
 * The buttons under an answer, by their names: count or back (the parent's word, YourWord.jsx), another, more, next, quiz and
 * test. `own` is what YourWord gets for its question, null where the parent has nothing to say there. Under an older answer
 * there's only what it calls by its name and what isn't done yet.
 */
export function buttonsOf({ text, asked, parts }, own, isNewest) {
  if (parts.serious) return [];
  if (own && parts.text.includes(COUNT_IT)) {
    if (!isNewest) return own.said ? [] : ['count'];
    return [own.said ? 'back' : 'count', 'next'];
  }
  if (!isNewest) return [];
  if (parts.wants) return [parts.wants];
  if (!asked) return [];
  if (text === moreLike(asked.number)) return ['quiz'];
  return ['another', ...(asked.state ? ['more'] : []), 'next']; // the sentences of a piece of writing have no number
}

/**
 * The place of the next question that isn't right and that she hasn't asked about, -1 without one: behind this one first, then
 * from the top. `rows` are the result's as it stands now.
 */
export function nextPlace(rows, place, messages) {
  const asked = new Set(messages.map((one) => one.asked?.place));
  const isOpen = ({ state }, at) => state !== 'right' && !asked.has(at);
  const behind = rows.findIndex((row, at) => at > place && isOpen(row, at));
  return behind < 0 ? rows.findIndex(isOpen) : behind;
}
