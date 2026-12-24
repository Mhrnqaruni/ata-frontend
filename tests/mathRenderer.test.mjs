import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import { create, all } from 'mathjs';
import { parseTextWithMath, normalizeMathText } from '../src/utils/mathRenderer.js';

// What a formula gave before Phase 1.54 (#209): mathjs's own TeX, which drops trailing zeros (2.350 -> 2.35) and writes
// 1000000 as 1\cdot10^{+6}.
const mathjs = create(all, {});
const today = (formula) => mathjs.parse(formula).toTex({ parenthesis: 'keep' });
// The TeX that reached KaTeX: its MathML keeps the source as an annotation.
const texOf = (formula) => {
  const [part] = parseTextWithMath(`$${formula}$`);
  assert.equal(part.type, 'math', formula);
  return /<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/.exec(part.content)[1];
};
const renders = (tex) => {
  try {
    katex.renderToString(tex, { throwOnError: true, trust: false, strict: 'ignore', maxExpand: 1000, maxSize: 20 });
    return true;
  } catch {
    return false;
  }
};
// Every number written the way mathjs prints it, so TeX that keeps the digits as typed compares with today's.
const plain = (tex) =>
  tex
    .replace(/(\d+(?:\.\d+)?)\\cdot10\^\{([+-]\d+)\}/g, (_, digits, power) => String(Number(`${digits}e${power}`)))
    .replace(/(?<![\d.])(?:\d+\.\d+|\.\d+|\d+)/g, (number) => String(Number(number)));

test('standard and legacy equations render without changing their meaning', () => {
  const examples = [
    String.raw`$x^{2}$`,
    String.raw`$\frac{dy}{dx}$`,
    String.raw`\(\pi\)`,
    '$$x^2\n+1$$',
    '$sqrt(x)$',
    String.raw`\frac{1}{2}`,
    '3x^{2}',
  ];
  for (const text of examples) {
    const parts = parseTextWithMath(text);
    assert(
      parts.some((part) => part.type === 'math'),
      text
    );
    assert(!parts.some((part) => part.type === 'error'), text);
  }
});

test('a low letter or number stands low, and a dash stays a dash', () => {
  const same = ['K_c', 'H_2O', 'x_1 + x_2', "f'(x) = 2x", 'T_{10}', 'a_nb_n']; // the last: two letters, each with an n
  for (const formula of same) assert.equal(texOf(formula).replace('&#x27;', "'"), formula);
  assert.equal(texOf('K_sp'), 'K_{sp}');
  assert.equal(texOf('a_10 = 30'), 'a_{10} = 30');
  for (const formula of [...same, 'K_sp', 'a_10', 'u_1^2 / 3']) {
    const [drawn] = parseTextWithMath(`$${formula}$`)[0].content.split('<annotation');
    assert.doesNotMatch(drawn, /_/, formula);
  }
});

test('currency and ambiguous prose are not guessed as mathematical expressions', () => {
  for (const text of ['Price $5 and $10.', '1/2', 'Question one: x^2', String.raw`The answer is \frac{1}{2}`]) {
    assert.equal(normalizeMathText(text), text);
    assert(parseTextWithMath(text).every((part) => part.type === 'text'));
  }
});

test('untrusted commands and oversized math remain safe and visible', () => {
  const parts = parseTextWithMath(String.raw`$\href{javascript:alert(1)}{x}$`);
  assert(parts.every((part) => !part.content.includes('href="javascript:')));
  assert(parseTextWithMath('$' + 'x'.repeat(10001) + '$').some((part) => part.type === 'error'));
});

test('#209: numbers keep their digits as written, on the page as well as in the TeX', () => {
  for (const number of ['2.350', '10.0', '1000000', '0.0001', '12.50', '0.50']) {
    assert.equal(texOf(number), number);
  }
  const [part] = parseTextWithMath('$2.350 + 1.0$');
  assert.match(part.content, /<mn>2\.350<\/mn><mo>\+<\/mo><mn>1\.0<\/mn>/);
});

