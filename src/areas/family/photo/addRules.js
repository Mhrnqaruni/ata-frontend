// What can be added to the card of "Practise" (follow-up, design C8): the kinds of files, how many of them, and the name and
// the line of each one's row. Plain rules and words, tested in tests/familyFiles.test.mjs.
// Area: family

import { overLong, problemWords, wrongFile } from '../problemWords.js';

export const MOST_FILES = 10;
export const MOST_PAGES = 40; // of all files together; the server reads as many, and always every one of them
const MOST_BYTES = 100 * 1024 * 1024; // in one file

const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const SLIDES = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
const KINDS = [
  { kind: 'photo', types: ['image/jpeg', 'image/png'], ends: /\.(jpe?g|png)$/i },
  { kind: 'pdf', types: ['application/pdf'], ends: /\.pdf$/i },
  { kind: 'word', types: [WORD], ends: /\.docx$/i },
  { kind: 'slides', types: [SLIDES], ends: /\.pptx$/i },
];

// For a file button. An iPhone makes a JPEG of its own kind of photo only when JPEG stands first in the list.
export const PHOTOS = 'image/jpeg,image/png';
export const ANY_FILE = [PHOTOS, 'application/pdf', WORD, SLIDES, '.docx', '.pptx'].join();

/** photo, pdf, word or slides; '' for a file that we can't open. */
export const kindOf = ({ type, name }) =>
  KINDS.find(({ types, ends }) => types.includes(type) || ends.test(name))?.kind ?? '';

/** What the phone knows is wrong with a file before it's sent, as the server would name it; '' when nothing is. */
export function faultOf(file) {
  if (!kindOf(file)) return 'FILE_KIND';
  if (!file.size) return 'FILE_EMPTY';
  return file.size > MOST_BYTES ? 'FILE_BIG' : '';
}

// What the card says in its own way: its other files go on, and a few words do as well.
const IN_THE_CARD = {
  FILE_PASSWORD: 'It has a password. We leave it out.',
  NO_ROOM: 'There’s no more room for files. Type what it’s about instead.',
};

/** The words for a refused file or wish of the card. */
export const cardWords = (error) => IN_THE_CARD[error?.response?.data?.code] ?? problemWords(error);

/** The rows that count: ten at most, without those that we can't use. */
export const counted = (rows) => rows.filter(({ wrong }) => !wrong).slice(0, MOST_FILES);

/** Whether one that counts isn't there yet. */
export const onTheWay = (rows) => counted(rows).some(({ state }) => state !== 'ready');

const many = (count, one) => `${count} ${one}${count === 1 ? '' : 's'}`;

/** "Photo 2", or a file's own name. A saved homework of several photos has one row: "Photos 2 and 3", "Photos 2 to 4". */
export function nameOf(rows, row) {
  if (row.kind !== 'photo') return row.name;
  const before = rows.slice(0, rows.indexOf(row)).filter(({ kind }) => kind === 'photo');
  const first = before.reduce((sum, { photos }) => sum + photos, 1);
  if (row.photos === 1) return `Photo ${first}`;
  return `Photos ${first} ${row.photos === 2 ? 'and' : 'to'} ${first + row.photos - 1}`;
}

export const SENDING = 'Sending…'; // also in the page's big button, until the last one is there

/** The line under a file's name: { words, wrong (in brown), out (it isn't used), sending } */
export function lineOf(rows, row) {
  if (row.wrong) return { words: row.wrong, wrong: true, out: true };
  if (!counted(rows).includes(row)) return { words: wrongFile({ code: 'TOO_MANY_FILES' }), wrong: true, out: true };
  if (row.state === 'ready')
    return { words: row.pages > MOST_PAGES ? overLong(row.pages, MOST_PAGES) : many(row.pages, 'page') };
  if (row.missed && !row.sent) return { words: 'Not sent yet. We try again by ourselves.', wrong: true };
  return row.file ? { words: SENDING, sending: true } : { words: 'One moment…' }; // a saved one is only looked up
}
