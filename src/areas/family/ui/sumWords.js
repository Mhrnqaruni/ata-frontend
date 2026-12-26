// Sums, signs and formulas in the words a voice says for them (follow-up 2, D0), so that any voice says them rightly. A
// formula first becomes the signs a person writes (familyMath.js), so that both go through the same words.
// Area: family

import { plainSums } from '../familyMath.js';

// One thing in a formula: a token or a {group}, which may hold groups of its own.
const GROUP = String.raw`(\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}|[\dA-Za-z])`;
const LIMITS = String.raw`\s*_\s*${GROUP}\s*\^\s*${GROUP}`; // "_{0}^{1}"

// What plainSums() doesn't know, turned into signs that it keeps and that the words below know.
const BEFORE_PLAIN = [
  [
    new RegExp(String.raw`\\(int|sum)${LIMITS}`, 'g'),
    (_, what, from, to) => ` the ${what === 'int' ? 'integral' : 'sum'} from ${from} to ${to} of `,
  ],
  [new RegExp(String.raw`\]${LIMITS}`, 'g'), '] from $1 to $2 '],
  [/\\lim\s*_\s*\{([^{}]*)\}/g, ' limit as $1 of '],
  // "H" with a little circle is the standard one, not degrees
  [
    /([HEGS](?:_(?:\{(?:[^{}]|\{[^{}]*\})*\}|\w))?)\s*\^\s*(?:\\(?:circ|theta|ominus)|\{\s*\\(?:circ|theta|ominus)\s*\})/g,
    '$1',
  ],
  [/\\mathrel\s*\{\s*\\char\s*"2260\s*\}/g, '≠'], // as familyMath.js's withStrokes() writes "≠"
  [/_{2,}|\\(?:square|Box)(?![A-Za-z])|(?:\\underline\s*\{\s*)?\\hspace\*?\s*\{[^{}]*\}\s*\}?/g, '□'],
  [/\\(?:[hv]?phantom|(?:text)?color)\s*\{[^{}]*\}/g, ' '],
  [/\\(?:begin|end)\s*\{[^{}]*\}(?:\s*\{[lcr| ]*\})?/g, ' '],
  [/\\\\/g, ', '], // the next line of a matrix or of working
  [/\\d?binom\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, ' $1 choose $2 '],
  [/\\sqrt\s*\[\s*(?![34]\s*\])([^\]]+)\]/g, ' $1th root of '],
  [/\\x(?:right|left)arrow\s*(?:\[[^\]]*\])?\s*\{[^{}]*\}/g, '→'],
  [/([A-Z][a-z]?(?:_\{?\d+\}?)?)-(?=[A-Z])/g, '$1‐'], // a bond, "N-H", never "N minus H"
  [/'|\\prime(?![A-Za-z])/g, '′'],
  [/\\textdollar(?![A-Za-z])/g, '\\$'],
  [/\\mid(?![A-Za-z])/g, ' given '],
  [/\\lim(?![A-Za-z])/g, ' limit '],
  [/\\not\s*=/g, '≠'],
  [/(\d\.\d*)\\(?:dot|overline)\s*\{(\d+)\}/g, '$1$2 recurring'],
  [/\\(?:bar|overline)\s*\{\s*([A-Za-z])\s*\}/g, ' $1 bar '], // a mean, "x bar"
];
// The names plainSums() has no sign for.
const NAMED = Object.fromEntries(
  'int ∫ sum ∑ cup ∪ cap ∩ in ∈ perp ⊥ parallel ∥ propto ∝ sim ∼ star ⋆ mp ∓ partial d ell l colon : Omega Ω phi φ varphi φ rho ρ sigma σ omega ω tau τ epsilon ε varepsilon ε eta η nu ν psi ψ Sigma Σ Phi Φ Pi Π Gamma Γ Theta Θ Lambda Λ lt < gt > leqslant ≤ geqslant ≥ ll ≪ gg ≫ cong ≅ simeq ≈ implies ⇒ therefore ∴'
    .match(/\S+ \S+/g)
    .map((pair) => pair.split(' '))
);
// What plainSums() puts into signs or words itself. Any other command is left out, never said by its name in LaTeX.
const KNOWN = new Set(
  'frac dfrac tfrac cfrac sqrt text textrm textbf textit mathrm mathbf mathit operatorname mbox boxed underline vec hat left right big Big bigg Bigg displaystyle limits times cdot div pm le leq ge geq ne neq approx equiv pi theta alpha beta gamma lambda mu Delta circ degree angle triangle infty to rightarrow longrightarrow leftarrow leftrightarrow rightleftharpoons Rightarrow ldots dots cdots pounds euro quad qquad sin cos tan sec log ln max min'.split(
    ' '
  )
);

