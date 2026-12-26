// The card of a question in her message to the chat (Phase 1.71's follow-up 2, K15): the words for what the child wrote and
// the right answer, and which photo stands beside it.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { cardFields, cardFrom, inShort, isWide } from '../src/areas/family/ask/cardRules.js';

const row = { number: '3(b)', state: 'not', question: 'Work out 3 × 4', wrote: '10', answer: '12' };
const fields = (more, about = { kind: 'homework' }) =>
  cardFields(cardFrom({ ...row, ...more }, 2, about), 'Kai').map(({ label, text, is }) => [label, text, is]);

test('both answers, each with the words of its page', () => {
  const right = ['Right answer', '12', 'right'];
  assert.deepEqual(fields(), [['Kai wrote', '10', 'not'], right]);
  assert.deepEqual(fields({}, { kind: 'quiz' }), [['Kai’s answer', '10', 'not'], right]);
  assert.deepEqual(fields({ picked: true }, { kind: 'test' }), [['Kai picked', '10', 'not'], right]);
  assert.deepEqual(fields({ state: 'some' }, { kind: 'test' }), [['Kai wrote', '10', 'some'], right]);
});

test('a right one has only the child’s own answer, also when the parent counted it as right', () => {
  assert.deepEqual(fields({ state: 'right', wrote: '12' }), [['Kai wrote', '12', 'right']]);
  assert.deepEqual(fields({ state: 'right', byParent: true }), [['Kai wrote', '10', 'right']]);
  assert.deepEqual(fields({ state: 'right', byParent: true, wrote: '' }), [['Right answer', '12', 'right']]);
});

test('nothing written, nothing read, and a piece of writing', () => {
  const right = ['Right answer', '12', 'right'];
  assert.deepEqual(fields({ state: 'none', wrote: '' }), [['Kai hasn’t answered it yet', '', ''], right]);
  assert.deepEqual(fields({ state: 'not', wrote: '', unread: true }), [['We couldn’t read this one', '', ''], right]);
  assert.deepEqual(fields({ state: 'unsure', wrote: '' }), [['We couldn’t read this one', '', '']]);
  assert.deepEqual(fields({ state: 'unsure' }), [['We read', '10', '']]); // not sure of ours either
  const writing = { kind: 'homework', writing: true };
  assert.deepEqual(fields({ wrote: 'He go.', answer: 'He goes.' }, writing), [
    ['Kai wrote', 'He go.', ''],
    ['Better', 'He goes.', 'right'],
  ]);
  assert.deepEqual(fields({ question: 'He go.', wrote: 'He go.', answer: 'He goes.' }, writing), [
    ['Better', 'He goes.', 'right'],
  ]);
});

test('its photo is counted over all the pages, and a PDF has none', () => {
  const photo = (materialId, more) => ({ materialId, index: 0, pages: 1, mime: 'image/jpeg', ...more });
  const files = [photo('a'), photo('a', { index: 1 }), photo('b', { pages: 3, mime: 'application/pdf' }), photo('c')];
  const picture = (number) => cardFrom({ ...row, photo: number }, 2, { kind: 'homework', files }).picture;
  assert.deepEqual(picture(1), { materialId: 'a', index: 0 });
  assert.deepEqual(picture(2), { materialId: 'a', index: 1 });
  assert.equal(picture(4), null);
  assert.deepEqual(picture(6), { materialId: 'c', index: 0 });
  assert.equal(picture(7), null);
  assert.equal(picture(null), null);
  const { place, number, state } = cardFrom({ ...row, number: 3 }, 2, { kind: 'quiz' });
  assert.deepEqual([place, number, state], [2, '3', 'not']);
});

const both = (wrote, answer) => [
  { label: 'Kai wrote', text: wrote },
  { label: 'Right answer', text: answer },
];
const short = (...texts) => inShort(both(...texts)).map(({ text }) => text);

test('a long working shows only its last step, and words stay as they are', () => {
  const working = '5x − 3 = 2x + 18\n5x − 2x = 18 + 3\n3x = 21\nx = 11';
  assert.deepEqual(short(working, 'x = 7'), ['… x = 11', 'x = 7']);
  assert.deepEqual(short('5x − 3 = 2x + 18\n3x = 21\nx = 11', 'x = 7'), ['… x = 11', 'x = 7']); // the first line takes two
  assert.deepEqual(short('First take 3 from both sides: 2x = 14. Then halve it: x = 9', '7'), ['… x = 9', '7']);
  assert.deepEqual(short('There are 0.0100 mol of both, so pH = 3.75', '4.66'), ['… pH = 3.75', '4.66']);
  const stay = [
    'a) x = 4\nb) x = 9\nc) x = 2', // three short lines
    'Share 45 in the ratio 4 : 5 = 20 : 25, twenty for Ann and 25 for Bo', // one step
    'Plants need light. They make their own food with it, and they give out oxygen', // no "="
    'I put x = 3 in the first line and saw that it works. So it is right', // no number at its end
  ];
  for (const text of stay) assert.deepEqual(short(text, '1'), [text, '1']);
});

test('both stay whole where they would say the same, and no formula is cut', () => {
  const same = [
    'Area = 1/2 × 8 × 5, and I halve it at once.\nx = 20',
    'Halve 8, which is 4, and then take it 5 times: x = 20.',
  ];
  assert.deepEqual(short(...same), same);
  const formula = String.raw`$y = \frac{1}{2}x; \text{so: } y = 4 \text{ for every } x = 8. \text{ And then } y = 12$`;
  assert.deepEqual(short(`We halve it: ${formula}`, 'y = 4'), [`… ${formula}`, 'y = 4']);
  assert.deepEqual(short(formula, 'y = 4'), [formula, 'y = 4']);
});

test('one under the other only when a line is too long for half of the card', () => {
  assert.equal(isWide(both('a) x = 4\nb) x = 9\nc) x = 2\nd) x = 11', '7')), false);
  assert.equal(isWide(both('a'.repeat(24), '7')), false);
  assert.equal(isWide(both('a'.repeat(25), '7')), true);
  assert.equal(isWide(both(String.raw`$\frac{3}{8} + \frac{2}{8} = \frac{5}{8}$`, '5/8')), false); // as it's drawn
});
