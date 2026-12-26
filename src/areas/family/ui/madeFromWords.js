// "Made from Plants worksheet.pdf (all 4 pages) and 2 photos.", "About chapter 5 of …" (follow-up, design C8, C12), and
// what couldn't be used: so that nobody thinks we have read more than we did. Tested in tests/familyFiles.test.mjs.
// Area: family

import { listWords, unbroken } from '../library/libraryRules.js';
import { isolated } from './inSentence.js';

const NOT_THE_BOOK = 'We don’t have the book itself.';

const isPhoto = ({ mime }) => mime.startsWith('image/');
const isPart = ({ pages, of = pages }) => pages < of;

function pagesOf(file) {
  const { pages, first = 1 } = file;
  if (isPart(file)) return pages === 1 ? `page\u00a0${first}` : `pages\u00a0${first}\u00a0to\u00a0${first + pages - 1}`;
  return pages === 1 ? '1 page' : `all ${pages} pages`;
}

// "chapters 4 and 5 of AQA A-level Chemistry", book by book; for topics, and chapters without numbers, their names.
// `listed`: they follow the files, so topics' names stand in that one list: "1 photo, “A” and “B” from what …".
function chapterWords(chapters, listed = false) {
  const lists = new Map();
  for (const one of chapters) {
    const list = one.id.split('/')[0];
    lists.set(list, [...(lists.get(list) ?? []), one]);
  }
  return [...lists.values()].flatMap((list) => {
    const [{ kind, book }] = list;
    const quoted = list.map(({ name }) => `“${name}”`);
    const names = listWords(quoted);
    const numbers = list.map(({ number }) => number).filter(Boolean);
    let words = `${numbers.length === 1 ? 'chapter' : 'chapters'} ${listWords(numbers)} of ${book}`;
    if (numbers.length < list.length) words = `${names} of ${book}`;
    if (kind === 'topics') {
      // A list's title begins with "What" and is named; a book we know no chapters of isn't: we can't say where in it.
      const from = book?.startsWith('What ') ? ` from w${book.slice(1)}` : '';
      const last = quoted[quoted.length - 1];
      if (listed) return [...quoted.slice(0, -1), `${last}${from}`].map(unbroken);
      words = `${names}${from}`;
    }
    return unbroken(words);
  });
}

/**
 * The sentence for an activity's `sourceFiles` ({ name, mime, pages, first, of }) and `sourceChapters`. '' when it was
 * made from the parent's words.
 */
export function madeFrom(files = [], chapters = []) {
  const about = chapterWords(chapters);
  const book = chapters.some(({ kind }) => kind === 'book') ? ` ${NOT_THE_BOOK}` : '';
  if (!files.length) return about.length ? `About ${listWords(about)}.${book}` : '';
  const [one] = files;
  if (files.length === 1 && isPart(one) && !about.length) return `Made from ${isolated(one.name)}, ${pagesOf(one)}.`;
  const parts = files.filter((file) => !isPhoto(file)).map((file) => `${isolated(file.name)} (${pagesOf(file)})`);
  const photos = files.length - parts.length;
  if (photos) parts.push(photos === 1 ? '1 photo' : `${photos} photos`);
  return `Made from ${listWords([...parts, ...chapterWords(chapters, true)])}.${book}`;
}

/** What couldn't be used, in the AI's sentences ("The second photo is too dark"), and what we did. '' when all of it was. */
export function leftOut(sentences) {
  if (!sentences?.length) return '';
  const said = sentences.map((one) => (/[.!?…]\W?$/.test(one) ? one : `${one}.`));
  return `${said.join(' ')} We left ${said.length === 1 ? 'it' : 'them'} out.`;
}
