// What the printed papers have in common (Phase 1.71's follow-up, C9): the room under a question, which question goes on
// which page, and the name of the file. Plain functions, tested in tests/familyPaper.test.mjs.
// Area: family

import { YEARS } from '../familyWords.js';
import { biggerWriting } from '../helps.js';
import { curly, inOrder } from '../ui/inSentence.js';

/** Reception to Year 2: boxes for the numbers, and a grown-up reads the questions out. */
export const isYoung = (year) => YEARS.slice(0, 3).includes(year);

/** Big letters: for them, and for every child that small writing is hard to read for (C11). */
export const hasBigLetters = (child) => isYoung(child.gradeLevel) || biggerWriting(child);

const LINES = { 1: 1, 2: 3, 3: 5 }; // for so many marks; more marks get seven
const SQUARES = { 2: 8, 3: 10 }; // rows of the squared field; more marks get fourteen
const ONE_LINE = 25; // letters of the right answer: longer ones need a second line in a child's writing
const COUNTS = { two: 2, three: 3, four: 4, five: 5 };
const A_LIST = /^(?:name|list|give|write(?: down)?|state)\s+(?:the\s+)?(two|three|four|five|[2-5])\b/i;
const TO_WORK_OUT = /\b(?:working|worked it out|work out|calculat(?:e|ion)|solve)\b/i;
const SOUGHT = /\b(?:calculate|work out|find)\s+(?:the value of\s+)?(\$[A-Za-z\\][A-Za-z\\{}_ ]{0,24}\$)/i;
const ENDS_OPEN = /=(?:[\s?_.…□$]|\\(?:square|Box|_)(?![a-z]))*$/i; // "3 + 4 =", "3 + 4 = ?" and "$3 + 4 = \square$"

/**
 * What stands under a question of the test, to write in: the options to `tick`, a `box` for a young child's number (`after`:
 * right behind the "="), `squares` to work something out and what is `sought` (null where the question has several parts),
 * or `lines`, for each of so many things (`list`).
 */
export function roomFor({ kind, text, answer = '', marks }, young = false) {
  if (kind === 'pick') return { tick: true };
  if (young && /^\s*\d+\s*$/.test(answer)) return { box: true, after: ENDS_OPEN.test(text) };
  if (marks > 1 && TO_WORK_OUT.test(text))
    return { squares: SQUARES[marks] ?? 14, sought: /\(b\)/.test(text) ? null : (text.match(SOUGHT)?.[1] ?? '') };
  const many = text.match(A_LIST)?.[1].toLowerCase();
  if (many) {
    const list = COUNTS[many] ?? Number(many);
    return { list, lines: answer.length / list > ONE_LINE ? 2 : 1 };
  }
  return { lines: marks === 1 && answer.length > ONE_LINE ? 2 : (LINES[marks] ?? 7) };
}

/** A question that ends in "= ?": the box takes the sign's place. A formula that ended there still does. */
export const withoutGap = (text) =>
  text.replace(ENDS_OPEN, (gap) => {
    const ends = gap.match(/\$\$?/g) ?? [];
    return `=${ends.length % 2 ? ends.at(-1) : ''}`;
  });

/**
 * The biggest size, from `least` to 1, with which something fits its page: `fits(size)` says so. The gap is halved five
 * times: that's exact to a third of a pixel in our big letters. What fits nowhere gets `least`.
 */
export function biggestSize(fits, least) {
  if (fits(1)) return 1;
  let [small, big] = [least, 1];
  for (let step = 0; step < 5; step += 1) {
    const middle = (small + big) / 2;
    if (fits(middle)) small = middle;
    else big = middle;
  }
  return small;
}

/** Which blocks go on which page, by their places. None is ever cut in two, and one with `keep` stays with the next. */
export function packed(blocks, heights, space) {
  const pages = [[]];
  let used = 0;
  blocks.forEach((block, at) => {
    let last = at;
    while (blocks[last].keep && blocks[last + 1]) last += 1;
    const need = heights.slice(at, last + 1).reduce((sum, height) => sum + height, 0);
    if (used + need > space && pages.at(-1).length) {
      pages.push([]);
      used = 0;
    }
    pages.at(-1).push(at);
    used += heights[at];
  });
  return pages;
}

const LEAST_AIR = 0.5; // of the space between a paper's parts

/**
 * The pages, and the `air` between their parts (1 is all of it). Where the last page would hold one question alone, there's
 * a little less, only as much as brings it onto the page before; where that's not enough, everything stays as it is.
 * `heightsAt(air)` measures the blocks.
 */
export function sharedOut(blocks, heightsAt, space) {
  const pagesAt = (air) => packed(blocks, heightsAt(air), space);
  const pages = pagesAt(1);
  const last = pages.at(-1).filter((at) => blocks[at].question);
  if (pages.length === 1 || last.length !== 1) return { pages, air: 1 };
  const air = biggestSize((tried) => pagesAt(tried).length < pages.length, LEAST_AIR);
  const closer = pagesAt(air);
  return closer.length < pages.length ? { pages: closer, air } : { pages, air: 1 };
}

/** "24 December 2026". */
export const longDay = (at) =>
  new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

const two = (number) => String(number).padStart(2, '0');
const dashed = (text) =>
  text
    .normalize('NFKC')
    .replace(/[^\p{L}\p{M}\p{Nd}]+/gu, '-')
    .replace(/^-|-$/g, '');
const TOPIC = 40; // letters of the topic in a file's name

/** "Kai-test-plants-2026-12-24.pdf": the letters of every alphabet stay, H₂O is H2O, and all the rest is one "-". */
export function fileName(name, paper, topic, at) {
  const day = new Date(at);
  const whole = dashed(topic);
  const start = [...whole].slice(0, TOPIC).join('');
  const short = start === whole ? whole : start.replace(/-[^-]*$/, ''); // never in the middle of a word
  const date = [day.getFullYear(), two(day.getMonth() + 1), two(day.getDate())].join('-');
  return `${[dashed(name), paper, short, date].filter(Boolean).join('-')}.pdf`;
}

/** Quotes and apostrophes as a book prints them, and names in other letters in their place. In a formula a ' has a meaning of its own, so those stay as they are. */
export const printed = (text) =>
  inOrder(curly(text)).replace(/\$[^$]*\$|(\p{L})'/gu, (all, letter) => (letter ? `${letter}’` : all));
