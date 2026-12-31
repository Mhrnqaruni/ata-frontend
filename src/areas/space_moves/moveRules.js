// The rules of the window that moves a teacher's work (Phase 1.58; design.md 3.2; SOT B1, C), without React: page 1's lines, what
// is ticked, and the answers to "Is it the same student?". A pair is one of theirs beside one who is there already.
// Area: space_moves

import { assessmentDestination } from '../../utils/assessmentNavigation.js';
import { runLink } from '../quizzes/links.js';
import { countUp } from './offerWords.js';
import { EFFECT, LINES, PART } from './words.js';

// ── The answers: { [key of a pair]: { answer: 'same' | 'different' | null, byHand } } ────────────

/** The two ids of a pair, with a sign between them that no id has. */
export const keyOf = (pair) => `${pair.student_id}:${pair.there.id}`;
export const pairsOf = (check) => [...check.already_there, ...check.questions];
const isSame = (answers, pair) => answers[keyOf(pair)].answer === 'same';

/**
 * What counts at first: the server's answer for every pair. One given by hand, now or at an earlier move, stays marked so, and
 * those about students of a class that isn't chosen now stay, too, for when it is again.
 */
export const startAnswers = (check, before = {}) => ({
  ...before,
  ...Object.fromEntries(
    pairsOf(check).map((pair) => {
      const key = keyOf(pair);
      return [key, { answer: pair.answer, byHand: pair.remembered || Boolean(before[key]?.byHand) }];
    })
  ),
});

// Two of theirs never become one, and none of theirs becomes two (B1): the pairs that can't be Same together with `pair`.
const against = (pairs, pair) =>
  pairs.filter((other) => other !== pair && (other.there.id === pair.there.id || other.student_id === pair.student_id));

// Puts one answer in for some pairs. The last press counts: whoever is taken by it is Different everywhere else, open questions
// too, just as the server settles it.
function put(pairs, answers, chosen, answer, byHand) {
  const next = { ...answers };
  for (const pair of chosen) {
    next[keyOf(pair)] = { answer, byHand };
    if (answer !== 'same') continue;
    for (const other of against(pairs, pair))
      if (next[keyOf(other)].answer !== 'different') next[keyOf(other)] = { answer: 'different', byHand: true };
  }
  return next;
}

/** One answer by hand, and the answer of a group's button for all the rows it would change (restOf). */
export const answerOne = (pairs, answers, pair, answer) => put(pairs, answers, [pair], answer, true);
export const answerRest = (pairs, answers, rest, answer) => put(pairs, answers, rest, answer, false);

/**
 * The rows that a group's button would change: never one answered by hand, and for "the same" only clear names whose student
 * isn't taken yet.
 */
export const restOf = (pairs, answers, group, answer) =>
  group.filter((pair) => {
    const now = answers[keyOf(pair)];
    if (now.byHand || now.answer === answer) return false;
    return answer === 'different' || (pair.clear && !against(pairs, pair).some((other) => isSame(answers, other)));
  });

/** The questions without an answer. */
export const openOnes = (check, answers) => check.questions.filter((pair) => !answers[keyOf(pair)].answer);

/** The next open question after `key`, round and round; from the top when there is none marked. */
export function nextOpen(check, answers, key) {
  const from = check.questions.findIndex((pair) => keyOf(pair) === key) + 1;
  const round = [...check.questions.slice(from), ...check.questions.slice(0, from)];
  return keyOf(round.find((pair) => !answers[keyOf(pair)].answer));
}

/** What an answer does, in words: { text, warn }, or null while there is no answer. */
export function effectOf(pairs, answers, pair) {
  const { answer } = answers[keyOf(pair)];
  if (answer === 'same') {
    if (pair.match === 'name') return { text: EFFECT.bothNumbers };
    if (pair.name === pair.there.name) return { text: EFFECT.one };
    return { text: EFFECT.renamed(pair.name, pair.there.name), warn: true };
  }
  if (!answer) return null;
  const taker = against(pairs, pair).find((other) => other.there.id === pair.there.id && isSame(answers, other));
  const number = pair.number_if_different;
  const parts = [taker && EFFECT.taken(taker), number ? EFFECT.newNumber(number) : !taker && EFFECT.two];
  return { text: parts.filter(Boolean).join(' ') };
}

/** The answers as the server reads them, which leaves aside those it has no use for. An open question isn't sent. */
export const toSend = (answers) =>
  Object.entries(answers)
    .filter(([, { answer }]) => answer)
    .map(([key, { answer }]) => {
      const [student, there] = key.split(':');
      return { student_id: student, there_id: there, same: answer === 'same' };
    });