// A fraction as "1/2", with brackets round a side that is more than a number or a letter, so that it's read as a whole.
const FRAC = new RegExp(String.raw`\\[dtc]?frac\s*${GROUP}\s*${GROUP}`, 'g');
const ONE_THING = /^\{?\s*-?(?:\d+(?:[.,]\d+)*|d?[A-Za-z]|\\(?:pi|theta))\s*\}?$/;
const side = (part) => {
  const group = part.startsWith('{') ? part : `{${part}}`;
  return ONE_THING.test(part) ? group : `(${group})`;
};
const bracketed = (part) => (ONE_THING.test(part) ? part : `(${part})`);
/** The same for a fraction that's drawn in our own letters: its two parts as they stand. */
export const drawnFraction = (top, bottom) => ` ${bracketed(top)}/${bracketed(bottom)} `;
// the spaces: "1 3/8" keeps its whole number apart, and "1/2ln x" its next word
const fractions = (tex) => tex.replace(FRAC, (_, top, bottom) => ` ${side(top)}/${side(bottom)} `);

// A function keeps apart from what stands before it ("2bc cos(A)", never "2bccos(A)"), and the digits of "15\,000" keep
// together, as "15,000".
const FUNCTION = /\\(?=(?:sin|cos|tan|sec|log|ln|max|min)(?![A-Za-z]))/g;
const THOUSANDS = /(\d)(?:\\[,;: ]|\{,\})(?=\d{3}(?!\d))/g;

/** A formula as it was written, in the signs a person writes: "\frac{1}{2}" gives "1/2", "x^{2}" gives "x²". */
export function writtenSum(tex) {
  let text = fractions(tex.replace(FUNCTION, ' \\').replace(THOUSANDS, '$1,'));
  for (const [latex, ours] of BEFORE_PLAIN) text = text.replace(latex, ours);
  text = text.replace(/\\([A-Za-z]+)/g, (command, name) =>
    KNOWN.has(name) ? command : Object.hasOwn(NAMED, name) ? NAMED[name] : ' '
  );
  return plainSums(`$$${text.replace(/[\^_]\s*\{\s*\}/g, '')}$$`); // "H^{\ominus}" has nothing left to raise
}

const UNITS = Object.fromEntries(
  'mm millimetre cm centimetre dm decimetre m metre km kilometre g gram kg kilogram mg milligram ml millilitre mL millilitre cl centilitre l litre L litre s second ms millisecond h hour N newton J joule kJ kilojoule mol mole F farad A amp V volt W watt kW kilowatt K kelvin Pa pascal kPa kilopascal Hz hertz'
    .match(/\S+ \S+/g)
    .map((pair) => pair.split(' '))
);
const SHAPED = { '²': 'square', '³': 'cubic' };
const units = (unit, number) => `${UNITS[unit]}${number === '1' || unit === 'Hz' ? '' : 's'}`;

// "20 km/h", "9.8 m/s²", "10 N/kg"; without a number only what can't be two letters of a sum: a speed, "mol/dm³".
const RATE =
  /(\d[\d.,]*\s*|^|[^A-Za-z\d])(mm|cm|km|m|kg|g|ml|l|N|J|mol)\/(mm|cm|dm|km|m|kg|g|ml|l|s|h|mol)([²³])?(?![A-Za-z\d])/g;
