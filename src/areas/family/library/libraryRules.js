// What "Books", or "Topics", and its chapters in the card show and say (follow-up, design C12): the word, the child's
// subjects, what's open first, five ticks at most and the words around them. Tested in tests/familyLibrary.test.mjs.
// Area: family

import { theirs, YEARS } from '../familyWords.js';
import { theseFiles } from '../photo/fileWords.js';
import { isolated } from '../ui/inSentence.js';

export const MOST_TICKS = 5;
export const TOO_MANY = `You can tick ${MOST_TICKS} at most. Take one away first.`;
export const CHOOSE = 'choose'; // in the place of a list's id: the books, one of which she picks
export const CHAPTER_GONE = 'Please choose the chapter again.'; // the server's own words
export const NOT_THE_BOOK = 'We don’t have the book itself. The questions are about the same topics.';
export const BOOK_LINE = `Tick up to ${MOST_TICKS} chapters.`;
export const BARE_LINE = `Tick up to ${MOST_TICKS} topics.`;
export const NO_CHAPTERS = 'We don’t know this book’s chapters yet. Every exam has these topics.';
export const HIGHER = 'Only in the Higher exam';

/** "Books" where there are books for the child's year, "Topics" where there are none yet. */
export const shelfWord = (year) => (year === 'Year 12' || year === 'Year 13' ? 'Books' : 'Topics');

/** A book whose chapters we don't know yet: the server's `ownChapters: false`, and the exam's topics stand in it. */
export const isBare = ({ kind, ownChapters }) => kind === 'book' && ownChapters === false;

/** Every school year of ours has its lists; an old child's "Grade 5" has none, and no button. */
export const hasShelf = (year) => YEARS.includes(year);

const later = (year) => YEARS.indexOf(year) >= YEARS.indexOf('Year 10'); // from here on not everybody learns the same

/** "Combined science" for the combined list: beside Biology "Science" would say nothing. */
export const subjectLabel = ({ subject, course }) =>
  course === 'GCSE combined science' ? 'Combined science' : subject;

const isNamed = (one, name) =>
  [one.subject, subjectLabel(one)].some((ours) => ours.toLowerCase() === name.toLowerCase());

/**
 * A year's subjects for this child: { shown, missing }. Up to Year 9, and while nobody has said them, all of them; then
 * the child's own, in her order. `missing` are those of them that have no list yet.
 */
export function subjectsFor(listed, studies, year) {
  if (!later(year) || !studies?.length) return { shown: listed, missing: [] };
  const shown = [];
  const missing = [];
  for (const name of studies) {
    const one = listed.find((subject) => isNamed(subject, name));
    if (!one) missing.push(name);
    else if (!shown.includes(one)) shown.push(one);
  }
  return { shown, missing };
}

/** Whether nobody has said what a child of Year 10 or more studies, also with no tick: then she's asked which subject. */
export const unsaid = ({ gradeLevel, subjects }) => later(gradeLevel) && !subjects?.length;

/** Whether the row "What does Mia study?" stands: until somebody has said it; "Save" without a tick is an answer. */
export const asksStudies = ({ gradeLevel, subjects }) => later(gradeLevel) && subjects == null;

/** The subject that's open: the one she pressed, else the one used last; else the first, or none where she's asked. */
export const subjectNow = (shown, { pressed, last, ask }) =>
  shown.find(({ subject }) => subject === pressed) ??
  shown.find(({ subject }) => subject === last) ??
  (ask ? null : (shown[0] ?? null));

/**
 * The list that's open in a subject: the one she looked at, else the one used last; what everybody learns where there
 * are no books; else CHOOSE.
 */
export function listNow({ entries, last }, pressed) {
  const books = entries.some(({ kind }) => kind === 'book');
  const there = (id) => (id === CHOOSE ? books : entries.some((entry) => entry.id === id));
  return [pressed, last].find((id) => id && there(id)) ?? (books ? CHOOSE : entries[0].id);
}

