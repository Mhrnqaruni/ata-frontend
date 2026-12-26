// Maths helpers: split text with $...$ or $$...$$ formulas into plain parts and KaTeX-rendered parts.
// Also wraps bare equations in $ and converts older mathjs-style formulas to LaTeX.
// Area: platform

import katex from 'katex';
import { create, all } from 'mathjs';
import { FORMULA, plainDollars } from './formulas.js';
import { pattern } from './oldPhones.js';

const math = create(all, {});
const trigRegex = /\b(arcsin|arccos|arctan|sin|cos|tan|log|ln)\b/g;

// Every number in a formula as written: hex, octal or binary, or a decimal (`12`, `2.350`, `.5`) with its exponent.
// Digits inside a name (`x2`, `log10`) are not numbers.
const NUMBER = pattern(
  () => /(?<![\w.])(?:0[xXoObB][\dA-Fa-f]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g,
  () => /(?:0[xXoObB][\dA-Fa-f]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/g
);
// The plain ones, which we print as written: digits, or digits with a decimal point and digits.
const PLAIN_NUMBER = /^(?:\d+(?:\.\d+)?|\.\d+)$/;
// A written number that is plain and has the value of the tree's node.
const isNodeNumber = (token, node) =>
  PLAIN_NUMBER.test(token) && typeof node.value === 'number' && Number(token) === node.value;

/**
 * Pairs each number node of the parsed formula with its digits as written (`2.350`, not mathjs's `2.35`), or gives
 * null whenever the pairing can't be certain: a number that isn't plain, a different count, or a different value.
 * The pairing is by node, never a running counter, because toTex visits some arguments twice and out of order.
 */
function writtenNumbers(expr, tree) {
  const tokens = expr.match(NUMBER) ?? [];
  const nodes = tree.filter((candidate) => candidate.isConstantNode);
  if (!tokens.length || tokens.length !== nodes.length) return null;
  if (!tokens.every((token, index) => isNodeNumber(token, nodes[index]))) return null;
  return new Map(nodes.map((node, index) => [node, tokens[index]]));
}

/**
 * Convert user-friendly math notation to LaTeX, with each number kept as written where we can be sure of it
 * (mathjs prints 2.350 as 2.35, 10.0 as 10 and 1000000 as 1\cdot10^{+6}).
 * Example: "x^2 + sqrt(x)" -> "x^{2} + \\sqrt{x}"
 */
function toLatex(expr) {
  const node = math.parse(expr);
  const written = writtenNumbers(expr, node);
  return node.toTex({ parenthesis: 'keep', ...(written && { handler: (candidate) => written.get(candidate) }) });
}

function convertSqrtGroups(expr) {
  let output = '';
  let i = 0;

  while (i < expr.length) {
    if (expr.startsWith('sqrt(', i)) {
      i += 5;
      let depth = 1;
      const start = i;
      while (i < expr.length && depth > 0) {
        if (expr[i] === '(') {
          depth += 1;
        } else if (expr[i] === ')') {
          depth -= 1;
        }
        i += 1;
      }
      const inner = depth === 0 ? expr.slice(start, i - 1) : expr.slice(start, i);
      output += `\\sqrt{${inner}}`;
      continue;
    }
    output += expr[i];
    i += 1;
  }

  return output;
}

function convertCaretGroups(expr) {
  let output = '';
  let i = 0;

  while (i < expr.length) {
    if (expr[i] === '^' && expr[i + 1] === '(') {
      i += 2;
      let depth = 1;
      const start = i;
      while (i < expr.length && depth > 0) {
        if (expr[i] === '(') {
          depth += 1;
        } else if (expr[i] === ')') {
          depth -= 1;
        }
        i += 1;
      }
      const inner = depth === 0 ? expr.slice(start, i - 1) : expr.slice(start, i);
      output += `^{${inner}}`;
      continue;
    }
    output += expr[i];
    i += 1;
  }

  return output;
}

function convertSimpleMathFallback(expr) {
  let out = (expr || '').trim();
  if (!out) return out;

  out = convertSqrtGroups(out);
  out = convertCaretGroups(out);
  out = out.replace(trigRegex, '\\$1');
  out = out.replace(/\bpi\b/g, '\\pi');
  out = out.replace(/\*/g, '\\cdot ');
  out = out.replace(/_(\d{2,}|[A-Za-z]{2,})(?!\w)/g, '_{$1}'); // all of it stands low: K_sp, a_10
  return out;
}

/**
 * Parse text containing math formulas and convert to renderable parts
 * @param {string} text - Text with $ and $$ delimited formulas
 * @returns {Array} Array of {type, content, isDisplay, error} objects
 */
// Only repair an entire unmistakable formula, never equations guessed inside prose.
export function normalizeMathText(text) {
  if (typeof text !== 'string' || !text || /\$|\\\(|\\\[/.test(text)) return text;
  // A paper often has prose followed by a standalone equation on its next line.
  // Recognise those complete lines only; never solve or rewrite maths inside prose.
  if (text.includes('\n')) return text.split('\n').map(normalizeMathText).join('\n');
  const candidate = text.replace(/²/g, '^2').replace(/³/g, '^3');
  const derivative = candidate.trim().match(/^d([A-Za-z])\/d([A-Za-z])\s*=$/);
  if (derivative) return `$\\frac{d${derivative[1]}}{d${derivative[2]}} =$`;
  const signal = /\\(?:frac|sqrt|pi|partial|int|sum|alpha|beta|theta)\b|[\w)]\s*[\^_]/.test(candidate);
  const stripped = candidate.replace(/\\[A-Za-z]+|\b(?:sqrt|sin|cos|tan|log|ln|pi)\b/g, '');
  return signal && !/[A-Za-z]{3,}/.test(stripped) ? '$' + candidate.trim() + '$' : text;
}

// Splits text into text, math (KaTeX HTML) and error parts in order; an error part keeps the formula's source.
export function parseTextWithMath(text) {
  const source = normalizeMathText(typeof text === 'string' ? text : text == null ? '' : JSON.stringify(text));
  const parts = [];
  let lastIndex = 0;
  const addWords = (words) => parts.push({ type: 'text', content: plainDollars(words) });
  for (const match of source.matchAll(FORMULA)) {
    if (match.index > lastIndex) addWords(source.slice(lastIndex, match.index));
    const content = match[1] ?? match[2] ?? match[3] ?? match[4];
    const isDisplay = match[1] != null || match[4] != null;
    try {
      if (content.length > 10000) throw new Error('Equation is too long');
      let tex = content.trim();
      if (!tex.includes('\\')) {
        // Legacy quizzes used mathjs syntax. Do not reinterpret genuine LaTeX: mathjs draws "K_c" with its line, and
        // "f'(x)" as something else.
        try {
          tex = /[_']/.test(tex) ? convertSimpleMathFallback(tex) : toLatex(tex);
        } catch {
          tex = convertSimpleMathFallback(tex);
        }
      }
      parts.push({
        type: 'math',
        isDisplay,
        content: katex.renderToString(tex, {
          throwOnError: true,
          trust: false,
          strict: 'warn',
          displayMode: isDisplay,
          output: 'htmlAndMathml',
          maxExpand: 1000,
          maxSize: 20,
        }),
      });
    } catch (error) {
      // Keep the source visible for correction; never silently substitute another formula.
      parts.push({ type: 'error', content, error: String(error.message || error) });
    }
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < source.length) addWords(source.slice(lastIndex));
  return parts.length ? parts : [{ type: 'text', content: source }];
}
