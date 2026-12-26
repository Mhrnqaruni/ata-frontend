// Where a child's test is (Phase 1.71's follow-up, C7), worked out from what the server and this phone have: no React in
// here, so the tests can read it.
// Area: family

import { isRunning } from '../familyWords.js';

/** Whether an answer has something in it: 0 is a pick, and blanks are nothing. */
export const isGiven = (answer) => Number.isInteger(answer?.pick) || Boolean(answer?.text?.trim());

/** How many questions of the try that's under way have an answer. */
export const answered = ({ answers }) => Object.values(answers).filter(isGiven).length;

/**
 * Which page of the test stands there. `begun`: a try is under way on the screen, `paper`: on paper, `handing`: "I'm done"
 * was pressed and the server hasn't got it yet. `closed`: it was handed in or marked in this visit, and "Show the marks"
 * hasn't been pressed. Something serious comes before the marks, also when there are some ("Mark it now").
 */
export function stageOf({ marking, result }, { begun = false, paper = false, handing = false, closed = false } = {}) {
  if (handing) return 'handing';
  // A try that's under way comes first; the older marks stay everywhere else until it's handed in.
  if (paper) return 'paper';
  if (begun) return 'begun';
  if (!marking) return 'ready';
  if (isRunning(marking)) return 'marking';
  if (marking.lacks) return 'lacks';
  if (marking.status !== 'completed') return 'failed';
  // The child may still hold the phone: then the marks don't come up by themselves, nor does anything serious.
  if (closed) return 'marks';
  if (marking.serious) return result ? 'serious-marks' : 'serious';
  return 'result';
}

/**
 * While a new try is under way: the page of the result before it, 'result', 'serious' or 'serious-marks', and '' without
 * one. It opens over the try as "last" (D78), so an older result is never hidden behind a new one.
 */
export function lastStage(state, stage) {
  if (!['begun', 'paper'].includes(stage)) return '';
  const older = stageOf(state);
  return ['result', 'serious', 'serious-marks'].includes(older) ? older : '';
}

// The pages that open over another one, by the name in the address, and over which.
const OVER = {
  questions: ['begun'],
  gap: ['begun'], // one question, opened from the page that hands in
  'hand-in': ['begun'],
  look: ['ready', 'paper', 'lacks', 'result', 'serious-marks'], // with the answers: closed from the first question on
  answers: ['ready', 'paper', 'lacks', 'result', 'serious-marks'], // the same as a paper to print
  sheet: ['paper'], // the questions to read from, without the answers
  print: ['paper'], // the test to print
  share: ['result'], // the result as a paper: never one with something serious in it
  again: ['result', 'serious-marks'], // "Do this test again"
  'see-marks': ['serious-marks'], // the marks alone, without a word of the child's
  ready: ['paper', 'lacks'], // from the paper back to the two ways
};

// And over the older result behind a new try, by the page of that one.
const OVER_LAST = { 'see-marks': 'serious-marks', share: 'result' };

/**
 * The page over it that the address names, or '': one that was left behind (it's handed in meanwhile) opens nothing.
 * `last` is lastStage()'s.
 */
export function viewOver(stage, name, last = '') {
  if (name === 'last') return last && name;
  return OVER[name]?.includes(stage) || OVER_LAST[name] === last ? name : '';
}

/** The questions without an answer, each with its place. */
export const gapsOf = (questions, answers) =>
  questions.map((question, index) => ({ question, index })).filter(({ question }) => !isGiven(answers[question.id]));
