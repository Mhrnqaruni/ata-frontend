// What the chat beside a thing calls it, what it can see of it, and what it offers to ask first (follow-up 2, K14, K24).
// Plain functions, tested in tests/familyThingWords.test.mjs.
// Area: family
//
// `kind` is the page's word: homework, quiz or test; or, for what the AI made, cards, story, mind map or explanation. Nobody
// marks those, and nothing on their pages can be pressed for one of these questions.

import { theirs } from '../familyWords.js';
import { isolated } from '../ui/inSentence.js';

const SEEN = {
  cards: (child) => `every card, which ones ${child} knew`,
  story: () => 'the whole story',
  'mind map': () => 'the whole mind map',
  explanation: () => 'the whole explanation',
};
const QUESTIONS = (child) => `every question, what ${child} wrote`;

/** Whether the AI made it. */
export const isMade = (kind) => Object.hasOwn(SEEN, kind);

/** The button about all of it, and the chat's title: "Ask about this story". */
export const askWords = (kind) => `Ask about ${kind === 'cards' ? 'these' : 'this'} ${kind}`;

/** What the chat knows: "I can see the whole story, and how Ben has been doing." */
export function seesWords(kind, name) {
  const child = isolated(name);
  return `I can see ${(SEEN[kind] ?? QUESTIONS)(child)}, and how ${child} has been doing.`;
}

/** What taking a question out doesn't touch: "Ben’s story stays as it is." */
export function staysWords(kind, name) {
  if (kind === 'explanation') return 'The explanation stays as it is.';
  return `${theirs(isolated(name))} ${kind} ${kind === 'cards' ? 'stay as they are' : 'stays as it is'}.`;
}

const COMES_NEXT = 'What could come next?';

/** The questions to press where nothing has been asked yet. `rows` are the page's questions, or its cards (`isHard`). */
export function startsOf({ kind, rows, name }) {
  const child = isolated(name);
  const lately = `How is ${child} doing lately?`;
  const askThem = `What can I ask ${child} about it?`;
  if (kind === 'cards')
    return [
      rows.some(({ isHard }) => isHard) ? 'Which ones are still hard, and what helps?' : COMES_NEXT,
      'How can we practise them without a screen?',
      lately,
    ];
  if (kind === 'story') return ['What is it about? In short.', 'What do the hard words mean?', askThem];
  if (kind === 'mind map') return ['Explain it to me in short.', `What should ${child} know by heart?`, askThem];
  if (kind === 'explanation') return ['Say it in easier words.', `How can I show it to ${child}?`, askThem];
  const isAllRight = rows.length > 0 && rows.every(({ state }) => state === 'right');
  return isAllRight
    ? [COMES_NEXT, lately]
    : ['What isn’t right, and why? In short.', `What should ${child} practise next?`, lately];
}

/** Those of them that she hasn't asked yet, for under an answer. */
export const startsLeft = (starts, messages) => starts.filter((words) => !messages.some(({ text }) => text === words));
