// "Books", or "Topics", and its chapters in the card (Phase 1.71's follow-up, design C12).
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  asksStudies,
  barNames,
  chapterOf,
  CHOOSE,
  exampleOf,
  fromBoth,
  hasShelf,
  listNow,
  listYear,
  noneHere,
  notHereYet,
  openingAt,
  partLabel,
  partsOf,
  rowWords,
  shelfWord,
  chosenFrom,
  stillThere,
  BARE_LINE,
  bareEnd,
  isBare,
  NO_CHAPTERS,
  shelfRows,
  subjectLabel,
  subjectNow,
  subjectsFor,
  tickOne,
  topicsLine,
  unbroken,
  unsaid,
  pressWords,
  whichBook,
  yearsOf,
} from '../src/areas/family/library/libraryRules.js';

const book = {
  id: 'aqa',
  kind: 'book',
  title: 'AQA A-level Chemistry',
  parts: [
    {
      name: '',
      chapters: ['1', '2', '3', '4', '5', '6', '7'].map((n) => ({ id: `ch-${n}`, number: n, name: `C${n}` })),
    },
  ],
};
const topics = { id: 'all', kind: 'topics', title: 'What everybody learns in A level chemistry', parts: [] };
const chapter = (n, year = 'Year 13') => chapterOf(book, 'Chemistry', year, book.parts[0].chapters[n - 1], n - 1);
const topic = {
  ...chapterOf({ id: 'gcse', kind: 'topics', title: 'T' }, 'Maths', 'Year 11', { id: 'g', name: 'Graphs' }, 0),
};
const listed = (...names) => names.map(([subject, course = subject]) => ({ subject, course }));
const year13 = listed(['Maths'], ['Biology'], ['Chemistry'], ['Physics']);

test('"Books" where there are books for the child\'s year, "Topics" elsewhere, no button without a list', () => {
  assert.deepEqual(['Year 13', 'Year 12', 'Year 11', 'Reception'].map(shelfWord), [
    'Books',
    'Books',
    'Topics',
    'Topics',
  ]);
  assert.ok(hasShelf('Reception') && hasShelf('Year 13'));
  assert.ok(!hasShelf('Grade 5') && !hasShelf(null));
});

test("up to Year 9 all subjects; from Year 10 on the child's own, in her order", () => {
  const young = listed(['Maths'], ['English'], ['Science']);
  assert.deepEqual(subjectsFor(young, ['Science'], 'Year 4'), { shown: young, missing: [] });
  assert.deepEqual(subjectsFor(year13, null, 'Year 13'), { shown: year13, missing: [] });
  assert.deepEqual(subjectsFor(year13, [], 'Year 13'), { shown: year13, missing: [] });
  const { shown, missing } = subjectsFor(year13, ['chemistry', 'Latin', 'Maths', 'Law'], 'Year 13');
  assert.deepEqual(
    shown.map(({ subject }) => subject),
    ['Chemistry', 'Maths']
  );
  assert.deepEqual(missing, ['Latin', 'Law']);
});

test('the combined science list is "Combined science", under either name', () => {
  const gcse = listed(['Maths', 'GCSE maths'], ['Science', 'GCSE combined science']);
  assert.equal(subjectLabel(gcse[1]), 'Combined science');
  assert.equal(subjectLabel(gcse[0]), 'Maths');
  for (const name of ['Science', 'Combined science'])
    assert.deepEqual(subjectsFor(gcse, [name], 'Year 11'), { shown: [gcse[1]], missing: [] });
});

test('nobody said what she studies: asked from Year 10 on; the row stays until somebody has', () => {
  assert.ok(unsaid({ gradeLevel: 'Year 12', subjects: null }) && unsaid({ gradeLevel: 'Year 12', subjects: [] }));
  assert.ok(
    !unsaid({ gradeLevel: 'Year 9', subjects: null }) && !unsaid({ gradeLevel: 'Year 12', subjects: ['Maths'] })
  );
  assert.ok(asksStudies({ gradeLevel: 'Year 10' }));
  assert.ok(!asksStudies({ gradeLevel: 'Year 10', subjects: [] }) && !asksStudies({ gradeLevel: 'Year 4' }));
});

