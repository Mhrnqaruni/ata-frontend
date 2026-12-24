// What a talk shows when (Phase 1.71, design B4): the three example questions, what stands under an answer, which photo
// came with which question, what its buttons for a quiz and a test ask for, and the words when something didn't work.
// Area: family

import { FORMULA } from '../../../utils/formulas.js';
import { fileWord } from '../photo/fileWords.js';
import { MOST } from '../practise/choiceRules.js';
import { countTyped, levelTyped } from '../practise/countTyped.js';
import { problemWords } from '../problemWords.js';
import { inSentence, isolated, RIGHT_TO_LEFT } from '../ui/inSentence.js';

export { inSentence, isolated };

export const EXPLAIN_AGAIN = 'Explain it in another way.';
export const WITH_A_PHOTO = 'We need help with this.';
export const STILL_ANSWERING = 'Your last question is still being answered. Send this one when the answer is here.';
const TOO_MANY = 'This has too many photos and files. Start a new question from Home.';
export const SLOW_AFTER = 15; // seconds, then the waiting says it takes longer

const running = (activity) => ['queued', 'running'].includes(activity?.status);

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
 * Whether her question has a formula to draw: "Ask about this one" takes a question's own words along. What she types
 * herself stays as it is, her prices too ("5$ and 3$").
 */
export const hasFormula = (text) =>
  (text.match(FORMULA) ?? []).some((one) => {
    const inside = one.replace(/^\$+|\$+$/g, '');
    return /^\S+$|^\S.*[\\^_=+<>−-]/s.test(inside);
  });

/** An answer that has something to say to a child: its quote block begins with "Say to". */
export const hasSay = (text) => /^>\s*\*\*Say to /m.test(text || '');

/**
 * What one answer shows. `newest`: only the newest answer offers what comes next; `photo`: the talk has a photo, so it
 * also offers "We're done: check it". An answer from before Phase 1.71 has no parts, and offers nothing. `next.wants` is
 * 'test' or 'quiz' when that's what she asked for (follow-up, D60): the answer only says that a button makes it.
 */
export function answerParts(activity, { newest = false, photo = false } = {}) {
  if (running(activity)) return { state: 'waiting' };
  const result = activity?.result;
  if (activity?.status !== 'completed' || !result) return { state: 'failed', retry: newest };
  const serious = Boolean(activity.serious || result.serious);
  const text = result.explanation || result.message || '';
  const inParts = 'answer' in result;
  const practise = (result.practise || '').trim(); // the topic to practise, in English; none for a greeting
  const wants = result.wants || '';
  // A greeting has nothing to go on with: no words for the child, no answer and no topic.
  const about = hasSay(text) || Boolean(result.answer || result.suggestedTitle || practise || wants);
  return {
    state: 'answer',
    text,
    serious,
    reveal: !serious && result.answer ? result.answer : '',
    next: newest && inParts && !serious && about ? { check: photo, practise, wants } : null,
  };
}

/** What we call what came with a question: "photo", "photos", "file" or "files"; "file" as long as we don't know. */
export const wordFor = (files) => (files?.length ? fileWord(files) : 'file');

/** The number of the photo that a question names ("Help us with number 3 on photo 2."), else 0. */
export const photoNamed = (text) => Number(/\bphoto\s(\d{1,2})\b/i.exec(text)?.[1] ?? 0);

const ids = (list) => (list || []).filter((id) => id && id !== 'None');

/** The materials each question brought into the talk, so that a photo shows once, with the question it came with. */
export function newPhotos(turns) {
  const seen = new Set();
  return new Map(
    turns.map((turn) => {
      const fresh = ids(turn.activity?.materialIds).filter((id) => !seen.has(id));
      fresh.forEach((id) => seen.add(id));
      return [turn.id, fresh];
    })
  );
}

/**
 * The questions to show, each with the photos it brought. One that failed and was asked again stands once, at its new
 * place, and takes its photo along (design B12). `outgoing` is the question on its way, when there is one.
 */
export function inSight(turns, outgoing) {
  const photos = newPhotos(turns);
  const moved = new Map(); // words → the photos of a question that stands further down
  const shown = [];
  turns.forEach((turn, index) => {
    const words = turn.text.trim();
    const again =
      words === outgoing?.text.trim() || turns.slice(index + 1).some((later) => later.text.trim() === words);
    const mine = [...(moved.get(words) ?? []), ...photos.get(turn.id)];
    if (again && answerParts(turn.activity).state === 'failed') moved.set(words, mine);
    else {
      moved.delete(words);
      shown.push({ ...turn, photos: mine });
    }
  });
  return { turns: shown, outgoingPhotos: moved.get(outgoing?.text.trim()) ?? [] };
}

/** The talk's photos, the oldest first: what its questions were about. One that didn't get through left none. */
export const talkPhotos = (turns) => [...new Set(turns.flatMap((turn) => ids(turn.activity?.materialIds)))];

/** "Practise this with Kai": a quiz from the talk's photo, or about the answer's topic. `args` go to making.js's wish(). */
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

const said = (error) => String(error?.response?.data?.detail ?? '');
const refused = (error, words) => error?.response?.status === 409 && words.test(said(error));

/** The photo is still being read: the same send works a moment later. */
export const stillReading = (error) => refused(error, /index/i);
/** The last question is still being answered. */
export const stillAnswering = (error) => refused(error, /current reply|still being answered/i);
/** The talk changed somewhere else, so it's read again before the send. */
export const talkChanged = (error) => refused(error, /changed/i);

/** The words for a send that didn't work. */
export function sendProblem(error) {
  if (stillAnswering(error)) return STILL_ANSWERING;
  if (stillReading(error)) return 'We’re still reading it. Press Send again in a moment.';
  if (error?.response?.status === 404 && /material/i.test(said(error)))
    return 'We can’t find what you added. Add it again.';
  if (/at most ten/i.test(said(error))) return TOO_MANY;
  return problemWords(error);
}
