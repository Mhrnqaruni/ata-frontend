// Her questions in a talk, in her order (follow-up 2, K14): one goes out at a time, the others wait, and one that failed keeps
// its place. Plain functions, tested in tests/familyLine.test.mjs.
// Area: family
//
// One that isn't in the talk yet is { id, text, materialIds, asked, at, problem }: `asked` is the card of the question it's
// about (cardRules.js), null without one; `at` when she pressed; `problem` the words once it didn't get through. In the talk
// it's a turn with the same `id`.
//

import { isMade } from '../chat/thingWords.js';
import { isRunning } from '../familyWords.js';
import { EXPLAIN_THIS, answerParts } from './talkRules.js';

const HOUR = 3600000;

const isIn = (turns, { id }) => turns.some((turn) => turn.id === id);
const filesOf = (one) => (one.activity?.materialIds ?? one.materialIds ?? []).filter((id) => id && id !== 'None');
const isSame = (one, other) => one.text.trim() === other.text.trim() && one.asked?.place === other.asked?.place;

/**
 * The questions that the server has: those of the pages that were read before (`older`), and the `newest` page. Where one was
 * taken out that page begins one earlier, so a question may lie in both.
 */
export const turnsOf = (older, newest) => [...older.filter((turn) => !isIn(newest, turn)), ...newest];

/** The one that goes out now; none while an answer is being made. */
export const nextOf = (line, turns) =>
  turns.some(({ activity }) => isRunning(activity)) ? undefined : line.find((one) => !one.problem && !isIn(turns, one));

/** The line without those that have become turns. Behind one that failed they stay, so that none of them changes its place. */
export function settled(line, turns) {
  const first = line.findIndex((one) => !isIn(turns, one));
  if (first === 0 || !line.length) return line;
  return first < 0 ? [] : line.slice(first);
}

/** With one more at its end. One that didn't get through goes out again as itself: the server may have it already. */
export function joined(line, question) {
  const before = line.find(
    (one) => one.problem && isSame(one, question) && filesOf(one).join() === filesOf(question).join()
  );
  return [...line.filter((one) => one !== before), { ...question, id: before?.id ?? question.id }];
}

/**
 * The files that go out with a question from Home: its own, else those of her newest message that had any, so that the AI
 * still sees the page they talk about. In a homework's talk the server does that.
 */
export const filesFor = (one, turns) =>
  one.materialIds.length ? one.materialIds : (turns.map(filesOf).findLast(({ length }) => length > 0) ?? []);

/**
 * Pressed twice in a row it's one question: `last` is her last message, as messagesOf() gives it. "Please explain this one to
 * me." stays the same one after its answer, too; anything else may be asked again then.
 */
export const isAgain = (last, question) =>
  Boolean(last) &&
  isSame(last, question) &&
  last.photos.join() === question.materialIds.join() &&
  (['waiting', 'next'].includes(last.state) || (last.state === 'answer' && question.text === EXPLAIN_THIS));

/** Whether nobody has asked it an hour later. She isn't waiting any more, so it goes back into the field. */
export const isLate = (one, turns, now) => now - one.at > HOUR && !isIn(turns, one);

/** A late one's words for the field, where no card stands beside them. A flash card has no number that stays. */
export function inField({ text, asked }) {
  if (!asked) return text;
  if (isMade(asked.kind)) return `${text} (${asked.question})`;
  return text.replace(/\b(this one|it)\b/, `question ${asked.number}`);
}

/**
 * Her messages as they stand in the talk, each with its `photos`, the time (`at`) and a `state`: answer (with its `parts`),
 * failed (with `problem` when it never got through), waiting for its answer, or next. One that failed and was asked again stands
 * once, at its new place. A photo stands with the message that brought it; `own` are the homework's, which aren't hers to show.
 * `tries` are the ids that the server has of it: those that failed before, and its own.
 */
export function messagesOf(turns, line, own = []) {
  const now = nextOf(line, turns);
  const ofTurn = (turn) => {
    const parts = answerParts(turn.activity);
    return { ...turn, at: turn.activity?.createdAt, state: parts.state, parts };
  };
  const ofLine = (one) => ({ ...one, state: one.problem ? 'failed' : one === now ? 'waiting' : 'next' });
  const all = [
    ...turns.filter((turn) => !isIn(line, turn)).map(ofTurn),
    ...line.map((one) => (isIn(turns, one) ? ofTurn(turns.find(({ id }) => id === one.id)) : ofLine(one))),
  ];
  const seen = new Set(own);
  const shown = all.flatMap((one, at) => {
    const photos = filesOf(one).filter((id) => !seen.has(id));
    const isRetried = (later) => isSame(one, later) && photos.every((id) => filesOf(later).includes(id));
    if (one.state === 'failed' && all.slice(at + 1).some(isRetried)) return [];
    photos.forEach((id) => seen.add(id));
    return [{ ...one, photos }];
  });
  const failed = turns.filter((turn) => !isIn(shown, turn));
  return shown.map((one) => {
    const its = [...failed.filter((turn) => isSame(turn, one)), ...(one.activity ? [one] : [])];
    return { ...one, tries: its.map(({ id }) => id) };
  });
}

/**
 * How one of `messages` can be taken out just now: 'at once', as long as the server has nothing of it; 'asks', when its answer
 * goes, too; and '' while it's being answered, or another one is, as the server refuses it then.
 */
export function wayOut({ state, tries }, messages) {
  if (state === 'waiting') return '';
  if (!tries.length) return 'at once';
  return messages.some((one) => one.state === 'waiting') ? '' : 'asks';
}
