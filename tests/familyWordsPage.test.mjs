// A line of the AI's text on a page (Phase 1.71's follow-up): the signs behind a formula never begin the next line.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { amongWords, inPieces, inSum, inWords, withBreaks, withSigns } from '../src/areas/family/ui/longLines.js';
import { sumParts } from '../src/areas/family/ui/sums.js';

const bundle = await build({
  entryPoints: ['src/areas/family/ui/Words.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  external: ['react', 'react/jsx-runtime'],
  plugins: [
    {
      name: 'the maths font',
      setup(b) {
        b.onResolve({ filter: /MathText$/ }, () => ({ path: 'MathText', namespace: 'around' }));
        b.onLoad({ filter: /.*/, namespace: 'around' }, () => ({ contents: 'export default () => null;' }));
      },
    },
  ],
});
const page = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(
  createRequire(import.meta.url),
  page,
  page.exports
);
const parts = (text) => withSigns(sumParts(text)).map(({ sum, formula, text: words }) => formula ?? words ?? sum);

test('a comma or full stop behind a formula or a sum goes into it', () => {
  assert.deepEqual(parts('In $NH_3 + H_2O$, which one is it?'), ['In ', '$NH_3 + H_2O\\text{,}$', ' which one is it?']);
  assert.deepEqual(parts('It is ($K_a$).'), ['It is ', '$\\text{(}K_a\\text{).}$', '']);
  assert.deepEqual(parts('Is it $2 + 3$? Or 1/2.'), [
    'Is it ',
    ['2 + 3?'],
    ' Or ',
    [{ top: '1', bottom: '2' }, '.'],
    '',
  ]);
});

test('and nothing else moves', () => {
  assert.deepEqual(parts('1/2$K_a$'), [[{ top: '1', bottom: '2' }], '$K_a$']); // no words between the two
  assert.deepEqual(parts('...and $K_a$ and $K_b$'), ['...and ', '$K_a$', ' and ', '$K_b$']);
});

test('the AI’s own line breaks stay: two equations never become one', () => {
  const lines = (text) =>
    withBreaks(withSigns(sumParts(text))).map(
      ({ sum, formula, text: words, gap }) => formula ?? words ?? sum?.join('') ?? (gap ? '(gap)' : '(break)')
    );
  assert.deepEqual(lines('Solve the equations:\n$3x + 2y = 19$\n$x + 2y = 13$\n'), [
    'Solve the equations:',
    '(break)',
    '3x + 2y = 19',
    '(break)',
    'x + 2y = 13',
  ]);
  assert.deepEqual(lines('It’s 1200 N. \n\n a) How far?\r\nb) Why?'), [
    'It’s 1200 N.',
    '(gap)',
    'a) How far?',
    '(break)',
    'b) Why?',
  ]);
  // what has a line of its own already needs no empty one beside it
  assert.deepEqual(lines('Look:\n\n$$K_a$$\nHow much?'), ['Look:', '$$K_a$$', 'How much?']);
  assert.deepEqual(lines('Solve: $$5x = 10$$\n$$x = 2$$'), ['Solve:', '5x = 10', 'x = 2']);
  assert.deepEqual(
    page.exports.default({ text: 'Solve: $$5x = 10$$ or\n$x = 2$' }).map(({ type, props }) => props.className ?? type),
    [Symbol.for('react.fragment'), 'pa-formula', Symbol.for('react.fragment'), 'br', page.exports.Sum]
  );
});

test('a long equation can go on in the next line, at its signs', () => {
  assert.equal(
    inPieces('$\\mathrm{HSO_4^-(aq) + H_2O(l) \\rightleftharpoons SO_4^{2-}(aq)}\\text{,}$'),
    '$\\mathrm{HSO_4^-(aq)} + \\mathrm{H_2O(l)} \\rightleftharpoons \\mathrm{SO_4^{2-}(aq)}\\text{,}$'
  );
  // Haber's process: its last number was outside of the phone; now what stands apart may begin a line of its own
  assert.equal(
    inPieces('\\mathrm{N_2 + 3H_2\\rightleftharpoons 2NH_3} \\quad \\Delta H = -92\\,\\mathrm{kJ\\,mol^{-1}}'),
    '\\mathrm{N_2} + \\mathrm{3H_2} \\rightleftharpoons \\mathrm{2NH_3} \\quad\\allowbreak \\Delta H = -92\\,\\mathrm{kJ\\,mol^{-1}}'
  );
  // one number never comes apart
  assert.equal(inPieces('$x = 5.13 \\times 10^{-13}$'), '$x = 5.13 \\times\\nobreak  10^{-13}$');
  for (const as of [
    '$2 \\times 10 = 20$',
    '$\\mathrm{SO_4^{2-}}$',
    '$\\mathrm{A} + \\mathrm{B}$',
    '$\\mathrm{X_{a + b}}$',
    '$x + y = 2$',
    '$\\mathrm{\\left(a + b\\right) = c}$',
    '$x^\\mathrm{a + b}$',
    '$\\mathrm{never closed + b$',
  ])
    assert.equal(inPieces(as), as);
});

test('a formula on a line of its own is drawn like one among words, which may break', () => {
  assert.equal(amongWords('$$\n\\mathrm{2A}\n= B $$'), '$\\displaystyle \\mathrm{2A} = B$');
  for (const as of ['$x_1$', '$$x = 1 \\tag{1}$$']) assert.equal(amongWords(as), as);
});

test('a sum may go on behind a sign, never before one; a mixed number and a unit stay together', () => {
  const [half, more] = [
    { top: '1', bottom: '2' },
    { top: '3', bottom: '4' },
  ];
  assert.deepEqual(inSum(['Oak tree → Blue tit → Hawk']), ['Oak tree\u00a0→ Blue tit\u00a0→ Hawk']);
  assert.deepEqual(inSum(['1', more, ' hours + 150 cm = ?']), [
    { held: ['1', more] },
    ' hours\u00a0+ 150\u00a0cm\u00a0= ?',
  ]);
  assert.deepEqual(inSum([half, ' + ', half, '.']), [{ held: [half, '\u00a0+'] }, ' ', { held: [half, '.'] }]);
  assert.deepEqual(inSum(['5 − (1 ', half, ' + ', half, ') = 3']), [
    '5\u00a0− (',
    { held: ['1 ', half, '\u00a0+'] },
    ' ',
    { held: [half, ')\u00a0='] },
    ' 3',
  ]);
  assert.equal(inWords('25 °C, 6 s, 40 % and 12 apples = 1'), '25\u00a0°C, 6\u00a0s, 40\u00a0% and 12 apples\u00a0= 1');
  assert.equal(
    inWords('Share it 2 : 3 : 4. Question 4: 5 more, 4 :\u00a05.'),
    'Share it 2\u00a0:\u00a03\u00a0:\u00a04. Question 4: 5 more, 4\u00a0:\u00a05.'
  );
});

test('what belongs to a sum goes into its box: the "1" of a mixed number, a pound sign, a bracket', () => {
  const half = { top: '1', bottom: '2' };
  assert.deepEqual(withSigns(sumParts('Add 1 1/2 cups')), [{ text: 'Add ' }, { sum: ['1 ', half] }, { text: ' cups' }]);
  assert.deepEqual(parts('It costs £$3 + 2$ (1/2).'), ['It costs ', ['£3 + 2'], ' ', ['(', half, ').'], '']);
  assert.deepEqual(parts('On the $x$-axis, (NaOH, $K_a$) and $K_b$,$K_c$'), [
    'On the ',
    ['x-axis,'],
    ' (NaOH, ',
    '$K_a\\text{)}$',
    ' and ',
    '$K_b\\text{,}$',
    '',
    '$K_c$',
  ]);
  assert.deepEqual(parts('Rose $\\rightarrow$ Aphid'), ['Rose  →  Aphid']);
  // what has a line of its own takes no sign from the words before it; an element of the talk stays as it is
  assert.deepEqual(parts('Solve:$$5x = 10$$'), ['Solve:', ['5x = 10']]);
  const talk = [{ text: 'See (' }, { node: 1 }, { text: ').' }];
  assert.deepEqual(withSigns(talk), talk);
  // where the words run from right to left only a number goes in: in the box, which never does, a "؟" would change sides
  assert.deepEqual(parts('أي كسر يساوي $\\frac{1}{2}$؟'), ['أي كسر يساوي ', [half], '؟']);
  assert.deepEqual(parts('خذ (1 $\\frac{1}{2}$) من الماء'), ['خذ (', ['1 ', half], ') من الماء']);
});
