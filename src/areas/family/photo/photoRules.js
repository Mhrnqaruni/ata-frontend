// What "What do you want to do?" may send, and the words when it can't be sent (Phase 1.71, design B3, B12).
// Area: family

import { accepted } from '../homework/uploadWords.js';
import { NO_ROOM, problemWords } from '../problemWords.js';
import { fileWord } from './fileWords.js';

// The server's own limits for homework (app/services/family/materials.py).
export const MOST_FILES = 10;
export const MOST_BYTES = 20 * 1024 * 1024;

export const WRONG_KIND = 'We can’t open this kind of file. Take a photo with your phone.';
export const TOO_BIG = 'This file is too big.';
export const TOO_MANY = '10 pages are the most at once.';

const notSent = (files) =>
  `Your ${fileWord(files)} didn’t get through. ${files.length > 1 ? 'They’re' : 'It’s'} still here.`;

const same = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/** `picked` after `now`: the pages to keep, and the words for whatever was left out. The same file counts once. */
export function withPages(now, picked) {
  const good = picked.filter((file) => accepted(file) && file.size > 0);
  const all = [...now];
  for (const file of good) if (!all.some((other) => same(other, file))) all.push(file);
  let problem = good.length < picked.length ? WRONG_KIND : '';
  if (all.length > MOST_FILES) problem = TOO_MANY;
  return { files: all.slice(0, MOST_FILES), problem };
}

/** New pages instead of page `at`, or instead of them all. When none of the new ones can be used, nothing is lost. */
export function withRetaken(now, picked, at = null) {
  const fresh = withPages([], picked);
  if (!fresh.files.length) return { files: now, problem: fresh.problem };
  const next = at === null ? fresh : withPages([], [...now.slice(0, at), ...fresh.files, ...now.slice(at + 1)]);
  return { files: next.files, problem: fresh.problem || next.problem };
}

/**
 * The homework that a parent takes one more photo of, as the photo page keeps it: { id, marked }. Anything else, such as a
 * quiz that needs a first photo, is none.
 */
export const sheetOf = ({ id, kind, result }) =>
  kind === 'check' ? { id, marked: Boolean(result?.checks?.length) } : undefined;

/**
 * The id of the homework whose place the new check takes, or '' for a homework of its own. One that has marks already gives
 * its place only while all its pages (`before`) are still in hand: nobody may lose the marks of a page.
 */
export const sameSheet = (sheet, files, before) =>
  sheet && (!sheet.marked || before?.every((page) => files.includes(page))) ? sheet.id : '';

export const tooBig = (files) => files.reduce((sum, file) => sum + file.size, 0) > MOST_BYTES;

/**
 * Why sending `files` didn't work, and what helps: 'again' (send it once more), 'other' (take another one) or 'write'
 * (there's no room left: only we can help).
 */
export function sendProblem(error, files = []) {
  const status = error?.response?.status;
  const words = problemWords(error);
  if (words === NO_ROOM) return { words, fix: 'write' };
  if (status === 413) return { words: TOO_BIG, fix: 'other' };
  // a busy server is like a bad line: the same photo goes through a moment later
  const busy = status === 429 && /busy/i.test(String(error.response.data?.detail));
  if (!status || status >= 500 || busy) return { words: notSent(files), fix: 'again' };
  return { words, fix: status === 422 ? 'other' : 'again' };
}