/** The check with questions that came up at the press: they stand on top, and no longer where they stood. */
export function withQuestions(check, questions) {
  const keys = questions.map(keyOf);
  const others = (list) => list.filter((pair) => !keys.includes(keyOf(pair)));
  return {
    ...check,
    already_there: others(check.already_there),
    questions: [...questions, ...others(check.questions)],
  };
}

// ── "Choose classes": `ticks` is the check itself, or its copy with other ticks; `loose` the work with no class ───

/** Whether there's something to choose from. With one class and nothing else there isn't, and never on the way back. */
export const canChoose = ({ class_groups: groups, no_class: loose }) => groups.length > (loose ? 0 : 1);

const byName = (a, b) => countUp(a.name, b.name);

/** The rows in the order people count, by the first class of each, and so are the classes in a row. */
export const inOrder = (groups) =>
  groups
    .map((group) => ({ ...group, classes: [...group.classes].sort(byName) }))
    .sort((a, b) => byName(a.classes[0], b.classes[0]));

const idsOf = (groups) => groups.flatMap((group) => group.classes.map(({ id }) => id));

/** What is chosen: the ids of the classes, `n` of `of`, and whether the work with no class comes, too, or stays. */
export function chosenOf({ class_groups: groups, no_class: loose }) {
  const ids = idsOf(groups.filter((group) => group.chosen));
  const n = ids.length;
  const of = idsOf(groups).length;
  const noClass = Boolean(loose?.chosen);
  const noClassStays = Boolean(loose) && !noClass;
  return { ids, n, of, noClass, noClassStays, nothing: !n && !noClass, everything: n === of && !noClassStays };
}

/** The same as the server reads it. Null is everything, also a class that is made in Personal meanwhile. */
export function toBring(ticks) {
  const { ids, noClass, everything } = chosenOf(ticks);
  return everything ? { class_ids: null, no_class: true } : { class_ids: ids, no_class: noClass };
}

// ── Page 1 ───────────────────────────────────────────────────────────────────────────────────────

/** The days on which what goes back was brought, the first one first; none after a deletion, when all of theirs goes (D7). */
export const broughtOn = ({ bringings }, deleted) =>
  deleted ? [] : [...new Set(bringings.map((each) => each.brought_on))].sort();

/**
 * The lines under the numbers: { icon, strong, text, show }; `show` is the way to "Show them". No line that isn't so. `deleted`:
 * everything goes back, and nobody is left there to share with.
 */
export function linesOf(check, answers, deleted = false) {
  const org = check.organization.name;
  const bring = check.direction === 'bring';
  const keeps = bring ? LINES.keeps : LINES.keepsAll;
  const same = check.already_there.filter((pair) => isSame(answers, pair));
  const corrected = same.some((pair) => pair.there.teachers.length); // somebody else teaches one of them, too
  const asked = new Set(check.questions.map((pair) => pair.student_id)).size;
  const names = check.new_names;
  let others = [];
  if (bring) {
    const part = chosenOf(check);
    others = [
      !part.everything && { icon: 'person', text: PART.stays(part) },
      check.other_admins && { icon: 'eye', ...LINES.admins(org) },
      { icon: 'lock', ...LINES.nobody },
      { icon: 'undo', text: LINES.until(org, check.take_back_until) },
    ];
  } else if (!deleted) {
    others = [
      check.goes_along.length && { icon: 'along', text: LINES.goAlong(check.goes_along) },
      check.stays && { icon: 'stays', text: LINES.staysThere(org, check.stays) },
      check.shares_ending.length && { icon: 'share', text: LINES.sharesEnd(check.shares_ending) },
      check.shared_students && { icon: 'both', text: LINES.bothTeach(check.shared_students) },
    ];
  }
  return [
    { icon: 'check', text: check.open_homework ? `${keeps} ${LINES.homework}` : keeps },
    check.already_there.length && {
      icon: 'people',
      text: same.length
        ? `${LINES.alreadyThere(same.length)}${corrected ? ` ${LINES.correct}` : ''}`
        : LINES.allDifferent(check.already_there.length),
      show: true,
    },
    asked && { icon: 'ask', text: `${LINES.mayBeThere(asked, same.length > 0)} ${LINES.decide}` },
    names.length && {
      icon: 'class',
      text: names.length === 1 ? LINES.newName(names[0]) : LINES.newNames(names.length),
    },
    ...others,
  ].filter(Boolean);
}

/** Where something that still runs opens, or a Quick that waits. */
export function addressOf({ kind, id }) {
  if (kind === 'live_quiz') return runLink({ kind: 'live', id });
  if (kind === 'question_paper') return `/assessments/new?analysisId=${encodeURIComponent(id)}`;
  if (kind === 'marking') return assessmentDestination({ id, status: 'Processing' });
  if (kind === 'feedback') return assessmentDestination({ id, status: 'Completed' });
  return `/assessments/quick?id=${encodeURIComponent(id)}`;
}