test('open first: what she pressed, else what was used last, else the first; nothing where she is asked', () => {
  assert.equal(subjectNow(year13, { pressed: 'Physics', last: 'Chemistry' }).subject, 'Physics');
  assert.equal(subjectNow(year13, { last: 'Chemistry' }).subject, 'Chemistry');
  assert.equal(subjectNow(year13, { last: 'French' }).subject, 'Maths');
  assert.equal(subjectNow(year13, { ask: true }), null);
  assert.equal(subjectNow(year13, { ask: true, last: 'Biology' }).subject, 'Biology');
  const chemistry = { entries: [topics, book], last: null };
  assert.equal(listNow(chemistry), CHOOSE);
  assert.equal(listNow({ ...chemistry, last: 'aqa' }), 'aqa');
  assert.equal(listNow({ ...chemistry, last: 'aqa' }, 'all'), 'all');
  assert.equal(listNow({ ...chemistry, last: 'aqa' }, CHOOSE), CHOOSE);
  assert.equal(listNow({ entries: [topics] }, CHOOSE), 'all');
  assert.equal(listNow({ entries: [topics] }, 'gone'), 'all');
});

test('it opens at the list of the row she pressed, else of the first tick', () => {
  assert.deepEqual(openingAt(undefined, []), { year: null, subject: null, lists: {} });
  assert.deepEqual(openingAt(undefined, [chapter(4)]), {
    year: 'Year 13',
    subject: 'Chemistry',
    lists: { Chemistry: 'aqa' },
  });
  const row = { year: 'Year 11', subject: 'Maths', entryId: 'gcse' };
  assert.deepEqual(openingAt(row, [chapter(4)]), { year: 'Year 11', subject: 'Maths', lists: { Maths: 'gcse' } });
});

test('five ticks at most, also from two lists; each list in its own order', () => {
  let chosen = [];
  for (const one of [chapter(5), topic, chapter(2), chapter(7), chapter(1)]) chosen = tickOne(chosen, one, true).chosen;
  assert.deepEqual(
    chosen.map(({ key }) => key),
    ['aqa/ch-1', 'aqa/ch-2', 'aqa/ch-5', 'aqa/ch-7', 'gcse/g']
  );
  assert.deepEqual(tickOne(chosen, chapter(3), true), { chosen, full: true });
  const less = tickOne(chosen, chapter(5), false);
  assert.equal(less.full, false);
  assert.equal(less.chosen.length, 4);
  assert.equal(tickOne(chosen, chapter(5), true).chosen.length, 5); // ticked already
});

test('a chapter that has left its list is dropped from the ticks', () => {
  const data = { year: 'Year 13', subjects: [{ entries: [{ id: 'aqa', parts: [{ chapters: [{ id: 'ch-1' }] }] }] }] };
  const chosen = [chapter(1), chapter(2), chapter(3, 'Year 12'), topic];
  assert.deepEqual(stillThere(chosen, data), [chapter(1), chapter(3, 'Year 12'), topic]);
});

test('the words at the foot, in the field and in the card', () => {
  const two = [chapter(4), chapter(5)];
  assert.equal(barNames(two), '4 C4 · 5 C5');
  assert.equal(barNames([topic]), 'Graphs');
  assert.equal(pressWords(two), 'Use these 2 chapters');
  assert.equal(pressWords([chapter(1)]), 'Use this chapter');
  assert.equal(pressWords([topic]), 'Use this topic');
  assert.equal(pressWords([topic, chapter(1)]), 'Use these 2 chapters');
  assert.equal(partLabel(two), 'Only a part of these chapters?');
  assert.equal(partLabel([topic]), 'Only a part of this topic?');
  assert.deepEqual(rowWords(two), { names: 'C4 · C5', numbers: 'Chapters 4 and 5', title: 'AQA A-level Chemistry' });
  assert.equal(rowWords([chapter(1), chapter(2), chapter(3)]).numbers, 'Chapters 1, 2 and 3');
  assert.equal(rowWords([chapter(5)]).numbers, 'Chapter 5');
  assert.equal(rowWords([topic]).numbers, '');
});