function rate(all, lead, top, under, power) {
  const number = lead.match(/\d[\d.,]*/)?.[0];
  if (!number && !power && top !== 'mol' && under !== 's' && under !== 'h') return all;
  let per = UNITS[under];
  if (power) per = under === 's' ? `second ${power === '²' ? 'squared' : 'cubed'}` : `${SHAPED[power]} ${per}`;
  return `${lead}${/\d$/.test(lead) ? ' ' : ''}${units(top, number)} per ${per}`;
}
// "3 cm²", "3 m²" ("3m²" is a sum's), "cm³"; "mol⁻¹", "dm⁻³", "s⁻²"; "µF" and "kΩ".
const MEASURES = [
  [
    /(\d[\d.,]*)(\s*(?=[cmk]m)|\s+)(mm|cm|km|m)([²³])(?![A-Za-z\d])/g,
    (_, n, gap, unit, p) => `${n} ${SHAPED[p]} ${units(unit, n)}`,
  ],
  [/(^|[^A-Za-z\d])(mm|cm|dm|km)([²³])(?![A-Za-z\d])/g, (_, lead, unit, p) => `${lead}${SHAPED[p]} ${UNITS[unit]}s`],
  [/\bmol(?=\s*(?:dm|cm|m)⁻³)/g, 'moles '],
  [/\s*\b(mol|s|g|kg|K)⁻¹/g, (_, unit) => ` per ${UNITS[unit]} `],
  [/\s*\b(dm|cm|m)⁻³/g, (_, unit) => ` per cubic ${UNITS[unit]}`],
  [/\s*\bs⁻²/g, ' per second squared'],
  [/[µμ]\s?(m|g|l|s|F|A|V)(?![A-Za-z])/g, (_, unit) => `micro${UNITS[unit]}s`],
  [/k\s?Ω/g, 'kilohms'],
  // "1.5 l of milk"; "2l" stays, as algebra's
  [/(\d[\d.,]*)\s+l(?=\s+of\b|\s*(?:[.,;?!]|$))/g, (_, n) => `${n} ${units('l', n)}`],
];

// A fraction: numbers, a letter ("x", "dy"), a root or a bracket over one of them. "1 3/8" has its whole number first.
const BRACKET = String.raw`\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)`; // with up to two inside it
const GAP = String.raw`\?|blank(?![A-Za-z])`; // what a child has to find: "?/6", "□/10"
const PART = String.raw`(?:${GAP}|[√∛∜]?(?:\d+(?:\.\d+)?[A-Za-zπθ]?|d?[²³]?[A-Za-zπθ](?![A-Za-z])|${BRACKET})[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]*)`;
const FRACTION = new RegExp(String.raw`(^|[^A-Za-z\d./])(\d+\s+)?(${PART})\s*\/\s*(${PART})(?![A-Za-z\d/]|\.\d)`, 'g');
const NTHS =
  'half third quarter fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(
    ' '
  ); // from 2 to 20
const nthOf = (bottom) => (bottom === '100' ? 'hundredth' : NTHS[Number(bottom) - 2]);
const bare = (part) => (part.startsWith('(') && part.endsWith(')') ? part.slice(1, -1).trim() : part);
const spoken = (part) => (bare(part) === '?' ? 'blank' : bare(part));
const isLong = (part) => /.[+−=×÷-]|\s|[√∛∜]/.test(bare(part)); // more than one thing: a comma keeps it together

/** "a half", "3 eighths", "1 and 3 quarters"; with letters or a big number under it, "x plus 1, over 3". */
function fraction(all, lead, whole = '', top, bottom, at, text) {
  // "24/7", "Year 5/6" and "N/A" aren't fractions
  if ((top === '24' && bottom === '7') || /^[A-Z]{2}$/.test(top + bottom)) return all;
  if (/\bYears?\s*$/.test(text.slice(0, at + lead.length))) return all;
  const nth = /^\d+$/.test(top) && /^\d+$/.test(bottom) && nthOf(bottom);
  if (!nth)
    return `${lead}${whole}${spoken(top)}${isLong(top) ? ',' : ''} over ${isLong(bottom) ? ', ' : ''}${spoken(bottom)}`;
  const many =
    top === '1' ? `${/^e/.test(nth) ? 'an' : 'a'} ${nth}` : `${top} ${nth === 'half' ? 'halves' : `${nth}s`}`;
  return `${lead}${whole && `${whole.trim()} and `}${many}`;
}

