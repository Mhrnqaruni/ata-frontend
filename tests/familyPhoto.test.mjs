// The photo page's plain parts (Phase 1.71, design B3, B12 and D20): which pages it keeps, the words when a photo
// can't be sent, and how a photo is made smaller before it's sent.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOST_BYTES,
  TOO_BIG,
  TOO_MANY,
  WRONG_KIND,
  sameSheet,
  sendProblem,
  sheetOf,
  tooBig,
  withPages,
  withRetaken,
} from '../src/areas/family/photo/photoRules.js';
import { LONG_SIDE, fitted, smaller } from '../src/areas/family/photo/smaller.js';
import { held, hold, isHeld, uploadOf } from '../src/areas/family/photo/inHand.js';
import { NO_ROOM } from '../src/areas/family/problemWords.js';

const file = (name, type, size = 10, lastModified = 1) =>
  new File([new Uint8Array(size)], name, { type, lastModified });
const photo = (name = 'IMG_1.jpeg', size = 4_000) => file(name, 'image/jpeg', size);
const picture = (size) => new Blob([new Uint8Array(size)], { type: 'image/jpeg' });

test('pages: photos and PDFs are kept, the same file once, other kinds are named', () => {
  const pdf = file('sheet.pdf', 'application/pdf');
  assert.deepEqual(
    withPages([], [photo(), pdf]).files.map((f) => f.name),
    ['IMG_1.jpeg', 'sheet.pdf']
  );
  assert.equal(withPages([], [photo()]).problem, '');
  assert.equal(withPages([photo()], [photo()]).files.length, 1);
  const mixed = withPages([], [file('a.heic', 'image/heic'), photo()]);
  assert.equal(mixed.problem, WRONG_KIND);
  assert.equal(mixed.files.length, 1);
  assert.equal(withPages([], [file('empty.jpg', 'image/jpeg', 0)]).files.length, 0);
});

test('pages: ten at most', () => {
  const eleven = Array.from({ length: 11 }, (_, n) => photo(`${n}.jpg`));
  const result = withPages([], eleven);
  assert.equal(result.files.length, 10);
  assert.equal(result.problem, TOO_MANY);
  assert.equal(withPages([], eleven.slice(0, 10)).problem, '');
});

test('one more photo: the same homework, as long as no marks get lost', () => {
  const [one, two, more] = [photo('1.jpg'), photo('2.jpg'), photo('3.jpg')];
  const waits = sheetOf({ id: 'w', kind: 'check', result: { unreadable: true, checks: [] } });
  assert.deepEqual(sheetOf({ id: 'w', kind: 'check' }), waits); // it has no result at all
  for (const files of [[one, more], [more]]) assert.equal(sameSheet(waits, files, [one]), 'w'); // also with a new photo alone
  assert.equal(sameSheet(waits, [more]), 'w');
  const marked = sheetOf({ id: 'm', kind: 'check', result: { checks: [{}] } });
  assert.equal(sameSheet(marked, [two, more, one], [one, two]), 'm');
  assert.equal(sameSheet(marked, [one, more], [one, two]), ''); // one of its pages was taken out
  assert.equal(sameSheet(marked, [one, more]), ''); // its pages aren't known
  assert.equal(sameSheet(sheetOf({ id: 'q', kind: 'quiz' }), [more]), ''); // a quiz's first photo
  assert.equal(sameSheet(undefined, [one], [one]), '');
});

test('pages kept in memory are found by their id, and sent once', () => {
  const files = [photo()];
  const id = hold(files);
  assert.equal(held(id), files);
  assert.equal(held(id), held(id));
  assert.deepEqual(held('gone'), []);
  assert.equal(held('gone'), held(undefined)); // always the same empty list
  assert.equal(uploadOf(files), uploadOf(files)); // the same upload for the same pages
  assert.notEqual(uploadOf(files).uploadId, uploadOf([photo()]).uploadId);
  assert.equal(isHeld(hold([])), true); // an empty list is in hand, too: its sentence may still be shown
  assert.equal(isHeld('gone'), false);
  for (let n = 0; n < 25; n += 1) hold([photo()]);
  assert.deepEqual(held(id), []); // only the newest are kept
  assert.equal(isHeld(id), false);
});