test('#209: in a root, a logarithm or a bracket, each number stays in its own place', () => {
  assert.equal(texOf('nthRoot(27, 3) + 1.0'), '\\sqrt[3]{27}+1.0');
  assert.equal(texOf('log(8.0, 2) + 3.50'), '\\log_{2}\\left(8.0\\right)+3.50');
  assert.equal(texOf('(1.50 + 2.0)^2'), '{\\left(1.50+2.0\\right)}^{2}');
  assert.equal(texOf('3.0x + 4.00y'), '3.0~ x+4.00~ y');
});

test("#209: .5 and -2.50 keep their digits; 5., 1e-3, log10(x), hex and the like give today's output, never a wrong number", () => {
  assert.equal(texOf('.5'), '.5');
  assert.equal(texOf('-2.50'), '-2.50');
  // Not plain decimals, or numbers the tree can't be matched to with certainty: mathjs's own TeX, as before.
  for (const formula of ['5.', '1e-3', 'log10(x)', '0x1F + 2.0', '1.5e3 + 2.0', '2 + true', '1:2:10.0']) {
    assert.equal(texOf(formula), today(formula), formula);
  }
  // mathjs can't read a thousands comma, so the older fallback conversion still handles it.
  assert.equal(texOf('1,000'), '1,000');
});

test('#209: a formula without such numbers is unchanged, and one with a backslash is untouched', () => {
  for (const formula of ['x^2 + sqrt(x)', '1/2', '2x + 3', 'sin(x)^2', 'x = 5 + 2']) {
    assert.equal(texOf(formula), today(formula), formula);
  }
  assert.equal(texOf('\\frac{2.350}{1.0} + 1000000'), '\\frac{2.350}{1.0} + 1000000');
});

test('#209: over a seeded mix of formulas, no number is wrong or in the wrong place', () => {
  let seed = 209;
  const random = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = (list) => list[Math.floor(random() * list.length)];
  const numbers = ['0', '1', '2', '7', '10', '27', '999', '2.350', '10.0', '0.50', '3.14159', '8.0', '3.50', '1.0'];
  numbers.push('.5', '4.00', '5.', '1e-3', '0x1F', '00.5', '1000000', '0.0001', '12345.6789', '100.0', '2E5');
  const symbols = ['x', 'y', 'pi', 'e', 'cm'];
  const one = ['sqrt', 'abs', 'log', 'sin', 'exp', 'log10', 'ln'];
  const two = ['log', 'nthRoot', 'max', 'min', 'mod', 'pow'];
  const make = (depth) => {
    const roll = random();
    if (depth <= 0 || roll < 0.3) return random() < 0.75 ? pick(numbers) : pick(symbols);
    if (roll < 0.55) return `${make(depth - 1)} ${pick(['+', '-', '*', '/', '^'])} ${make(depth - 1)}`;
    if (roll < 0.65) return `(${make(depth - 1)})`;
    if (roll < 0.72) return `-${make(depth - 1)}`;
    if (roll < 0.8) return `${pick(numbers)}${pick(symbols)}`;
    if (roll < 0.9) return `${pick(one)}(${make(depth - 1)})`;
    return `${pick(two)}(${make(depth - 1)}, ${make(depth - 1)})`;
  };
  let changed = 0;
  for (let count = 0; count < 600; count += 1) {
    const formula = make(4);
    let expected;
    try {
      expected = today(formula);
    } catch {
      continue; // mathjs can't read it, so it never reached the new code
    }
    if (!renders(expected)) continue; // KaTeX refuses today's TeX too, whatever the digits
    const actual = texOf(formula); // and where today's renders, the new TeX must render as well
    assert.equal(plain(actual), plain(expected), formula);
    if (actual !== expected) changed += 1;
  }
  assert(changed > 100, `only ${changed} formulas kept digits as written, so the mix proves little`);
});

test('a written dollar is a dollar, in words and inside of a formula', () => {
  const words = (text) => parseTextWithMath(text).map(({ type, content }) => (type === 'text' ? content : type));
  assert.deepEqual(words(String.raw`It costs \$11.30, or $5 and $6.`), ['It costs $11.30, or $5 and $6.']);
  assert.deepEqual(words(String.raw`£$1 = \$1.30$, so $\$13$`), ['£', 'math', ', so ', 'math']);
  assert.match(parseTextWithMath(String.raw`$1 = \$1.30$`)[0].content, /<mi mathvariant="normal">\$<\/mi>/);
});