test('each chapter and all files are a part; never fewer questions than parts', () => {
  assert.equal(partsOf([], true), 0);
  assert.equal(partsOf([chapter(1), chapter(2)], false), 2);
  assert.equal(partsOf([chapter(1), chapter(2)], true), 3);
  const pdf = { kind: 'pdf', photos: 1 };
  const photo = { kind: 'photo', photos: 1 };
  assert.equal(
    fromBoth([pdf, photo], [chapter(5)]),
    'The questions come from your 2 files and chapter 5, in equal parts.'
  );
  assert.equal(
    fromBoth([photo], [chapter(4), chapter(5)]),
    'The questions come from your photo and chapters 4 and 5, in equal parts.'
  );
  assert.equal(fromBoth([photo], [topic]), 'The questions come from your photo and this topic, in equal parts.');
  assert.equal(
    fromBoth([photo], [chapter(4), topic]),
    'The questions come from your photo and these 2 chapters, in equal parts.'
  );
  assert.equal(fromBoth([], [chapter(4)]), '');
  assert.equal(fromBoth([photo], []), '');
});

test("chapters of another year: the server takes the child's own where the list is for it too", () => {
  assert.equal(listYear('Year 12', 'Year 13'), 'Year 13');
  assert.equal(listYear('Year 10', 'Year 13'), 'Year 11');
  assert.equal(listYear('Year 12', 'Year 9'), 'Year 12');
  assert.equal(listYear('Year 8', 'Year 4'), 'Year 7');
  assert.equal(listYear('Year 3', 'Year 4'), 'Year 3');
  assert.deepEqual(yearsOf([], false, 'Year 4'), ['Year 4']);
  assert.deepEqual(yearsOf([chapter(1, 'Year 12')], false, 'Year 11'), ['Year 12']);
  assert.deepEqual(yearsOf([chapter(1, 'Year 12')], true, 'Year 11'), ['Year 12', 'Year 11']);
});

test("the example is that of the child's first subject that has a list", () => {
  const lists = { subjects: [{ subject: 'Biology', course: 'x', example: 'how enzymes work' }] };
  assert.equal(exampleOf(lists, ['French', 'Biology']), 'how enzymes work');
  assert.equal(exampleOf(lists, ['French']), '');
  assert.equal(exampleOf(undefined, ['Biology']), '');
  assert.equal(exampleOf(lists, null), '');
});

test('the sentences of the page', () => {
  assert.equal(unbroken('AQA A-level Chemistry, A level'), 'AQA A\u2060-\u2060level Chemistry, A\u00a0level');
  assert.equal(
    unbroken('Maths for chemistry Year 2, like 3 × 10⁸'),
    'Maths for chemistry Year\u00a02, like 3\u00a0×\u00a010⁸'
  );
  assert.equal(whichBook('Chemistry', 'Mia'), 'Which chemistry book does Mia use?');
  assert.equal(topicsLine('Year 4'), 'In schools in England. Tick up to 5.');
  assert.equal(topicsLine('Year 11'), 'In schools in England. Every exam has these topics. Tick up to 5.');
  assert.equal(
    notHereYet(['French', 'Geography', 'History']),
    'Not here yet: French, Geography and History. You can write what it’s about, or take a photo.'
  );
  assert.deepEqual(noneHere('Books', ['Latin', 'Law']), {
    title: 'No books for Latin and Law yet',
    lead: 'You can still practise them.',
  });
  assert.deepEqual(noneHere('Topics', ['Latin']), {
    title: 'No topics for Latin yet',
    lead: 'You can still practise it.',
  });
});