// "x + 1" in brackets that are a sum's, not a sentence's. After a number or a letter they are multiplied by it.
const BRACKETED = /([\d⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]\s*|(?:^|[^A-Za-z])[A-Za-z]\s*)?\(((?:[^()]|\([^()]*\))*)\)([⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ⁺⁻]*)/g;
const isSum = (inner) =>
  /[\dA-Za-zπθ²³)]\s*[+−=×÷<>≤≥]|[A-Za-z\d]\s+-\s+[A-Za-z\d]/.test(inner) &&
  !/[A-Za-z]{3}/.test(inner.replace(/sin|cos|tan|log|natural/g, ''));
function brackets(all, before = '', inner, raised) {
  if (!isSum(inner)) return all;
  if (!before) return ` ${inner} in brackets,${raised}`; // apart from a function before it
  return raised ? `${before} times, ${inner} in brackets,${raised}` : `${before} times, in brackets, ${inner},`;
}

const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ';
const lowered = (run) => [...run].map((c) => '0123456789+−=()n'[RAISED.indexOf(c)]).join('');
const ROOTS = { '√': 'square', '∛': 'cube', '∜': 'fourth' };

/** Roots and powers, which no voice can say from their signs. "the" only where the words around them are English. */
function rootsAndPowers(text, english) {
  const the = english ? 'the ' : ''; // without it, words that are no English keep no Listen button (listen.js)
  const power = (p) => {
    if (p === '2') return ' squared ';
    if (p === '3') return ' cubed ';
    if (/^\d*[+−]$/.test(p)) return ` ${p.slice(0, -1)} ${p.slice(-1)} `; // an ion's charge, "Mg²⁺"
    return ` to ${the}power of ${p} `;
  };
  return text
    .replace(
      /([√∛∜])\s*(\((?:[^()]|\([^()]*\))*\)|\d+(?:[.,]\d+)?|[A-Za-zπθ])?/g,
      (_, sign, inner = '') => ` ${the}${ROOTS[sign]} root of ${inner.startsWith('(') ? `${bare(inner)},` : inner} `
    )
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ]+/g, (run) => power(lowered(run)))
    .replace(/\^\s*(\((?:[^()]|\([^()]*\))*\)|[−-]?[\dA-Za-z.]+)/g, (_, p) => power(bare(p)));
}

// Where a hyphen is a minus, told before the fractions become words: spaced between two sides of a sum, before a number
// ("−4"), between two fractions, in a sum with "=", and "x-4" (never "5-a-day" or "x-axis").
const MINUS = [
  [/\b(1[5-9]\d\d|20\d\d)\s*[–-]\s*(?=(?:1[5-9]|20)\d\d\b)/g, '$1 to '], // "1939 - 1945" is no sum
  [/(\d)\s+[–-]\s+(?=\d+\s*(?:minutes?|hours?|days?|weeks?|months?|years?|pages?)\b)/g, '$1 to '],
  [/([\d²³ⁿ)]|(?:^|[^A-Za-z])[a-z])\s+[–-]\s+(?=[\d(√]|(?!a\s+[a-z])[a-z](?![a-z]))/g, '$1 − '],
  [/(^|[\s(=+×÷^<>≤≥,;:])-(?=\d)/g, '$1−'],
  [/(\d\s*\/\s*\d+)\s*[–-]\s*(?=\d+\s*\/)/g, '$1 − '],
  [/(\d)-(?=\d+(?:\.\d+)?\s*=)/g, '$1 − '],
  [/(=\s*\d+)-(?=\d)/g, '$1 − '],
  [/((?:^|[^A-Za-z-])\d*[a-z]|\))-(?=\d|[a-z](?![a-z-]))/g, '$1 − '],
];

