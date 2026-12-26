// What stands on the paper of a result (Phase 1.71's follow-up, C9): a test, a quiz and homework in one shape. Its numbers
// are the page's own; every line speaks to the child, and none about the child. Tested in tests/familyPaper.test.mjs.
// Area: family

import { resultView } from '../quiz/quizRules.js';
import { checkView } from '../result/checkRules.js';
import { withoutMarks } from '../result/sayRules.js';
import { gotWords, testView } from '../test/resultRules.js';
import { isolated } from '../ui/inSentence.js';
import { isHard } from '../work/workWords.js';

const NOT_YET = 'Not marked yet'; // the child reads neither "right" nor "wrong" while it isn't sure

/** No kind word that isn't true. `right` of `of` is what could be marked, `empty` whether something was left out. */
function titleFor(child, { right, of, empty }) {
  const name = isolated(child.displayName);
  if (!isHard({ right, of })) return `Well done, ${name}!`;
  return empty ? `That was a hard one, ${name}.` : `You did it to the end, ${name}!`;
}

/** The words to the child where nobody wrote any: what's surely true, and what comes next. */
function kindWords({ all, wrong, empty }) {
  if (all) return 'You got every question right. Next, try something a bit harder.';
  if (empty) return 'You made a start. Next, do the ones that have no answer yet.';
  return `You answered every question.${wrong ? ' Now look again at the ones that were hard.' : ''}`;
}

/** The topic of the card "can" or "more"; an old result has only a sentence. */
function topicIn(cards, kind) {
  const card = cards.find((one) => one.kind === kind);
  return card ? card.topic || card.text : '';
}

/** The number under the title, as on the page; "None of the 5 is right yet." is a sentence of its own. */
const countOf = ({ number, title }, right) => (number && !right ? `${number}.` : number || title);

/** What a parent can say to the child. */
const spoken = (lines) => lines.map(withoutMarks).join('\n');

function testRow(row, { explanation }) {
  const { number, question, state, wrote, picked, unread, ours } = row;
  // The right answer and the reason, where the child can learn from them. Where our own answer may be wrong: neither.
  const learns = state !== 'open' && state !== 'all' && !ours;
  const sign = { all: 'right', some: 'part', none: wrote ? 'not' : 'none' }[state] ?? '';
  return {
    number,
    question,
    sign,
    share: row.got / row.marks, // for the sign "part"
    mark: state === 'open' ? NOT_YET : gotWords(row),
    picked,
    wrote,
    nothing: unread ? 'We couldn’t read it.' : 'No answer.',
    answer: learns ? row.answer : '',
    why: learns ? (explanation ?? '') : '',
  };
}

/** `state` is the test as the server has it, with its result. */
export function sheetOfTest(state, child) {
  const view = testView(state, child.displayName);
  const { right, of, forChild } = state.result;
  return {
    kind: 'test',
    about: state.test.title,
    at: state.marking.createdAt,
    percent: view.percent,
    title: titleFor(child, { right, of, empty: view.rows.some((row) => !row.wrote && !row.unread) }),
    count: view.tone === 'hard' ? view.lines[0] : view.title,
    forChild: forChild ?? '',
    can: topicIn(view.cards, 'can'),
    next: topicIn(view.cards, 'more'),
    heading: 'Every question',
    rows: view.rows.map((row, n) => testRow(row, state.test.result.questions[n])),
    small: 'A computer (AI) marked this, not a teacher. It can make mistakes.',
  };
}

export function sheetOfQuiz({ activity, attempt, child }) {
  const view = resultView({ attempt });
  const { score: right, total: of } = attempt;
  return {
    kind: 'quiz',
    about: activity.title,
    at: attempt.createdAt,
    percent: view.percent,
    title: titleFor(child, { right, of }),
    count: countOf(view, right),
    forChild: kindWords({ all: right === of, wrong: true }),
    can: '',
    next: '',
    heading: 'Every question',
    rows: activity.result.questions.map(({ id, text, options, correctIndex, explanation }, index) => {
      const picked = attempt.answers?.[id];
      const isRight = picked === correctIndex;
      return {
        number: index + 1,
        question: text,
        sign: isRight ? 'right' : 'not',
        mark: isRight ? 'Right' : 'Not right',
        picked: true,
        wrote: options[picked] ?? '',
        nothing: 'No answer.',
        answer: isRight ? '' : options[correctIndex],
        why: isRight ? '' : (explanation ?? ''),
      };
    }),
    small: 'A computer (AI) made this. It can make mistakes.',
  };
}

// How to go on; under a right answer only what more there is to say: "Crossing out the 6s was luck, though."
function whyOf({ state, say, why, byParent }, name) {
  if (state === 'unsure') return '';
  if (state !== 'right') return spoken(say);
  // Where a parent counted it as right the sentence still says what was wrong, and none is about the child.
  return byParent || why.trim() === 'This one is right.' || why.includes(name) ? '' : why;
}

const MARKS = { right: 'Right', not: 'Not right', none: 'No answer yet', unsure: NOT_YET };

/** The homework's paper, or null: there's none before one answer is marked. "Well done, Kai!" would be about nothing. */
export function sheetOfHomework(activity, child) {
  const view = checkView(activity, child.displayName);
  const { rows, writing } = view;
  if (!rows.length) return null;
  const [right, wrong, empty] = ['right', 'not', 'none'].map(
    (state) => rows.filter((row) => row.state === state).length
  );
  if (!writing && !right && !wrong) return null;
  return {
    kind: 'homework',
    about: activity.title,
    at: activity.createdAt,
    percent: view.percent,
    title: titleFor(child, writing ? {} : { right, of: right + wrong, empty }),
    // The child reads what's still to do, where the page's title says how many aren't right.
    count: writing ? '' : right && empty ? `${right} right, ${empty} not done yet` : countOf(view, right),
    forChild: writing ? '' : kindWords({ all: right === rows.length, wrong, empty }),
    can: topicIn(view.cards, 'can'),
    next: topicIn(view.cards, 'more'),
    heading: writing ? 'Look at this again' : 'Every question',
    rows: rows.map(({ sheet, number, question, state, wrote, answer, ...row }) => ({
      sheet,
      number: writing ? '' : number,
      question,
      sign: writing || state === 'unsure' ? '' : state,
      mark: writing ? '' : MARKS[state],
      wrote,
      nothing: state === 'unsure' && !writing ? 'We couldn’t read it.' : '', // the mark says "No answer yet"
      answer: writing || (state === 'not' && !empty) ? answer : '', // not before the child has done all of it
      better: writing,
      why: writing && state === 'right' ? '' : whyOf({ state, ...row }, child.displayName),
    })),
    small: 'A computer (AI) checked this, not a teacher. It can make mistakes.',
  };
}