/** What the page opens with: the list of the row she pressed in the card, else of the first chosen chapter. */
export function openingAt(row, chosen) {
  const at = row ?? chosen[0];
  if (!at) return { year: null, subject: null, lists: {} };
  return { year: at.year, subject: at.subject, lists: { [at.subject]: at.entryId } };
}

/** A chapter as the card keeps it: what its row needs, the year of its list and its place in it. */
export const chapterOf = (entry, subject, year, chapter, place) => ({
  key: `${entry.id}/${chapter.id}`, // as the server takes it
  entryId: entry.id,
  kind: entry.kind,
  title: entry.title,
  subject,
  year,
  name: chapter.name,
  number: chapter.number,
  place,
  ...(isBare(entry) ? { bare: true } : {}),
});

/** The chapters list by list, the lists in the order they were first ticked. */
export function byList(chosen) {
  const lists = new Map();
  chosen.forEach((one) => lists.set(one.entryId, [...(lists.get(one.entryId) ?? []), one]));
  return [...lists.values()];
}

/** One tick more or one less: { chosen, full }. A sixth isn't taken. */
export function tickOne(chosen, chapter, on) {
  const rest = chosen.filter(({ key }) => key !== chapter.key);
  if (!on) return { chosen: rest, full: false };
  if (rest.length >= MOST_TICKS) return { chosen, full: true };
  return { chosen: byList([...rest, chapter]).flatMap((list) => list.sort((a, b) => a.place - b.place)), full: false };
}

/** A chapter of a thing (the server's `sourceChapters`) as the card keeps one: "Practise" from a result. */
export const chosenFrom = ({ id, kind, number, name, subject, year, book }) => ({
  key: id,
  entryId: id.split('/')[0],
  kind,
  title: book ?? '',
  subject,
  year,
  name,
  number,
  place: 0,
});

/**
 * The ticks as this year's lists have them now: one that has left its list goes (an old page, a new list), the others
 * take their names and places from it.
 */
export function stillThere(chosen, { year, subjects }) {
  const lists = new Map(subjects.flatMap(({ entries }) => entries).map((entry) => [entry.id, entry]));
  return chosen.flatMap((one) => {
    const entry = one.year === year && lists.get(one.entryId);
    if (!entry) return [one];
    const all = entry.parts.flatMap(({ chapters }) => chapters);
    const place = all.findIndex(({ id }) => `${one.entryId}/${id}` === one.key);
    if (place < 0) return [];
    const { kind = one.kind, title = one.title } = entry;
    const { name = one.name, number = one.number } = all[place];
    return [{ ...one, kind, title, name, number, place, ...(isBare(entry) ? { bare: true } : {}) }];
  });
}

/** "A level", "A-Level", "Year 2" and "3 × 10⁸" never break over two lines (design C12). */
export const unbroken = (words) =>
  words
    .replace(/A ([Ll])evel/g, 'A\u00a0$1evel')
    .replace(/A-([Ll])evel/g, 'A\u2060-\u2060$1evel')
    .replace(/Year (?=\d)/g, 'Year\u00a0')
    .replace(/ × /g, '\u00a0×\u00a0');

