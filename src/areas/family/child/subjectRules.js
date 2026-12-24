// "What does Mia study?" (follow-up, design C11): the lists of a year, what's ticked at first, her own words, what "Save"
// sends, and the way there after a child was added. No React; tested in tests/familySubjects.test.mjs.
// Area: family

import { familyPath } from '../familyPaths.js';

const A_LEVEL = [
  'Biology',
  'Business',
  'Chemistry',
  'Economics',
  'English literature',
  'Further maths',
  'Geography',
  'History',
  'Maths',
  'Physics',
  'Psychology',
  'Sociology',
];
const A_LEVEL_MORE = [
  'Art and design',
  'Computer science',
  'Drama',
  'English language',
  'French',
  'German',
  'Law',
  'Media studies',
  'Music',
  'PE',
  'Politics',
  'Religious studies',
  'Spanish',
  'GCSE English (again)',
  'GCSE maths (again)',
];
// First what everybody has, then the four sciences together, then the others by alphabet.
const GCSE = [
  'English language',
  'English literature',
  'Maths',
  'Science', // the lists' name for "Combined science"
  'Biology',
  'Chemistry',
  'Physics',
  'Art and design',
  'Computer science',
  'French',
  'Geography',
  'History',
  'Religious studies',
  'Spanish',
];
const GCSE_MORE = [
  'Business',
  'Citizenship',
  'Design and technology',
  'Drama',
  'Food and nutrition',
  'German',
  'Media studies',
  'Music',
  'PE',
  'Statistics',
];
const EVERYBODY = ['English language', 'English literature', 'Maths'];

/** The most subjects a child has, and the longest name of one: what the server takes. */
export const MOST = 20;
export const LONGEST = 60;

/** Years 10 to 13 are asked; the years before all learn the same subjects. */
export const asksSubjects = (year) => /^Year 1[0-3]$/.test(year ?? '');

/** Where she goes after a child was added: from Year 10 on, one page more asks what the child studies. */
export const afterAdding = (childId, year) =>
  asksSubjects(year) ? `/family/add-child/${encodeURIComponent(childId)}` : familyPath(childId);

/** The two lists of a year's page, and what's ticked before she has said anything. */
export const listsFor = (year) =>
  year === 'Year 10' || year === 'Year 11'
    ? { top: GCSE, more: GCSE_MORE, ticked: EVERYBODY }
    : { top: A_LEVEL, more: A_LEVEL_MORE, ticked: [] };

/** A subject's name as she reads it: the page "Books" says the same. */
export const shownName = (name) => (name === 'Science' ? 'Combined science' : name);

/** The name a word of hers stands for: ours, or one she wrote before, in any letters. Otherwise the word itself. */
function nameFor(word, { top, more }, extra) {
  const clean = word.trim().replace(/\s+/g, ' ');
  const wanted = clean.toLowerCase();
  const same = (name) => name.toLowerCase() === wanted || shownName(name).toLowerCase() === wanted;
  return [...top, ...more, ...extra].find(same) ?? clean;
}

/** The page with this word ticked; `extra` are the words that are in neither list. `typed` is the field's. */
export function addSubject(page, word, lists) {
  const name = nameFor(word, lists, page.extra);
  if (!name) return { ...page, typed: '' };
  const isListed = [...lists.top, ...lists.more, ...page.extra].includes(name);
  return {
    typed: '',
    on: page.on.includes(name) ? page.on : [...page.on, name],
    extra: isListed ? page.extra : [...page.extra, name],
  };
}

export const tickSubject = (page, name) => ({
  ...page,
  on: page.on.includes(name) ? page.on.filter((one) => one !== name) : [...page.on, name],
});

/** The page as it opens: what she said before, or what nearly everybody studies when she never has. */
export const openedWith = (subjects, lists) =>
  (subjects ?? lists.ticked).reduce((page, name) => addSubject(page, name, lists), { on: [], extra: [], typed: '' });

/** What "Save" sends: the ticked ones in the page's order, and what still stands in the field. */
export function chosenSubjects(page, lists) {
  const all = page.typed.trim() ? addSubject(page, page.typed, lists) : page;
  return [...lists.top, ...lists.more, ...all.extra].filter((name) => all.on.includes(name));
}

/** The row's line on the child's page. */
export const subjectsLine = (subjects) =>
  subjects?.length ? subjects.map(shownName).join(', ') : 'Nothing ticked yet';
