// Photos and files in the card of "Practise" (Phase 1.71's follow-up, design C8): which files, their rows, how each one is
// sent and sent again, which pages of a long one, and what we call them.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { ANY_FILE, cardWords, faultOf, kindOf, lineOf, nameOf, onTheWay } from '../src/areas/family/photo/addRules.js';
import fileList from '../src/areas/family/photo/fileList.js';
import { fileWord, takeAgain, theseFiles } from '../src/areas/family/photo/fileWords.js';
import { asks, partOf, tooLong } from '../src/areas/family/photo/pageRules.js';
import { sendProblem } from '../src/areas/family/photo/photoRules.js';
import { cardProblems } from '../src/areas/family/practise/choiceRules.js';
import { NO_ROOM } from '../src/areas/family/problemWords.js';
import { leftOut, madeFrom } from '../src/areas/family/ui/madeFromWords.js';

const file = (name, type = '', size = 10, lastModified = 1) =>
  new File([new Uint8Array(size)], name, { type, lastModified });
const photo = (name = 'IMG_1.jpeg') => file(name, 'image/jpeg');
const soon = () => new Promise((resolve) => setTimeout(resolve, 5));
const refused = (status, code) => ({ response: { status, data: { code, detail: 'For us only' } }, isAxiosError: true });

/** A list whose sending is answered by hand: `answers` are the files on their way, each { row, onSent, signal, ok, no }. */
function byHand() {
  const answers = [];
  const cuts = [];
  const send = (row, how) => new Promise((ok, no) => answers.push({ row, ...how, ok, no }));
  const waits = []; // after how many rounds without a line
  const wait = (misses) => waits.push(misses) && 1;
  const list = fileList({ send, cut: async (id, pages) => cuts.push({ id, ...pages }), wait });
  const leave = list.subscribe(() => {});
  const words = () => list.rows().map((row) => lineOf(list.rows(), row).words);
  return { list, answers, cuts, waits, leave, words };
}

test('photos, PDF, Word and PowerPoint can be added; what’s wrong is known before sending', () => {
  assert.equal(kindOf(photo()), 'photo');
  assert.equal(kindOf(file('scan.PNG')), 'photo'); // some phones name no type
  assert.equal(kindOf(file('sheet.pdf', 'application/pdf')), 'pdf');
  assert.equal(kindOf(file('words.docx', 'application/octet-stream')), 'word');
  assert.equal(kindOf(file('cells.pptx')), 'slides');
  assert.equal(faultOf(photo()), '');
  assert.equal(faultOf(file('IMG_1.heic', 'image/heic')), 'FILE_KIND');
  assert.equal(faultOf(file('old.doc', 'application/msword')), 'FILE_KIND');
  assert.equal(faultOf(file('empty.pdf', 'application/pdf', 0)), 'FILE_EMPTY');
  assert.equal(faultOf({ name: 'book.pdf', type: 'application/pdf', size: 100 * 1024 * 1024 + 1 }), 'FILE_BIG');
  assert.match(ANY_FILE, /^image\/jpeg,/); // else an iPhone sends its own kind of photo
});

test('each file is sent by itself, two at a time, and its row says how far it is', async () => {
  const { list, answers, words } = byHand();
  list.add([photo('a.jpg'), photo('b.jpg'), file('Plants worksheet.pdf', 'application/pdf')]);
  assert.deepEqual(
    list.rows().map((row) => nameOf(list.rows(), row)),
    ['Photo 1', 'Photo 2', 'Plants worksheet.pdf']
  );
  assert.equal(answers.length, 2);
  assert.deepEqual(words(), ['Sending…', 'Sending…', 'Sending…']);
  answers[0].onSent(0.6);
  assert.equal(list.rows()[0].sent, 0.6);
  answers[0].ok({ pages: 1 });
  await soon();
  assert.equal(answers.length, 3);
  assert.equal(onTheWay(list.rows()), true);
  answers[1].ok({ pages: 1 });
  answers[2].ok({ pages: 4 });
  await soon();
  assert.deepEqual(words(), ['1 page', '1 page', '4 pages']);
  assert.equal(onTheWay(list.rows()), false);
  assert.deepEqual(
    await list.ids(),
    answers.map(({ row }) => row.id)
  );
});

test('the same file counts once', () => {
  const { list } = byHand();
  list.add([photo('a.jpg')]);
  list.add([photo('a.jpg'), photo('b.jpg')]);
  assert.equal(list.rows().length, 2);
});

