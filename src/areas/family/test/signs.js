// The signs under a test's fields in maths and science (Phase 1.71's follow-up, C7): a phone's keyboard hides them. Nobody
// says which subject a test is, so its questions do. Plain functions, tested in tests/familyTestSigns.test.mjs.
// Area: family

// Each sign with the name a screen reader says. "x²" puts only the ² there: the x is on the keyboard.
const YOUNGER = [
  ['½', 'a half'],
  ['¼', 'a quarter'],
  ['¾', 'three quarters'],
  ['×', 'times'],
  ['÷', 'divided by'],
  ['−', 'minus'],
  ['°', 'degrees'],
  ['£', 'pounds'],
];
const OLDER = [
  ['½', 'a half'],
  ['x²', 'squared'],
  ['x³', 'cubed'],
  ['√', 'square root'],
  ['×', 'times'],
  ['÷', 'divided by'],
  ['°', 'degrees'],
  ['π', 'pi'],
];
const CHEMISTRY = [
  ['₂', 'small 2 below'],
  ['₃', 'small 3 below'],
  ['⁺', 'plus above'],
  ['⁻', 'minus above'],
  ['→', 'arrow'],
  ['⇌', 'arrows both ways'],
  ['°', 'degrees'],
  ['·', 'dot'],
];
const OLDER_FROM = 7; // Year 7, the first one at secondary school

// H_2O or Na^+ inside \mathrm{…} or \text{…}, \text{CO}_2, the arrows of a reaction, CO₂, CO2, "mol" and "pH". Not s^{-1}.
const REACTION = [
  /\\(?:mathrm|text)\{[^{}$]*[A-Z][a-z]?(?:_\{?\d|\^\{?\d?[+-](?!\d))/,
  /\\(?:mathrm|text)\{[A-Z][A-Za-z()]*\}(?:_\{?\d|\^\{?\d?[+-](?!\d))/,
  /\\rightleftharpoons|⇌|[A-Za-z)][₂₃₄⁺⁻]/,
  /\b(?:CO2|H2O|H2SO4|HCl|NaCl|NaOH|NH3|CH4|mol|pH)\b/,
];
// Two numbers with a sign between them, a fraction, a root, a power, a percentage, or the words for doing a sum.
const SUM = [
  /\d\s*(?:[+×÷=<>−]|\\times|\\div|\\?%)|\\[dt]?frac|\\sqrt|[\w)}]\^\{?-?\d/,
  /\b(?:work out|calculate|add up|round(?:ed)? to|per ?cent(?:age)?|fractions?)\b/i,
];

const words = ({ text, options = [], answer = '' }) => [text, ...options, answer].join('\n');
const count = (questions, signs) => questions.filter((one) => signs.some((sign) => sign.test(words(one)))).length;

/** The eight signs for a test, each [sign, name], or null: a test about plants or a war needs none. */
export function signsFor(questions, year = '') {
  const reactions = count(questions, REACTION);
  if (reactions > 1 && reactions * 5 >= questions.length) return CHEMISTRY;
  if (count(questions, SUM) * 3 < questions.length) return null;
  return Number(/\d+/.exec(year)?.[0]) >= OLDER_FROM ? OLDER : YOUNGER;
}

/** The text after a press on `sign`, and where the cursor then stands: in the place of what was marked. */
export function withSign(text, sign, from = text.length, to = from) {
  const put = sign.replace('x', '');
  return { text: text.slice(0, from) + put + text.slice(to), at: from + put.length };
}
