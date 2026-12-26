// Finding something in a child's work (Phase 1.71, design K17): the filters under the search field and how an address keeps
// them, what's enough to look for, and what the page says about what it found. Plain functions.
// Area: family

import { isolated } from '../ui/inSentence.js';

export const MOST_LETTERS = 100; // the server takes no more
const LONGEST_SUBJECT = 60;

/**
 * The filters, in the page's order: `name` for the address and the server, `words` on the button, and the `choices` in its
 * list. The first one of those takes the filter off. `none` begins the sentence when a kind has nothing with a word. With
 * `isOwn` the others are the child's own and come from the server, with `rest` its word for all that have none. What
 * `isPrivate` never stands in an address.
 */
export const FILTERS = [
  {
    name: 'kind',
    words: 'What kind',
    choices: [
      { value: '', words: 'All kinds' },
      { value: 'homework', words: 'Homework', none: 'No homework' },
      { value: 'quiz', words: 'Quizzes', none: 'No quizzes' },
      { value: 'test', words: 'Tests', none: 'No tests' },
      { value: 'question', words: 'Questions', none: 'No questions' },
      { value: 'other', words: 'Cards, stories, mind maps', none: 'No cards, stories or mind maps' },
    ],
  },
  {
    name: 'finished',
    words: 'Finished or not',
    choices: [
      { value: '', words: 'Finished or not' },
      { value: 'no', words: 'Not finished' },
      { value: 'yes', words: 'Finished' },
    ],
  },
  {
    name: 'marks',
    words: 'Marks',
    choices: [
      { value: '', words: 'All marks' },
      { value: 'right', words: 'Everything right' },
      { value: 'some', words: 'Some not right' },
      { value: 'hard', words: (name) => `Hard for ${name}` },
    ],
  },
  { name: 'subject', words: 'Subject', choices: [{ value: '', words: 'All subjects' }], isOwn: true, rest: 'Others' },
  { name: 'label', words: 'My labels', choices: [{ value: '', words: 'All my labels' }], isOwn: true, isPrivate: true },
];
const IN_ADDRESS = FILTERS.filter(({ isPrivate }) => !isPrivate);

/** The child's own choices of a filter: what the server has numbers of, and what's chosen in any case. */
const ownOnes = (numbers, chosen) =>
  Array.from(new Set([...Object.keys(numbers), ...(chosen ? [chosen] : [])]), (value) => ({ value, words: value }));

/**
 * The filters as the page shows them for a child called `name`. Each choice but the first has a `count`, how many it would
 * show, once the server's numbers (`counts`) are there. "Subject" is there once something has one, and "My labels" from her
 * first label on.
 */
export function filtersFor(name, counts, chosen) {
  const wordsOf = ({ words }) => (typeof words === 'function' ? words(isolated(name)) : words);
  return FILTERS.flatMap(({ isOwn, rest, ...filter }) => {
    const numbers = counts?.[filter.name] ?? {};
    const now = chosen[filter.name];
    const own = isOwn ? ownOnes(numbers, now) : [];
    if (isOwn && !own.some(({ value }) => value !== rest || value === now)) return [];
    const choices = [...filter.choices, ...own];
    return { ...filter, choices: choices.map((one) => ({ ...one, words: wordsOf(one), count: numbers[one.value] })) };
  });
}

/** What an address has chosen, by the filters' names: { kind: 'quiz', finished: 'no' }. What no list has is left out. */
export function chosenIn(search) {
  const address = new URLSearchParams(search);
  const isKnown = ({ name, choices, isOwn }) => {
    const value = address.get(name);
    return value && (isOwn ? value.length <= LONGEST_SUBJECT : choices.some((one) => one.value === value));
  };
  return Object.fromEntries(IN_ADDRESS.filter(isKnown).map(({ name }) => [name, address.get(name)]));
}

/** The end of an address that keeps them: "?kind=quiz&finished=no", or '' for none. */
export function addressOf(chosen) {
  const kept = IN_ADDRESS.filter(({ name }) => chosen[name]).map(({ name }) => [name, chosen[name]]);
  return kept.length ? `?${new URLSearchParams(kept)}` : '';
}

/** What's looked for, once there's enough of it: two letters or one number. '' until then. */
export function wordOf(typed) {
  const text = typed.trim().replace(/\s+/g, ' ');
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.length > 1 || /\p{N}/u.test(text) ? text : '';
}

export const foundWords = (count) => `${count} found`;

/** Whether other kinds may have what was asked for: a word was typed, and the kind is the only choice. */
export const mayBeElsewhere = ({ word, kind, ...filters }) => Boolean(word && kind) && !Object.keys(filters).length;

/**
 * Nothing found: the card's words. `asked` is what was typed and chosen; `others`: how many things of other kinds have the
 * word. Without a `button` it's the one that leads back to everything.
 */
export function nothingWords({ word, kind, ...filters }, others = 0) {
  if (!word || Object.keys(filters).length)
    return { title: 'Nothing found', text: 'Press a cross to take one choice away.' };
  const asked = `“${isolated(word)}”`;
  if (!others)
    return {
      title: `Nothing with ${asked}`,
      text: 'Check the spelling, or try one word.',
      button: 'Show everything again',
    };
  const { none } = FILTERS[0].choices.find(({ value }) => value === kind);
  const title = `${none} with ${asked}`;
  if (others === 1) return { title, text: '1 other thing has it.', button: 'Show it' };
  return { title, text: `${others} other things have it.`, button: `Show those ${others}` };
}
