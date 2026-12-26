// Where a text goes on in the next line: at the AI's own breaks, and in a sum wider than a phone behind a sign, never
// before one. A sum is a box (.pa-sum) that breaks only when it's longer than a line; useFittingFormulas.js has the rest.
// Area: family

import { directionOf } from './inSentence.js';

const TOGETHER = '\u00a0';

/** Words as they're drawn: a number keeps its short unit ("25 °C", "6 s"), "4 : 5" stays one, and a sign begins no line. */
export const inWords = (text) =>
  text
    .replace(/(\d) (?=[°%]|[a-zµ]{1,3}(?![a-z]))/gi, `$1${TOGETHER}`)
    .replace(/(\d)[ \u00a0]:[ \u00a0](?=\d)/g, `$1${TOGETHER}:${TOGETHER}`)
    .replace(/ +(?=[→+−×÷=]( |$))/g, TOGETHER);

// A sum, a formula and a fraction are boxes, and beside a box a line may end anywhere, also at a fixed space. So what
// belongs to one goes into it: "(", "£" or the "1" of "1 3/4" before it, a full stop behind it, in a sum also "3/4 +".
const BEFORE = /(?:\S+|\d+ )$/;
const BEHIND = /^[^\s([£€“‘]*/;
const BEHIND_FRACTION = /^(?: (?=[°%]|[a-zµ]{1,3}(?![a-z])))?[^\s([£€“‘]*(?: *[→+−×÷=](?=\s|$))?/i;
const OPENING = /[([£€“‘]+$/; // beside a formula of the maths font only signs that it can draw
const CLOSING = /^[,.;:?!)\]”’]+/;
const NUMBER = /\d+ ?$/; // all that goes in where the words run from right to left: in the box a "؟" would change sides

// Words between two boxes: what belongs to the one before them, what stands free, what belongs to the one after them.
function cut(text, behind, before) {
  const [first] = (behind && text.match(behind)) || [''];
  const rest = text.slice(first.length);
  const [last] = (before && rest.match(before)) || [''];
  return { first, words: rest.slice(0, rest.length - last.length), last };
}

/** A sum's pieces (sums.js) as they're drawn: words, and { held } for a fraction with what never comes apart from it. */
export function inSum(parts) {
  const cuts = parts.map((part, n) =>
    typeof part === 'string' ? cut(part, n > 0 && BEHIND_FRACTION, n < parts.length - 1 && BEFORE) : {}
  );
  return parts.flatMap((part, n) => {
    if (typeof part === 'string') return cuts[n].words ? [inWords(cuts[n].words)] : [];
    const held = [inWords(cuts[n - 1]?.last ?? ''), part, inWords(cuts[n + 1]?.first ?? '')];
    return [{ held: held.filter(Boolean) }];
  });
}

const hasOwnLine = (part) => part.own || Boolean(part.formula && isDisplayed(part.formula));
const behindOf = (box) => (box?.sum ? BEHIND : box?.formula && CLOSING);
const beforeOf = (box) => (!box || hasOwnLine(box) ? null : box.sum ? BEFORE : box.formula && OPENING);

// The same kind side by side becomes one: two texts, or two strings of a sum.
const joined = (list, isOne, join) =>
  list.reduce((all, item) => {
    const last = all[all.length - 1];
    if (all.length && isOne(last) && isOne(item)) return [...all.slice(0, -1), join(last, item)];
    return [...all, item];
  }, []);
const isString = (piece) => typeof piece === 'string';

/** A text's parts (sumParts) with the signs that belong to a sum or a formula inside of it. Any other part stays as it is. */
export function withSigns(given) {
  const parts = joined(
    given,
    (part) => part.text !== undefined,
    (one, two) => ({ text: one.text + two.text })
  );
  const toLeft = directionOf(parts.map(({ text = '' }) => text).join(' ')) === 'rtl';
  const cuts = parts.map(({ text }, n) => {
    if (text === undefined) return {};
    const [behind, before] = [behindOf(parts[n - 1]), beforeOf(parts[n + 1])];
    return toLeft ? cut(text, null, before && NUMBER) : cut(text, behind, before);
  });
  return parts.map((part, n) => {
    if (part.text !== undefined) return { text: cuts[n].words };
    const [before, behind] = [cuts[n - 1]?.last ?? '', cuts[n + 1]?.first ?? ''];
    if (part.sum)
      return { ...part, sum: joined([before, ...part.sum, behind].filter(Boolean), isString, (one, two) => one + two) };
    if (!part.formula) return part;
    const opened = before ? part.formula.replace(/^\$+/, `$&\\text{${before}}`) : part.formula;
    return { formula: behind ? opened.replace(/\$+$/, `\\text{${behind}}$&`) : opened };
  });
}

const UPRIGHT = '\\mathrm{';
const SIGN = /(\s+[+=]\s+|\s*\\(?:[Ll]ong)?(?:[Rr]ight|[Ll]eft)[a-z]+\s*)/;
const isClosed = (piece) =>
  piece.split('{').length === piece.split('}').length && !/\\(left|right|begin|end)\b/.test(piece);

// Where the brace that was opened before `from` closes again, or -1.
function closing(text, from) {
  let open = 1;
  for (let at = from; at < text.length; at += 1) {
    if (text[at] === '\\') at += 1;
    else if (text[at] === '{') open += 1;
    else if (text[at] === '}' && (open -= 1) === 0) return at;
  }
  return -1;
}

/**
 * The maths font never breaks inside of one upright piece, "\mathrm{A + B \rightarrow C}". Cut at its signs, it can.
 * And what stands apart, as "\quad \Delta H = -92" behind an equation, may begin a line of its own. But "5.13 × 10⁻¹³" is
 * one number, which never comes apart.
 */
export function inPieces(formula) {
  let done = '';
  let rest = formula;
  for (let at = rest.indexOf(UPRIGHT); at >= 0; at = rest.indexOf(UPRIGHT)) {
    const from = at + UPRIGHT.length;
    const end = closing(rest, from);
    if (end < 0) break;
    const before = rest.slice(0, at);
    const pieces = rest.slice(from, end).split(SIGN); // every second one is a sign
    const isOne = pieces.length < 3 || !pieces.every(isClosed) || /[\^_]\s*$/.test(before);
    done += isOne
      ? rest.slice(0, end + 1)
      : before + pieces.map((piece, n) => (n % 2 ? ` ${piece.trim()} ` : piece && `\\mathrm{${piece}}`)).join('');
    rest = rest.slice(end + 1);
  }
  return (done + rest)
    .replace(/\\q?quad(?![a-z])\s*/g, '\\quad\\allowbreak ')
    .replace(/\\times(?=\s*10\s*\^)/g, '\\times\\nobreak ');
}

/**
 * The AI's own line breaks, as parts of their own: { gap: true } for an empty line, { gap: false } for any other. Without
 * them two equations become one, "3x + 2y = 19 x + 2y = 13". What has a line of its own already needs none beside it.
 */
export function withBreaks(parts) {
  const ownLine = (part) => !part || hasOwnLine(part);
  return parts.flatMap((part, n) => {
    if (part.text === undefined) return [part];
    const from = ownLine(parts[n - 1]) ? part.text.replace(/^\s+/, '') : part.text;
    const text = ownLine(parts[n + 1]) ? from.replace(/\s+$/, '') : from;
    return text
      .split(/([^\S\n]*\n\s*)/)
      .map((piece, m) => (m % 2 ? { gap: /\n\s*\n/.test(piece) } : { text: piece }))
      .filter((piece) => piece.text !== '');
  });
}

/** A formula on a line of its own ($$…$$) never breaks, either. As one among words it does, and looks the same. */
export const isDisplayed = (formula) => formula.startsWith('$$') && !formula.includes('\\tag');
export const amongWords = (formula) =>
  isDisplayed(formula) ? `$\\displaystyle ${formula.slice(2, -2).replace(/\s+/g, ' ').trim()}$` : formula;
