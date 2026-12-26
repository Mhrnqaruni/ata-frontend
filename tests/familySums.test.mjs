// The parent side's sums (Phase 1.71, design B16): what our own letters draw, and what stays with the maths font.
// Area: family
import assert from 'node:assert/strict';
import test from 'node:test';
import { plainSums } from '../src/areas/family/familyMath.js';
import { blanksForMaths, simpleSum, sumParts, withoutStars } from '../src/areas/family/ui/sums.js';
import { sayable } from '../src/areas/family/ui/listen.js';
import { namedDollars } from '../src/utils/formulas.js';

const half = { top: '1', bottom: '2' };

test('a fraction in a formula and one in plain words are both drawn top over bottom', () => {
  assert.deepEqual(sumParts('Take $\\frac{1}{2}$ now'), [{ text: 'Take ' }, { sum: [half] }, { text: ' now' }]);
  assert.deepEqual(sumParts('Take 1/2 now'), [{ text: 'Take ' }, { sum: [half] }, { text: ' now' }]);
});

test('a whole sum is one piece, with the signs of the exercise book', () => {
  assert.deepEqual(sumParts('$\\frac{3}{8} + \\frac{2}{8} = ?$'), [
    { sum: [{ top: '3', bottom: '8' }, ' + ', { top: '2', bottom: '8' }, ' = ?'] },
  ]);
  assert.deepEqual(simpleSum('6 \\times 7 - 2 \\div 1'), ['6 × 7 − 2 ÷ 1']);
  assert.deepEqual(simpleSum('5 \\text{ cakes}'), ['5  cakes']);
  assert.deepEqual(simpleSum('4^\\circ\\text{C}'), ['4°C']);
  assert.deepEqual(simpleSum('60\\,^{\\circ}\\text{C}'), ['60°C']);
});

test('roots, powers and nested fractions stay with the maths font, dollars and all', () => {
  for (const formula of ['$\\sqrt{9}$', '$x^{2}$', '$\\frac{\\frac{1}{2}}{3}$', '$$\\sum_{i=1}^{3} i$$'])
    assert.deepEqual(sumParts(formula), [{ formula }], formula);
});

test('dates, prices, addresses, page numbers, "24/7" and two school years are no fractions', () => {
  for (const text of [
    'open 24/7',
    'in Year 5/6',
    'Years 5/6',
    'On 23/12/2026',
    'It costs $5 or $6',
    'see a/b and 12/x',
    'maths/3/4',
    '3/4.5',
  ])
    assert.deepEqual(sumParts(text), [{ text }], text);
});

test('nothing gives nothing', () => {
  assert.deepEqual(sumParts(''), []);
  assert.deepEqual(sumParts(undefined), []);
});

test('a blank to fill in is drawn with our letters; one "_" is a subscript, for the maths font', () => {
  assert.deepEqual(sumParts('$\\frac{3}{8} + \\frac{2}{8} = \\text{___}$'), [
    { sum: [{ top: '3', bottom: '8' }, ' + ', { top: '2', bottom: '8' }, ' = ___'] },
  ]);
  assert.deepEqual(simpleSum('5 + \\_\\_\\_ = 9'), ['5 + ___ = 9']);
  assert.deepEqual(simpleSum('__ − 2'), ['__ − 2']);
  assert.equal(simpleSum('x_1 + 2'), null);
  assert.equal(simpleSum('a_{12}'), null);
});

test('for the maths font a blank inside a formula is written "\\_", and words outside stay as they are', () => {
  assert.equal(blanksForMaths('$\\frac{3}{8} = \\text{___}$ and ___'), '$\\frac{3}{8} = \\_\\_\\_$ and ___');
  assert.equal(blanksForMaths('$5 + __ = 9$'), '$5 + \\_\\_ = 9$');
  assert.equal(blanksForMaths('$x_1$'), '$x_1$');
  assert.equal(blanksForMaths(undefined), undefined);
  assert.equal(plainSums(blanksForMaths('$5 + \\text{___} = 9$')), '5 + ___ = 9');
});

test('the stars for bold words are never shown, and a sum keeps its own', () => {
  assert.equal(withoutStars('**Cut** it in **8**.'), 'Cut it in 8.');
  assert.equal(withoutStars('2 * 3 * 4'), '2 * 3 * 4');
  assert.equal(withoutStars(null), '');
});

test('a gap is drawn with our letters, however the AI writes it, and so are three dots', () => {
  for (const gap of ['\\square', '\\Box', '\\text{\\underline{\\hspace{0.5cm}}}', '\\underline{\\hspace{1em}}'])
    assert.deepEqual(simpleSum(`${gap} \\times 7 = 84`), ['___ × 7 = 84'], gap);
  assert.deepEqual(sumParts('$\\frac{4}{9} + \\square = \\frac{7}{9}$'), [
    { sum: [{ top: '4', bottom: '9' }, ' + ___ = ', { top: '7', bottom: '9' }] },
  ]);
  assert.deepEqual(simpleSum('1, 2, \\dots, 5'), ['1, 2, …, 5']);
});

test('"Listen" says a gap, a mixed number and the signs around them', () => {
  assert.equal(sayable('What is missing? ___ × 7 = 84'), 'What is missing? blank times 7 equals 84');
  assert.equal(sayable('9 − ___ = 2 + 3'), '9 minus blank equals 2 plus 3');
  assert.equal(sayable('It is 1 2/7 , not 3/8 .'), 'It is 1 and 2 sevenths, not 3 eighths.'); // our own fractions
  assert.equal(sayable('3 x 4, and "2 * 3"'), '3 times 4, and 2 times 3');
});

test('a written dollar is a dollar, in words, in a sum and in a message', () => {
  assert.deepEqual(sumParts('\\$11.30 or $5 or $6'), [{ text: '$11.30 or $5 or $6' }]);
  assert.deepEqual(sumParts('The rate is £$1 = \\$1.30$.'), [
    { text: 'The rate is £' },
    { sum: ['1 = $1.30'] },
    { text: '.' },
  ]);
  assert.deepEqual(sumParts('to get $\\$13$'), [{ text: 'to get ' }, { sum: ['$13'] }]);
  assert.equal(plainSums('£$1 = \\$1.30$, so \\$13'), '£1 = $1.30, so $13');
  assert.equal(namedDollars('£$1 = \\$1.30$, so \\$13'), '£$1 = \\text{\\textdollar}1.30$, so \\$13'); // for Markdown
  assert.deepEqual(simpleSum('1 = \\text{\\textdollar}1.30'), ['1 = $1.30']);
});

test('an arrow is never the word "arrow": a food chain in our letters, the others in the maths font', () => {
  assert.deepEqual(sumParts('Look: $\\text{Oak tree} \\rightarrow \\text{Caterpillar}$'), [
    { text: 'Look: ' },
    { sum: ['Oak tree → Caterpillar'] },
  ]);
  assert.deepEqual(simpleSum('3\\to 6\\longrightarrow12'), ['3 → 6 → 12']);
  assert.deepEqual(sumParts('Rose $\\rightarrow$ Aphid'), [{ text: 'Rose ' }, { text: ' → ' }, { text: ' Aphid' }]); // a word
  assert.deepEqual(simpleSum('\\left(2+3\\right)'), ['(2+3)']);
  for (const other of [
    'A \\leftarrow B',
    'A \\leftrightarrow B',
    '\\rightleftharpoons',
    'A \\Rightarrow B',
    '\\xrightarrow{light}',
  ])
    assert.equal(simpleSum(other), null, other);
});
