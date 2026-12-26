// Parent mode's maths words: the AI's digits stay as written inside maths (keepDigits), so 2.350 stays 2.350, and
// a formula's sum is written for a parent to read in a message (plainSums). Teacher mode's renderer is unchanged.
// Area: family

import { DOLLAR_FORMULA, FORMULA } from '../../utils/formulas.js';
import { pattern } from '../../utils/oldPhones.js';

// (Phase 1.38, row 9: the shared renderer's mathjs path made a story say "2.35 cm is identical to 2.35 cm".)

// A whole number with a decimal point and a trailing zero, such as 2.350, 10.0 or 0.50; not one already kept.
const TRAILING = pattern(
  () => /(?<![\w.\\{])(\d+\.\d*?0+)(?![\d.}])/g,
  () => /(\d+\.\d*?0+)(?![\d.}])/g
);

/**
 * Wraps each such number in a formula as `\text{2.350}`: with a backslash present, the renderer hands the formula
 * to KaTeX as it is, and KaTeX prints the digits as written. Text outside formulas, and formulas without such
 * numbers, are returned unchanged.
 */
export function keepDigits(text) {
  if (typeof text !== 'string' || !text.includes('$')) return text;
  return text.replace(DOLLAR_FORMULA, (whole, display, inline) => {
    const body = display ?? inline;
    if (!new RegExp(TRAILING.source).test(body)) return whole;
    const kept = body.replace(TRAILING, '\\text{$1}');
    return display != null ? `$$${kept}$$` : `$${kept}$`;
  });
}

/**
 * Signs with a stroke through them: "≠" is the one sign that every phone's letters have, as in words, and any other, as
 * "\not\subset", is one piece, so that no line ends inside it. KaTeX lays a stroke of its own letters over it (family.css).
 */
export const withStrokes = (formula) =>
  formula
    .replace(/\\not\s*=|\\neq?(?![A-Za-z])/g, '\\mathrel{\\char"2260}')
    .replace(/\\not(?![A-Za-z])\s*(\\[A-Za-z]+|[^\\{}\s])/g, '\\mathrel{$&}');

// Phase 1.71, step 0.3: the words the app puts into a message are read by a parent, so their sums are written as a
// parent writes them, "14 − 6", "2/3 + 1/4", "3 × 5", "x²", with no dollar signs and no LaTeX.

const PI = pattern(
  () => /(?<![\\A-Za-z])pi(?![A-Za-z])/g,
  () => /\bpi(?![A-Za-z])/g
);
// LaTeX's names, and the signs a person writes for them.
const SIGNS = {
  times: '×',
  cdot: '×',
  div: '÷',
  pm: '±',
  le: '≤',
  leq: '≤',
  ge: '≥',
  geq: '≥',
  ne: '≠',
  neq: '≠',
  approx: '≈',
  equiv: '≡',
  pi: 'π',
  theta: 'θ',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  lambda: 'λ',
  mu: 'µ',
  Delta: 'Δ',
  circ: '°',
  degree: '°',
  angle: '∠',
  triangle: '△',
  infty: '∞',
  to: '→',
  rightarrow: '→',
  longrightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  rightleftharpoons: '⇌',
  Rightarrow: '⇒',
  ldots: '…',
  dots: '…',
  cdots: '…',
  pounds: '£',
  euro: '€',
  quad: ' ',
  qquad: ' ',
  ',': ' ',
  ';': ' ',
  ':': ' ',
  ' ': ' ',
  '!': '',
  '\\': ' ',
  '%': '%',
  $: '$',
  '#': '#',
  '&': '&',
  _: '_',
  '{': '{',
  '}': '}',
};
// Commands that only dress what follows, and those that are only layout.
const DRESS = /^(text|textrm|textbf|textit|mathrm|mathbf|mathit|operatorname|mbox|boxed|underline|vec|hat)$/;
const LAYOUT = /^(left|right|big|Big|bigg|Bigg|displaystyle|limits)$/;
const RAISED = Object.fromEntries([...'0123456789+−-=()n'].map((c, i) => [c, '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ⁿ'[i]]));
const LOWERED = Object.fromEntries([...'0123456789'].map((c, i) => [c, '₀₁₂₃₄₅₆₇₈₉'[i]]));
const bracketed = (words) => (/.[+−×÷=<> /]/.test(words.trim()) ? `(${words.trim()})` : words.trim());

