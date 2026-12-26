// "Listen" says sums in words (follow-up 2, D0): formulas as they were written, signs in plain text, and what the new
// voice would skip (a nought in "0.005", whatever stands in angle brackets).
// Area: family
import assert from 'node:assert/strict';
import test from 'node:test';
import { sayable } from '../src/areas/family/ui/listen.js';
import { drawnFraction, writtenSum } from '../src/areas/family/ui/sumWords.js';

// As wordsOf() does it with a box of a page: each formula from what was written, the language told by the words around.
const FORMULA = /\$([^$]+)\$/g;
const said = (text) =>
  sayable(
    text.replace(FORMULA, (_, tex) => ` ${writtenSum(tex)} `),
    text.replace(FORMULA, ' ')
  );
const check = (pairs) => {
  for (const [text, words] of pairs) assert.equal(said(text), words, text);
};

test('a sum drawn as a formula is said as itself, never as other numbers', () => {
  check([
    ['$y^2 + 5y = 14$', 'y squared plus 5y equals 14'],
    ['$2^5$ is 32', '2 to the power of 5 is 32'],
    ['$10^{-6}$', '10 to the power of minus 6'],
    ['$\\sqrt{81}$ is 9', 'the square root of 81 is 9'],
    ['$\\pi d^2$', 'pi d squared'],
    ['$\\sin 45 \\approx \\frac{7}{10}$', 'sine 45 is about 7 tenths'],
    ['$\\sqrt[3]{27} = 3$', 'the cube root of 27 equals 3'],
    ["$f'(x) = 2x$", 'f dash of x equals 2x'],
    ['$3 \\lt 8$', '3 is less than 8'],
    ['$x \\leqslant 2$', 'x is less than or equal to 2'],
    ['$x \\not= 5$', 'x is not equal to 5'],
    ['$0.\\dot{6}$', 'nought point six recurring'],
    ['$\\bar{x} = 4$', 'x bar equals 4'],
  ]);
});

test('fractions as one says them', () => {
  check([
    ['$\\frac{5}{6} + \\frac{1}{8}$', '5 sixths plus an eighth'],
    ['$2\\frac{2}{5}$', '2 and 2 fifths'],
    ['3/4 of 8', '3 quarters of 8'],
    ['½ and 2¼', 'a half and 2 and a quarter'],
    ['$\\frac{y}{4} = 2$', 'y over 4 equals 2'],
    ['$\\frac{x-2}{5}$', 'x minus 2, over 5'],
    ['$\\frac{7}{25}$', '7 over 25'],
    ['$\\frac{9}{100}$', '9 hundredths'],
    ['Open 24/7 in Year 5/6, and/or not.', 'Open 24/7 in Year 5/6, and/or not.'],
  ]);
});

test('signs and units in plain text', () => {
  check([
    ['y² − 1', 'y squared minus 1'],
    ['4 cm² and 8 m/s', '4 square centimetres and 8 metres per second'],
    ['15 N/kg at 25 °C', '15 newtons per kilogram at 25 degrees Celsius'],
    ['The ratio is 4:7.', 'The ratio is 4 to 7.'],
    ['We start at 7:45, or 3:15 pm.', 'We start at 7:45, or 3:15 pm.'],
    ['Question 2: 6 × 3 = 18', 'Question 2: 6 times 3 equals 18'],
    ['(y + 2)(y − 5) = 0', 'y plus 2 in brackets, times y minus 5 in brackets, equals 0'],
    ['9 > 4 and x ≥ 1', '9 is greater than 4 and x is greater than or equal to 1'],
    ['8 - 2 = 6 and -7 + 2', '8 minus 2 equals 6 and minus 7 plus 2'],
    ['Spend 5 - 10 minutes on it, pages 3-4.', 'Spend 5 to 10 minutes on it, pages 3-4.'],
    ['From 1918–1939.', 'From 1918 to 1939.'],
    ['c / d, their / there', 'c over d, their, there'],
    ['H₂SO₄', 'H 2 S O 4'],
    ['speed = distance ÷ time', 'speed equals distance divided by time'],
    ['10^-3 and |y − 1| = 4', '10 to the power of minus 3 and mod y minus 1, equals 4'],
    ['Pick one: the cat | the dog | the fish.', 'Pick one: the cat the dog the fish.'],
  ]);
});

test('a number with a point is said digit by digit; money, times and dates stay', () => {
  check([
    ['The answer is 0.004.', 'The answer is nought point nought nought four.'],
    ['0.08% and 0.5kg', 'nought point nought eight percent and nought point five kilograms'],
    ['4.07 m, −0.6 and 2,345.5', '4 point nought seven metres, minus nought point six and 2,345 point five'],
    ['It costs £0.08, or $2.50.', 'It costs £0.08, or 2.50 dollars.'],
    ['At 8.05 am on 12.11.2026.', 'At 8.05 am on 12.11.2026.'],
    ['(2.5, 0.25)', '(2 point five, nought point two five)'],
    ['1.5 l of milk', '1 point five litres of milk'],
  ]);
});

test('no angle bracket is left: the new voice would not say what stands in them', () => {
  check([
    ['x <= 2', 'x is less than or equal to 2'],
    ['What does <b> do in <p class=a>?', 'What does b do in p?'],
    ['Czy to prawda, że 2 < 9?', 'Czy to prawda, że 2 is less than 9?'],
  ]);
});

