// What a question is called (Phase 1.70's follow-up, design.md §2.1): the paper's own label, made short enough for the box
// or the square beside it, so that it never covers anything, and the same name in every title and sentence.
// Area: platform

import { pattern } from './oldPhones.js';
import { shortList } from './shortList.js';

const LONGEST = 12; // characters: "12(b)(viii)", "Exercise 12" and "Problem 4(a)" still fit
// A question's number with its parts: 4, 01.1, 7(b)(ii), 12a; never the start of a word ("1st").
const NUMBER = String.raw`\p{Nd}+[a-z]?(?:\.\p{Nd}+[a-z]?)*(?:\([a-z0-9]{1,5}\))*(?!\p{L})`;
const START = new RegExp(`^\\*?${NUMBER}`, 'iu');
// "Year 9 Exercise 12"
const INSIDE = pattern(
  () => new RegExp(`(?<![\\p{L}\\p{Nd}.])${NUMBER}`, 'giu'),
  () => new RegExp(NUMBER, 'giu')
);
// "Question 4" and "Q4", with what stands before them: "Main/Q1", "Section A Question 3".
const WORD = pattern(
  () => /^.*?(?<![a-z])(?:questions?(?![a-z])|q(?=[\s.:#-]*[\d(]))[\s.:#-]*/i,
  () => /^.*?(?:questions?(?![a-z])|q(?=[\s.:#-]*[\d(]))[\s.:#-]*/i
);

/** The paper's own label for a question, short enough for its box, or its place in the list when the paper gives none. */
export function shortLabel(printed, place) {
  let label = String(printed ?? '')
    .replace(WORD, '')
    .replace(/\.\s*(?=\()/g, '') // "1. (a)"
    .trim()
    .replace(/[\s.:–—-]+$/, '');
  if (!label.includes('(')) label = label.replace(/\)+$/, ''); // "1)" but not "1(a)"
  const compact = label.replace(/\s+/g, ''); // "7 (b) (ii)", "0 1 . 1"
  const joined = compact.match(START)?.[0] === compact ? compact : label.replace(/\s+(?=\()/g, '');
  const start = joined.match(START)?.[0]; // "4 - Straight-Line Graph" says 4
  if (!start && joined && joined.length <= LONGEST) return joined; // "Exercise 3", "(a)"
  const number = start || joined.match(INSIDE)?.at(-1);
  return number && number.length <= LONGEST ? number : String(place);
}

/** What the paper itself calls each of its questions, in its order. Two can be alike: each section may start at 1. */
export function ownLabels(questions) {
  let number = ''; // "(b)" after "1(a)" is 1(b)
  return questions.map((question, index) => {
    const label = shortLabel(question.printedLabel, index + 1);
    if (label.startsWith('(')) return number + label;
    number = label.match(/^(\p{Nd}[^(]*)(?:\([^()]*\))?$/u)?.[1] ?? ''; // no guess after "7(b)(ii)" or "Exercise 3"
    return label;
  });
}

/** The labels that the page shows for a paper's questions. If two are alike, the whole paper counts 1, 2, 3. */
export function questionLabels(questions) {
  const own = ownLabels(questions);
  return new Set(own).size === own.length ? own : questions.map((_, index) => String(index + 1));
}

/** A question's name in a title or a sentence: "Question 4" and "Question (a)", but "Exercise 3" as it is. */
export const questionName = (label) => (/^\p{L}{3,}\s/u.test(label) ? label : `Question ${label}`);

/**
 * Some of a paper's questions in a sentence: "question 6", "questions 3 to 6, 8 and 9", "Exercise 3 and Exercise 4", or only
 * how many when that gets long. `labels`: questionLabels() of the paper; `places`: theirs in it, 0 first, in its order.
 */
export function questionNames(labels, places) {
  const count = `${places.length} questions`;
  const names = places.map((place) => labels[place]);
  if (names.some((label) => questionName(label) === label)) {
    return names.length > 6 ? count : shortList(names.map(questionName), 6);
  }
  const parts = [];
  for (let first = 0, last; first < places.length; first = last + 1) {
    last = first;
    while (places[last + 1] === places[last] + 1) last += 1; // three or more in a row: "3 to 6"
    parts.push(...(last - first > 1 ? [`${names[first]} to ${names[last]}`] : names.slice(first, last + 1)));
  }
  if (parts.length > 6) return count;
  return `${names.length === 1 ? 'question' : 'questions'} ${shortList(parts, 6)}`;
}