test('taking pages again never loses the ones there are', () => {
  const [one, two, three] = [photo('1.jpg'), photo('2.jpg'), photo('3.jpg')];
  const word = file('list.docx', 'application/msword');
  const names = (next) => next.files.map((f) => f.name);
  assert.deepEqual(names(withRetaken([one], [two])), ['2.jpg']);
  assert.deepEqual(withRetaken([one], [word]), { files: [one], problem: WRONG_KIND });
  assert.deepEqual(names(withRetaken([one, two], [three], 0)), ['3.jpg', '2.jpg']);
  assert.deepEqual(withRetaken([one, two], [word], 0), { files: [one, two], problem: WRONG_KIND });
});

test('more than 20 MB together is too big', () => {
  assert.equal(tooBig([{ size: MOST_BYTES }]), false);
  assert.equal(tooBig([{ size: MOST_BYTES }, { size: 1 }]), true);
});

test('why a photo could not be sent, in the parents\u2019 words, and what helps', () => {
  const said = (status, detail) => sendProblem({ response: { status, data: { detail } } });
  const NOT_SENT = 'Your photo didn’t get through. It’s still here.';
  assert.deepEqual(sendProblem(new Error('offline')), { words: NOT_SENT, fix: 'again' });
  const pdf = new File(['x'], 'sheet.pdf', { type: 'application/pdf' });
  assert.equal(sendProblem(new Error('offline'), [pdf]).words, 'Your file didn’t get through. It’s still here.');
  assert.equal(
    sendProblem(new Error('offline'), [pdf, pdf]).words,
    'Your files didn’t get through. They’re still here.'
  );
  assert.deepEqual(said(503, 'Material storage is temporarily busy. Please try later.'), {
    words: NOT_SENT,
    fix: 'again',
  });
  assert.deepEqual(said(413, undefined), { words: TOO_BIG, fix: 'other' });
  assert.deepEqual(said(422, 'Choose at most 20 pages combined.'), {
    words: 'That’s too many pages. Add fewer at once.',
    fix: 'other',
  });
  assert.deepEqual(said(422, 'Material storage budget reached. Contact support before adding more books.'), {
    words: NO_ROOM,
    fix: 'write',
  });
  assert.deepEqual(said(422, 'Use readable, unlocked PDF, PNG or JPG files; images must total under 40 megapixels.'), {
    words: WRONG_KIND,
    fix: 'other',
  });
  assert.deepEqual(said(422, 'Choose nonempty files, at most 20 MB combined.'), { words: TOO_BIG, fix: 'other' });
  assert.deepEqual(said(429, 'Uploads are busy. Please try again shortly.'), { words: NOT_SENT, fix: 'again' });
});

test('a photo is drawn at most 2,000 px long, in its own shape', () => {
  assert.deepEqual(fitted(4032, 3024), { width: LONG_SIDE, height: 1500 });
  assert.deepEqual(fitted(3024, 4032), { width: 1500, height: LONG_SIDE });
  assert.deepEqual(fitted(1200, 800), { width: 1200, height: 800 });
  assert.deepEqual(fitted(1, 9000), { width: 1, height: LONG_SIDE });
});

test('a photo is sent as a smaller JPEG when that helps, and as it is otherwise', async () => {
  const big = photo('IMG_2.jpeg', 4_000);
  const small = await smaller(big, async () => picture(900));
  assert.equal(small.size, 900);
  assert.equal(small.name, 'IMG_2.jpg');
  assert.equal(small.type, 'image/jpeg');
  assert.equal(small.lastModified, big.lastModified);
  const png = await smaller(file('scan.png', 'image/png', 4_000), async () => picture(900));
  assert.equal(png.name, 'scan.jpg');
  assert.equal(await smaller(big, async () => picture(4_000)), big); // no smaller: the original goes
  assert.equal(await smaller(big, async () => null), big);
  assert.equal(
    await smaller(big, async () => {
      throw new Error('cannot read it');
    }),
    big
  );
});

test('a PDF is never drawn', async () => {
  const pdf = file('sheet.pdf', 'application/pdf', 4_000);
  assert.equal(
    await smaller(pdf, () => {
      throw new Error('drawn');
    }),
    pdf
  );
});
