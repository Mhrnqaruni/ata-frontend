// Which pages of a long file (follow-up, design C8): we read 40 at a time, of all files together, and then every one of them.
// So a long file asks "From … to …", and nothing is made before it fits. Tested in tests/familyFiles.test.mjs.
// Area: family

import { numberIn } from '../numberIn.js';
import { overLong } from '../problemWords.js';
import { counted, MOST_PAGES } from './addRules.js';

const sum = (parts) => parts.reduce((all, { pages = 0 }) => all + pages, 0); // one that's still on its way has none yet

/** Whether a row asks for its pages: all files together are too long, and this one has more than its share of the 40. */
export function asks(rows, row) {
  const used = counted(rows);
  const canBeCut = row.kind && row.kind !== 'photo';
  return canBeCut && sum(used) > MOST_PAGES && used.includes(row) && row.pages > MOST_PAGES / used.length;
}

/** What was typed: { first, last, pages }. An empty field is the file's beginning or end; null for a wrong number. */
function chosen({ pages, from, to }) {
  const first = from.trim() ? numberIn(from, pages) : 1;
  const last = to.trim() ? numberIn(to, pages) : pages;
  if (!first || !last) return null;
  const [low, high] = first < last ? [first, last] : [last, first];
  return { first: low, last: high, pages: high - low + 1 };
}

/** The part of a row's file that we read, { first, last }; null when it's all of it. */
export function partOf(rows, row) {
  const part = asks(rows, row) ? chosen(row) : null;
  return part && part.pages < row.pages ? { first: part.first, last: part.last } : null;
}

/** Why it can't be read yet: { id, words }, the row's id, or '' when it's about all files together. Null when it can. */
export function tooLong(rows) {
  const parts = counted(rows).map((row) => ({ row, part: asks(rows, row) ? chosen(row) : row }));
  const wrong = parts.find(({ part }) => !part)?.row;
  if (wrong) return { id: wrong.id, words: `Type a number from 1 to ${wrong.pages}.` };
  const long = parts.find(({ part }) => part.pages > MOST_PAGES);
  if (long) return { id: long.row.id, words: `That’s ${overLong(long.part.pages, MOST_PAGES)}` };
  const pages = sum(parts.map(({ part }) => part));
  if (pages <= MOST_PAGES) return null;
  return { id: '', words: `Together that’s ${overLong(pages, MOST_PAGES)} Choose the pages.` };
}