// Reads from `at` to the end, or to the group's closing brace: the words, and where it stopped.
function read(tex, at, formula, group = false) {
  let out = '';
  let i = at;
  while (i < tex.length && !(group && tex[i] === '}')) {
    const [words, next] = piece(tex, i, out, formula);
    out += words;
    i = next;
  }
  return [out, i];
}

// One argument of a command: a {group}, or the one command or character there.
function argument(tex, at, formula) {
  let i = at;
  while (tex[i] === ' ') i += 1;
  if (tex[i] !== '{') return i < tex.length ? piece(tex, i, '', formula) : ['', i];
  const [words, end] = read(tex, i + 1, formula, true);
  return [words, end + 1];
}

function script(mark, inner) {
  const map = mark === '^' ? RAISED : LOWERED;
  if (mark === '^' && inner === '°') return '°';
  if (inner && [...inner].every((c) => map[c])) return [...inner].map((c) => map[c]).join('');
  return mark + (inner.length > 1 ? `(${inner})` : inner);
}

// The next piece of LaTeX. Outside a formula only commands and powers are maths: a hyphen or a brace stays itself.
function piece(tex, i, before, formula) {
  const c = tex[i];
  if (c === '\\') return command(tex, i + 1, before, formula);
  if ((c === '^' && (formula || /[\w)]$/.test(before))) || (c === '_' && formula)) {
    const [inner, end] = argument(tex, i + 1, formula);
    return [script(c, inner), end];
  }
  if (!formula) return [c, i + 1];
  if (c === '{') return argument(tex, i, formula);
  return [{ '-': '−', '*': '×', '&': ' ', '~': ' ' }[c] ?? c, i + 1];
}

function command(tex, at, before, formula) {
  const name = /^[A-Za-z]+/.exec(tex.slice(at))?.[0] ?? tex[at] ?? '';
  const end = at + name.length;
  if (/^[dtc]?frac$/.test(name)) {
    const [top, middle] = argument(tex, end, formula);
    const [bottom, after] = argument(tex, middle, formula);
    // A mixed number keeps its space: 2 1/3.
    return [`${/\d$/.test(before) ? ' ' : ''}${bracketed(top)}/${bracketed(bottom)}`, after];
  }
  if (name === 'sqrt') {
    const index = /^\[([^\]]*)\]/.exec(tex.slice(end));
    const [inner, after] = argument(tex, end + (index?.[0].length ?? 0), formula);
    const root = { 3: '∛', 4: '∜' }[index?.[1]] ?? `${index ? script('^', index[1]) : ''}√`;
    return [root + bracketed(inner), after];
  }
  if (DRESS.test(name)) return argument(tex, end, formula);
  if (name === 'begin' || name === 'end') return ['', argument(tex, end, false)[1]];
  if (LAYOUT.test(name)) return ['', tex[end] === '.' ? end + 1 : end];
  if (Object.hasOwn(SIGNS, name)) return [SIGNS[name], end];
  // sin, cos, log and the like are words; outside a formula an unknown one is left as it was written.
  return [formula ? name : `\\${name}`, end];
}

/** `text` with its sums written for a person. Words outside the maths are left as they are. */
export function plainSums(text) {
  if (typeof text !== 'string') return text;
  const sum = (body) =>
    read(body.replace(/\bsqrt\(/g, '√(').replace(PI, 'π'), 0, true)[0]
      .replace(/ {2,}/g, ' ')
      .trim();
  let out = '';
  let from = 0;
  for (const match of text.matchAll(FORMULA)) {
    out += read(text.slice(from, match.index), 0, false)[0] + sum(match.slice(1).find((body) => body != null));
    from = match.index + match[0].length;
  }
  return out + read(text.slice(from), 0, false)[0];
}
