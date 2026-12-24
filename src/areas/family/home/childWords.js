// The small line under a child's name on "Who needs help?" (Phase 1.71, design B10): the year and what waits for the
// child, as their own Home would choose it.
// Area: family

import { TEST } from '../test/testName.js';
import { nextStep } from './nextStep.js';

const A_TEST = TEST.name.toLowerCase();
const READY = {
  homework: 'Homework: ready to look at',
  quiz: 'A quiz is ready',
  test: `${TEST.name} is ready`,
  flashcards: 'Cards are ready',
  story: 'A story is ready',
  mindmap: 'A mind map is ready',
};
const MAKING = { quiz: 'a quiz', test: A_TEST, flashcards: 'cards', story: 'a story', mindmap: 'a mind map' };
const WAITS = {
  paper: `${TEST.name} on paper`,
  goon: 'A quiz to finish',
  mistakes: 'Something to practise',
  gaps: 'Homework to finish',
  today: 'Done for today',
  again: 'Something to practise',
  together: 'Something to look at together',
  harder: 'Something a bit harder',
};

function makingWords({ kind, marking }) {
  if (kind === 'homework') return 'We’re checking the homework';
  if (marking) return `We’re marking the ${TEST.word}`;
  return `We’re making ${MAKING[kind] ?? 'something'}`;
}

/** A step in a few words; '' for none. */
export function stepWords(step) {
  if (!step) return '';
  const { row, kind, marking } = step;
  const homework = kind === 'homework';
  if (row === 'making') return makingWords(step);
  if (row === 'failed' && marking) return `We couldn’t mark the ${TEST.word}`;
  if (row === 'failed') return homework ? 'We couldn’t check the homework' : 'Something didn’t work';
  if (row === 'onemore') return homework || marking ? 'We need one more photo' : 'We need a photo';
  if (row === 'goon' && kind === 'test') return `${TEST.name} to finish`;
  if (row !== 'ready') return WAITS[row] ?? '';
  if (step.serious) return `We’ve looked at the ${kind === 'test' ? TEST.word : 'homework'}`;
  if (step.writing) return 'We read the homework';
  return READY[kind] ?? 'Something is ready';
}

/** Another child's step: their row of the server's answer, without what was opened on this device. */
export function otherStep({ row, kind, marking, ready, then }, opened) {
  return nextStep({ step: row ? { row, kind, marking } : null, ready, then }, { opened });
}

export const childLine = (child, step) => [child.gradeLevel, stepWords(step)].filter(Boolean).join(' · ');