test('a file that can’t be used says why and is left out, the others go on', async () => {
  const { list, answers, words } = byHand();
  list.add([file('a.heic', 'image/heic'), file('School letter.pdf', 'application/pdf'), photo()]);
  answers[0].no(refused(422, 'FILE_PASSWORD'));
  answers[1].ok({ pages: 1 });
  await soon();
  assert.deepEqual(words(), [
    'We can’t open this one. A photo of it works, too.',
    'It has a password. We leave it out.',
    '1 page',
  ]);
  assert.equal(onTheWay(list.rows()), false);
  assert.deepEqual(await list.ids(), [answers[1].row.id]);
});

test('no room left: the card says what still works, and a homework where to write', async () => {
  const { list, answers, words } = byHand();
  list.add([photo()]);
  answers[0].no(refused(422, 'NO_ROOM'));
  await soon();
  assert.deepEqual(words(), ['There’s no more room for files. Type what it’s about instead.']);
  assert.equal(cardWords(refused(422, 'NO_ROOM')), words()[0]); // also when chosen pages find no room
  assert.deepEqual(sendProblem(refused(422, 'NO_ROOM')), { words: NO_ROOM, fix: 'write' });
});

test('without a line it’s sent again by itself, as the same upload', async () => {
  const { list, answers, words } = byHand();
  list.add([photo()]);
  answers[0].no({ isAxiosError: true });
  await soon();
  await soon();
  assert.equal(answers.length, 2);
  assert.equal(answers[1].row.id, answers[0].row.id);
  assert.deepEqual(words(), ['Not sent yet. We try again by ourselves.']);
  answers[1].onSent(0.2);
  assert.deepEqual(words(), ['Sending…']);
  answers[1].no(refused(503)); // busy: like a bad line
  await soon();
  await soon();
  answers[2].ok({ pages: 1 });
  await soon();
  assert.deepEqual(words(), ['1 page']);
});

test('files that fail together wait together: the next try isn’t later for ten than for one', async () => {
  const { list, answers, waits } = byHand();
  list.add([photo('a.jpg'), photo('b.jpg'), photo('c.jpg')]);
  const noLine = () => answers.splice(0).forEach(({ no }) => no({ isAxiosError: true }));
  noLine(); // a and b
  await new Promise((resolve) => setImmediate(resolve));
  noLine(); // c, before the next round
  await soon();
  assert.deepEqual(waits, [1]);
  assert.equal(answers.length, 2);
  noLine();
  await soon();
  assert.equal(waits[1], 2); // the second round waits longer
});

test('ten at most: the eleventh waits until one is taken out', async () => {
  const { list, answers, words } = byHand();
  list.add(Array.from({ length: 11 }, (_, n) => photo(`${n}.jpg`)));
  for (let n = 0; n < 10; n += 1) {
    answers[n].ok({ pages: 1 });
    await soon();
  }
  assert.equal(answers.length, 10);
  assert.equal(words()[10], 'Ten are the most. Take one out first.');
  assert.equal(onTheWay(list.rows()), false);
  list.takeOut(answers[3].row.id);
  assert.equal(answers.length, 11);
  assert.equal(words()[9], 'Sending…');
});

test('a file that’s taken out isn’t sent any more', async () => {
  const { list, answers } = byHand();
  list.add([photo()]);
  list.takeOut(answers[0].row.id);
  assert.equal(answers[0].signal.aborted, true);
  answers[0].no({ isAxiosError: true });
  await soon();
  await soon();
  assert.equal(answers.length, 1);
  assert.deepEqual(list.rows(), []);
});

test('nothing begins after the page has gone, and it goes on when it’s back', async () => {
  const { list, answers, leave } = byHand();
  list.add([photo('a.jpg'), photo('b.jpg'), photo('c.jpg')]);
  leave();
  answers[0].ok({ pages: 1 });
  await soon();
  assert.equal(answers.length, 2);
  list.subscribe(() => {});
  assert.equal(answers.length, 3);
});

