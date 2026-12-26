// Parent mode keeps the AI's digits inside maths (Phase 1.38, row 9): 2.350 stays 2.350 through the shared renderer.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { keepDigits, plainSums, withStrokes } from '../src/areas/family/familyMath.js';
import { parseTextWithMath } from '../src/utils/mathRenderer.js';

test('numbers with a trailing zero inside a formula are kept as text, and nothing else changes', () => {
  assert.equal(keepDigits('$2.350$ cm is identical to $2.35$ cm'), '$\\text{2.350}$ cm is identical to $2.35$ cm');
  assert.equal(keepDigits('$$x = 1.50 + 0.50$$'), '$$x = \\text{1.50} + \\text{0.50}$$');
  assert.equal(keepDigits('$10.0 \\times 2$'), '$\\text{10.0} \\times 2$');
  // Already kept, a plain decimal, an integer, a price and prose stay as they are.
  for (const same of ['$\\text{2.350}$', '$2.35 + 100$', 'It costs $5 and 2.350 is prose', '$\\frac{1}{2}$', '', null])
    assert.equal(keepDigits(same), same);
});

test('through the shared renderer, the digits reach the page as written', () => {
  const html = (text) =>
    parseTextWithMath(keepDigits(text))
      .map((part) => part.content)
      .join('');
  assert.match(html('$2.350$ cm'), /2\.350/);
  assert.match(
    parseTextWithMath('$2.350$ cm')
      .map((part) => part.content)
      .join(''),
    /2\.350/
  ); // the shared path alone keeps it too since Phase 1.54 (#209); it used to drop it
  assert.match(html('$\\frac{1}{2}$'), /frac|½|1/);
});

test('a message writes its sums as a parent would, with no dollar signs and no LaTeX', () => {
  const written = {
    '$14 - 6$': '14 − 6',
    $9$: '9',
    '$\\frac{2}{3} + \\frac{1}{4}$': '2/3 + 1/4',
    '$3 \\times 5$': '3 × 5',
    '$3 * 5$': '3 × 5',
    '$x^2$ and $x^{2}$': 'x² and x²',
    '$2\\frac{1}{3}$': '2 1/3',
    '$\\dfrac{x+1}{2}$': '(x+1)/2',
    '$12 \\div 4 = 3$': '12 ÷ 4 = 3',
    '$\\sqrt{16}$ or $sqrt(16)$': '√16 or √(16)',
    '$60\\,^{\\circ}\\text{C}$': '60 °C',
    '$0.5\\text{ kg} \\leq \\left( 1 \\right)$': '0.5 kg ≤ ( 1 )',
    H$_2$O: 'H₂O',
    '\\(7 - 2\\)': '7 − 2',
    'Work out \\frac{5}{8} of x^2': 'Work out 5/8 of x²',
    // Words stay words: a hyphen, a price, an underscore gap.
    'A well-known fact: it costs \\$5, or $5 and $10. Fill in ____.':
      'A well-known fact: it costs $5, or $5 and $10. Fill in ____.',
  };
  for (const [from, to] of Object.entries(written)) assert.equal(plainSums(from), to, from);
});

test('an arrow stays an arrow where nothing can be drawn, in a title or a file name', () => {
  assert.equal(plainSums('$\\mathrm{N_2 + 3H_2 \\rightleftharpoons 2NH_3}$'), 'N₂ + 3H₂ ⇌ 2NH₃');
  assert.equal(plainSums('$A \\longrightarrow B \\leftarrow C$'), 'A → B ← C');
});

test('"≠" in a formula is one sign, not a stroke that our letters haven’t got', () => {
  for (const formula of ['$x \\neq 0$', '$x \\ne 0$', '$x \\not= 0$', '$x\\not = 0$']) {
    const [part] = parseTextWithMath(withStrokes(formula));
    assert.equal(part.type, 'math');
    assert.ok(part.content.includes('≠') && !part.content.includes('\uE020'), formula);
  }
  assert.equal(withStrokes('A \\not\\subset B'), 'A \\mathrel{\\not\\subset} B'); // one piece
  assert.equal(withStrokes('\\neg p \\nearrow q \\notin r'), '\\neg p \\nearrow q \\notin r');
});