// Before the roots and powers: what takes them with it.
const ENGLISH_FIRST = [
  [/([\d)])\s*(?=(?:sin|cos|tan|sec|log|ln)(?![a-z]))/g, '$1 '],
  [/\b(sin|cos|tan)\s*⁻¹/g, (_, name) => ` inverse ${name === 'sin' ? 'sine' : name} `],
  [/\bsin(?=[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]*(?:\s*[\dθαβπ(]|\s+[A-Za-z](?![A-Za-z]))|[⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ]+[A-Za-z](?![A-Za-z]))/g, 'sine'],
  [/\bsin(?=x(?![A-Za-z]))/g, 'sine '],
  [/\bln(?=[\s(|\dxθ])/g, 'natural log'],
  [/\|([^|\s](?:[^|]*[^|\s])?)\|/g, ' mod $1, '], // "|x|", as schools say it, not a list's "a | b | c"
  // "f(x)" is "f of x"; "P(s)" is chemistry's solid, not a chance
  [
    /\b([fghP])(′?)\((?!(?:s|g|l|aq)\))((?:[^()]|\([^()]*\))*)\)/g,
    (_, f, dash, inner) => `${f}${dash && ' dash'} of ${inner}`,
  ],
  [/\)\s*\((?=[^()]*[+−=×÷-])/g, ') × ('], // two brackets side by side are multiplied
  [BRACKETED, brackets],
  [BRACKETED, brackets], // once more, for brackets inside brackets
  [/(\d)\s*(?=[√∛∜])/g, '$1 × '],
  // chemistry, "H₂SO₄" is "H 2 S O 4"; then "log₂" and "x₁"
  [/[A-Z][A-Za-z₀-₉]*[₀-₉][A-Za-z₀-₉]*/g, (word) => ` ${word.match(/[A-Z][a-z]?|[a-z]|[₀-₉]+/g).join(' ')} `],
  [/log([₀-₉]+)(?:\s+of\b)?/g, 'log base $1 of '], // "the log₁₀ of x" says "of" once
  [/([₀-₉]+)/g, ' $1 '],
  [/[₀-₉]/g, (digit) => String(digit.charCodeAt(0) - 0x2080)],
  [/_(?:\(([^()]*)\)|([^\s()_]))/g, ' $1$2 '],
];

const WORDS = {
  '+': 'plus',
  '−': 'minus',
  '=': 'equals',
  '×': 'times',
  '÷': 'divided by',
  '<': 'is less than',
  '>': 'is greater than',
  '≤': 'is less than or equal to',
  '≥': 'is greater than or equal to',
  '≠': 'is not equal to',
  '≈': 'is about',
  '±': 'plus or minus',
  '∓': 'minus or plus',
  '≡': 'is the same as',
  '∼': 'follows',
  '⋆': 'star',
  '∝': 'is proportional to',
  '→': 'to',
  '←': 'from',
  '↔': 'and back',
  '⇒': 'so',
  '⇌': 'is in equilibrium with',
  '≪': 'is much less than',
  '≫': 'is much greater than',
  '≅': 'is congruent to',
  '∴': 'so',
  '∠': 'angle',
  '△': 'triangle',
  '⊥': 'is at right angles to',
  '∥': 'is parallel to',
  '∪': 'union',
  '∩': 'intersection',
  '∈': 'is in',
  '∫': 'the integral of',
  '∑': 'the sum of',
  '∞': 'infinity',
  '′': 'dash',
  π: 'pi',
  θ: 'theta',
  α: 'alpha',
  β: 'beta',
  γ: 'gamma',
  λ: 'lambda',
  µ: 'mu',
  μ: 'mu',
  Δ: 'delta',
  Ω: 'ohms',
  φ: 'phi',
  ρ: 'rho',
  σ: 'sigma',
  Σ: 'sigma',
  ω: 'omega',
  τ: 'tau',
  ε: 'epsilon',
};
const SIGN = new RegExp(`[${Object.keys(WORDS).join('')}]`, 'g');

const ENGLISH_LAST = [
  [/\d+(?:(?::|\s+:\s+)\d+(?:,\d{3})*)+/g, ratio], // never a label, "Question 3: 5"
  [/(\d)–(?=\d)/g, '$1 to '],
  [/(\d)\s*[x*]\s*(?=\d)/g, '$1 × '],
  [/([\d)a-z])\s*·\s*(?=[\d(a-z])/g, '$1 × '],
  [/([A-Z][a-z]?)\s*≡\s*(?=[A-Z])/g, '$1 triple bond '],
  [/([∠△])\s*([A-Z]{2,4})(?![A-Za-z])/g, (_, sign, points) => `${sign} ${[...points].join(' ')}`],
  [/°\s*C(?![A-Za-z])/g, ' degrees Celsius '],
  [/°\s*F(?![A-Za-z])/g, ' degrees Fahrenheit '],
  [/°/g, ' degrees '],
  [/£\s+(?=\d)/g, '£'],
  [/\$\s*(\d[\d.,]*\d|\d)/g, '$1 dollars'],
  [/\$/g, ' dollars '],
  [SIGN, (sign) => ` ${WORDS[sign]} `],
];