test('a chapter from a result is kept like a ticked one, and takes its place from the list', () => {
  const made = chosenFrom({
    id: 'aqa/ch-2',
    kind: 'book',
    number: '2',
    name: 'Old name',
    subject: 'Chemistry',
    year: 'Year 13',
    book: 'AQA',
  });
  assert.deepEqual([made.key, made.entryId, made.title], ['aqa/ch-2', 'aqa', 'AQA']);
  const entry = {
    id: 'aqa',
    kind: 'book',
    title: 'AQA',
    parts: [{ chapters: [{ id: 'ch-1' }, { id: 'ch-2', name: 'New', number: '2' }] }],
  };
  const [now] = stillThere([made], { year: 'Year 13', subjects: [{ subject: 'Chemistry', entries: [entry] }] });
  assert.deepEqual([now.name, now.place], ['New', 1]);
});

// A book we know no chapters of (design C12, D84): the exam's topics stand in it, under its title.
const bareBook = {
  id: 'oup',
  kind: 'book',
  title: 'AQA A Level Chemistry',
  publisher: 'Oxford University Press',
  ownChapters: false,
  whole: false,
  parts: [
    {
      name: '',
      chapters: [
        { id: 'energetics', name: 'Energetics', number: null, short: 'Enthalpy' },
        { id: 'kinetics', name: 'Kinetics', number: null, short: 'Rates' },
      ],
    },
  ],
};

test('"Which book?": who doesn’t know it first, the books as their file has them, another book last', () => {
  const entries = [
    { id: 'zz', kind: 'book', title: 'Z' },
    { id: 'aa', kind: 'book', title: 'A' },
    { id: 'all', kind: 'topics', title: 'What everybody learns' },
  ];
  assert.deepEqual(
    shelfRows(entries).map((row) => `${row.row} ${row.id}`),
    ['unknown all', 'book zz', 'book aa', 'another another']
  );
});

test('a book without its chapters says topics, and its row in the card has the title and no numbers', () => {
  const two = bareBook.parts[0].chapters.map((one, n) => chapterOf(bareBook, 'Chemistry', 'Year 13', one, n));
  assert.ok(isBare(bareBook) && !isBare({ ...bareBook, ownChapters: true }));
  assert.equal(pressWords(two), 'Use these 2 topics');
  assert.equal(partLabel(two), 'Only a part of these topics?');
  assert.equal(barNames(two), 'Energetics · Kinetics');
  assert.deepEqual(rowWords(two), { names: 'Energetics · Kinetics', numbers: '', title: 'AQA A Level Chemistry' });
  assert.equal(BARE_LINE, 'Tick up to 5 topics.');
  assert.equal(NO_CHAPTERS, 'We don’t know this book’s chapters yet. Every exam has these topics.');
  assert.equal(bareEnd('Mia', true), 'Not here?');
  assert.match(bareEnd('Mia', false), /^Not here\? .*exam has some more topics of its own\.$/);
  assert.equal(unbroken('AQA A Level Chemistry'), 'AQA A\u00a0Level Chemistry');
});

test('a topic from a result takes its book’s title, cover and words again from the list', () => {
  const made = chosenFrom({
    id: 'oup/kinetics',
    kind: 'topics',
    number: null,
    name: 'Kinetics',
    subject: 'Chemistry',
    year: 'Year 13',
    book: null,
  });
  assert.equal(made.title, '');
  const [now] = stillThere([made], { year: 'Year 13', subjects: [{ entries: [bareBook] }] });
  assert.deepEqual([now.kind, now.title, now.bare, now.place], ['book', 'AQA A Level Chemistry', true, 1]);
});
