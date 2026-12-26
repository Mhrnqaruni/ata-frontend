// What a talk shows when (Phase 1.71, design B4; follow-up 2, K9 to K16): the words that its buttons send, the three example
// questions, the parts of an answer, what a quiz or a test about it is made from, and the words when something didn't work.
// Area: family

import { FORMULA } from '../../../utils/formulas.js';
import { isRunning } from '../familyWords.js';
import { fileWord } from '../photo/fileWords.js';
import { MOST } from '../practise/choiceRules.js';
import { countTyped, levelTyped } from '../practise/countTyped.js';
import { NOT_YOUR_FAULT, problemWords } from '../problemWords.js';
import { inSentence, isolated, RIGHT_TO_LEFT } from '../ui/inSentence.js';

export { inSentence, isolated };

// What a press sends, about the question whose card stands in the message. The server knows these words, letter for letter.
export const EXPLAIN_THIS = 'Please explain this one to me.';
export const ANOTHER_WAY = 'Explain it to me another way.';
export const WITH_A_PHOTO = 'We need help with this.'; // a photo without words
export const SLOW_AFTER = 15; // seconds, then the waiting says it takes longer

/** The three questions of a new talk; the first takes the newest topic when there is one. */
export function examples({ name, year, topic }) {
  const child = isolated(name);
  // A sentence that begins with a right-to-left name still reads left to right.
  const mark = RIGHT_TO_LEFT.test(name) ? '\u200E' : '';
  return [
    `How do I explain ${topic ? inSentence(topic) : 'fractions'} to ${child}?`,
    year ? `What should ${child} know in ${year}?` : `What should ${child} learn at school this year?`,
    `${mark}${child} doesn’t want to do homework. What can I do?`,
  ];
}

/**
 * Whether her question has a formula to draw: until 26 December 2026 "Ask about this one" took a question's own words along.
 * What she types herself stays as it is, her prices too ("5$ and 3$").
 */
export const hasFormula = (text) =>
  (text.match(FORMULA) ?? []).some((one) => {
    const inside = one.replace(/^\$+|\$+$/g, '');
    return /^\S+$|^\S.*[\\^_=+<>−-]/s.test(inside);
  });

/** An answer that has something to say to a child: its quote block begins with "Say to". */
export const hasSay = (text) => /^>\s*\*\*Say to /m.test(text || '');

/**
 * What one answer shows: `state` is waiting, failed or answer. An answer has a `text` for the parent, what to `say` to the
 * child and what helps when the child is `stuck`. One from before 26 December 2026 has it all in its text, and the right
 * `answer` beside it. `practise` is its topic, in English; `wants` is 'test' or 'quiz' when that's what she asked for (follow-up,
 * D60): then the answer only says that a button makes it. A greeting has nothing of these (`isAbout`), and something serious
 * has only its text.
 */
export function answerParts(activity) {
  if (isRunning(activity)) return { state: 'waiting' };
  const result = activity?.result;
  if (activity?.status !== 'completed' || !result) return { state: 'failed' };
  const old = result.explanation || result.message || '';
  if (activity.serious || result.serious) return { state: 'answer', serious: true, text: old, isAbout: false };
  const keys = ['reply', 'say', 'stuck', 'answer', 'practise', 'wants', 'number'];
  const [text, say, stuck, answer, practise, wants, number] = keys.map((key) => String(result[key] ?? '').trim());
  const isNew = Boolean(text || say || stuck);
  return {
    state: 'answer',
    serious: false,
    text: isNew ? text : old,
    say,
    stuck,
    answer: isNew ? '' : answer,
    practise,
    wants,
    number, // of the question that it's about, beside a homework, a quiz or a test
    isAbout: Boolean(say || answer || practise || wants || result.suggestedTitle || hasSay(old)),
  };
}

/** What we call what came with a question: "photo", "photos", "file" or "files"; "file" as long as we don't know. */
export const wordFor = (files) => (files?.length ? fileWord(files) : 'file');

/** The number of the photo that a question from before names ("Help us with number 3 on photo 2."), else 0. */
export const photoNamed = (text) => Number(/\bphoto\s(\d{1,2})\b/i.exec(text)?.[1] ?? 0);

/** "Practise this with Kai": a quiz from the talk's photos, or about the answer's topic, for making.js's wish(). */
export function practiseFrom(photos, topic) {
  return photos.length ? { kind: 'quiz', materialIds: photos, focus: topic } : { kind: 'quiz', topic };
}

/**
 * What stands in the field of "Practise" after "Make a test about this": the topic, with the number and the level that she
 * `asked` for, as if she had typed them there: "12 hard questions on adding fractions" (D60, D61).
 */
export function testAsked(topic, asked) {
  const count = Math.min(countTyped(asked), MOST);
  const level = { Easy: 'easy', Challenge: 'hard' }[levelTyped(asked)];
  if (!count && !level) return topic;
  const questions = count === 1 ? 'question' : 'questions';
  return [count, level, questions, topic && `on ${inSentence(topic)}`].filter(Boolean).join(' ');
}

/** Under a question of hers whose answer couldn't be made. */
export const DID_NOT_WORK = 'That didn’t work.';

const said = (error) => String(error?.response?.data?.detail ?? '');
const refused = (error, words) => error?.response?.status === 409 && words.test(said(error));

/** The photo is still being read: the same send works a moment later. */
export const stillReading = (error) => refused(error, /index/i);
/** The last question is still being answered, asked on another phone: this one waits. */
export const stillAnswering = (error) => refused(error, /current reply|still being answered/i);
/** The child does the test again, on another phone: until that's finished nothing is said about it. */
export const isShut = (error) => refused(error, /finish this test/i);
/** The talk changed somewhere else, so it's read again before the send. */
export const talkChanged = (error) => refused(error, /changed/i);

/** The words for a question that didn't get through; "Try again" stands beside them. */
export function sendProblem(error) {
  if (stillReading(error)) return 'We’re still reading it. Try again in a moment.';
  if (error?.response?.status === 404 && /material/i.test(said(error)))
    return 'We can’t find what you added. Add it again.';
  const words = problemWords(error);
  return words === NOT_YOUR_FAULT ? DID_NOT_WORK : words;
}