test('another language keeps its words; only what no voice can say from signs is put into words', () => {
  check([
    ['Ile to jest 3/4 z 12 i x² + 1?', 'Ile to jest 3 quarters z 12 i x squared + 1?'],
    ['یہ 3⁴ + 1', 'یہ 3 to power of 4 + 1'],
    ['Grass → rabbit → fox', 'Grass to rabbit to fox'],
  ]);
});

test('every kind of formula comes out without the marks of the maths font', () => {
  const formulas = [
    '\\frac{1}{4}',
    '2\\frac{3}{4}',
    '^{-3}',
    '\\int \\frac{x}{\\sqrt{x^2 + 9}} \\, dx',
    '\\int_{0}^{\\frac{\\pi}{2}} \\cos(x)\\sin^4(x)\\,dx',
    '6.02 \\times 10^{23}',
    '20\\%',
    '0^\\circ\\text{C}',
    '107^{\\circ}',
    '\\mathrm{H_2O(l) \\rightleftharpoons H^+(aq) + OH^-(aq)}',
    '\\mathrm{Mg^{+}(g) \\rightarrow Mg^{2+}(g) + e^{-}}',
    '\\mathrm{SO_4^{2-}}',
    '\\mathrm{N{\\equiv}N}',
    'x = -2 \\pm \\frac{\\sqrt{26}}{2}',
    '\\Delta H = \\text{bonds broken} - \\text{bonds made}',
    '\\Delta_\\mathrm{f}H^{\\ominus}',
    '\\frac{1}{4}\\sin^4(x) + c',
    '-\\log_{10}[\\mathrm{H^+}]',
    '\\frac{1}{x^2}(\\ln(x))^3 + c',
    '\\int e^{2x}\\,dx',
    '100\\text{ }\\mu\\text{F}',
    '47\\text{ k}\\Omega',
    '\\frac{1}{3} + \\square = \\frac{5}{6}',
    '7 \\times \\underline{\\hspace{1cm}} = 84',
    '\\pounds 45',
    '25\\,\\text{m/s}',
    '-286\\,\\mathrm{kJ\\,mol^{-1}}',
    '\\mathbf{b} = \\begin{pmatrix} 1 \\\\ -2 \\\\ 2 \\end{pmatrix}',
    '\\binom{10}{10} 0.90^{10} 0.10^{0} = 0.3487',
    '\\text{P}(\\text{B} \\mid \\text{A})',
    'X \\sim \\text{N}(50, 16)',
    '300 \\div 118 \\approx 2.5\\,\\text{m/s}',
    'y = f(x)',
    '25.0\\text{ cm}^{3}',
    '28.3\\text{ cm}^2',
    '3 : 4',
    '\\left(\\frac{1.07}{1.04}\\right)^{n} > 1.25',
    "u'v + uv'",
    '\\left[ \\frac{1}{2}\\ln|x^2 + 4x + 1| \\right]_{0}^{1}',
    '\\sum \\Delta_\\mathrm{c}H(\\text{reactants})',
    'A_r\\colon \\text{C} = 12',
    '\\triangle ABC \\cong \\triangle DEF',
  ];
  for (const formula of formulas) {
    const words = said(`$${formula}$`);
    assert.ok(words && !/[\\^_{}$<>]/.test(words), `${formula} -> ${words}`);
  }
});

test('the seven things QA heard in the test place’s texts are said rightly', () => {
  check([
    [
      'Find the sine of x, then sink it since sin x > 0.',
      'Find the sine of x, then sink it since sine x is greater than 0.',
    ],
    ['$\\frac{?}{6}$, $\\frac{\\Box}{10}$ and □/6', 'blank over 6, blank over 10 and blank over 6'],
    ['$2bc\\cos(A)$ and $2\\sin x\\cos x$', '2bc cos(A) and 2 sine x cos x'],
    ['$\\ln(x^2+1)$', 'natural log x squared plus 1 in brackets'],
    ['Find $\\log_{10}$ of 100.', 'Find log base 10 of 100.'],
    ['$15\\,000$ J', '15,000 J'],
    [
      'Give it in mol/dm³, then 0.5 mol/dm³ or 2 mol dm⁻³.',
      'Give it in moles per cubic decimetre, then nought point five moles per cubic decimetre or 2 moles per cubic decimetre.',
    ],
    ['dm³ mol⁻¹ s⁻¹', 'cubic decimetres per mole per second'],
    ['0.25 kg, 1.5 m and 2.5 s', 'nought point two five kilograms, 1 point five metres and 2 point five seconds'],
    ['1.5m + 2', '1 point five m plus 2'],
  ]);
  // a quiz and a test know they're English, so their sums' signs become words however few English words they have
  const asked = 'Write 3/(x−2) as a single fraction in its simplest form.';
  assert.ok(sayable(asked).includes('x−2'));
  assert.ok(sayable(asked, asked, true).includes('x minus 2'));
});

test('a fraction drawn in our letters is said as the same fraction, never as another sum', () => {
  for (const [top, bottom, words] of [
    ['3', '8', '3 eighths'],
    ['x', '3', 'x over 3'],
    ['x-2', '2', 'x minus 2, over 2'],
    ['2x-1', '3', '2x minus 1, over 3'],
    ['3(x-2)', '2', '3 times, in brackets, x minus 2, over 2'],
    ['___', '10', 'blank over 10'],
    ['?', '6', 'blank over 6'],
    ['£5', '2', '£5 over 2'],
  ])
    assert.equal(sayable(drawnFraction(top, bottom), 'What is it?', true), words, `${top}/${bottom}`);
});
