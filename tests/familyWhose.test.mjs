// Another child's name on a homework (Phase 1.71's follow-up, D80): when the page asks, and in which words.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { askWhose, otherChildOn } from '../src/areas/family/result/whose.js';

const family = (...names) => names.map((displayName, id) => ({ id, displayName }));
const children = family('Amelia', 'Kai', 'Sam', 'José', '7');
const [amelia] = children;
const photo = { pages: 1, mime: 'image/jpeg' };
const ask = (names, files = [photo], among = children) =>
  askWhose({ result: { names }, sourceFiles: files }, among[0], among);

test("another child's sheet is theirs, however the name is written", () => {
  for (const names of [['Kai'], ['Kai Kelly 4B'], ['KELLY, Kai'], ['kai 12th December'], ['Amelia', 'Kai']])
    assert.equal(otherChildOn(names, amelia, children)?.displayName, 'Kai', names.join(' + '));
  assert.equal(otherChildOn(['jose'], amelia, children).displayName, 'José');
});

test('her own sheet, a friend, a nickname or no name: the page stays silent', () => {
  const silent = [['KELLY, Amelia'], ['Amelia and Kai'], ['Millie'], ['Zoe'], ['Амелия'], ['Kaia'], [''], []];
  for (const names of silent) assert.equal(ask(names), '', names.join(' + '));
  assert.equal(ask(undefined), '', 'a result from before');
  assert.equal(askWhose({}, amelia, children), '', 'nothing could be read');
  assert.equal(ask(['Kai'], [photo], family('Amelia')), '', 'an only child in the app');
  assert.equal(ask(['Mohammed Yusuf Khan'], [photo], family('Mohammed Ali', 'Mohammed Yusuf')), '', 'two brothers');
});

test('the question says "this sheet", or "one of the sheets" when there are several', () => {
  assert.equal(ask(['Kai Kelly 4B']), 'The name on this sheet is Kai, not Amelia. Is it the right sheet?');
  const several = 'One of the sheets says Kai, not Amelia. Is it the right one?';
  assert.equal(ask(['Kai'], [photo, photo]), several);
  assert.equal(ask(['Kai'], [{ pages: 3, mime: 'application/pdf' }]), several);
  const arabic = ask(['سارة'], [photo], family('Amelia', 'سارة'));
  assert.equal(arabic, 'The name on this sheet is \u2068سارة\u2069, not Amelia. Is it the right sheet?');
});