/** "Biology, Chemistry and Maths" */
export const listWords = (all) =>
  all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all[all.length - 1]}`;

const noun = (chosen) => (chosen.every(({ kind, bare }) => kind === 'topics' || bare) ? 'topic' : 'chapter');
const these = (chosen) => (chosen.length === 1 ? `this ${noun(chosen)}` : `these ${chosen.length} ${noun(chosen)}s`);

/** On one line at the foot: "4 Energetics · 5 Kinetics". */
export const barNames = (chosen) => chosen.map(({ number, name }) => (number ? `${number} ${name}` : name)).join(' · ');

/** "Use this topic", "Use these 2 chapters". */
export const pressWords = (chosen) => `Use ${these(chosen)}`;

/** The field's question where chapters are chosen and no file. */
export const partLabel = (chosen) =>
  `Only a part of ${chosen.length === 1 ? `this ${noun(chosen)}` : `these ${noun(chosen)}s`}?`;

/** What a list's row in the card says: { names, numbers, title }. */
export function rowWords(list) {
  const numbers = list.map(({ number }) => number).filter(Boolean);
  return {
    names: list.map(({ name }) => name).join(' · '),
    numbers: numbers.length ? `${numbers.length === 1 ? 'Chapter' : 'Chapters'} ${listWords(numbers)}` : '',
    title: list[0].title,
  };
}

/** How many questions there are at least: one for each chapter, and one for all files together (design C12). */
export const partsOf = (chosen, files) => (chosen.length ? chosen.length + (files ? 1 : 0) : 0);

/** "The questions come from your 2 files and chapter 5, in equal parts."; '' unless there are files and chapters. */
export function fromBoth(files, chosen) {
  if (!files.length || !chosen.length) return '';
  const yours = theseFiles(files).replace(/^(this|these)/, 'your');
  const numbers = chosen.map(({ number }) => number).filter(Boolean);
  const oneBook = numbers.length === chosen.length && byList(chosen).length === 1;
  const named = oneBook ? `chapter${numbers.length > 1 ? 's' : ''} ${listWords(numbers)}` : these(chosen);
  return `The questions come from ${yours} and ${named}, in equal parts.`;
}

// The years that have one list together: from Year 7 on the official ones are for more than one.
const STAGES = [
  ...YEARS.slice(0, 7).map((year) => [year]),
  ['Year 7', 'Year 8', 'Year 9'],
  ['Year 10', 'Year 11'],
  ['Year 12', 'Year 13'],
];

/** The year the server takes for a list she saw under `viewed`: the child's own where the list is for it too (F12.4). */
export function listYear(viewed, own) {
  const stage = STAGES.find((years) => years.includes(viewed));
  if (!stage || stage.includes(own)) return own;
  return YEARS.indexOf(own) > YEARS.indexOf(viewed) ? stage[stage.length - 1] : stage[0];
}

/** The years the questions are for: each chapter's list has its own, files are for the child's. */
export function yearsOf(chosen, files, own) {
  const years = new Set(chosen.map(({ year }) => listYear(year, own)));
  if (files || !years.size) years.add(own);
  return [...years];
}

/** The example over "What about?" for the first of the child's subjects that has a list; '' without one (design C11). */
export const exampleOf = (library, studies) =>
  (studies ?? []).map((name) => library?.subjects.find((one) => isNamed(one, name))).find(Boolean)?.example ?? '';

export const whichBook = (subject, name) =>
  `Which ${subject === 'English' ? subject : subject.toLowerCase()} book does ${isolated(name)} use?`;

/** Under a topics list's title: from Year 10 on every exam board builds on it. */
export const topicsLine = (year) =>
  `In schools in England. ${later(year) ? 'Every exam has these topics. ' : ''}Tick up to ${MOST_TICKS}.`;

export const notHereYet = (names) =>
  `Not here yet: ${listWords(names.map(isolated))}. You can write what it’s about, or take a photo.`;

/** The whole page where none of the child's subjects has a list. */
export const noneHere = (word, names) => ({
  title: `No ${word.toLowerCase()} for ${names.length ? listWords(names.map(isolated)) : 'this year'} yet`,
  lead: `You can still practise ${names.length === 1 ? 'it' : 'them'}.`,
});

/** At the end of a list that isn't whole (the A level sciences). */
export const notWhole = (name) => `Not here? ${theirs(isolated(name))} exam has some more topics of its own.`;

/** At the end of the topics in a book we know no chapters of, where there's always something to say. */
export const bareEnd = (name, whole) => (whole ? 'Not here?' : notWhole(name));

/** "Which book?" row by row: who doesn't know it first (most don't), the books as their file has them, another last. */
export function shelfRows(entries) {
  const topics = entries.find(({ kind }) => kind === 'topics');
  return [
    ...(topics ? [{ row: 'unknown', id: topics.id }] : []),
    ...entries.filter(({ kind }) => kind === 'book').map((book) => ({ ...book, row: 'book' })),
    { row: 'another', id: 'another' },
  ];
}