// "2:3" is "2 to 3", but "7:30" is a time, unless the words speak of a ratio or a scale; "3:45 pm" always is one.
function ratio(run, at, text) {
  const numbers = run.split(/\s*:\s*/);
  const isClock = numbers.length === 2 && /^[0-5]\d$/.test(numbers[1]) && Number(numbers[0]) < 24;
  const isTime = isClock && (/^\s*[ap]\.?m\b/i.test(text.slice(at + run.length)) || !/\b(ratio|scale)\b/i.test(text));
  return isTime ? run : numbers.join(' to ');
}

// The new voice drops a nought from a number with a point in digits ("0.005" was said "point nought five"), so it's said
// digit by digit: not money, a time ("9.05 am") or a date ("24.12.2026"). Its unit is a word then, too ("kg" came as
// "k g"); one letter needs its space, as "1.5m" may be a sum's.
const DIGITS = 'nought one two three four five six seven eight nine'.split(' ');
const BEHIND = String.raw`\s?%|(?:\s[mglshLJNWVAKF]|\s?(?:kg|mg|km|cm|mm|dm|ml|mL|cl|kJ|kW|kPa|Pa|Hz|ms|mol))(?![A-Za-z\d²³⁻/])`;
const DECIMAL = new RegExp(String.raw`(^|[^\d.])(\d+(?:,\d{3})*)\.(\d+)(?!\.?\d)(${BEHIND})?`, 'g');
function decimal(all, lead, whole, after, behind = '', at, text) {
  const rest = text.slice(at + all.length);
  if (/[£€$]\s*$/.test(text.slice(0, at + lead.length))) return all;
  if (/^\s*(dollars|[ap]\.?m\b|o[’']clock)/i.test(rest)) return all;
  const digits = [...after].map((digit) => DIGITS[digit]).join(' ');
  let unit = /^[A-Za-zµμ]/.test(rest) ? ' ' : ''; // "0.5x" is "nought point five x"
  if (behind) unit = behind.includes('%') ? ' percent' : ` ${units(behind.trim(), `${whole}.${after}`)}`;
  return `${lead}${whole === '0' ? 'nought' : whole} point ${digits}${unit}`;
}

// A tag a computing quiz asks about, "<b>": its name is said.
const TAG = /<(\/?)([A-Za-z][A-Za-z0-9]*)(?:\s+[A-Za-z-]+\s*=[^<>]*)?\s*\/?>/g;

/**
 * The words for the signs in `text`, a sum as it's written. `english` false: the words around are another language's, so
 * only what no voice can say from signs is put into words: blanks, fractions, roots and powers. No "<" or ">" is ever
 * left: the new voice takes what stands between them as an order and doesn't say it.
 */
export function sumWords(text, english = true) {
  const apply = (rules, words) => rules.reduce((done, [sign, ours]) => done.replace(sign, ours), words);
  let words = text
    .replace(TAG, (_, slash, name) => ` ${slash && 'slash '}${name} `)
    .replace(/(\d?)([¼-¾⅐-⅞])/g, (_, n, sign) => `${n} ${sign.normalize('NFKD').replace('⁄', '/')}`) // "2½"
    .replace(/_{2,}|□/g, ' blank ')
    .replace(/<=/g, '≤')
    .replace(/>=/g, '≥')
    .replace(/=>/g, '⇒')
    .replace(/->/g, '→');
  if (english) words = apply([...MINUS, ...MEASURES], words.replace(RATE, rate));
  // "their / there" is a list, not a sum
  words = words.replace(FRACTION, fraction).replace(FRACTION, fraction); // twice: a fraction may stand in another
  words = words.replace(/([A-Za-z’']{2,})\s+\/\s+(?=[A-Za-z])/g, '$1, ');
  if (english) words = apply(ENGLISH_FIRST, words);
  words = rootsAndPowers(words, english);
  if (english) words = apply(ENGLISH_LAST, words);
  words = words
    .replace(/[\\{}^_|]/g, ' ')
    .replace(/</g, ' is less than ')
    .replace(/>/g, ' is greater than ');
  return english ? words.replace(DECIMAL, decimal) : words; // last: the rules above need the digits
}
