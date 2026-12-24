// Reads an AI's text for sums that our own letters can draw (Phase 1.71, design B16): fractions top over bottom and plain
// arithmetic, so they're there at once and grow with the letters. Roots, powers and longer things stay with the maths font.
// Area: family

import { DOLLAR_FORMULA as FORMULA, plainDollars } from '../../../utils/formulas.js';
import { pattern } from '../../../utils/oldPhones.js';

// A fraction written as plain text, "3/8", unless it's a date, a longer path, "24/7" or two school years ("Year 5/6",
// "Years 5/6").
const PLAIN = pattern(
  () => /(?<![\w./]|\byears?\s)(?!24\/7\b)(\d{1,3})\/(\d{1,3})(?![\w/]|\.\d)/gi,
  () => /\b(?!24\/7\b)(\d{1,3})\/(\d{1,3})(?![\w/]|\.\d)/g
);
const FRACTION = /\\[dt]?frac\s*\{\s*([^{}]{1,12}?)\s*\}\s*\{\s*([^{}]{1,12}?)\s*\}/g;
const SIGNS = [
  // a gap to fill in, as the AIs write one: \square, \Box, or a line with nothing on it
  [
    /\\(?:square|Box)(?![a-zA-Z])|\\text\{\s*\\underline\{\\hspace\{[^{}]*\}\}\s*\}|\\underline\{\\hspace\{[^{}]*\}\}/g,
    '___',
  ],
  [/\\[cl]?dots(?![a-zA-Z])/g, '…'],
  [/\\_/g, '_'], // a blank written \_\_\_
  [/\\times|\\cdot/g, '×'],
  [/\\div/g, '÷'],
  [/\\(?:,|;|:|!|quad|qquad)|~/g, ' '],
  [/\s*\^\s*(?:\\circ\b|\{\s*\\circ\s*\})\s*/g, '°'], // 4^\circ\text{C}
  [/\s*\\(?:long)?(?:rightarrow|to)(?![a-zA-Z])\s*/g, ' → '], // a food chain, which has to break into lines
  [/\\(?:left|right)(?![a-zA-Z])/g, ''],
  [/\\(?:text|mathrm)\{([^{}]*)\}/g, '$1'],
  [/\\%/g, '%'],
  [/\\textdollar(?![a-zA-Z])|\\\$/g, '$'], // a price
  [/\\£|\\pounds/g, '£'],
  [/([\d\s)])-(?=[\d\s(])/g, '$1−'],
];
// After the signs above, a plain sum holds nothing but these. A blank is "__" or longer: one "_" is a subscript.
const SIMPLE = /^[\d\s.,…+−\-×÷=→?()<>%£$a-zA-Z:°²³_]*$/;
const SUBSCRIPT = /(?:^|[^_])_(?!_)/;

/** The parts of a formula our letters can draw: strings and { top, bottom }; null when it needs the maths font. */
export function simpleSum(formula) {
  let text = formula;
  for (const [sign, ours] of SIGNS) text = text.replace(sign, ours);
  const parts = [];
  let from = 0;
  for (const found of text.matchAll(FRACTION)) {
    parts.push(text.slice(from, found.index), { top: found[1], bottom: found[2] });
    from = found.index + found[0].length;
  }
  parts.push(text.slice(from));
  const drawn = parts.filter((part) => part !== '');
  if (SUBSCRIPT.test(text)) return null;
  const plain = drawn.every((part) =>
    typeof part === 'string' ? SIMPLE.test(part) : SIMPLE.test(part.top) && SIMPLE.test(part.bottom)
  );
  return plain ? drawn : null;
}

const ONE_SIGN = /^\s*[→+−×÷=]\s*$/;

/** A formula, with its dollars, as a part of its text (below). A sign alone, "Rosebush $\rightarrow$ Aphid", is a word. */
export function mathPart(whole) {
  const own = whole.startsWith('$$');
  const sum = simpleSum(whole.slice(own ? 2 : 1, own ? -2 : -1).trim());
  if (!sum) return { formula: whole };
  if (own) return { sum, own };
  return sum.length === 1 && ONE_SIGN.test(sum[0]) ? { text: sum[0] } : { sum };
}

/**
 * A text's parts, in order: { text }, { sum: [...] } for our letters, or { formula } with its dollars for the maths font.
 * A plain "3/8" becomes a fraction, too. `own`: a sum on a line of its own ($$…$$), as a formula tells by its dollars.
 */
export function sumParts(text) {
  const parts = [];
  const words = (value) => {
    let from = 0;
    for (const found of value.matchAll(PLAIN)) {
      if (found.index > from) parts.push({ text: plainDollars(value.slice(from, found.index)) });
      parts.push({ sum: [{ top: found[1], bottom: found[2] }] });
      from = found.index + found[0].length;
    }
    if (from < value.length) parts.push({ text: plainDollars(value.slice(from)) });
  };
  const whole = String(text ?? '');
  let from = 0;
  for (const found of whole.matchAll(FORMULA)) {
    words(whole.slice(from, found.index));
    parts.push(mathPart(found[0]));
    from = found.index + found[0].length;
  }
  words(whole.slice(from));
  return parts;
}

// A blank inside a formula, "___" or \text{___}; not the "\_\_\_" the maths font can draw.
const BLANK = pattern(
  () => /\\text\{\s*(_{2,})\s*\}|(?<![\\_])_{2,}/g,
  () => /\\text\{\s*(_{2,})\s*\}|_{2,}/g
);

/** For the maths font: it can't draw a blank written "___" or \text{___} inside a formula, but it can draw "\_\_\_". */
export const blanksForMaths = (text) =>
  typeof text !== 'string'
    ? text
    : text.replace(FORMULA, (formula) => formula.replace(BLANK, (run, inner) => '\\_'.repeat((inner ?? run).length)));

/** The AI's words without its stars for bold ones, which a plain line can't draw. */
export const withoutStars = (text) => String(text ?? '').replace(/\*\*([^*]+)\*\*/g, '$1');