test('what was saved before is there at once, a homework’s photos in one row', async () => {
  const { list, answers } = byHand();
  list.addSaved(['m1']);
  list.add([photo()]);
  assert.equal(lineOf(list.rows(), list.rows()[0]).words, 'One moment…');
  answers[0].ok({ pages: 3, kind: 'photo', photos: 3, name: 'a.jpg and 2 more' });
  await soon();
  assert.deepEqual(
    list.rows().map((row) => nameOf(list.rows(), row)),
    ['Photos 1 to 3', 'Photo 4']
  );
  assert.equal(theseFiles(list.rows()), 'these 4 photos');
});

const row = (pages, part) => ({
  id: `f${pages}`,
  kind: 'pdf',
  name: 'Chemistry book.pdf',
  pages,
  from: '',
  to: '',
  ...part,
});

test('a file with more than we read at once asks for its pages, and nothing is made before they fit', () => {
  const says = (part) => tooLong([row(248, part)])?.words;
  assert.equal(says(), 'That’s 248 pages. We can read 40 at a time.');
  assert.equal(says({ from: '31', to: '75' }), 'That’s 45 pages. We can read 40 at a time.');
  assert.equal(says({ from: '31' }), 'That’s 218 pages. We can read 40 at a time.');
  assert.equal(says({ from: '31', to: '70' }), undefined);
  assert.equal(says({ from: '70', to: '31' }), undefined); // the other way round is clear, too
  assert.equal(says({ to: '40' }), undefined);
  assert.equal(says({ from: '209' }), undefined);
  for (const typed of ['249', '0', 'x']) assert.equal(says({ from: typed, to: '40' }), 'Type a number from 1 to 248.');
  const line = (one) => lineOf([one], one).words;
  assert.equal(line(row(40, { state: 'ready' })), '40 pages');
  assert.equal(line(row(248, { state: 'ready' })), '248 pages. We can read 40 at a time.');
  assert.deepEqual(cardProblems({ text: '', rows: [row(41)] }), {
    pages: 'That’s 41 pages. We can read 40 at a time.',
  });
});

test('several files count together: the long ones are asked, a worksheet or a photo isn’t', () => {
  const rows = [row(30), row(32), row(1, { kind: 'photo' })];
  assert.deepEqual(
    rows.map((one) => asks(rows, one)),
    [true, true, false]
  );
  assert.deepEqual(tooLong(rows), {
    id: '',
    words: 'Together that’s 63 pages. We can read 40 at a time. Choose the pages.',
  });
  const chosen = [row(30, { to: '10' }), row(32, { from: '4' }), rows[2]];
  assert.equal(tooLong(chosen), null);
  assert.deepEqual(
    chosen.map((one) => partOf(chosen, one)),
    [{ first: 1, last: 10 }, { first: 4, last: 32 }, null]
  );
  const fits = [row(30, { to: '10' }), row(10)]; // with the other one taken out, all of it is read again
  assert.equal(asks(fits, fits[0]), false);
  assert.equal(partOf(fits, fits[0]), null);
});

test('chosen pages become a file of their own, once, and it goes in the book’s place', async () => {
  const { list, answers, cuts } = byHand();
  list.add([photo(), file('Chemistry book.pdf', 'application/pdf')]);
  const [page, book] = answers;
  page.ok({ pages: 1 });
  book.ok({ pages: 248 });
  await soon();
  list.choose(book.row.id, { from: '31' });
  list.choose(book.row.id, { to: '69' });
  const ids = await list.ids();
  assert.deepEqual(cuts, [{ id: ids[1], materialId: book.row.id, index: 0, first: 31, last: 69 }]);
  assert.equal(ids[0], page.row.id);
  assert.notEqual(ids[1], book.row.id);
  assert.deepEqual(await list.ids(), ids); // pressed again: the very same ones
  list.choose(book.row.id, { to: '68' });
  assert.notEqual((await list.ids())[1], ids[1]);
});

test('a homework’s photos in one row: "1 and 2", from three on "1 to 3"', () => {
  const homework = (photos) => ({ kind: 'photo', photos });
  const names = (...rows) => rows.map((one) => nameOf(rows, one));
  assert.deepEqual(names(homework(2), homework(1), homework(3)), ['Photos 1 and 2', 'Photo 3', 'Photos 4 to 6']);
});

