// The signs under a test's fields (Phase 1.71's follow-up, C7): in maths and science only, by the school year, and each
// goes where the cursor is.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { signsFor, withSign } from '../src/areas/family/test/signs.js';

const ask = (text, answer = '', options = []) => ({ text, answer, options });
const row = (questions, year) =>
  signsFor(questions, year)
    ?.map(([sign]) => sign)
    .join(' ') ?? '';

test('which signs a test has: by its questions and the school year', () => {
  const sums = [ask('Work out $\\frac{5}{9} + \\frac{2}{9}$.', '7/9'), ask('What is 12 × 4?', '48')];
  assert.equal(row(sums, 'Year 4'), '½ ¼ ¾ × ÷ − ° £');
  assert.equal(row(sums, 'Year 6'), '½ ¼ ¾ × ÷ − ° £');
  assert.equal(row(sums, 'Year 7'), '½ x² x³ √ × ÷ ° π');
  assert.equal(row(sums, 'Reception'), '½ ¼ ¾ × ÷ − ° £');
  const speed = [ask('A car speeds up from $12\\text{ m s}^{-1}$ to $20\\text{ m s}^{-1}$ in $4$ s. How far?', '80 m')];
  assert.equal(row(speed, 'Year 12'), '½ x² x³ √ × ÷ ° π');
  const acids = [
    ask('Which one gives $\\mathrm{H^+}$ away in $\\mathrm{NH_4^+ + OH^-}$?'),
    ask('What is the $\\text{pH}$ of $0.040\\text{ mol dm}^{-3}$ nitric acid?', '1.40'),
  ];
  assert.equal(row(acids, 'Year 13'), '₂ ₃ ⁺ ⁻ → ⇌ ° ·');
});

test('a test about plants, a war or a language has none', () => {
  const plants = [ask('What gas do plants give out in the light?', 'Oxygen'), ask('Name three parts of a flower.')];
  const hastings = [ask('In which year was the Battle of Hastings?', '1066'), ask('On what day was William crowned?')];
  const french = [ask("Write 'my brother' in French.", 'mon frère'), ask('How old is she: "Elle a 42 ans"?', '42')];
  assert.deepEqual([row(plants, 'Year 4'), row(hastings, 'Year 8'), row(french, 'Year 9')], ['', '', '']);
  // one sum among many words is no maths test
  assert.equal(row([...plants, ...hastings, ask('What is 3 + 4?', '7')], 'Year 5'), '');
});

test('a sign goes where the cursor is, or in the place of what was marked', () => {
  assert.deepEqual(withSign('3 4', '×', 2), { text: '3 ×4', at: 3 });
  assert.deepEqual(withSign('x + 1', 'x²', 1), { text: 'x² + 1', at: 2 }); // the x is typed already
  assert.deepEqual(withSign('1/2 of 8', '½', 0, 3), { text: '½ of 8', at: 1 });
  assert.deepEqual(withSign('', '√'), { text: '√', at: 1 });
});