test('it’s "photo" only as long as all of them are photos', () => {
  const pdf = { mime: 'application/pdf' };
  const jpeg = { mime: 'image/jpeg' };
  assert.equal(fileWord([jpeg]), 'photo');
  assert.equal(fileWord([jpeg, jpeg]), 'photos');
  assert.equal(fileWord([pdf]), 'file');
  assert.equal(fileWord([jpeg, pdf]), 'files');
  assert.equal(fileWord([photo()]), 'photo'); // a phone's own
  assert.equal(takeAgain(photo()), 'Take it again');
  assert.equal(takeAgain(file('sheet.pdf', 'application/pdf')), 'Choose another file');
  assert.equal(theseFiles([{ kind: 'photo' }]), 'this photo');
  assert.equal(theseFiles([{ kind: 'photo' }, { kind: 'photo' }, { kind: 'word' }]), 'these 3 files');
});

test('what it was made from: each file with its pages, and the photos together', () => {
  const pdf = (name, pages, part) => ({ name, mime: 'application/pdf', pages, first: 1, of: pages, ...part });
  const jpeg = { name: 'IMG_1.jpg', mime: 'image/jpeg', pages: 1, first: 1, of: 1 };
  const plants = pdf('Plants worksheet.pdf', 4);
  const book = pdf('Chemistry book.pdf', 40, { first: 31, of: 248 });
  const says = (...files) => madeFrom(files);
  assert.equal(says(jpeg, jpeg, plants), 'Made from Plants worksheet.pdf (all 4 pages) and 2 photos.');
  assert.equal(says(book), 'Made from Chemistry book.pdf, pages\u00a031\u00a0to\u00a070.');
  assert.equal(says(plants), 'Made from Plants worksheet.pdf (all 4 pages).');
  assert.equal(says(jpeg), 'Made from 1 photo.');
  assert.equal(says(pdf('One.pdf', 1), pdf('Two.docx', 2)), 'Made from One.pdf (1 page) and Two.docx (all 2 pages).');
  assert.equal(
    says(book, plants, jpeg),
    'Made from Chemistry book.pdf (pages\u00a031\u00a0to\u00a070), Plants worksheet.pdf (all 4 pages) and 1 photo.'
  );
  assert.equal(says(pdf('Book.pdf', 1, { first: 7, of: 90 })), 'Made from Book.pdf, page\u00a07.');
  assert.equal(says(), '');
  assert.equal(madeFrom(undefined), '');
});

test('what couldn’t be used is said in whole sentences, and that we left it out', () => {
  const dark = 'The second photo is too dark';
  assert.equal(leftOut([dark]), 'The second photo is too dark. We left it out.');
  assert.equal(
    leftOut([dark, 'The third photo is a letter.']),
    'The second photo is too dark. The third photo is a letter. We left them out.'
  );
  assert.equal(leftOut([]), '');
  assert.equal(leftOut(undefined), ''); // made before, or about a topic
});

test('what it was made from, with chapters and topics', () => {
  const chapter = (n, book = 'Chemistry') => ({
    id: `${book}/${n}`,
    kind: 'book',
    number: `${n}`,
    name: `C${n}`,
    book,
  });
  const topic = { id: 'y4/f', kind: 'topics', number: null, name: 'Fractions', book: 'What Year 4 learns in maths' };
  const own = 'We don’t have the book itself.';
  assert.equal(madeFrom([], [chapter(4), chapter(5)]), `About chapters 4 and 5 of Chemistry. ${own}`);
  assert.equal(madeFrom([], [topic]), 'About “Fractions” from what Year\u00a04 learns in maths.');
  assert.equal(
    madeFrom([], [chapter(4), chapter(2, 'Biology')]),
    `About chapter 4 of Chemistry and chapter 2 of Biology. ${own}`
  );
  // a book we know no chapters of: its topics come back without a list, and the book isn't named (design C12)
  assert.equal(madeFrom([], [{ ...topic, book: 'AQA A Level Chemistry' }]), 'About “Fractions”.');
  const photo = { name: 'IMG_1.jpg', mime: 'image/jpeg', pages: 1, first: 1, of: 1 };
  assert.equal(
    madeFrom([photo], [topic, { ...topic, id: 'y4/m', name: 'Measurement' }]),
    'Made from 1 photo, “Fractions” and “Measurement” from what Year\u00a04 learns in maths.'
  );
  const page = { name: 'Rates.pdf', mime: 'application/pdf', pages: 2, first: 3, of: 9 };
  assert.equal(
    madeFrom([page], [chapter(5)]),
    `Made from Rates.pdf (pages\u00a03\u00a0to\u00a04) and chapter 5 of Chemistry. ${own}`
  );
});
